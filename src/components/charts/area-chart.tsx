"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";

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
  const containerRef = useRef<HTMLDivElement>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const update = () => {
      const rect = element.getBoundingClientRect();
      setIsReady(rect.width > 0 && rect.height > 0);
    };

    update();
    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="h-full min-h-[220px] w-full min-w-0">
      {isReady ? <DynamicAreaChartComponent {...props} /> : <Skeleton className="h-full w-full rounded-xl" />}
    </div>
  );
}
