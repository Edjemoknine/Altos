export type BillingPlanKey = "starter" | "pro" | "enterprise";
export type BillingInterval = "monthly" | "yearly";

type PaddleBillingInterval = "month" | "year";

const PADDLE_INTERVALS: Record<BillingInterval, PaddleBillingInterval> = {
  monthly: "month",
  yearly: "year",
};

type BillingPlan = {
  productId: string;
  prices: Partial<Record<PaddleBillingInterval, string>>;
};

export const BILLING_PLANS: Record<BillingPlanKey, BillingPlan> = {
  starter: {
    productId: "pro_01m8p6ff3gkb41f8t6xmpk9tfb",
    prices: {
      month: "pri_01m8pr0qy37yvaxg0pa3c0676q",
      year: "pri_01m8pr34zm1txb38xttp7dt7n5",
    },
  },

  pro: {
    productId: "pro_01m8p6fwhn2jagyfj3k7rhg6t7",
    prices: {
      month: "pri_01m8pr9jevte6wwnp4c7pn72x9",
      year: "pri_01m8prap7c4wa6q5pds6eyds7w",
    },
  },

  enterprise: {
    productId: "pro_01m8p6gayqedtk5tz4ggpj4f3m",
    prices: {
      year: "pri_01m8prdj073vsweydn1d8c9jqh",
    },
  },
};

export function getPaddlePriceId(
  planKey: BillingPlanKey,
  interval: BillingInterval,
): string {
  const priceId = BILLING_PLANS[planKey].prices[PADDLE_INTERVALS[interval]];

  if (!priceId) {
    throw new Error(
      `Billing interval "${interval}" is not available for plan "${planKey}".`,
    );
  }

  return priceId;
}
export function getPlanKeyFromPriceId(
  priceId: string,
): BillingPlanKey | undefined {
  for (const [planKey, plan] of Object.entries(BILLING_PLANS)) {
    if (Object.values(plan.prices).includes(priceId)) {
      return planKey as BillingPlanKey;
    }
  }

  return undefined;
}
