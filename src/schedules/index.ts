import { env } from 'cloudflare:workers';
import { AppDBOrTransaction, createDrizzleClient } from '../db';
import { CronJob } from '../types';
import { PendingItemsExpiryJob } from './jobs/pending-items-expiry.job';
import { StorageDailyUsageAggregatorJob } from './jobs/storage-daily-usage-aggregator.job';

type CronJobConstructor = {
	new (db: AppDBOrTransaction): CronJob;
	cron: string;
};

/**
 * Manages and executes scheduled cron jobs based on their defined cron expressions.
 * Jobs are matched and run according to the cron expression provided in the ScheduledController.
 */
class ScheduleManager {
	private readonly logger = console;

	constructor(private readonly jobs: CronJobConstructor[] = []) {}

	/**
	 * Runs all jobs that match the cron expression in the controller.
	 * @param ctx - Execution context for the scheduled task.
	 * @param controller - Controller containing cron expression and other metadata.
	 * @returns Promise that resolves when all matching jobs have completed.
	 */
	private async run(ctx: ExecutionContext, controller: ScheduledController) {
		const promises = [];
		const db = createDrizzleClient(env.HYPERDRIVE.connectionString, true);

		for (const job of this.jobs) {
			if (!job.cron) {
				this.logger.warn(`[ScheduleManager] Job ${job.name} does not have a cron expression defined.`);
				continue;
			} else if (controller.cron === job.cron) {
				promises.push(new job(db).run(ctx, controller));
			}
		}

		if (!promises.length) {
			this.logger.warn(`[ScheduleManager] No jobs found for cron expression: ${controller.cron}`);
			return;
		}

		this.logger.log(`[ScheduleManager] Running ${promises.length} job(s) for cron: ${controller.cron}`);
		try {
			await Promise.all(promises);
		} catch (e) {
			this.logger.error(`[ScheduleManager] Error running scheduled jobs for cron ${controller.cron}:`, e);
			throw e;
		}

		this.logger.log(`[ScheduleManager] Completed jobs for cron: ${controller.cron}`);
	}

	handle(ctx: ExecutionContext, controller: ScheduledController) {
		ctx.waitUntil(this.run(ctx, controller));
	}
}

export const scheduleManager = new ScheduleManager([PendingItemsExpiryJob, StorageDailyUsageAggregatorJob]);
