"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

const DynamicPieChartComponent = dynamic(
  () => import("recharts").then((mod) => {
    const { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } = mod;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return function ChartWrapper({ data, dataKey, nameKey, colors }: { data: { [key: string]: any }[]; dataKey: string; nameKey: string; colors: string[]; }) {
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
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {data.map((entry: { [key: string]: any }, index: number) => (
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
export function DynamicPieChart(props: { data: { [key: string]: any }[]; dataKey: string; nameKey: string; colors: string[]; }) {
  return <DynamicPieChartComponent {...props} />;
}
