import axios from "axios";
import { useInfiniteQuery } from "@tanstack/react-query";
import { api, API_URL } from "../api";

export type AnalyticsPeriod = "30d" | "this_month";
export type AnalyticsOperation =
  "chat" | "crawl" | "embedding" | "transcription";
export type AnalyticsSource = "widget" | "playground" | "system";

export type AnalyticsFilters = {
  agentId?: string;
  operation?: AnalyticsOperation;
  source?: AnalyticsSource;
};

export type AnalyticsActivity = {
  id: string;
  agentId: string | null;
  agentName: string | null;
  source: AnalyticsSource;
  operation: AnalyticsOperation;
  totalTokens: number | null;
  costMicros: number | null;
  status: "success" | "failed";
  measurement: "measured" | "estimated" | "unavailable";
  createdAt: string;
  label: string;
  detail: string;
};

export type AnalyticsResponse = {
  period: {
    value: AnalyticsPeriod;
    start: string;
    end: string;
  };
  overview: {
    activeAgents: number;
    totalTokens: number;
    unmeasuredEvents: number;
    totalCostMicros: number | null;
    costEvents: number;
    eventCount: number;
    failedCount: number;
  };
  monthlyUsage: {
    planName: string;
    consumedTokens: number;
    tokenLimit: number | null;
    remainingTokens: number | null;
    percentageUsed: number;
    unmeasuredEvents: number;
    resetsAt: string;
  };
  operations: {
    widgetChats: number;
    failedWidgetChats: number;
    playgroundChats: number;
    failedPlaygroundChats: number;
    transcriptions: number;
    failedTranscriptions: number;
    embeddingChunks: number;
    failedEmbeddingEvents: number;
    crawledPages: number;
    failedCrawlEvents: number;
  };
  costBreakdown: {
    source: AnalyticsSource;
    operation: AnalyticsOperation;
    costMicros: number | null;
    costEvents: number;
    eventCount: number;
  }[];
  tokenTimeSeries: {
    date: string;
    tokens: number;
  }[];
  agents: {
    id: string;
    name: string;
    website: string | null;
    status: "active" | "inactive";
  }[];
  recentActivity: AnalyticsActivity[];
  usageEvents: {
    items: AnalyticsActivity[];
    nextCursor: string | null;
  };
};

type AnalyticsApiResponse = {
  success: boolean;
  message?: string;
  data?: AnalyticsResponse;
};

export type AnalyticsQuery = AnalyticsFilters & {
  organizationId: string | undefined;
  period: AnalyticsPeriod;
  limit?: number;
};

export const analyticsQueryKeys = {
  all: ["analytics"] as const,
  list: ({
    organizationId,
    period,
    agentId,
    operation,
    source,
    limit,
  }: AnalyticsQuery) =>
    [
      ...analyticsQueryKeys.all,
      organizationId,
      period,
      agentId ?? null,
      operation ?? null,
      source ?? null,
      limit ?? 20,
    ] as const,
};

function requireApiUrl() {
  if (!API_URL) {
    throw new Error("API URL is not configured.");
  }
}

function getErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError<AnalyticsApiResponse>(error)) {
    return error.response?.data.message ?? error.message ?? fallback;
  }

  return error instanceof Error ? error.message : fallback;
}

export async function getAnalytics(
  query: Omit<AnalyticsQuery, "organizationId"> & {
    organizationId: string;
    cursor?: string;
  },
): Promise<AnalyticsResponse> {
  requireApiUrl();

  try {
    const { organizationId, ...params } = query;
    const response = await api.get<AnalyticsApiResponse>(
      `/api/organizations/${encodeURIComponent(organizationId)}/analytics`,
      { params },
    );
    const result = response.data;

    if (!result.success || !result.data) {
      throw new Error(result.message ?? "Unable to load analytics.");
    }

    return result.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Unable to load analytics."));
  }
}

export function useAnalytics(query: AnalyticsQuery) {
  const { organizationId, period, agentId, operation, source, limit } = query;

  return useInfiniteQuery({
    queryKey: analyticsQueryKeys.list(query),
    queryFn: ({ pageParam }) => {
      if (!organizationId) {
        throw new Error("Select an organization to load analytics.");
      }

      return getAnalytics({
        organizationId,
        period,
        agentId,
        operation,
        source,
        limit,
        cursor: pageParam ?? undefined,
      });
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.usageEvents.nextCursor ?? undefined,
    enabled: Boolean(organizationId),
    staleTime: 30_000,
  });
}
