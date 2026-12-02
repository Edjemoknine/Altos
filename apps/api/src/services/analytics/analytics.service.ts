import { and, desc, eq, gte, lt, or, sql, count } from "drizzle-orm";

import { db } from "../../db/index.ts";
import { agents } from "../../db/schemas/agent.ts";
import { DEFAULT_PLAN } from "../../config/plans.ts";
import { usageEvents } from "../../db/schema.ts";
import { PLAN_CONFIGS } from "../../config/plans.ts";
import { getOrganizationPlan } from "../payment/plan.service.ts";
type AnalyticsPeriod = "30d" | "this_month";

type ActivityFilters = {
  agentId?: string;
  operation?: "chat" | "crawl" | "embedding" | "transcription";
  source?: "widget" | "playground" | "system";
};

type CursorPayload = {
  createdAt: string;
  id: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function getDateRange(period: AnalyticsPeriod) {
  const now = new Date();
  const end = now;

  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);

  if (period === "30d") {
    start.setTime(start.getTime() - 29 * DAY_MS);
  } else {
    start.setUTCDate(1);
  }

  return { start, end };
}

function getMonthRange() {
  const now = new Date();

  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  return { start, end: now };
}

function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
}

function decodeCursor(cursor: string): CursorPayload | null {
  try {
    const parsed = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8"),
    );

    if (
      typeof parsed.createdAt !== "string" ||
      typeof parsed.id !== "string" ||
      Number.isNaN(Date.parse(parsed.createdAt))
    ) {
      return null;
    }

    return parsed as CursorPayload;
  } catch {
    return null;
  }
}

function getActivityLabel(source: string, operation: string): string {
  if (operation === "chat") {
    return source === "widget" ? "Embedded widget" : "Playground test";
  }

  if (operation === "crawl") return "Website crawler";
  if (operation === "embedding") return "Vector embeddings";
  if (operation === "transcription") return "Audio transcription";

  return operation;
}

function getActivityDetail(source: string, operation: string): string {
  if (operation === "chat") {
    return source === "widget" ? "Website widget" : "Playground";
  }

  if (operation === "crawl") return "Knowledge sync";
  if (operation === "embedding") return "Knowledge base";
  if (operation === "transcription") return "Voice transcription";

  return source;
}

function getPercentage(consumed: number, limit: number) {
  if (limit <= 0) return 0;
  return Math.round((consumed / limit) * 10000) / 100;
}

