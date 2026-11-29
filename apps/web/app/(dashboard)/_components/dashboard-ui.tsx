import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Plus } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { Card } from "@repo/ui/components/card";

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
      <div>
        {eyebrow && (
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#778675]">
            {eyebrow}
          </p>
        )}
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-[#1d2a21] sm:text-[34px]">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#788278]">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card
      className={`dashboard-panel gap-0 rounded-2xl bg-white py-0 text-[#17221b] shadow-[0_2px_8px_rgba(23,34,27,0.025)] ring-1 ring-[#e7eae3] ${className}`}
    >
      {children}
    </Card>
  );
}

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`motion-safe:animate-pulse rounded-lg bg-[#edf0e9] ${className}`}
    />
  );
}

function MetricCardsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <Panel className="p-5 sm:p-6" key={index}>
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-3 w-24" />
            <SkeletonBlock className="size-9 rounded-xl" />
          </div>
          <SkeletonBlock className="mt-5 h-7 w-28" />
          <SkeletonBlock className="mt-2 h-3 w-32" />
        </Panel>
      ))}
    </div>
  );
}

export function DashboardOverviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard analytics" role="status">
      <span className="sr-only">Loading dashboard analytics...</span>
      <MetricCardsSkeleton />
      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)]">
        <Panel className="overflow-hidden">
          <div className="border-b border-[#eff1ec] px-5 py-4 sm:px-6">
            <SkeletonBlock className="h-4 w-36" />
            <SkeletonBlock className="mt-2 h-3 w-56" />
          </div>
          <div className="space-y-5 p-5 sm:p-6">
            {Array.from({ length: 5 }, (_, index) => (
              <div className="flex items-center gap-4" key={index}>
                <div className="min-w-0 flex-1">
                  <SkeletonBlock className="h-3 w-32" />
                  <SkeletonBlock className="mt-2 h-2.5 w-24" />
                </div>
                <SkeletonBlock className="h-3 w-20" />
                <SkeletonBlock className="h-3 w-12" />
                <SkeletonBlock className="h-5 w-16 rounded-full" />
              </div>
            ))}
          </div>
        </Panel>
        <div className="space-y-5">
          <Panel className="p-5 sm:p-6">
            <SkeletonBlock className="h-4 w-32" />
            <SkeletonBlock className="mt-5 h-7 w-40" />
            <SkeletonBlock className="mt-4 h-2 w-full" />
            <SkeletonBlock className="mt-3 h-3 w-36" />
            <SkeletonBlock className="mt-5 h-10 w-full rounded-xl" />
          </Panel>
          <Panel className="space-y-5 p-5 sm:p-6">
            <SkeletonBlock className="h-4 w-28" />
            {Array.from({ length: 3 }, (_, index) => (
              <div className="flex items-center gap-3" key={index}>
                <SkeletonBlock className="size-9 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <SkeletonBlock className="h-3 w-28" />
                  <SkeletonBlock className="mt-2 h-2.5 w-40" />
                </div>
              </div>
            ))}
          </Panel>
        </div>
      </div>
    </div>
  );
}

