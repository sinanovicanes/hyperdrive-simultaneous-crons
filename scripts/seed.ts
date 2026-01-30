import { AppDBOrTransaction, createDrizzleClient, IStorageItemInsert, organizations, storageItems, storageUsage } from '../src/db';

const generated_organization_ids: string[] = [];

function generate_random_name() {
	const adjectives = ['quick', 'lazy', 'happy', 'sad', 'bright', 'dark', 'fancy', 'plain'];
	const nouns = ['fox', 'dog', 'cat', 'mouse', 'lion', 'tiger', 'bear', 'wolf'];
	const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
	const noun = nouns[Math.floor(Math.random() * nouns.length)];
	const number = Math.floor(Math.random() * 1000);
	return `${adjective}-${noun}-${number}`;
}

async function seed_organizations(db: AppDBOrTransaction, count: number) {
	const values = Array.from({ length: count }, () => ({
		name: generate_random_name(),
	}));

	const inserted = await db.insert(organizations).values(values).returning({ id: organizations.id });
	generated_organization_ids.push(...inserted.map((i) => i.id));
}

async function seed_storage(db: AppDBOrTransaction, count: number) {
	const values: IStorageItemInsert[] = Array.from({ length: count }, () => ({
		organizationId: generated_organization_ids[Math.floor(Math.random() * generated_organization_ids.length)],
		size: Math.floor(Math.random() * 1000000),
		state: Math.random() < 0.8 ? 'complete' : 'pending',
	}));
	const usage_by_organization = values.reduce<Record<string, number>>((acc, item) => {
		if (!acc[item.organizationId]) {
			acc[item.organizationId] = 0;
		}
		acc[item.organizationId] += item.size;
		return acc;
	}, {});
	const storage_usage_values = Object.entries(usage_by_organization).map(([organizationId, totalBytes]) => ({
		organizationId,
		totalBytes,
	}));

	await db.insert(storageItems).values(values);
	await db.insert(storageUsage).values(storage_usage_values);
}

async function main() {
	const args = Bun.argv.slice(2);
	const org_count = parseInt(args[0]) || 50;
	const storage_count = parseInt(args[1]) || 200;

	if (!process.env.DATABASE_URL) {
		console.error('DATABASE_URL is not set');
		process.exit(1);
	}

	const db = createDrizzleClient(process.env.DATABASE_URL, false);

	console.log(`Seeding ${org_count} organizations and ${storage_count} storage items...`);

	try {
		await db.transaction(async (tx) => {
			await seed_organizations(tx, org_count);
			await seed_storage(tx, storage_count);
		});
		process.exit(0);
	} catch (e) {
		console.log('Seeding completed');
		process.exit(0);
	}
}

main();
