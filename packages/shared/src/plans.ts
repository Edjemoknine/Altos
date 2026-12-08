export type PlanKey = "free" | "starter" | "pro" | "enterprise";

export type BillingPlanKey = Exclude<PlanKey, "free">;

export type PlanLimits = {
  maxAgents: number | null;
  maxFiles: number | null;
  allowWebsiteCrawling: boolean;
  allowTextSources: boolean;
};

export type PlanConfig = {
  name: string;
  monthlyTokenLimit: number | null;
  limits: PlanLimits;
};

export const DEFAULT_PLAN = {
  name: "Free",
  monthlyTokenLimit: 3_000,
  limits: {
    maxAgents: 1,
    maxFiles: 2,
    allowWebsiteCrawling: false,
    allowTextSources: true,
  },
} as const satisfies PlanConfig;

export const PLAN_CONFIGS: Record<PlanKey, PlanConfig> = {
  free: DEFAULT_PLAN,

  starter: {
    name: "Starter",
    monthlyTokenLimit: 50_000,
    limits: {
      maxAgents: 2,
      maxFiles: 10,
      allowWebsiteCrawling: true,
      allowTextSources: true,
    },
  },

  pro: {
    name: "Pro",
    monthlyTokenLimit: 100_000,
    limits: {
      maxAgents: 10,
      maxFiles: 50,
      allowWebsiteCrawling: true,
      allowTextSources: true,
    },
  },

  enterprise: {
    name: "Enterprise",
    monthlyTokenLimit: null,
    limits: {
      maxAgents: null,
      maxFiles: null,
      allowWebsiteCrawling: true,
      allowTextSources: true,
    },
  },
};
