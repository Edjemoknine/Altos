"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/table";
import { Progress } from "@repo/ui/components/progress";
import {
  AudioLines,
  CalendarDays,
  Coins,
  Database,
  Download,
  MessageSquareText,
  Sparkles,
} from "lucide-react";
import { authClient } from "@/auth/auth-client";
import { useAgents } from "@/services/agent/agent.service";
import {
  getAnalytics,
  useAnalytics,
  type AnalyticsOperation,
  type AnalyticsPeriod,
  type AnalyticsSource,
} from "@/services/analytics/analytics.service";
import {
  MetricCard,
  PageHeading,
  Panel,
  PanelHeading,
  SecondaryButton,
  SkeletonBlock,
  UsagePageSkeleton,
} from "../../_components/dashboard-ui";

const TokenUsageChart = dynamic(
  () =>
    import("../../_components/token-usage-chart").then(
      (module) => module.TokenUsageChart,
    ),
  {
    ssr: false,
    loading: () => <SkeletonBlock className="h-[220px] w-full rounded-xl" />,
  },
);

const operationOptions: { value: AnalyticsOperation; label: string }[] = [
  { value: "chat", label: "Chat" },
  { value: "crawl", label: "Crawl" },
  { value: "embedding", label: "Embedding" },
  { value: "transcription", label: "Transcription" },
];

const sourceOptions: { value: AnalyticsSource; label: string }[] = [
  { value: "widget", label: "Widget" },
  { value: "playground", label: "Playground" },
  { value: "system", label: "System" },
];

function formatNumber(value: number) {
  return new Intl.NumberFormat().format(value);
}

function formatCost(costMicros: number | null) {
  if (costMicros === null) return "Unavailable";

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 6,
  }).format(costMicros / 1_000_000);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function getCostLabel(source: AnalyticsSource, operation: AnalyticsOperation) {
  if (operation === "chat") {
    return source === "widget" ? "Embedded widget" : "Playground chat";
  }
  if (operation === "crawl") return "Website crawler";
  if (operation === "embedding") return "Vector embeddings";
  return "Audio transcription";
}

