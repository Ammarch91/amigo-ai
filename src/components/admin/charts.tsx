"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const COLORS = ["#8b5cf6", "#d946ef", "#22d3ee", "#f59e0b", "#34d399", "#f472b6"];

export type RevenueChartPoint = {
  label: string;
  fullLabel?: string;
  amountCents: number;
};

function money(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

const tooltipStyle = {
  backgroundColor: "var(--chart-tooltip-bg)",
  border: "1px solid var(--chart-tooltip-border)",
  borderRadius: 10,
  fontSize: 12,
  color: "var(--chart-tooltip-text)",
};

export function RevenueBarChart({
  data,
  height = 280,
}: {
  data: { label: string; amountCents: number }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
        <XAxis dataKey="label" stroke="var(--chart-axis)" fontSize={11} tickLine={false} axisLine={false} />
        <YAxis
          stroke="var(--chart-axis)"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v: number) => money(v)}
          width={64}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          formatter={(value) => [money(Number(value)), "Revenue"]}
        />
        <Bar dataKey="amountCents" radius={[6, 6, 0, 0]} fill="#8b5cf6" />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function RevenueAreaChart({
  data,
  height = 300,
  color = "#a78bfa",
}: {
  data: RevenueChartPoint[];
  height?: number;
  color?: string;
}) {
  const gradientId = `revenueGradient-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.42} />
            <stop offset="55%" stopColor={color} stopOpacity={0.12} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="4 4" stroke="var(--chart-grid)" vertical={false} />
        <XAxis
          dataKey="label"
          stroke="var(--chart-axis)"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          tickMargin={10}
          minTickGap={14}
        />
        <YAxis
          stroke="var(--chart-axis)"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v: number) => money(v)}
          width={64}
          tickMargin={6}
        />
        <Tooltip
          cursor={{ stroke: "var(--chart-grid)", strokeWidth: 1 }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const point = payload[0]?.payload as RevenueChartPoint | undefined;
            if (!point) return null;
            return (
              <div className="chart-tooltip">
                <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  {point.fullLabel ?? point.label}
                </p>
                <p className="mt-1 text-base font-semibold text-white">
                  {money(point.amountCents)}
                </p>
                <p className="text-[11px] text-zinc-500">Verified revenue</p>
              </div>
            );
          }}
        />
        <Area
          type="monotone"
          dataKey="amountCents"
          stroke={color}
          strokeWidth={2.5}
          fill={`url(#${gradientId})`}
          dot={{ r: 2.5, fill: color, strokeWidth: 0 }}
          activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--chart-tooltip-bg)", fill: color }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function RevenueLineChart({
  data,
  height = 260,
}: {
  data: { label: string; amountCents: number }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
        <XAxis dataKey="label" stroke="var(--chart-axis)" fontSize={11} tickLine={false} axisLine={false} />
        <YAxis
          stroke="var(--chart-axis)"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v: number) => money(v)}
          width={64}
        />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => [money(Number(value)), "Revenue"]} />
        <Line type="monotone" dataKey="amountCents" stroke="#a78bfa" strokeWidth={2.5} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function CategoryPieChart({
  data,
  height = 260,
}: {
  data: { name: string; value: number }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={3}>
          {data.map((entry, index) => (
            <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => money(Number(value))} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export const pieColors = COLORS;