export function UsagePageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading usage analytics" role="status">
      <span className="sr-only">Loading usage analytics...</span>
      <div className="mb-5 flex items-center justify-between gap-4">
        <SkeletonBlock className="h-3 w-36" />
        <SkeletonBlock className="h-9 w-36 rounded-xl" />
      </div>
      <Panel className="mb-5 overflow-hidden p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row">
          <div>
            <SkeletonBlock className="h-3 w-36" />
            <SkeletonBlock className="mt-3 h-8 w-48" />
          </div>
          <div className="sm:text-right">
            <SkeletonBlock className="h-6 w-20 rounded-full" />
            <SkeletonBlock className="mt-3 h-3 w-32" />
          </div>
        </div>
        <SkeletonBlock className="mt-5 h-2.5 w-full" />
      </Panel>
      <MetricCardsSkeleton />
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.75fr)]">
        <Panel className="overflow-hidden">
          <div className="border-b border-[#eff1ec] px-5 py-4 sm:px-6">
            <SkeletonBlock className="h-4 w-40" />
            <SkeletonBlock className="mt-2 h-3 w-48" />
          </div>
          <SkeletonBlock className="mx-5 my-5 h-[220px] sm:mx-6" />
        </Panel>
        <Panel className="space-y-6 p-5 sm:p-6">
          <SkeletonBlock className="h-4 w-32" />
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index}>
              <SkeletonBlock className="h-3 w-full" />
              <SkeletonBlock className="mt-2 h-1.5 w-full" />
            </div>
          ))}
        </Panel>
      </div>
      <Panel className="mt-5 overflow-hidden">
        <div className="border-b border-[#eff1ec] px-5 py-4 sm:px-6">
          <SkeletonBlock className="h-4 w-32" />
          <SkeletonBlock className="mt-2 h-3 w-52" />
        </div>
        <div className="flex gap-3 border-b border-[#eff1ec] px-5 py-4 sm:px-6">
          {Array.from({ length: 3 }, (_, index) => (
            <SkeletonBlock className="h-9 w-32 rounded-xl" key={index} />
          ))}
        </div>
        <div className="space-y-5 p-5 sm:p-6">
          {Array.from({ length: 5 }, (_, index) => (
            <div className="flex gap-4" key={index}>
              <SkeletonBlock className="h-3 w-24" />
              <SkeletonBlock className="h-3 flex-1" />
              <SkeletonBlock className="h-3 w-28" />
              <SkeletonBlock className="h-3 w-16" />
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

export function AgentListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading agents" role="status">
      <span className="sr-only">Loading agents...</span>
      <div className="mb-5 flex items-center justify-between">
        <SkeletonBlock className="h-3 w-32" />
        <SkeletonBlock className="h-3 w-20" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Panel className="overflow-hidden p-5 sm:p-6" key={index}>
            <div className="flex items-center justify-between">
              <SkeletonBlock className="size-11 rounded-[14px]" />
              <SkeletonBlock className="size-8 rounded-lg" />
            </div>
            <SkeletonBlock className="mt-5 h-5 w-40" />
            <SkeletonBlock className="mt-3 h-3 w-full" />
            <SkeletonBlock className="mt-2 h-3 w-3/4" />
            <SkeletonBlock className="mt-6 h-3 w-48" />
            <SkeletonBlock className="mt-4 h-3 w-32" />
            <SkeletonBlock className="-mx-5 mt-5 h-12 rounded-none sm:-mx-6" />
          </Panel>
        ))}
      </div>
    </div>
  );
}

export function AgentDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading agent details" role="status">
      <span className="sr-only">Loading agent details...</span>
      <div className="mb-8">
        <SkeletonBlock className="h-3 w-24" />
        <SkeletonBlock className="mt-3 h-8 w-56" />
        <SkeletonBlock className="mt-3 h-3 w-80 max-w-full" />
      </div>
      <AgentDetailTabsPlaceholder />
    </div>
  );
}

function AgentDetailTabsPlaceholder() {
  return (
    <>
      <div className="mb-5 flex gap-6 overflow-hidden border-b border-[#e3e8df] pb-3">
        {Array.from({ length: 5 }, (_, index) => (
          <SkeletonBlock className="h-3 w-24" key={index} />
        ))}
      </div>
      <AgentTabPanelSkeletonContent />
    </>
  );
}

export function AgentTabPanelSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading agent tab" role="status">
      <span className="sr-only">Loading agent tab...</span>
      <AgentTabPanelSkeletonContent />
    </div>
  );
}

