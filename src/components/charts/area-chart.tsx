"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import { LazyLoad } from "@/components/lazy-load";

// Use dynamic import for the entire chart to prevent React child introspection breaking
const DynamicAreaChartComponent = dynamic(
  () => import("recharts").then((mod) => {
    const { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } = mod;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return function ChartWrapper({ data, dataKey, xAxisKey, stroke, fill }: { data: Record<string, any>[]; dataKey: string; xAxisKey: string; stroke: string; fill: string; }) {
      return (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
            <XAxis dataKey={xAxisKey} tickLine={false} axisLine={false} tickFormatter={(value) => value.toString()} stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <YAxis tickLine={false} axisLine={false} stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
            <Area type="monotone" dataKey={dataKey} stroke={stroke} fill={fill} strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      );
    };
  }),
  {
    ssr: false,
    loading: () => <Skeleton className="w-full h-full rounded-xl" />
  }
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function DynamicAreaChart(props: { data: Record<string, any>[]; dataKey: string; xAxisKey: string; stroke: string; fill: string; }) {
  return (
    <LazyLoad className="h-full min-h-0 w-full min-w-0">
      <DynamicAreaChartComponent {...props} />
    </LazyLoad>
  );
}
