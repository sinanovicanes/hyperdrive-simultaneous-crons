import { scheduleManager } from './schedules';

export default {
	async fetch(_) {
		return new Response('Healthy');
	},

	async scheduled(controller, env, ctx): Promise<void> {
		return scheduleManager.handle(ctx, controller);
	},
} satisfies ExportedHandler<Env>;
