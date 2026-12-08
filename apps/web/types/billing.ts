export type PlanKey = "starter" | "pro" | "enterprise";

export type BillingInterval = "monthly" | "yearly";

export type CreateCheckoutInput = {
  organizationId: string;
  planKey: PlanKey;
  interval: BillingInterval;
};

export type CreateCheckoutResponse = {
  transactionId: string;
};
export type SubscriptionStatus =
  "trialing" | "active" | "past_due" | "paused" | "canceled" | "incomplete";

export type SubscriptionResponse = {
  planKey: string;
  status: SubscriptionStatus;
  billingInterval: BillingInterval | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  trialStart: string | null;
  trialEnd: string | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: string | null;
};
