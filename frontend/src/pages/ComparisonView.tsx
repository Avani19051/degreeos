// Up to four programs side by side, all run through the engine with the same money assumptions.
import { useState, type ReactNode } from "react";
import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { toast } from "sonner";
import { MetaBadges } from "@/components/shared/Badges";
import { Empty, Loading, Page, Problem } from "@/components/shared/Page";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCompare } from "@/context/CompareContext";
import { useCurrency } from "@/context/CurrencyContext";
import { apiGet, apiPost } from "@/lib/api";
import { useDebounced } from "@/lib/debounce";
import { useMe } from "@/lib/useMe";
import { cn, months } from "@/lib/utils";
import { inputsFromProgram, type Analysis, type AnalysisInput, type AnalysisOutput, type Program } from "@/types";

const SHARED = [["savings", "Your savings", "$"], ["scholarship", "Scholarship", "$"], ["rate", "Loan interest rate", "%"], ["home", "Yearly pay if you stay home", "$"]] as const;
interface Column { program: Program; input: AnalysisInput; out: AnalysisOutput }

export default function ComparisonView() {
  const { ids, toggle, clear } = useCompare();
  const { fmt, fmtCompact } = useCurrency();
  const { signedIn } = useMe();
  const cache = useQueryClient();
  const [money, setMoney] = useState({ savings: "5000", scholarship: "0", rate: "8", home: "12000" });
  const shared = useDebounced(money, 300);
  const num = (v: string, max = Infinity) => Math.min(max, Math.max(0, Number(v) || 0));

  const queries = useQueries({ queries: ids.map((id) => ({
    queryKey: ["compare", id, shared], retry: false, placeholderData: (p: Column | undefined) => p,
    queryFn: async (): Promise<Column> => {
      const program = await apiGet<Program>(`/programs/${id}`);
      const input = { ...inputsFromProgram(program), personal_savings_usd: num(shared.savings), scholarship_usd: num(shared.scholarship), loan_interest_rate_annual: num(shared.rate, 25) / 100, current_salary_home_usd: num(shared.home) };
      return { program, input, out: await apiPost<AnalysisOutput>("/analyze", input) };
    } })) });
  const columns = queries.flatMap((q) => (q.data ? [q.data] : []));
  const missing = ids.filter((_, i) => queries[i].isError);
  const save = useMutation({
    mutationFn: () => Promise.all(columns.map((c) => apiPost<Analysis>("/analyses", { title: c.input.title.slice(0, 120), program_id: c.program.id, inputs: c.input }))),
    onSuccess: (r) => { cache.invalidateQueries({ queryKey: ["analyses"] }); toast.success(`${r.length} analyses saved`); },
    onError: (e) => toast.error("Could not save", { description: e.message }),
  });
  if (ids.length === 0) return <Page title="Compare programs"><Empty title="Nothing to compare yet" action={<ButtonLink to="/programs">Browse programs</ButtonLink>}>Choose Compare on up to four programs and they line up here.</Empty></Page>;

  const row = (label: string, value: (c: Column) => number | null, show: (v: number) => ReactNode, best?: "low" | "high", none: ReactNode = "n/a") => ({ label, value, show, best, none });
  const rows = [
    row("Tuition", (c) => c.program.tuition_total_usd, fmtCompact, "low"), row("Length", (c) => c.program.duration_months, (v) => `${v} mo`, "low"),
    row("Living costs per month", (c) => c.program.living_monthly_usd, fmt, "low"), row("Total cost", (c) => c.out.total_cost_usd, fmtCompact, "low"),
    row("Loan needed", (c) => c.out.funding.loan_usd, fmtCompact, "low"), row("Monthly EMI", (c) => c.out.loan.emi_monthly_usd, fmt, "low"),
    row("Starting salary used", (c) => c.program.avg_starting_salary_usd, fmtCompact, "high"), row("Placement rate", (c) => c.program.placement_rate, (v) => `${Math.round(v * 100)}%`, "high"),
    row("NPV, base case", (c) => c.out.roi.npv_usd, fmtCompact, "high"), row("NPV, moderate stress", (c) => c.out.scenarios[1].npv_usd, fmtCompact, "high"),
    row("NPV, H1B miss", (c) => c.out.scenarios[2].npv_usd, fmtCompact, "high"), row("Payback", (c) => c.out.roi.payback_months, (v) => months(v), "low", "Beyond horizon"),
  ];
  return (
    <Page title="Compare programs" testid="comparison-page" lead="The same savings, loan and home salary for every program, so only the programs differ."
      action={<div className="flex gap-2"><Button size="sm" variant="outline" onClick={clear} data-testid="compare-clear">Clear all</Button>{signedIn && <Button size="sm" disabled={!columns.length || save.isPending} onClick={() => save.mutate()} data-testid="compare-save-all">Save all</Button>}</div>}>
      <div className="mb-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-800/90 bg-card p-4 lg:grid-cols-4">
        {SHARED.map(([key, label, unit]) => (
          <div key={key} className="flex flex-col justify-end"><Label htmlFor={`cmp-${key}`} className="text-xs font-normal text-muted-foreground">{label} ({unit})</Label>
            <Input id={`cmp-${key}`} type="number" min={0} className="num mt-1" value={money[key]} onChange={(e) => setMoney({ ...money, [key]: e.target.value })} data-testid={`compare-input-${key}`} /></div>
        ))}
      </div>
      {missing.length > 0 && <div className="mb-4"><Problem error="Some programs could not be loaded. They may have been removed." retry={() => missing.forEach(toggle)} /><p className="mt-1 text-xs text-muted-foreground">Trying again removes them from your list.</p></div>}
      {columns.length === 0 && !missing.length && <Loading>Comparing</Loading>}
      {columns.some((c) => c.program.salary_note) && <p className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">Salaries for sourced programs are national pay for the job, not each university's own results. This table cannot show which university places graduates better.</p>}
      {columns.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-800/90 bg-card">
          <table className="w-full min-w-[38rem] text-sm" data-testid="comparison-matrix">
            <thead><tr className="border-b border-slate-800 align-top"><th scope="col" className="w-44 p-3"><span className="sr-only">Measure</span></th>
              {columns.map(({ program: p }) => (
                <th key={p.id} scope="col" className="p-3 text-left font-normal"><div className="flex justify-between gap-2"><span className="font-heading font-bold">{p.name}</span><button type="button" aria-label={`Remove ${p.name}, ${p.university_name}`} className="cursor-pointer self-start rounded p-1 hover:bg-secondary" onClick={() => toggle(p.id)}><X className="size-4" /></button></div>
                  <div className="mt-0.5 mb-2 text-xs text-muted-foreground">{p.university_name}, {p.state}</div><MetaBadges meta={p.meta} compact /></th>))}
            </tr></thead>
            <tbody>
              {rows.map((r) => {
                const values = columns.map(r.value), real = values.filter((v): v is number => v != null);
                const top = r.best && columns.length > 1 && real.length && new Set(real).size > 1 ? (r.best === "low" ? Math.min(...real) : Math.max(...real)) : null;
                return <tr key={r.label} className="border-b border-slate-800/60"><th scope="row" className="p-3 text-left font-normal text-muted-foreground">{r.label}</th>
                  {values.map((v, i) => <td key={columns[i].program.id} className={cn("num p-3", v != null && v === top && "text-[#34D399]", v != null && v < 0 && "text-[#F87171]")}>{v == null ? r.none : r.show(v)}{v != null && v === top && <span className="ml-1.5 font-sans text-xs font-normal">best</span>}</td>)}</tr>;
              })}
              <tr><td className="p-3" />{columns.map(({ program: p }) => <td key={p.id} className="p-3"><ButtonLink size="sm" variant="outline" to={`/financial-planner?program=${p.id}`}>Open in planner</ButtonLink></td>)}</tr>
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
