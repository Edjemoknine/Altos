import { and, eq, gte, lt, sql } from "drizzle-orm";
import { usageEvents } from "../../db/schema.ts";
import {
  isPlanKey,
  PLAN_CONFIGS,
  type PlanKey,
  type PlanLimits,
} from "../../config/plans.ts";
import { db } from "../../db/index.ts";
import { subscriptions } from "../../db/schema.ts";

export async function getOrganizationPlan(
  organizationId: string,
): Promise<PlanKey> {
  const [subscription] = await db
    .select({
      planKey: subscriptions.planKey,
      status: subscriptions.status,
    })
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, organizationId))
    .limit(1);

  if (!subscription) {
    return "free";
  }

  const eligibleStatuses = ["active", "trialing", "past_due"];

  if (!eligibleStatuses.includes(subscription.status)) {
    return "free";
  }

  if (!isPlanKey(subscription.planKey)) {
    return "free";
  }

  return subscription.planKey;
}

export async function getOrganizationPlanLimits(
  organizationId: string,
): Promise<PlanLimits> {
  const plan = await getOrganizationPlan(organizationId);

  return PLAN_CONFIGS[plan].limits;
}

export class PlanLimitError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "PlanLimitError";
  }
}

export async function assertFeatureAvailable(
  organizationId: string,
  feature: "websiteCrawling" | "textSources",
): Promise<void> {
  const limits = await getOrganizationPlanLimits(organizationId);

  const isAllowed =
    feature === "websiteCrawling"
      ? limits.allowWebsiteCrawling
      : limits.allowTextSources;

  if (!isAllowed) {
    throw new PlanLimitError(
      "FEATURE_NOT_AVAILABLE",
      "This feature is not available on your organization's current plan.",
    );
  }
}

export async function assertResourceLimit(
  organizationId: string,
  resource: "agents" | "files",
  currentCount: number,
): Promise<void> {
  const limits = await getOrganizationPlanLimits(organizationId);

  const limit = resource === "agents" ? limits.maxAgents : limits.maxFiles;

  if (limit === null) {
    return;
  }

  if (currentCount >= limit) {
    throw new PlanLimitError(
      "PLAN_LIMIT_REACHED",
      `Your plan allows a maximum of ${limit} ${resource}.`,
    );
  }
}
export async function assertMonthlyTokenLimit(
  organizationId: string,
): Promise<void> {
  const plan = await getOrganizationPlan(organizationId);
  const monthlyTokenLimit = PLAN_CONFIGS[plan].monthlyTokenLimit;

  // Plans without a configured token limit are unlimited.
  if (monthlyTokenLimit == null) return;

  const now = new Date();

  // Start of the current UTC calendar month.
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );

  // Start of the next UTC calendar month.
  const nextMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
  );

  const [usage] = await db
    .select({
      consumedTokens: sql<number>`
        coalesce(sum(${usageEvents.totalTokens}), 0)::float8
      `,
    })
    .from(usageEvents)
    .where(
      and(
        eq(usageEvents.organizationId, organizationId),
        gte(usageEvents.createdAt, monthStart),
        lt(usageEvents.createdAt, nextMonthStart),
      ),
    );

  const consumedTokens = usage?.consumedTokens ?? 0;

  if (consumedTokens >= monthlyTokenLimit) {
    throw new PlanLimitError(
      "MONTHLY_TOKEN_LIMIT_REACHED",
      `Your monthly token limit of ${monthlyTokenLimit.toLocaleString()} tokens has been reached.`,
    );
  }
}
