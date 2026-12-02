import { Hono } from "hono";

import { paddle } from "../lib/paddle.ts";
import { eq } from "drizzle-orm";

import { db } from "../db/index.ts";
import { subscriptions } from "../db/schema.ts";
import { getPlanKeyFromPriceId } from "../config/billing.ts";
export const paddleWebhookRoute = new Hono();
type PaddleSubscriptionPayload = {
  id: string;
  status: string;
  customerId: string;
  customData?: {
    organizationId?: string;
    planKey?: string;
    billingInterval?: string;
    initiatedBy?: string;
  } | null;
  items: Array<{
    price: {
      id: string;
    };
  }>;
  currentBillingPeriod?: {
    startsAt: string;
    endsAt: string;
  } | null;
  scheduledChange?: {
    action: string;
    effectiveAt: string;
  } | null;
  canceledAt?: string | null;
};

function isSubscriptionStatus(
  status: string,
): status is "trialing" | "active" | "past_due" | "paused" | "canceled" {
  return ["trialing", "active", "past_due", "paused", "canceled"].includes(
    status,
  );
}
async function syncPaddleSubscription(data: PaddleSubscriptionPayload) {
  const organizationId = data.customData?.organizationId;

  if (!organizationId) {
    throw new Error(
      "Missing organizationId in Paddle subscription customData.",
    );
  }

  const priceId = data.items[0]?.price.id;

  if (!priceId) {
    throw new Error("Paddle subscription has no price.");
  }

  const planKey = getPlanKeyFromPriceId(priceId);

  if (!planKey) {
    throw new Error(`Unknown Paddle price ID: ${priceId}`);
  }

  if (!isSubscriptionStatus(data.status)) {
    throw new Error(`Unsupported Paddle subscription status: ${data.status}`);
  }

  const currentPeriodStart = data.currentBillingPeriod?.startsAt
    ? new Date(data.currentBillingPeriod.startsAt)
    : null;

  const currentPeriodEnd = data.currentBillingPeriod?.endsAt
    ? new Date(data.currentBillingPeriod.endsAt)
    : null;

  const canceledAt = data.canceledAt ? new Date(data.canceledAt) : null;

  const cancelAtPeriodEnd = data.scheduledChange?.action === "cancel";

  await db
    .insert(subscriptions)
    .values({
      organizationId,
      provider: "paddle",
      providerCustomerId: data.customerId,
      providerSubscriptionId: data.id,
      planKey,
      status: data.status,
      currentPeriodStart,
      currentPeriodEnd,
      cancelAtPeriodEnd,
      canceledAt,
      metadata: data.customData ?? {},
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: subscriptions.organizationId,
      set: {
        provider: "paddle",
        providerCustomerId: data.customerId,
        providerSubscriptionId: data.id,
        planKey,
        status: data.status,
        currentPeriodStart,
        currentPeriodEnd,
        cancelAtPeriodEnd,
        canceledAt,
        metadata: data.customData ?? {},
        updatedAt: new Date(),
      },
    });

  console.log("Subscription synchronized:", {
    organizationId,
    planKey,
    status: data.status,
  });
}

paddleWebhookRoute.post("/", async (c) => {
  const signature = c.req.header("Paddle-Signature");
  const secret = process.env.PADDLE_WEBHOOK_SECRET;

  if (!signature || !secret) {
    return c.json(
      {
        success: false,
        message: "Missing webhook configuration.",
      },
      400,
    );
  }

  const rawBody = await c.req.text();

  let event;

  try {
    event = await paddle.webhooks.unmarshal(rawBody, secret, signature);
  } catch (error) {
    console.error("Paddle webhook verification failed:", error);

    return c.json(
      {
        success: false,
        message: "Invalid webhook signature.",
      },
      400,
    );
  }

  try {
    switch (event.eventType) {
      case "subscription.created":
      case "subscription.updated": {
        await syncPaddleSubscription(
          event.data as unknown as PaddleSubscriptionPayload,
        );
        break;
      }

      default:
        console.log("Ignoring Paddle event:", event.eventType);
    }

    return c.json({ success: true });
  } catch (error) {
    console.error("Failed to process Paddle webhook:", error);

    // Return 500 so Paddle can retry the notification.
    return c.json(
      {
        success: false,
        message: "Failed to process subscription event.",
      },
      500,
    );
  }
});
