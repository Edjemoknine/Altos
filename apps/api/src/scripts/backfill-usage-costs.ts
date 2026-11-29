import { isNull, eq, and } from "drizzle-orm";
import { db } from "../db/index.ts";
import { usageEvents } from "../db/schema.ts";
import { calculateUsageCostMicros } from "../config/usage-pricing.ts";

async function backfillUsageCosts() {
  const events = await db
    .select()
    .from(usageEvents)
    .where(isNull(usageEvents.costMicros));

  let updated = 0;
  let skipped = 0;

  for (const event of events) {
    const costMicros = calculateUsageCostMicros({
      operation: event.operation,
      model: event.model,
      inputTokens: event.inputTokens,
      outputTokens: event.outputTokens,
      pagesProcessed: event.pagesProcessed,
      audioDurationSeconds: event.audioDurationSeconds,
    });

    if (costMicros == null) {
      skipped++;
      continue;
    }

    await db
      .update(usageEvents)
      .set({
        costMicros,
        pricingVersion: 1,
        measurement: "estimated",
      })
      .where(and(eq(usageEvents.id, event.id), isNull(usageEvents.costMicros)));

    updated++;
  }

  console.log({
    updated,
    skipped,
    total: events.length,
  });
}

backfillUsageCosts()
  .catch(console.error)
  .finally(() => process.exit(0));
