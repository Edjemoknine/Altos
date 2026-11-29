"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
  XAxis,
  YAxis,
} from "@repo/ui/components/chart";

const chartConfig = {
  tokens: {
    label: "Tokens",
    color: "#a8d45d",
  },
} satisfies ChartConfig;

export function TokenUsageChart({
  data,
}: {
  data: { date: string; tokens: number }[];
}) {
  const chartData = data.map((item) => ({
    date: new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${item.date}T00:00:00Z`)),
    tokens: item.tokens,
  }));
  const maxTokens = Math.max(...data.map((item) => item.tokens), 0);
  const axisMaximum = Math.max(
    10_000,
    Math.ceil(maxTokens / 10_000) * 10_000,
  );
  const axisTicks = Array.from({ length: 5 }, (_, index) =>
    Math.round((axisMaximum * index) / 4),
  );

  return (
    <ChartContainer
      aria-label="Daily token consumption"
      className="h-[220px] w-full aspect-auto"
      config={chartConfig}
    >
      <BarChart
        accessibilityLayer
        data={chartData}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
      >
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          axisLine={false}
          dataKey="date"
          interval={6}
          tickLine={false}
          tickMargin={10}
        />
        <YAxis
          axisLine={false}
          domain={[0, axisMaximum]}
          tickFormatter={(value: number) => `${value / 1000}k`}
          tickLine={false}
          tickMargin={8}
          ticks={axisTicks}
          width={42}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value) => `${Number(value).toLocaleString()} tokens`}
            />
          }
          cursor={{ fill: "#edf2e8", opacity: 0.55 }}
        />
        <Bar
          dataKey="tokens"
          fill="var(--color-tokens)"
          maxBarSize={20}
          radius={[3, 3, 0, 0]}
        />
      </BarChart>
    </ChartContainer>
  );
}
