// daily usage aggregator job
import { subMinutes } from 'date-fns';
import { gte, sql } from 'drizzle-orm';
import { AppDBOrTransaction, storageDailyUsage, storageUsage } from '../../db';
import { CronJob } from '../../types';

export class StorageDailyUsageAggregatorJob implements CronJob {
	static readonly cron = '0 * * * *'; // Every hour
	private readonly BATCH_SIZE = 500;
	private readonly WINDOW_MINUTES = 70;

	private readonly logger = console;

	constructor(private readonly db: AppDBOrTransaction) {}

	async run(ctx: ExecutionContext, controller: ScheduledController): Promise<void> {
		this.logger.log('[StorageDailyUsageAggregatorJob] starting job');

		const windowStart = subMinutes(new Date(), this.WINDOW_MINUTES);
		const today = new Date();
		today.setUTCHours(0, 0, 0, 0);

		let totalProcessed = 0;
		let offset = 0;

		while (true) {
			// Fetch a batch of recently updated orgs
			const rows = await this.db
				.select({
					organizationId: storageUsage.organizationId,
					totalBytes: storageUsage.totalBytes,
				})
				.from(storageUsage)
				.where(gte(storageUsage.updatedAt, windowStart))
				.orderBy(storageUsage.updatedAt)
				.limit(this.BATCH_SIZE)
				.offset(offset);

			if (rows.length === 0) break;

			// Build bulk UPSERT
			const date = today.toISOString();
			const values = rows.map((r) => ({
				organizationId: r.organizationId,
				date,
				maxBytes: r.totalBytes,
			}));

			await this.db
				.insert(storageDailyUsage)
				.values(values)
				.onConflictDoUpdate({
					target: [storageDailyUsage.organizationId, storageDailyUsage.date],
					set: {
						maxBytes: sql`
              GREATEST(
                ${storageDailyUsage.maxBytes},
                EXCLUDED.max_bytes
              )
            `,
					},
				});

			totalProcessed += rows.length;
			offset += rows.length;

			this.logger.log(`[StorageDailyUsageAggregatorJob] Processed batch of ${rows.length} orgs (total: ${totalProcessed})`);

			if (rows.length < this.BATCH_SIZE) {
				break; // No more rows to process
			}
		}

		this.logger.log(`[StorageDailyUsageAggregatorJob] job complete. Total orgs processed: ${totalProcessed}`);
	}
}
