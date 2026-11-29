ALTER TABLE "usage_events" ADD COLUMN "provider_cost_micros" bigint;--> statement-breakpoint
ALTER TABLE "usage_events" ADD COLUMN "pricing_version" integer DEFAULT 1 NOT NULL;