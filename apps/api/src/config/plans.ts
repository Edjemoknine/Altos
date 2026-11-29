// config/plans.ts

export const DEFAULT_PLAN = {
  name: "Free",
  monthlyTokenLimit: 100_000,
} as const;

export const ALTOS_PRICING = {
  chat: {
    "gpt-4.1-mini": {
      inputPerMillionTokens: 0.004,
      outputPerMillionTokens: 0.016,
    },
  },

  embedding: {
    "text-embedding-3-small": {
      inputPerMillionTokens: 0.04,
    },
  },

  crawl: {
    pricePerPage: 0.002,
  },

  transcription: {
    pricePerMinute: 0.02,
  },
} as const;

/**
 * Returns cost in micro-USD.
 * 1 USD = 1,000,000 micro-USD.
 *
 * Pricing values are USD per 1 million tokens.
 */
