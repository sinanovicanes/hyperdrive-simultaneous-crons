import { subSeconds } from 'date-fns';
import { and, eq, inArray, lte, sql } from 'drizzle-orm';
import { AppDBOrTransaction, storageItems, storageUsage } from '../../db';
import { CronJob } from '../../types';

export class PendingItemsExpiryJob implements CronJob {
	static readonly cron = '*/20 * * * *'; // Every 20 minutes
	private readonly SIGNED_URL_EXPIRATION_TIME = 15 * 60; // 15 minutes in seconds

	private readonly logger = console;

	constructor(private readonly db: AppDBOrTransaction) {}

	/**
	 * Decreases storage usage for multiple organizations in a single batch query.
	 * @param updates - Array of objects containing organizationId and bytes to decrease.
	 * @param tx - Optional database transaction.
	 */
	private async batchDecreaseStorageUsage(updates: Array<{ organizationId: string; bytes: number }>, tx = this.db): Promise<void> {
		if (updates.length === 0) return;

		const orgIds = updates.map((u) => u.organizationId);
		const caseClauses = sql.join(
			updates.map((u) => sql`WHEN ${storageUsage.organizationId} = ${u.organizationId} THEN ${u.bytes}`),
			sql.raw(' '),
		);

		await tx
			.update(storageUsage)
			.set({
				totalBytes: sql`GREATEST(${storageUsage.totalBytes} - (CASE ${caseClauses} ELSE 0 END), 0)`,
				updatedAt: new Date(),
			})
			.where(inArray(storageUsage.organizationId, orgIds));
	}

	/**
	 * Expires pending storage items that were created before the specified date.
	 * This cleans up items that were never completed (e.g., upload was never finished).
	 * @param beforeDate - Delete pending items created before this date.
	 * @returns Number of items deleted.
	 */
	private async expirePendingItems(beforeDate: Date): Promise<number> {
		this.logger.log(`[PendingItemsExpiryJob] Expiring pending storage items created before ${beforeDate.toISOString()}`);
		const start = Date.now();

		const deletedCount = await this.db.transaction(async (tx) => {
			// NOTE: Usually hangs here without executing the delete

			const deleted = await tx
				.delete(storageItems)
				.where(and(eq(storageItems.state, 'pending'), lte(storageItems.createdAt, beforeDate)))
				.returning({ organizationId: storageItems.organizationId, bytes: storageItems.size });

			if (deleted.length === 0) {
				this.logger.log('[PendingItemsExpiryJob] No pending storage items to expire.');
				return 0;
			}

			const bytesByOrg = deleted.reduce<Record<string, number>>((acc, item) => {
				acc[item.organizationId] = (acc[item.organizationId] ?? 0) + item.bytes;
				return acc;
			}, {});

			const updates = Object.entries(bytesByOrg).map(([organizationId, bytes]) => ({
				organizationId,
				bytes,
			}));

			this.logger.log(`[PendingItemsExpiryJob] Decreasing storage usage for ${updates.length} organizations in batch`);
			await this.batchDecreaseStorageUsage(updates, tx);

			return deleted.length;
		});

		this.logger.log(`Expired ${deletedCount} pending storage items in ${Date.now() - start}ms.`);

		return deletedCount;
	}

	async run(ctx: ExecutionContext, controller: ScheduledController): Promise<void> {
		this.logger.log('[PendingItemsExpiryJob] starting job');

		// Delete items that have been in 'pending' state for over the signed URL expiration time
		const expirationTimeLimit = subSeconds(new Date(), this.SIGNED_URL_EXPIRATION_TIME + 30); // + 30 seconds buffer
		const deletedCount = await this.expirePendingItems(expirationTimeLimit);

		this.logger.log(
			`[PendingItemsExpiryJob] Deleted ${deletedCount} pending storage items that were older than the signed URL expiration time.`,
		);
	}
}
