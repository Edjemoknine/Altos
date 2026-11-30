import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const billingWebhookEvents = pgTable(
  "billing_webhook_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    // Paddle's unique event ID.
    providerEventId: text("provider_event_id").notNull(),

    eventType: text("event_type").notNull(),

    status: text("status").notNull().default("pending"),

    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),

    error: text("error"),

    occurredAt: timestamp("occurred_at", {
      withTimezone: true,
    }),

    processedAt: timestamp("processed_at", {
      withTimezone: true,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("billing_webhook_provider_event_unique").on(
      table.providerEventId,
    ),

    index("billing_webhook_status_idx").on(table.status),
  ],
);
