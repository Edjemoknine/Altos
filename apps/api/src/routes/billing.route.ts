import { Hono } from "hono";

import {
  getPaddlePriceId,
  type BillingInterval,
  type BillingPlanKey,
} from "../config/billing.ts";

import { paddle } from "../lib/paddle.ts";
import { requireAuth } from "../middlewares/auth.middleware.ts";
import {
  requireOrganizationRole,
  type OrganizationEnv,
} from "../middlewares/organization.middleware.ts";

export const billingRoute = new Hono<OrganizationEnv>();

function isBillingPlanKey(value: unknown): value is BillingPlanKey {
  return value === "starter" || value === "pro" || value === "enterprise";
}

function isBillingInterval(value: unknown): value is BillingInterval {
  return value === "monthly" || value === "yearly";
}

billingRoute.post(
  "/:organizationId/checkout",
  requireAuth,
  requireOrganizationRole(["owner"]),
  async (c) => {
    const body = await c.req.json().catch(() => null);

    if (
      !body ||
      typeof body !== "object" ||
      !("planKey" in body) ||
      !("interval" in body)
    ) {
      return c.json(
        {
          success: false,
          message: "Invalid checkout request.",
        },
        400,
      );
    }

    const planKey = body.planKey;
    const interval = body.interval;

    if (!isBillingPlanKey(planKey) || !isBillingInterval(interval)) {
      return c.json(
        {
          success: false,
          message: "Invalid plan or billing interval.",
        },
        400,
      );
    }

    let priceId: string;

    try {
      priceId = getPaddlePriceId(planKey, interval);
    } catch {
      return c.json(
        {
          success: false,
          message:
            "This billing interval is not available for the selected plan.",
        },
        400,
      );
    }

    const organizationId = c.req.param("organizationId");
    const user = c.get("user");

    try {
      const transaction = await paddle.transactions.create({
        items: [
          {
            priceId,
            quantity: 1,
          },
        ],
        customData: {
          organizationId,
          planKey,
          billingInterval: interval,
          initiatedBy: user.id,
        },
      });

      return c.json({
        success: true,
        data: {
          transactionId: transaction.id,
        },
      });
    } catch (error) {
      console.error("Failed to create Paddle checkout transaction:", error);

      return c.json(
        {
          success: false,
          message: "Unable to create checkout. Please try again.",
        },
        502,
      );
    }
  },
);
