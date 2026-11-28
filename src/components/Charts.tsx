"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDate } from "@/lib/time";
import { Empty } from "./ui";

export interface Point {
  date: string;
  value: number | null;
}

/** Single-series time chart with a hover tooltip and a table alternative. */
export function TimeChart({
  title,
  unit,
  points,
  type = "line",
  goal,
}: {
  title: string;
  unit: string;
  points: Point[];
  type?: "line" | "bar";
  goal?: number | null;
}) {
  const present = points.filter((p) => p.value !== null);
  if (!present.length) {
    return (
      <div>
        <h3 className="text-sm font-medium">{title}</h3>
        <Empty>No entries yet.</Empty>
      </div>
    );
  }
  const format = (v: unknown) => `${Number(v).toLocaleString("en-IN")} ${unit}`;
  const axis = { tick: { fill: "var(--muted)", fontSize: 11 }, tickLine: false, axisLine: false };
  const shared = (
    <>
      <CartesianGrid stroke="var(--line)" vertical={false} />
      <XAxis dataKey="date" {...axis} tickFormatter={(d: string) => formatDate(d)} minTickGap={28} />
      <YAxis
        {...axis}
        width={44}
        domain={type === "bar" ? [0, "auto"] : ["auto", "auto"]}
        tickFormatter={(v: number) => (v >= 1000 ? `${v / 1000}k` : String(v))}
      />
      <Tooltip
        formatter={(v) => [format(v), title]}
        labelFormatter={(d) => formatDate(String(d), { day: "numeric", month: "short", year: "numeric" })}
        contentStyle={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--ink)" }}
        itemStyle={{ color: "var(--ink)" }}
        cursor={type === "bar" ? { fill: "var(--card-2)" } : { stroke: "var(--muted)" }}
      />
      {goal ? (
        <ReferenceLine
          y={goal}
          stroke="var(--muted)"
          strokeDasharray="4 4"
          ifOverflow="extendDomain"
          label={{ value: `Goal ${goal.toLocaleString("en-IN")}`, fill: "var(--muted)", fontSize: 11, position: "insideTopLeft" }}
        />
      ) : null}
    </>
  );

  return (
    <figure>
      <figcaption className="mb-2 text-sm font-medium">
        {title} <span className="text-muted font-normal">({unit})</span>
      </figcaption>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 192 }}>
          {type === "bar" ? (
            <BarChart data={points} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
              {shared}
              <Bar dataKey="value" fill="var(--chart)" radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false} />
            </BarChart>
          ) : (
            <LineChart data={present} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              {shared}
              <Line
                dataKey="value"
                stroke="var(--chart)"
                strokeWidth={2}
                dot={{ r: 4, fill: "var(--chart)", stroke: "var(--card)", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      <details className="mt-1">
        <summary className="text-muted cursor-pointer text-xs">Show as table</summary>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="text-muted text-left text-xs">
              <th className="font-medium">Date</th>
              <th className="text-right font-medium">{title}</th>
            </tr>
          </thead>
          <tbody>
            {[...present].reverse().map((p) => (
              <tr key={p.date} className="border-line border-t">
                <td className="py-1">{formatDate(p.date)}</td>
                <td className="text-right tabular-nums">{format(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
