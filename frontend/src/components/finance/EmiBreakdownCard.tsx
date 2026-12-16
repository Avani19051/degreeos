// Loan economics: EMI, split of principal vs interest, and the debt burden.
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "@/lib/recharts";
import type { LoanOut } from "@/types";

export default function EmiBreakdownCard({
  loan,
  fmt,
  fmtCompact,
}: {
  loan: LoanOut;
  fmt: (usd: number) => string;
  fmtCompact: (usd: number) => string;
}) {
  const data = [
    { name: "Principal", value: Math.round(loan.principal_usd), color: "#0F766E" },
    { name: "Interest", value: Math.round(loan.total_interest_usd), color: "#FBBF24" },
  ];
  const dtiPct = Math.round(loan.dti_ratio * 100);
  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#111C2E] p-4" data-testid="emi-breakdown-card">
      <p className="overline-label">Loan economics</p>
      <div className="mt-2 flex items-center gap-4">
        <div className="h-28 w-28 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="value" innerRadius={34} outerRadius={52} strokeWidth={0} isAnimationActive={false}>
                {data.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value) => fmt(Number(value))}
                contentStyle={{ background: "#131F37", border: "1px solid #223354", borderRadius: 12, color: "#F8FAFC" }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="min-w-0 space-y-2 text-sm">
          <p className="text-muted-foreground">
            Monthly EMI <span className="num ml-1 text-base text-foreground" data-testid="emi-monthly-value">{fmt(loan.emi_monthly_usd)}</span>
          </p>
          <p className="text-muted-foreground">
            Total repayment <span className="num ml-1 text-foreground">{fmtCompact(loan.total_repayment_usd)}</span>
          </p>
          <p className="text-muted-foreground">
            Interest on top of the loan <span className="num ml-1 text-[#FBBF24]">{loan.principal_usd > 0 ? Math.round((loan.total_interest_usd / loan.principal_usd) * 100) : 0}%</span>
          </p>
          <p className="text-muted-foreground">
            Debt-to-income <span className={`num ml-1 ${dtiPct > 55 ? "text-[#F87171]" : dtiPct > 35 ? "text-[#FBBF24]" : "text-[#34D399]"}`} data-testid="dti-value">{dtiPct}%</span>
          </p>
        </div>
      </div>
    </div>
  );
}
