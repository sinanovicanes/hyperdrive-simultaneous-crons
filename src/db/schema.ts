import { relations, sql } from 'drizzle-orm';
import { bigint, date, index, integer, pgEnum, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';

export const organizations = pgTable('organizations', {
	id: uuid('id').primaryKey().defaultRandom(),
	name: text('name').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const storageUsage = pgTable(
	'storage_usage',
	{
		organizationId: uuid('organization_id')
			.primaryKey()
			.references(() => organizations.id, { onDelete: 'cascade' }),
		totalBytes: bigint('total_bytes', { mode: 'number' }).notNull().default(0),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(t) => [index('idx_storage_usage_updated_at').on(t.updatedAt)],
);

export const storageDailyUsage = pgTable(
	'storage_daily_usage',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		organizationId: uuid('organization_id')
			.notNull()
			.references(() => organizations.id, { onDelete: 'cascade' }),
		date: date('date').notNull(),
		maxBytes: bigint('max_bytes', { mode: 'number' }).notNull().default(0),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		reportedAt: timestamp('reported_at', { withTimezone: true }),
	},
	(t) => [
		unique('uniq_org_date').on(t.organizationId, t.date),
		index('idx_unreported')
			.on(t.reportedAt, t.date, t.organizationId)
			.where(sql`${t.reportedAt} IS NULL`),
		index('idx_daily_usage_org_date').on(t.organizationId, t.date),
	],
);

export const storageItemStateEnum = pgEnum('storage_item_state', ['pending', 'complete']);
export type IStorageItem = typeof storageItems.$inferSelect;
export type IStorageItemInsert = typeof storageItems.$inferInsert;
export const storageItems = pgTable(
	'storage',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		organizationId: uuid('organization_id')
			.notNull()
			.references(() => organizations.id, { onDelete: 'cascade' }),
		size: integer('size').notNull(),
		state: storageItemStateEnum('state').notNull().default('pending'),
		createdAt: timestamp('created_at').notNull().defaultNow(),
		deletedAt: timestamp('deleted_at'),
	},
	(t) => [
		// Index for pending items cleanup job
		index('idx_pending_storage_items')
			.on(t.state, t.createdAt)
			.where(sql`${t.state} = 'pending'`),
		index('idx_storage_org_state').on(t.organizationId, t.state),
		index('idx_storage_organization_id').on(t.organizationId),
	],
);

export const organizationRelations = relations(organizations, ({ many, one }) => ({
	storageUsage: one(storageUsage, {
		fields: [organizations.id],
		references: [storageUsage.organizationId],
	}),
	storageDailyUsage: many(storageDailyUsage),
}));

export const storageUsageRelations = relations(storageUsage, ({ one }) => ({
	organization: one(organizations, {
		fields: [storageUsage.organizationId],
		references: [organizations.id],
	}),
}));

export const storageDailyUsageRelations = relations(storageDailyUsage, ({ one }) => ({
	organization: one(organizations, {
		fields: [storageDailyUsage.organizationId],
		references: [organizations.id],
	}),
}));
