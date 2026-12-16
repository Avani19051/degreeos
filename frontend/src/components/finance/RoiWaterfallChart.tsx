// Cumulative net gain after graduation. It pays back where the curve crosses the total cost.
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "@/lib/recharts";
import type { YearRow } from "@/types";

export default function RoiWaterfallChart({
  annual,
  totalCost,
  fmtCompact,
}: {
  annual: YearRow[];
  totalCost: number;
  fmtCompact: (usd: number) => string;
}) {
  return (
    <div className="h-56 w-full sm:h-64" data-testid="roi-cashflow-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={annual} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
          <defs>
            <linearGradient id="cashflowFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#10B981" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
          <XAxis
            dataKey="year"
            tick={{ fill: "#94A3B8", fontSize: 11 }}
            tickFormatter={(v: number) => `Y${v}`}
            stroke="#1E293B"
          />
          <YAxis tick={{ fill: "#94A3B8", fontSize: 11 }} tickFormatter={(v: number) => fmtCompact(v)} stroke="#1E293B" width={70} />
          <Tooltip
            formatter={(value) => fmtCompact(Number(value))}
            labelFormatter={(label) => `Year ${label} after graduation`}
            contentStyle={{ background: "#131F37", border: "1px solid #223354", borderRadius: 12, color: "#F8FAFC" }}
          />
          <ReferenceLine y={0} stroke="#475569" />
          <ReferenceLine y={totalCost} stroke="#FBBF24" strokeDasharray="5 4" ifOverflow="extendDomain" label={{ value: "Total cost", fill: "#FBBF24", fontSize: 11, position: "insideBottomLeft" }} />
          <Area
            type="monotone"
            dataKey="cumulative_usd"
            name="Cumulative net gain"
            stroke="#10B981"
            strokeWidth={2}
            fill="url(#cashflowFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
