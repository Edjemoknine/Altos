import { ALTOS_PRICING } from "./plans.ts";

type CalculatePriceInput = {
  provider?: string | null;
  model?: string | null;
  operation: "chat" | "embedding" | "crawl" | "transcription";

  inputTokens?: number | null;
  outputTokens?: number | null;

  pagesProcessed?: number | null;
  audioDurationSeconds?: number | null;
};

/**
 * Returns the customer-facing price in micro-USD.
 * $1 = 1,000,000 micro-USD.
 */
export function calculateUsageCostMicros({
  operation,
  model,
  inputTokens,
  outputTokens,
  pagesProcessed,
  audioDurationSeconds,
}: CalculatePriceInput): number | null {
  if (operation === "chat") {
    if (!model || inputTokens == null || outputTokens == null) {
      return null;
    }

    const pricing =
      ALTOS_PRICING.chat[model as keyof typeof ALTOS_PRICING.chat];

    if (!pricing) return null;

    return Math.round(
      inputTokens * pricing.inputPerMillionTokens +
        outputTokens * pricing.outputPerMillionTokens,
    );
  }

  if (operation === "embedding") {
    if (!model || inputTokens == null) return null;

    const pricing =
      ALTOS_PRICING.embedding[model as keyof typeof ALTOS_PRICING.embedding];

    if (!pricing) return null;

    return Math.round(inputTokens * pricing.inputPerMillionTokens);
  }

  if (operation === "crawl") {
    if (pagesProcessed == null) return null;

    return Math.round(
      pagesProcessed * ALTOS_PRICING.crawl.pricePerPage * 1_000_000,
    );
  }

  if (operation === "transcription") {
    if (audioDurationSeconds == null) return null;

    return Math.round(
      (audioDurationSeconds / 60) *
        ALTOS_PRICING.transcription.pricePerMinute *
        1_000_000,
    );
  }

  return null;
}
