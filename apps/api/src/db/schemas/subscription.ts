import {
  boolean,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { organization } from "./organization.ts";

export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "trialing",
  "active",
  "past_due",
  "paused",
  "canceled",
  "incomplete",
]);

export const billingProviderEnum = pgEnum("billing_provider", ["paddle"]);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    // One subscription belongs to one organization.
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, {
        onDelete: "cascade",
      }),

    provider: billingProviderEnum("provider").notNull().default("paddle"),

    // Paddle identifiers
    providerCustomerId: text("provider_customer_id"),
    providerSubscriptionId: text("provider_subscription_id"),

    // Our internal plan identifier.
    // Examples: beginner, pro, enterprise.
    planKey: text("plan_key").notNull(),

    status: subscriptionStatusEnum("status").notNull().default("incomplete"),

    // Current subscription billing period.
    currentPeriodStart: timestamp("current_period_start", {
      withTimezone: true,
    }),

    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),

    // Trial information
    trialStart: timestamp("trial_start", {
      withTimezone: true,
    }),

    trialEnd: timestamp("trial_end", {
      withTimezone: true,
    }),

    // Cancellation information
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),

    canceledAt: timestamp("canceled_at", {
      withTimezone: true,
    }),

    // Provider-specific data if needed later.
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("subscriptions_organization_unique").on(table.organizationId),

    uniqueIndex("subscriptions_provider_subscription_unique").on(
      table.providerSubscriptionId,
    ),

    index("subscriptions_status_idx").on(table.status),
  ],
);