function csvCell(value: string | number | null) {
  const text = value === null ? "" : String(value);
  const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

export default function UsagePage() {
  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");
  const [agentId, setAgentId] = useState<string>();
  const [operation, setOperation] = useState<AnalyticsOperation>();
  const [source, setSource] = useState<AnalyticsSource>();
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  const { data: activeOrganization, isPending: isOrganizationPending } =
    authClient.useActiveOrganization();
  const organizationId = activeOrganization?.id;
  const agentsQuery = useAgents(organizationId);
  const analyticsQuery = useAnalytics({
    organizationId,
    period,
    agentId,
    operation,
    source,
    limit: 20,
  });
  const analytics = analyticsQuery.data?.pages[0];
  const activity =
    analyticsQuery.data?.pages.flatMap((page) => page.usageEvents.items) ?? [];

  async function exportCsv() {
    if (!organizationId) return;

    setIsExporting(true);
    setExportError("");

    try {
      const rows = [];
      let cursor: string | undefined;

      do {
        const page = await getAnalytics({
          organizationId,
          period,
          agentId,
          operation,
          source,
          limit: 100,
          cursor,
        });
        rows.push(...page.usageEvents.items);
        cursor = page.usageEvents.nextCursor ?? undefined;
      } while (cursor);

      const csv = [
        [
          "Date",
          "Event",
          "Agent",
          "Source",
          "Operation",
          "Tokens",
          "Cost (USD)",
          "Status",
        ],
        ...rows.map((row) => [
          row.createdAt,
          row.label,
          row.agentName,
          row.source,
          row.operation,
          row.totalTokens,
          row.costMicros === null ? null : row.costMicros / 1_000_000,
          row.status,
        ]),
      ]
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n");
      const url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `usage-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : "Unable to export usage data.",
      );
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="Workspace analytics"
        title="Usage & analytics"
        description="Track token consumption and understand how customers interact with your agents."
      />

      {isOrganizationPending ? (
        <UsagePageSkeleton />
      ) : !organizationId ? (
        <Panel className="p-6 text-sm text-[#879087]">
          Select an organization to view its usage.
        </Panel>
      ) : analyticsQuery.isPending ? (
        <UsagePageSkeleton />
      ) : analyticsQuery.isError ? (
        <Panel className="flex flex-col items-start gap-3 p-6">
          <p className="text-sm font-semibold text-[#344137]">
            Unable to load usage analytics
          </p>
          <p className="text-xs text-[#879087]">
            {analyticsQuery.error.message}
          </p>
          <Button
            className="rounded-xl border-[#e3e8df] bg-white px-3.5 text-xs font-semibold text-[#455047]"
            onClick={() => void analyticsQuery.refetch()}
            type="button"
            variant="outline"
          >
            Try again
          </Button>
        </Panel>
      ) : analytics ? (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#849084]">
              Showing analytics for{" "}
              <span className="font-semibold text-[#465348]">
                {activeOrganization?.name}
              </span>
            </p>
            <div className="flex items-center gap-2">
              <CalendarDays
                aria-hidden="true"
                className="size-4 text-[#71806f]"
              />
              <label className="sr-only" htmlFor="analytics-period">
                Analytics period
              </label>
              <select
                className="h-9 rounded-xl border border-[#e3e8df] bg-white px-3 text-xs font-semibold text-[#455047] outline-none focus:border-[#90ac68]"
                id="analytics-period"
                onChange={(event) =>
                  setPeriod(
                    event.currentTarget.value === "this_month"
                      ? "this_month"
                      : "30d",
                  )
                }
                value={period}
              >
                <option value="30d">Last 30 days</option>
                <option value="this_month">This month</option>
              </select>
            </div>
          </div>

          <Panel className="mb-5 overflow-hidden">
            <div className="flex flex-col justify-between gap-4 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
              <div>
                <p className="text-xs font-semibold text-[#4a584c]">
                  {analytics.monthlyUsage.planName} plan token usage
                </p>
                <div className="mt-2 flex flex-wrap items-baseline gap-2">
                  <span className="text-[26px] font-semibold tracking-tight text-[#202c23]">
                    {formatNumber(analytics.monthlyUsage.consumedTokens)}
                  </span>
                  <span className="text-xs text-[#879087]">
                    / {formatNumber(analytics.monthlyUsage.tokenLimit)} tokens
                    this month
                  </span>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <Badge className="h-auto rounded-full border-0 bg-[#f1f5ed] px-2.5 py-1 text-[10px] font-semibold text-[#63804b]">
                  {analytics.monthlyUsage.percentageUsed}% used
                </Badge>
                <p className="mt-2 text-[11px] text-[#939c92]">
                  {formatNumber(analytics.monthlyUsage.remainingTokens)} tokens
                  remaining
                </p>
              </div>
            </div>
            <div className="px-5 pb-5 sm:px-6">
              <Progress
                aria-label={`${analytics.monthlyUsage.percentageUsed}% of monthly token allowance used`}
                className="h-2.5 bg-[#edf0e9] [&>[data-slot=progress-indicator]]:rounded-full [&>[data-slot=progress-indicator]]:bg-gradient-to-r [&>[data-slot=progress-indicator]]:from-[#a8d45d] [&>[data-slot=progress-indicator]]:to-[#bfdf77]"
                value={Math.min(analytics.monthlyUsage.percentageUsed, 100)}
              />
              <div className="mt-3 flex items-center justify-between text-[10px] text-[#a0a89e]">
                <span>
                  Resets {formatShortDate(analytics.monthlyUsage.resetsAt)}
                </span>
                <span>
                  {formatNumber(analytics.monthlyUsage.tokenLimit)} token limit
                </span>
              </div>
            </div>
          </Panel>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              icon={MessageSquareText}
              label="Embedded widget calls"
              note={`${formatNumber(analytics.operations.failedWidgetChats)} failed`}
              value={formatNumber(analytics.operations.widgetChats)}
            />
            <MetricCard
              icon={Sparkles}
              label="Playground tests"
              note={`${formatNumber(analytics.operations.failedPlaygroundChats)} failed`}
              value={formatNumber(analytics.operations.playgroundChats)}
            />
            <MetricCard
              icon={AudioLines}
              label="Audio transcriptions"
              note={`${formatNumber(analytics.operations.failedTranscriptions)} failed`}
              value={formatNumber(analytics.operations.transcriptions)}
            />
            <MetricCard
              icon={Database}
              label="Vector embeddings"
              note={`${formatNumber(analytics.operations.failedEmbeddingEvents)} failed events`}
              value={formatNumber(analytics.operations.embeddingChunks)}
            />
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.75fr)]">
            <Panel className="overflow-hidden">
              <PanelHeading
                title="Token consumption"
                description={`Daily usage for ${period === "30d" ? "the last 30 days" : "this month"}.`}
                trailing={
                  <span className="inline-flex items-center gap-1.5 text-[10px] text-[#8c968b]">
                    <span className="size-2 rounded-sm bg-[#a8d45d]" />
                    Tokens
                  </span>
                }
              />
              <div className="px-5 pb-5 pt-4 sm:px-6">
                <TokenUsageChart data={analytics.tokenTimeSeries} />
              </div>
            </Panel>

            <Panel className="overflow-hidden">
              <PanelHeading
                title="Cost breakdown"
                description="Estimated spend by event type for this period."
              />
              <div className="space-y-5 p-5 sm:p-6">
                {analytics.costBreakdown.length > 0 ? (
                  analytics.costBreakdown.map((item) => {
                    const knownCost = item.costMicros ?? 0;
                    const knownTotal = analytics.costBreakdown.reduce(
                      (total, cost) => total + (cost.costMicros ?? 0),
                      0,
                    );
                    const share =
                      item.costMicros === null || knownTotal === 0
                        ? 0
                        : (knownCost / knownTotal) * 100;
                    return (
                      <div key={`${item.source}-${item.operation}`}>
                        <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                          <span className="text-[#69756a]">
                            {getCostLabel(item.source, item.operation)}
                          </span>
                          <span className="font-semibold tabular-nums text-[#39473b]">
                            {formatCost(item.costMicros)}
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-[#f0f2ed]">
                          <div
                            className="h-full rounded-full bg-[#a8d45d]"
                            style={{ width: `${share}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-[#879087]">
                    No usage events in this period.
                  </p>
                )}
                <div className="flex items-center justify-between border-t border-[#eff1ec] pt-4 text-xs">
                  <span className="text-[#69756a]">Total estimated cost</span>
                  <span className="font-semibold text-[#26332a]">
                    {formatCost(analytics.overview.totalCostMicros)}
                  </span>
                </div>
                {analytics.overview.costEvents === 0 && (
                  <p className="text-[11px] text-[#929b90]">
                    Cost data is not available for these events yet.
                  </p>
                )}
              </div>
            </Panel>
          </div>

          <Panel className="mt-5 overflow-hidden">
            <PanelHeading
              title="Usage activity"
              description="Filter and review detailed usage events."
              trailing={
                <SecondaryButton
                  disabled={isExporting}
                  onClick={() => void exportCsv()}
                  type="button"
                >
                  <Download aria-hidden="true" className="size-3.5" />
                  {isExporting ? "Exporting..." : "Export CSV"}
                </SecondaryButton>
              }
            />
            <div className="flex flex-wrap gap-3 border-b border-[#eff1ec] px-5 py-4 sm:px-6">
              <label className="sr-only" htmlFor="analytics-agent">
                Filter by agent
              </label>
              <select
                className="h-9 min-w-40 rounded-xl border border-[#e2e7de] bg-white px-3 text-xs text-[#455047] outline-none focus:border-[#90ac68]"
                id="analytics-agent"
                onChange={(event) =>
                  setAgentId(event.currentTarget.value || undefined)
                }
                value={agentId ?? ""}
              >
                <option value="">All agents</option>
                {(agentsQuery.data ?? []).map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="analytics-operation">
                Filter by operation
              </label>
              <select
                className="h-9 min-w-36 rounded-xl border border-[#e2e7de] bg-white px-3 text-xs text-[#455047] outline-none focus:border-[#90ac68]"
                id="analytics-operation"
                onChange={(event) =>
                  setOperation(
                    operationOptions.find(
                      (option) => option.value === event.currentTarget.value,
                    )?.value,
                  )
                }
                value={operation ?? ""}
              >
                <option value="">All operations</option>
                {operationOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="analytics-source">
                Filter by source
              </label>
              <select
                className="h-9 min-w-32 rounded-xl border border-[#e2e7de] bg-white px-3 text-xs text-[#455047] outline-none focus:border-[#90ac68]"
                id="analytics-source"
                onChange={(event) =>
                  setSource(
                    sourceOptions.find(
                      (option) => option.value === event.currentTarget.value,
                    )?.value,
                  )
                }
                value={source ?? ""}
              >
                <option value="">All sources</option>
                {sourceOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            {agentsQuery.isError && (
              <p className="px-6 pt-3 text-xs text-[#a75d4d]">
                Unable to load agents for filtering: {agentsQuery.error.message}
              </p>
            )}
            {exportError && (
              <p className="px-6 pt-3 text-xs text-[#a75d4d]">{exportError}</p>
            )}
            {analyticsQuery.isFetching && !analyticsQuery.isPending && (
              <p className="px-6 pt-3 text-xs text-[#879087]">
                Updating activity...
              </p>
            )}
            <div className="overflow-x-auto">
              <Table className="min-w-[700px] text-left">
                <TableHeader>
                  <TableRow className="border-0 bg-[#fbfcfa] text-[10px] font-semibold uppercase tracking-[0.08em] text-[#98a096] hover:bg-[#fbfcfa]">
                    <TableHead className="px-6 py-3">Date</TableHead>
                    <TableHead className="px-4 py-3">Event</TableHead>
                    <TableHead className="px-4 py-3">Agent</TableHead>
                    <TableHead className="px-4 py-3">Source</TableHead>
                    <TableHead className="px-4 py-3 text-right">
                      Tokens
                    </TableHead>
                    <TableHead className="px-6 py-3 text-right">
                      Est. cost
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-[#f0f2ed]">
                  {activity.map((row) => (
                    <TableRow
                      className="border-[#f0f2ed] text-xs hover:bg-[#fbfcfa]"
                      key={row.id}
                    >
                      <TableCell className="whitespace-nowrap px-6 py-3.5 text-[#879087]">
                        {formatDate(row.createdAt)}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 font-medium text-[#465348]">
                        <span>{row.label}</span>
                        <span className="mt-1 block text-[10px] font-normal text-[#99a198]">
                          {row.detail}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-[#7c877d]">
                        {row.agentName ?? "Deleted agent"}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 capitalize text-[#7c877d]">
                        {row.source}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-right tabular-nums text-[#536052]">
                        {row.totalTokens === null
                          ? "Not measured"
                          : formatNumber(row.totalTokens)}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-right font-medium tabular-nums text-[#465348]">
                        {formatCost(row.costMicros)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {analyticsQuery.isFetchingNextPage &&
                    Array.from({ length: 3 }, (_, index) => (
                      <TableRow
                        className="border-[#f0f2ed]"
                        key={`activity-skeleton-${index}`}
                      >
                        <TableCell className="px-6 py-3.5">
                          <SkeletonBlock className="h-3 w-24" />
                        </TableCell>
                        <TableCell className="px-4 py-3.5">
                          <SkeletonBlock className="h-3 w-32" />
                          <SkeletonBlock className="mt-2 h-2.5 w-24" />
                        </TableCell>
                        <TableCell className="px-4 py-3.5">
                          <SkeletonBlock className="h-3 w-28" />
                        </TableCell>
                        <TableCell className="px-4 py-3.5">
                          <SkeletonBlock className="ml-auto h-3 w-16" />
                        </TableCell>
                        <TableCell className="px-4 py-3.5">
                          <SkeletonBlock className="ml-auto h-3 w-12" />
                        </TableCell>
                        <TableCell className="px-6 py-3.5">
                          <SkeletonBlock className="ml-auto h-3 w-16" />
                        </TableCell>
                      </TableRow>
                    ))}
                  {activity.length === 0 && (
                    <TableRow>
                      <TableCell
                        className="px-6 py-10 text-center text-xs text-[#879087]"
                        colSpan={6}
                      >
                        No usage events match these filters.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eff1ec] px-5 py-4 sm:px-6">
              <span className="text-[11px] text-[#96a096]">
                Showing {formatNumber(activity.length)} activity events
              </span>
              {analyticsQuery.hasNextPage && (
                <SecondaryButton
                  disabled={analyticsQuery.isFetchingNextPage}
                  onClick={() => void analyticsQuery.fetchNextPage()}
                  type="button"
                >
                  {analyticsQuery.isFetchingNextPage
                    ? "Loading..."
                    : "Load more"}
                </SecondaryButton>
              )}
            </div>
          </Panel>
          <p className="mt-3 flex items-center gap-1.5 text-[10px] text-[#a0a89e]">
            <Coins aria-hidden="true" className="size-3.5" /> Costs are
            estimates and may differ from your final invoice.
          </p>
        </>
      ) : null}
    </>
  );
}
