"use client";

import {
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

function money(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

const tooltipStyle = {
  backgroundColor: "#12101c",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 10,
  fontSize: 12,
  color: "#e9e5f5",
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
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
        <XAxis dataKey="label" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
        <YAxis
          stroke="#71717a"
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
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
        <XAxis dataKey="label" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
        <YAxis
          stroke="#71717a"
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
