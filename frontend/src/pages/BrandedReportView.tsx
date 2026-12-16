// A light sheet that prints cleanly, or saves as PDF from the browser's print dialog.
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import type { ReactNode } from "react";
import { useParams } from "react-router-dom";
import { Loading, Problem } from "@/components/shared/Page";
import { Button, ButtonLink } from "@/components/ui/button";
import { useCurrency } from "@/context/CurrencyContext";
import { apiGet } from "@/lib/api";
import { useMe } from "@/lib/useMe";
import { months, shortDate } from "@/lib/utils";
import type { Analysis } from "@/types";

const Row = ({ k, v }: { k: string; v: ReactNode }) => <div className="flex justify-between gap-6 border-b border-slate-200 py-1.5"><dt className="text-slate-600">{k}</dt><dd className="text-right font-semibold tabular-nums">{v}</dd></div>;
const H = ({ children }: { children: ReactNode }) => <h2 className="mt-8 mb-2 text-lg font-bold text-slate-900">{children}</h2>;

export default function BrandedReportView() {
  const { analysisId } = useParams();
  const { fmt, currency, rate } = useCurrency();
  const { me, isConsultant } = useMe();
  const q = useQuery({ queryKey: ["analysis", analysisId], queryFn: () => apiGet<Analysis>(`/analyses/${analysisId}`) });
  if (q.isError) return <div className="mx-auto max-w-3xl px-4 py-10"><Problem error={q.error} /></div>;
  if (!q.data) return <div className="mx-auto max-w-3xl px-4"><Loading /></div>;
  const { outputs: o, inputs: i, ...a } = q.data, brand = isConsultant && me?.agency_name ? me.agency_name : "DegreeOS";
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 print:p-0">
      <div className="no-print mb-4 flex justify-between gap-3"><ButtonLink size="sm" variant="outline" to={`/financial-planner?analysis=${a.id}`}>Open in planner</ButtonLink><Button size="sm" onClick={() => window.print()} data-testid="report-print"><Printer className="size-4" />Print or save as PDF</Button></div>
      <article className="print-sheet rounded-xl bg-white p-6 text-[0.95rem] text-slate-800 sm:p-10" data-testid="branded-report">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0F766E] pb-5"><div><p className="font-heading text-xl font-bold text-[#0F766E]">{brand}</p><h1 className="mt-3 text-2xl font-bold text-slate-900">{a.title}</h1><p className="mt-1 text-slate-600">{a.university_name ? `${a.program_name}, ${a.university_name}` : a.program_name}</p></div>
          <p className="text-sm text-slate-600">{a.client_name && <>Prepared for {a.client_name}<br /></>}{shortDate(a.created_at)}</p></header>
        {a.meta.verification === "demo" && <p className="mt-5 rounded-lg bg-amber-100 px-4 py-3 text-amber-950">This report uses demo data. The university is invented and its costs and salaries are illustrative. Do not use it for a real decision.</p>}
        <H>Summary</H><dl><Row k="Total cost" v={fmt(o.total_cost_usd)} /><Row k="Savings and scholarship" v={fmt(o.funding.savings_usd + o.funding.scholarship_usd)} /><Row k="Loan needed" v={fmt(o.funding.loan_usd)} /><Row k={`Monthly EMI, ${(i.loan_interest_rate_annual * 100).toFixed(1)}% over ${o.loan.payoff_years} years`} v={fmt(o.loan.emi_monthly_usd)} /><Row k={`Net present value, ${i.horizon_years} years after graduating`} v={fmt(o.roi.npv_usd)} /><Row k="Payback from the first day" v={months(o.roi.payback_months)} /><Row k="Repayment" v={o.affordability.verdict[0].toUpperCase() + o.affordability.verdict.slice(1)} /></dl>
        <H>Where the money goes</H><dl>{o.cost_breakdown.map((c) => <Row key={c.label} k={c.label} v={fmt(c.amount_usd)} />)}</dl>
        <H>If things go wrong</H><div className="overflow-x-auto"><table className="w-full min-w-96 text-left"><thead><tr className="border-b border-slate-300 text-slate-600"><th className="py-1.5 pr-3 font-normal">Case</th><th className="px-2 text-right font-normal">NPV</th><th className="px-2 text-right font-normal">EMI</th><th className="pl-2 text-right font-normal">Payback</th></tr></thead><tbody>{o.scenarios.map((s) => <tr key={s.key} className="border-b border-slate-200 align-top"><td className="py-2 pr-3"><span className="font-semibold">{s.label}</span><br /><span className="text-sm text-slate-600">{s.description}</span></td><td className="px-2 py-2 text-right tabular-nums">{fmt(s.npv_usd)}</td><td className="px-2 py-2 text-right tabular-nums">{fmt(s.emi_monthly_usd)}</td><td className="py-2 pl-2 text-right">{months(s.payback_months)}</td></tr>)}</tbody></table></div>
        <H>Assumptions</H><dl><Row k="Starting salary" v={fmt(i.expected_salary_usd)} /><Row k="Yearly pay if staying home" v={fmt(i.current_salary_home_usd)} /><Row k="Job search" v={`${i.job_search_months} months`} /></dl><ul className="mt-3 space-y-1.5 text-sm">{o.assumptions.map((x) => <li key={x.label} className="text-slate-600"><span className="font-semibold text-slate-800">{x.label}: {x.value}.</span> {x.note}</li>)}</ul>
        <footer className="mt-8 border-t border-slate-200 pt-4 text-sm text-slate-600">Data: {a.meta.source}, {a.meta.academic_year}.{currency === "INR" && ` Converted at ₹${rate} per US dollar.`} An estimate for planning, not financial advice.</footer>
      </article>
    </div>
  );
}
