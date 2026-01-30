// https://neon.com/docs/guides/drizzle-migrations

import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { migrate } from 'drizzle-orm/neon-http/migrator';

async function main() {
	if (!process.env.DATABASE_URL) {
		console.error('DATABASE_URL is not set');
		process.exit(1);
	}

	try {
		const sql = neon(process.env.DATABASE_URL!);
		const db = drizzle(sql);
		await migrate(db, { migrationsFolder: 'drizzle' });
		console.log('Migration completed');
		process.exit(0);
	} catch (error) {
		console.error('Error during migration:', error);
		process.exit(1);
	}
}

main();
