import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export * from './schema';
export { schema };

export type AppDB = ReturnType<typeof createDrizzleClient>;
export type AppTransaction = Parameters<Parameters<AppDB['transaction']>[0]>[0];
export type AppDBOrTransaction = AppDB | AppTransaction;

export function createDrizzleClient(url: string, logger = true) {
	const client = postgres(url, {
		max: 5,
		fetch_types: false,
		prepare: true,
	});
	return drizzle({ client, schema, logger });
}
