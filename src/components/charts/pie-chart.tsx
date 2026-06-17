"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const DynamicPieChartComponent = dynamic(
  () => import("recharts").then((mod) => {
    const { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } = mod;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return function ChartWrapper({ data, dataKey, nameKey, colors }: { data: Record<string, any>[]; dataKey: string; nameKey: string; colors: string[]; }) {
      return (
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={80}
              paddingAngle={5}
              dataKey={dataKey}
              nameKey={nameKey}
            >
              {data.map((entry: Record<string, unknown>, index: number) => (
                <Cell key={`cell-${index}`} fill={colors[index % colors.length]} stroke="hsl(var(--background))" strokeWidth={2} />
              ))}
            </Pie>
            <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
            <Legend verticalAlign="bottom" height={36} iconType="circle" />
          </PieChart>
        </ResponsiveContainer>
      );
    };
  }),
  {
    ssr: false,
    loading: () => <Skeleton className="w-full h-full rounded-full" />
  }
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function DynamicPieChart(props: { data: Record<string, any>[]; dataKey: string; nameKey: string; colors: string[]; }) {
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
      {isReady ? <DynamicPieChartComponent {...props} /> : <Skeleton className="h-full w-full rounded-full" />}
    </div>
  );
}
