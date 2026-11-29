"use client";

import Link from "next/link";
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
import {
  Activity,
  ArrowRight,
  Bot,
  Coins,
  Database,
  MessageSquareText,
  Plus,
  Sparkles,
  Volume2,
} from "lucide-react";
import {
  MetricCard,
  PageHeading,
  Panel,
  PanelHeading,
} from "../_components/dashboard-ui";
import { authClient } from "@/auth/auth-client";
import { useAnalytics } from "@/services/analytics/analytics.service";

function formatNumber(value: number) {
  return new Intl.NumberFormat().format(value);
}

function formatCost(costMicros: number | null) {
  if (costMicros === null) return "Unavailable";

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(costMicros / 1_000_000);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

const activityModeStyles = {
  chat: { icon: MessageSquareText, color: "text-[#607b4b] bg-[#eef4e8]" },
  crawl: { icon: Activity, color: "text-[#b17a47] bg-[#fbf2e9]" },
  embedding: { icon: Database, color: "text-[#56818a] bg-[#edf5f5]" },
  transcription: { icon: Volume2, color: "text-[#7b6a9a] bg-[#f2eef8]" },
};

export default function DashboardOverviewPage() {
  const { data: activeOrganization, isPending: isOrganizationPending } =
    authClient.useActiveOrganization();
  const analyticsQuery = useAnalytics({
    organizationId: activeOrganization?.id,
    period: "30d",
  });
  const analytics = analyticsQuery.data?.pages[0];
  const agents = analytics?.agents ?? [];

  return (
    <>
      <PageHeading
        eyebrow={activeOrganization?.name ?? "Workspace overview"}
        title="Your workspace at a glance"
        description="Track agent activity and usage across your workspace."
        action={
          <Link
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#17221b] px-4 text-sm font-semibold text-white transition hover:bg-[#304536]"
            href="/dashboard/agents/new"
          >
            <Plus aria-hidden="true" className="size-4" />
            Create new agent
          </Link>
        }
      />

      {isOrganizationPending ? (
        <Panel className="p-6 text-sm text-[#879087]">
          Loading your organization...
        </Panel>
      ) : !activeOrganization ? (
        <Panel className="p-6 text-sm text-[#879087]">
          Select an organization to view its analytics.
        </Panel>
      ) : analyticsQuery.isPending ? (
        <Panel className="p-6 text-sm text-[#879087]">
          Loading workspace analytics...
        </Panel>
      ) : analyticsQuery.isError ? (
        <Panel className="flex flex-col items-start gap-3 p-6">
          <p className="text-sm font-semibold text-[#344137]">
            Unable to load analytics
          </p>
          <p className="text-xs text-[#879087]">{analyticsQuery.error.message}</p>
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
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              icon={Bot}
              label="Active agents"
              note="Across your workspace"
              value={formatNumber(analytics.overview.activeAgents)}
            />
            <MetricCard
              icon={Sparkles}
              label="Tokens consumed"
              note="Last 30 days"
              value={formatNumber(analytics.overview.totalTokens)}
            />
            <MetricCard
              icon={Coins}
              label="Usage cost"
              note="For the last 30 days"
              value={formatCost(analytics.overview.totalCostMicros)}
            />
            <MetricCard
              icon={Activity}
              label="Active plan"
              note={`${analytics.monthlyUsage.percentageUsed}% of monthly token limit used`}
              value={analytics.monthlyUsage.planName}
            />
          </div>

          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)]">
            <Panel className="overflow-hidden">
              <PanelHeading
                title="Recent activity"
                description="The latest activity across your agents."
                trailing={
                  <span className="flex items-center gap-1.5 rounded-full bg-[#eff5e9] px-2.5 py-1 text-[10px] font-semibold text-[#608244]">
                    Last 30 days
                  </span>
                }
              />
              <div className="overflow-x-auto">
                <Table className="min-w-[650px] text-left">
                  <TableHeader>
                    <TableRow className="border-0 bg-[#fbfcfa] text-[10px] font-semibold uppercase tracking-[0.08em] text-[#98a096] hover:bg-[#fbfcfa]">
                      <TableHead className="px-6 py-3">Agent / activity</TableHead>
                      <TableHead className="px-4 py-3">Type</TableHead>
                      <TableHead className="px-4 py-3">Time</TableHead>
                      <TableHead className="px-4 py-3 text-right">Tokens</TableHead>
                      <TableHead className="px-6 py-3 text-right">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-[#f0f2ed]">
                    {analytics.recentActivity.map((row) => {
                      const { icon: Icon, color } =
                        activityModeStyles[row.operation];
                      return (
                        <TableRow
                          className="border-[#f0f2ed] text-xs hover:bg-[#fbfcfa]"
                          key={row.id}
                        >
                          <TableCell className="px-6 py-3.5">
                            <div className="font-medium text-[#344137]">
                              {row.agentName ?? "Deleted agent"}
                            </div>
                            <div className="mt-1 text-[10px] text-[#99a198]">
                              {row.detail}
                            </div>
                          </TableCell>
                          <TableCell className="px-4 py-3.5">
                            <span className="inline-flex items-center gap-2 whitespace-nowrap text-[#647064]">
                              <span
                                className={`flex size-7 items-center justify-center rounded-lg ${color}`}
                              >
                                <Icon aria-hidden="true" className="size-3.5" />
                              </span>
                              {row.label}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3.5 text-[#879087]">
                            {formatDate(row.createdAt)}
                          </TableCell>
                          <TableCell className="px-4 py-3.5 text-right font-medium tabular-nums text-[#455147]">
                            {row.totalTokens === null
                              ? "—"
                              : formatNumber(row.totalTokens)}
                          </TableCell>
                          <TableCell className="px-6 py-3.5 text-right">
                            <Badge
                              className={`h-auto rounded-full border-0 px-2 py-1 text-[10px] font-medium ${
                                row.status === "success"
                                  ? "bg-[#eff5e9] text-[#66874d]"
                                  : "bg-[#fbefed] text-[#a75d4d]"
                              }`}
                            >
                              {row.status === "success" ? "Completed" : "Failed"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {analytics.recentActivity.length === 0 && (
                      <TableRow>
                        <TableCell
                          className="px-6 py-8 text-center text-xs text-[#879087]"
                          colSpan={5}
                        >
                          No recent activity.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center justify-between border-t border-[#eff1ec] px-6 py-3.5">
                <span className="text-[11px] text-[#96a096]">
                  {formatNumber(analytics.overview.eventCount)} events in the last 30 days
                </span>
                <Link
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#52703e] hover:text-[#344f2c]"
                  href="/dashboard/usage"
                >
                  View usage <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              </div>
            </Panel>

            <div className="space-y-5">
              <Panel className="overflow-hidden">
                <PanelHeading
                  title="Usage this month"
                  description={`${analytics.monthlyUsage.planName} plan · resets ${formatDate(analytics.monthlyUsage.resetsAt)}`}
                />
                <div className="p-5 sm:p-6">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-semibold tracking-tight text-[#202c23]">
                      {formatNumber(analytics.monthlyUsage.consumedTokens)}
                    </span>
                    <span className="text-xs text-[#8c968b]">
                      of {formatNumber(analytics.monthlyUsage.tokenLimit)} tokens
                    </span>
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#edf0e9]">
                    <div
                      className="h-full rounded-full bg-[#a8d45d]"
                      style={{
                        width: `${Math.min(analytics.monthlyUsage.percentageUsed, 100)}%`,
                      }}
                    />
                  </div>
                  <p className="mt-3 text-[11px] text-[#929b90]">
                    {formatNumber(analytics.monthlyUsage.remainingTokens)} tokens remaining
                  </p>
                  <Link
                    className="mt-5 flex h-10 items-center justify-center rounded-xl border border-[#dfe7d6] bg-[#f6f9f2] text-xs font-semibold text-[#506d3c] transition hover:bg-[#edf4e5]"
                    href="/dashboard/usage"
                  >
                    See usage details
                  </Link>
                </div>
              </Panel>
              <Panel className="overflow-hidden">
                <PanelHeading
                  title="Your agents"
                  trailing={
                    <Link
                      className="text-xs font-semibold text-[#617d4b] hover:text-[#344f2c]"
                      href="/dashboard/agents"
                    >
                      View all
                    </Link>
                  }
                />
                <div className="divide-y divide-[#f0f2ed]">
                  {agents.map((agent) => (
                    <Link
                      className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-[#fbfcfa] sm:px-6"
                      href={`/dashboard/agents/${agent.id}`}
                      key={agent.id}
                    >
                      <span className="flex size-9 items-center justify-center rounded-xl bg-[#f0f4eb] text-[#607b4b]">
                        <Bot aria-hidden="true" className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-[#354238]">
                          {agent.name}
                        </span>
                        <span className="mt-1 block truncate text-[10px] text-[#939c92]">
                          {agent.website ?? "No website configured"}
                        </span>
                      </span>
                      <span
                        className={`size-2 rounded-full ${agent.status === "active" ? "bg-[#88b15b]" : "bg-[#e0b165]"}`}
                        title={agent.status}
                      />
                    </Link>
                  ))}
                  {agents.length === 0 && (
                    <p className="px-6 py-8 text-center text-xs text-[#879087]">
                      No agents yet.
                    </p>
                  )}
                </div>
              </Panel>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}
