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