function AgentTabPanelSkeletonContent() {
  return (
    <Panel className="max-w-3xl space-y-5 p-5 sm:p-6">
      <SkeletonBlock className="h-4 w-40" />
      <SkeletonBlock className="h-3 w-64" />
      <SkeletonBlock className="h-10 w-full" />
      <SkeletonBlock className="h-10 w-full" />
      <SkeletonBlock className="h-24 w-full" />
      <SkeletonBlock className="h-10 w-32" />
    </Panel>
  );
}
export function OrganizationListSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading organizations"
      role="status"
    >
      <span className="sr-only">Loading organizations...</span>
      <Panel className="overflow-hidden">
        <div className="border-b border-[#eff1ec] px-5 py-4 sm:px-6">
          <SkeletonBlock className="h-4 w-40" />
          <SkeletonBlock className="mt-2 h-3 w-56" />
        </div>
        <div className="divide-y divide-[#eff1ec]">
          {Array.from({ length: 3 }, (_, index) => (
            <div
              className="flex items-center gap-4 px-5 py-5 sm:px-6"
              key={index}
            >
              <SkeletonBlock className="size-11 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <SkeletonBlock className="h-3.5 w-40" />
                <SkeletonBlock className="mt-2 h-3 w-28" />
                <SkeletonBlock className="mt-2 h-2.5 w-36" />
              </div>
              <SkeletonBlock className="h-9 w-36 rounded-xl" />
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

export function OrganizationRowsSkeleton({
  title,
  insidePanel = false,
}: {
  title: string;
  insidePanel?: boolean;
}) {
  const rows = (
    <div
      aria-busy="true"
      aria-label={`Loading ${title.toLowerCase()}`}
      className="divide-y divide-[#eff1ec]"
      role="status"
    >
      <span className="sr-only">Loading {title.toLowerCase()}...</span>
      {Array.from({ length: 4 }, (_, index) => (
        <div className="flex items-center gap-3 px-5 py-4 sm:px-6" key={index}>
          <SkeletonBlock className="size-9 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1">
            <SkeletonBlock className="h-3 w-36" />
            <SkeletonBlock className="mt-2 h-2.5 w-48" />
          </div>
          <SkeletonBlock className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );

  if (insidePanel) return rows;

  return (
    <Panel className="overflow-hidden">
      <div className="border-b border-[#eff1ec] px-5 py-4 sm:px-6">
        <SkeletonBlock className="h-4 w-40" />
        <SkeletonBlock className="mt-2 h-3 w-56" />
      </div>
      {rows}
    </Panel>
  );
}

export function InlineFormSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading form"
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      role="status"
    >
      <span className="sr-only">Loading form...</span>
      <div className="flex-1">
        <SkeletonBlock className="mb-2 h-3 w-32" />
        <SkeletonBlock className="h-10 w-full rounded-xl" />
      </div>
      <SkeletonBlock className="h-10 w-32 rounded-xl" />
    </div>
  );
}

export function DialogLoadingSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading dialog"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
      role="status"
    >
      <span className="sr-only">Loading dialog...</span>
      <div className="w-full max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-2xl">
        <SkeletonBlock className="h-5 w-48" />
        <SkeletonBlock className="h-3 w-full" />
        <SkeletonBlock className="h-10 w-full rounded-xl" />
        <SkeletonBlock className="h-10 w-full rounded-xl" />
        <div className="flex justify-end gap-2">
          <SkeletonBlock className="h-9 w-20 rounded-xl" />
          <SkeletonBlock className="h-9 w-32 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function PanelHeading({
  title,
  description,
  trailing,
}: {
  title: string;
  description?: string;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#eff1ec] px-5 py-4 sm:px-6">
      <div>
        <h2 className="text-sm font-semibold text-[#27342b]">{title}</h2>
        {description && (
          <p className="mt-1 text-xs leading-5 text-[#879087]">{description}</p>
        )}
      </div>
      {trailing}
    </div>
  );
}

export function PrimaryButton({
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <Button
      className={`h-10 rounded-xl bg-[#17221b] px-4 text-sm font-semibold text-white transition hover:bg-[#304536] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8aaa55] ${className}`}
      {...props}
    >
      {children}
    </Button>
  );
}

export function SecondaryButton({
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <Button
      className={`h-9 rounded-xl border border-[#e3e8df] bg-white px-3.5 text-xs font-semibold text-[#455047] transition hover:border-[#cbd7c1] hover:bg-[#fafbf8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8aaa55] ${className}`}
      variant="outline"
      {...props}
    >
      {children}
    </Button>
  );
}

export function MetricCard({
  label,
  value,
  note,
  icon: Icon,
  trend,
}: {
  label: string;
  value: string;
  note: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  trend?: string;
}) {
  return (
    <Panel className="p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[#7b867c]">{label}</span>
        <span className="flex size-9 items-center justify-center rounded-xl bg-[#f1f5ed] text-[#607b4b]">
          <Icon className="size-[17px]" strokeWidth={1.8} />
        </span>
      </div>
      <div className="mt-4 flex items-baseline gap-2">
        <span className="text-2xl font-semibold tracking-tight text-[#202c23]">
          {value}
        </span>
        {trend && (
          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#618c43]">
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
            {trend}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-[11px] text-[#96a096]">{note}</p>
    </Panel>
  );
}

export function CreateAction({
  onClick,
  children = "Create new agent",
}: {
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <PrimaryButton onClick={onClick} type="button">
      <Plus aria-hidden="true" className="size-4" />
      {children}
    </PrimaryButton>
  );
}

export function ChangeIndicator({ value }: { value: string }) {
  const positive = !value.startsWith("-");
  const Icon = positive ? ArrowUpRight : ArrowDownRight;

  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${
        positive ? "text-[#618c43]" : "text-[#bb694f]"
      }`}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {value.replace(/^-/, "")}
    </span>
  );
}

export function Field({
  label,
  id,
  hint,
  children,
}: {
  label: string;
  id?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="mb-2 block text-xs font-semibold text-[#435046]" htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[11px] leading-5 text-[#929b90]">{hint}</p>}
    </div>
  );
}

export const inputClassName =
  "h-10 w-full rounded-xl border border-[#e2e7de] bg-white px-3.5 text-sm text-[#28352b] outline-none transition placeholder:text-[#a0a99f] focus:border-[#90ac68] focus:ring-4 focus:ring-[#c5ef70]/20";

export const textareaClassName =
  "w-full rounded-xl border border-[#e2e7de] bg-white px-3.5 py-3 text-sm leading-6 text-[#28352b] outline-none transition placeholder:text-[#a0a99f] focus:border-[#90ac68] focus:ring-4 focus:ring-[#c5ef70]/20";
