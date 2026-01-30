export interface CronJob {
	run(ctx: ExecutionContext, controller: ScheduledController): Promise<void>;
}