export async function getAnalytics(input: {
  organizationId: string;
  period: AnalyticsPeriod;
  filters: ActivityFilters;
  cursor?: string;
  limit: number;
}) {
  const { organizationId, period, filters, cursor, limit } = input;
  const plan = await getOrganizationPlan(organizationId);
  const planConfig = PLAN_CONFIGS[plan];
  const range = getDateRange(period);
  const monthRange = getMonthRange();

  const periodConditions = and(
    eq(usageEvents.organizationId, organizationId),
    gte(usageEvents.createdAt, range.start),
    lt(usageEvents.createdAt, new Date(range.end.getTime() + 1)),
  );

  const monthConditions = and(
    eq(usageEvents.organizationId, organizationId),
    gte(usageEvents.createdAt, monthRange.start),
    lt(usageEvents.createdAt, new Date(monthRange.end.getTime() + 1)),
  );

  // Activity filters are intentionally separate from aggregate conditions.
  const activityConditions = [
    periodConditions,
    filters.agentId ? eq(usageEvents.agentId, filters.agentId) : undefined,
    filters.operation
      ? eq(usageEvents.operation, filters.operation)
      : undefined,
    filters.source ? eq(usageEvents.source, filters.source) : undefined,
  ].filter(Boolean);

  const decodedCursor = cursor ? decodeCursor(cursor) : null;

  if (cursor && !decodedCursor) {
    throw new Error("Invalid analytics cursor");
  }

  if (decodedCursor) {
    activityConditions.push(
      or(
        lt(usageEvents.createdAt, new Date(decodedCursor.createdAt)),
        and(
          eq(usageEvents.createdAt, new Date(decodedCursor.createdAt)),
          lt(usageEvents.id, decodedCursor.id),
        ),
      )!,
    );
  }

  const activityWhere = and(...activityConditions);

  const [
    activeAgentResult,
    agentsList,
    periodSummary,
    monthlySummary,
    operationSummary,
    costSummary,
    dailySummary,
    recentEvents,
    activityEvents,
  ] = await Promise.all([
    // Active agents.
    db
      .select({ value: count() })
      .from(agents)
      .where(
        and(
          eq(agents.organizationId, organizationId),
          eq(agents.status, "active"),
        ),
      ),

    // First three agents for the dashboard.
    db
      .select({
        id: agents.id,
        name: agents.name,
        website: agents.settings,
        status: agents.status,
      })
      .from(agents)
      .where(eq(agents.organizationId, organizationId))
      .orderBy(desc(agents.createdAt))
      .limit(3),

    // Selected period token and cost totals.
    db
      .select({
        totalTokens: sql<number>`
          coalesce(sum(${usageEvents.totalTokens}), 0)::int
        `,
        unmeasuredEvents: sql<number>`
          count(*) filter (
            where ${usageEvents.totalTokens} is null
          )::int
        `,
        totalCostMicros: sql<number | null>`
          sum(${usageEvents.costMicros})::float8
        `,
        costEvents: sql<number>`
          count(${usageEvents.costMicros})::int
        `,
        eventCount: count(),
        failedCount: sql<number>`
          count(*) filter (
            where ${usageEvents.status} = 'failed'
          )::int
        `,
      })
      .from(usageEvents)
      .where(periodConditions),

    // Current calendar month usage, independent of selected period.
    db
      .select({
        consumedTokens: sql<number>`
          coalesce(sum(${usageEvents.totalTokens}), 0)::int
        `,
        unmeasuredEvents: sql<number>`
          count(*) filter (
            where ${usageEvents.totalTokens} is null
          )::int
        `,
      })
      .from(usageEvents)
      .where(monthConditions),

    // Operation metrics.
    db
      .select({
        source: usageEvents.source,
        operation: usageEvents.operation,
        eventCount: count(),
        failedCount: sql<number>`
          count(*) filter (
            where ${usageEvents.status} = 'failed'
          )::int
        `,
        chunksProcessed: sql<number>`
          coalesce(sum(${usageEvents.chunksProcessed}), 0)::int
        `,
        pagesProcessed: sql<number>`
          coalesce(sum(${usageEvents.pagesProcessed}), 0)::int
        `,
      })
      .from(usageEvents)
      .where(periodConditions)
      .groupBy(usageEvents.source, usageEvents.operation),

    // Costs grouped by source and operation.
    db
      .select({
        source: usageEvents.source,
        operation: usageEvents.operation,
        costMicros: sql<number | null>`
          sum(${usageEvents.costMicros})::float8
        `,
        costEvents: sql<number>`
          count(${usageEvents.costMicros})::int
        `,
        eventCount: count(),
      })
      .from(usageEvents)
      .where(periodConditions)
      .groupBy(usageEvents.source, usageEvents.operation),

    // Daily token consumption.
    db
      .select({
        date: sql<string>`
          to_char(
            date_trunc('day', ${usageEvents.createdAt}),
            'YYYY-MM-DD'
          )
        `,
        tokens: sql<number>`
          coalesce(sum(${usageEvents.totalTokens}), 0)::int
        `,
      })
      .from(usageEvents)
      .where(periodConditions)
      .groupBy(sql`date_trunc('day', ${usageEvents.createdAt})`)
      .orderBy(sql`date_trunc('day', ${usageEvents.createdAt})`),

    // Latest five events, without activity filters.
    db
      .select({
        id: usageEvents.id,
        agentId: usageEvents.agentId,
        agentName: agents.name,
        source: usageEvents.source,
        operation: usageEvents.operation,
        totalTokens: usageEvents.totalTokens,
        costMicros: usageEvents.costMicros,
        status: usageEvents.status,
        measurement: usageEvents.measurement,
        createdAt: usageEvents.createdAt,
      })
      .from(usageEvents)
      .leftJoin(agents, eq(usageEvents.agentId, agents.id))
      .where(periodConditions)
      .orderBy(desc(usageEvents.createdAt), desc(usageEvents.id))
      .limit(5),

    // Paginated activity table.
    db
      .select({
        id: usageEvents.id,
        agentId: usageEvents.agentId,
        agentName: agents.name,
        source: usageEvents.source,
        operation: usageEvents.operation,
        totalTokens: usageEvents.totalTokens,
        costMicros: usageEvents.costMicros,
        status: usageEvents.status,
        measurement: usageEvents.measurement,
        createdAt: usageEvents.createdAt,
      })
      .from(usageEvents)
      .leftJoin(agents, eq(usageEvents.agentId, agents.id))
      .where(activityWhere)
      .orderBy(desc(usageEvents.createdAt), desc(usageEvents.id))
      .limit(limit + 1),
  ]);

  const periodData = periodSummary[0];
  const monthData = monthlySummary[0];

  const monthlyLimit = planConfig.monthlyTokenLimit;
  const monthlyConsumed = monthData?.consumedTokens ?? 0;

  const isUnlimited = monthlyLimit == null;

  const hasMore = activityEvents.length > limit;
  const pageItems = hasMore ? activityEvents.slice(0, limit) : activityEvents;

  const lastItem = pageItems.at(-1);

  const mapActivity = (event: (typeof activityEvents)[number]) => ({
    ...event,
    label: getActivityLabel(event.source, event.operation),
    detail: getActivityDetail(event.source, event.operation),
  });

  // Fill missing dates with zero values so the chart has continuous days.
  const tokenTimeSeries = new Map(
    dailySummary.map((item) => [item.date, item.tokens]),
  );

  const chartData: { date: string; tokens: number }[] = [];

  const day = new Date(range.start);
  day.setUTCHours(0, 0, 0, 0);

  const lastDay = new Date(range.end);
  lastDay.setUTCHours(0, 0, 0, 0);

  while (day <= lastDay) {
    const date = day.toISOString().slice(0, 10);

    chartData.push({
      date,
      tokens: tokenTimeSeries.get(date) ?? 0,
    });

    day.setTime(day.getTime() + DAY_MS);
  }

  const operationMetrics = {
    widgetChats: 0,
    failedWidgetChats: 0,
    playgroundChats: 0,
    failedPlaygroundChats: 0,
    transcriptions: 0,
    failedTranscriptions: 0,
    embeddingChunks: 0,
    failedEmbeddingEvents: 0,
    crawledPages: 0,
    failedCrawlEvents: 0,
  };

  for (const item of operationSummary) {
    if (item.operation === "chat" && item.source === "widget") {
      operationMetrics.widgetChats = item.eventCount;
      operationMetrics.failedWidgetChats = item.failedCount;
    }

    if (item.operation === "chat" && item.source === "playground") {
      operationMetrics.playgroundChats = item.eventCount;
      operationMetrics.failedPlaygroundChats = item.failedCount;
    }

    if (item.operation === "transcription") {
      operationMetrics.transcriptions = item.eventCount;
      operationMetrics.failedTranscriptions = item.failedCount;
    }

    if (item.operation === "embedding" && item.source === "system") {
      operationMetrics.embeddingChunks = item.chunksProcessed;
      operationMetrics.failedEmbeddingEvents = item.failedCount;
    }

    if (item.operation === "crawl") {
      operationMetrics.crawledPages = item.pagesProcessed;
      operationMetrics.failedCrawlEvents = item.failedCount;
    }
  }

  const costBreakdown = costSummary.map((item) => ({
    source: item.source,
    operation: item.operation,
    costMicros: item.costMicros,
    costEvents: item.costEvents,
    eventCount: item.eventCount,
  }));

  return {
    period: {
      value: period,
      start: range.start.toISOString(),
      end: range.end.toISOString(),
    },

    overview: {
      activeAgents: activeAgentResult[0]?.value ?? 0,
      totalTokens: periodData?.totalTokens ?? 0,
      unmeasuredEvents: periodData?.unmeasuredEvents ?? 0,
      totalCostMicros: periodData?.totalCostMicros ?? null,
      costEvents: periodData?.costEvents ?? 0,
      eventCount: periodData?.eventCount ?? 0,
      failedCount: periodData?.failedCount ?? 0,
    },

    monthlyUsage: {
      planName: planConfig.name,
      consumedTokens: monthlyConsumed,
      tokenLimit: monthlyLimit ?? null,
      remainingTokens: isUnlimited
        ? null
        : Math.max(monthlyLimit - monthlyConsumed, 0),
      percentageUsed: isUnlimited
        ? 0
        : getPercentage(monthlyConsumed, monthlyLimit),
      unmeasuredEvents: monthData?.unmeasuredEvents ?? 0,
      resetsAt: new Date(
        Date.UTC(
          monthRange.start.getUTCFullYear(),
          monthRange.start.getUTCMonth() + 1,
          1,
        ),
      ).toISOString(),
    },

    operations: operationMetrics,
    costBreakdown,
    tokenTimeSeries: chartData,

    agents: agentsList.map((agent) => ({
      id: agent.id,
      name: agent.name,
      website: agent.website.targetWebsiteUrl,
      status: agent.status,
    })),

    recentActivity: recentEvents.map(mapActivity),

    usageEvents: {
      items: pageItems.map(mapActivity),
      nextCursor:
        hasMore && lastItem
          ? encodeCursor({
              createdAt: lastItem.createdAt.toISOString(),
              id: lastItem.id,
            })
          : null,
    },
  };
}
