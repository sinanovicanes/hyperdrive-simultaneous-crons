CREATE TYPE "public"."storage_item_state" AS ENUM('pending', 'complete');--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "storage_daily_usage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"date" date NOT NULL,
	"max_bytes" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reported_at" timestamp with time zone,
	CONSTRAINT "uniq_org_date" UNIQUE("organization_id","date")
);
--> statement-breakpoint
CREATE TABLE "storage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"size" integer NOT NULL,
	"state" "storage_item_state" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "storage_usage" (
	"organization_id" uuid PRIMARY KEY NOT NULL,
	"total_bytes" bigint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "storage_daily_usage" ADD CONSTRAINT "storage_daily_usage_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage" ADD CONSTRAINT "storage_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_usage" ADD CONSTRAINT "storage_usage_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_unreported" ON "storage_daily_usage" USING btree ("reported_at","date","organization_id") WHERE "storage_daily_usage"."reported_at" IS NULL;--> statement-breakpoint
CREATE INDEX "idx_daily_usage_org_date" ON "storage_daily_usage" USING btree ("organization_id","date");--> statement-breakpoint
CREATE INDEX "idx_pending_storage_items" ON "storage" USING btree ("state","created_at") WHERE "storage"."state" = 'pending';--> statement-breakpoint
CREATE INDEX "idx_storage_org_state" ON "storage" USING btree ("organization_id","state");--> statement-breakpoint
CREATE INDEX "idx_storage_organization_id" ON "storage" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_storage_usage_updated_at" ON "storage_usage" USING btree ("updated_at");