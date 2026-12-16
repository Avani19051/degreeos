// The analyst workspace: every engine input on the left, live results on the right.
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import EmiBreakdownCard from "@/components/finance/EmiBreakdownCard";
import MathTransparency from "@/components/finance/MathTransparency";
import MetricTile from "@/components/finance/MetricTile";
import Count from "@/components/shared/Count";
import MoneyStory from "@/components/finance/MoneyStory";
import StressTestScenarios from "@/components/finance/StressTestScenarios";
import { MetaBadges } from "@/components/shared/Badges";
import { Loading, Page, Problem } from "@/components/shared/Page";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCurrency } from "@/context/CurrencyContext";
import { apiGet, apiPost } from "@/lib/api";
import { useDebounced } from "@/lib/debounce";
import { setChatPage } from "@/lib/chatPage";
import { useMe } from "@/lib/useMe";
import { months } from "@/lib/utils";
import { inputsFromProgram, type Analysis, type AnalysisInput, type AnalysisOutput, type Client, type Program, type ProgramList } from "@/types";

type NumKey = { [K in keyof AnalysisInput]: AnalysisInput[K] extends number ? K : never }[keyof AnalysisInput];
interface Field { key: NumKey; label: string; unit: "usd" | "pct" | "mo" | "yr"; min?: number; max?: number }
const GROUPS: { title: string; fields: Field[] }[] = [
  { title: "Cost of the degree", fields: [
    { key: "tuition_usd", label: "Total tuition", unit: "usd", min: 1 }, { key: "program_months", label: "Program length", unit: "mo", min: 1, max: 72 },
    { key: "living_cost_monthly_usd", label: "Living costs per month", unit: "usd" }, { key: "health_insurance_annual_usd", label: "Health insurance per year", unit: "usd" },
    { key: "one_time_costs_usd", label: "Visa, travel, deposits", unit: "usd" }, { key: "forex_buffer_pct", label: "Price and forex buffer", unit: "pct", max: 25 } ] },
  { title: "Paying for it", fields: [
    { key: "personal_savings_usd", label: "Your savings", unit: "usd" }, { key: "scholarship_usd", label: "Scholarship", unit: "usd" },
    { key: "loan_interest_rate_annual", label: "Loan interest rate", unit: "pct", max: 25 }, { key: "loan_term_months", label: "Loan term", unit: "mo", min: 12, max: 360 } ] },
  { title: "After graduating", fields: [
    { key: "expected_salary_usd", label: "Starting salary", unit: "usd", min: 1 }, { key: "job_search_months", label: "Job search", unit: "mo", max: 12 },
    { key: "living_cost_us_annual", label: "US living costs per year", unit: "usd" }, { key: "current_salary_home_usd", label: "Yearly pay if you stay home", unit: "usd" },
    { key: "salary_growth_rate", label: "Salary growth", unit: "pct", max: 25 }, { key: "tax_rate_us", label: "US tax rate", unit: "pct", max: 50 },
    { key: "discount_rate", label: "Discount rate", unit: "pct", max: 25 }, { key: "horizon_years", label: "Years after graduating", unit: "yr", min: 1, max: 20 } ] },
];
const FIELDS = GROUPS.flatMap((g) => g.fields);
const UNIT = { usd: "$", pct: "%", mo: "months", yr: "years" };
const shown = (f: Field, v: number) => String(f.unit === "pct" ? +(v * 100).toFixed(2) : v);
const BLANK: AnalysisInput = { ...inputsFromProgram({ id: "", name: "Custom program", university_name: "your numbers", tuition_total_usd: 50_000, duration_months: 20, living_monthly_usd: 1_800, avg_starting_salary_usd: 105_000 } as Program), title: "My plan" };

/** Text in the form becomes engine input, or a message per bad field. */
function parse(text: Record<string, string>, programId: string): { input: AnalysisInput | null; errors: Record<string, string> } {
  const errors: Record<string, string> = {}, out: Record<string, unknown> = { program_id: programId, title: "" };
  for (const f of FIELDS) {
    const n = Number(text[f.key]), min = f.min ?? 0, whole = f.unit === "mo" || f.unit === "yr";
    if (text[f.key]?.trim() === "" || !Number.isFinite(n)) errors[f.key] = "Enter a number";
    else if (n < min || (f.max !== undefined && n > f.max)) errors[f.key] = f.max !== undefined ? `From ${min} to ${f.max}` : `At least ${min}`;
    else if (whole && !Number.isInteger(n)) errors[f.key] = "Use a whole number";
    else out[f.key] = f.unit === "pct" ? n / 100 : n;
  }
  return { input: Object.keys(errors).length ? null : (out as unknown as AnalysisInput), errors };
}
const VERDICT = {
  comfortable: { Icon: CheckCircle2, cls: "text-[#34D399]", text: "Repayment looks comfortable" }, stretch: { Icon: AlertTriangle, cls: "text-[#FBBF24]", text: "Repayment is a stretch" },
  risky: { Icon: XCircle, cls: "text-[#F87171]", text: "Repayment looks risky" },
};

export default function FinancialPlanner() {
  const [search, setSearch] = useSearchParams();
  const { fmt, fmtCompact } = useCurrency();
  const { signedIn, isConsultant } = useMe();
  const cache = useQueryClient();
  const programId = search.get("program") ?? "", analysisId = search.get("analysis") ?? "";
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(FIELDS.map((f) => [f.key, shown(f, BLANK[f.key])])));
  const [title, setTitle] = useState("My plan");
  const [clientId, setClientId] = useState(search.get("client") ?? "");
  const [scenario, setScenario] = useState("base");
  // A link from the chat can open a case directly, for example ?scenario=severe.
  const asked = search.get("scenario");
  useEffect(() => { if (asked) setScenario(asked); }, [asked]);

  const programs = useQuery({ queryKey: ["all-programs"], queryFn: async () => {
    const first = await apiGet<ProgramList>("/programs?sort=ranking&limit=100"), items = [...first.items];
    while (items.length < first.total) {
      const next = (await apiGet<ProgramList>(`/programs?sort=ranking&limit=100&offset=${items.length}`)).items;
      if (!next.length) break;
      items.push(...next);
    }
    return items;
  } });
  const program = useQuery({ queryKey: ["program", programId], queryFn: () => apiGet<Program>(`/programs/${programId}`), enabled: !!programId });
  const saved = useQuery({ queryKey: ["analysis", analysisId], queryFn: () => apiGet<Analysis>(`/analyses/${analysisId}`), enabled: !!analysisId && signedIn });
  const clients = useQuery({ queryKey: ["clients"], queryFn: () => apiGet<Client[]>("/clients"), enabled: isConsultant });

  const fill = (i: AnalysisInput, name: string) => { setText(Object.fromEntries(FIELDS.map((f) => [f.key, shown(f, i[f.key])]))); setTitle(name.slice(0, 120)); };
  useEffect(() => { if (program.data && !analysisId) { const i = inputsFromProgram(program.data); fill(i, i.title); } }, [program.data, analysisId]);
  useEffect(() => { if (saved.data) { fill(saved.data.inputs, saved.data.title); setClientId(saved.data.client_id ?? ""); } }, [saved.data]);

  const { input, errors } = parse(text, programId || saved.data?.program_id || "");
  const debounced = useDebounced(JSON.stringify(input), 300);
  const result = useQuery({ queryKey: ["analyze", debounced], queryFn: () => apiPost<AnalysisOutput>("/analyze", JSON.parse(debounced)), enabled: debounced !== "null", placeholderData: (p) => p, retry: false });
  useEffect(() => { setChatPage({ program_id: programId, inputs: JSON.parse(debounced) }); return () => setChatPage({}); }, [programId, debounced]);
  const save = useMutation({
    mutationFn: () => apiPost<Analysis>("/analyses", { title: title.trim(), program_id: input!.program_id, client_id: isConsultant && clientId ? clientId : null, inputs: input }),
    onSuccess: () => { cache.invalidateQueries({ queryKey: ["analyses"] }); cache.invalidateQueries({ queryKey: ["client-analyses"] }); toast.success("Analysis saved"); },
    onError: (e) => toast.error("Could not save", { description: e.message }),
  });

  const out = result.data, active = out?.scenarios.find((s) => s.key === scenario) ?? out?.scenarios[0];
  const verdict = VERDICT[(out?.affordability.verdict ?? "stretch") as keyof typeof VERDICT];
  return (
    <Page title="Financial planner" lead="Change any number and everything recalculates. Amounts are entered in US dollars." testid="financial-planner-page">
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <form className="space-y-5 self-start rounded-xl border border-slate-800/90 bg-card p-4" onSubmit={(e) => e.preventDefault()} data-testid="planner-form">
          <div>
            <Label htmlFor="planner-program">Program</Label>
            <NativeSelect id="planner-program" className="mt-1" value={programId || saved.data?.program_id || ""} data-testid="planner-program-select"
              onChange={(e) => { const next: Record<string, string> = {}; if (e.target.value) next.program = e.target.value; if (clientId) next.client = clientId; setSearch(next, { replace: true }); if (!e.target.value) fill(BLANK, BLANK.title); }}>
              <option value="">Your own numbers</option>
              {programs.data?.map((p) => <option key={p.id} value={p.id}>{p.university_name}: {p.name}</option>)}
            </NativeSelect>
            {program.data && <div className="mt-2"><MetaBadges meta={program.data.meta} /></div>}
            {!!program.data?.sources?.length && (
              <details className="mt-3 text-sm" data-testid="program-sources"><summary className="cursor-pointer text-[#38BDF8]">Where these numbers come from</summary>
                <div className="mt-2 space-y-2 text-muted-foreground"><p>{program.data.salary_note}</p>{program.data.notes.map((n) => <p key={n}>{n}</p>)}
                  <ul className="space-y-1">{program.data.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="text-[#38BDF8] underline">{s.title}</a></li>)}</ul></div></details>
            )}
          </div>
          {GROUPS.map((g) => (
            <fieldset key={g.title}>
              <legend className="mb-3 font-heading text-sm font-bold">{g.title}</legend>
              <div className="grid grid-cols-2 gap-3">
                {g.fields.map((f) => (
                  <div key={f.key} className="flex flex-col justify-end">
                    <Label htmlFor={f.key} className="text-xs font-normal text-muted-foreground">{f.label}</Label>
                    <div className="relative mt-1">
                      {f.unit === "usd" && <span aria-hidden className="absolute top-2 left-2.5 text-sm text-muted-foreground">$</span>}
                      <Input id={f.key} inputMode="decimal" autoComplete="off" className={`num ${f.unit === "usd" ? "pl-6" : f.unit === "pct" ? "pr-7" : "pr-16"}`} value={text[f.key]} aria-invalid={!!errors[f.key]} aria-describedby={errors[f.key] ? `${f.key}-error` : undefined}
                        onChange={(e) => setText((t) => ({ ...t, [f.key]: e.target.value }))} data-testid={`planner-input-${f.key}`} />
                      {f.unit !== "usd" && <span aria-hidden className="absolute top-2 right-2.5 text-sm text-muted-foreground">{UNIT[f.unit]}</span>}
                    </div>
                    {errors[f.key] && <p id={`${f.key}-error`} className="mt-1 text-xs text-[#F87171]">{errors[f.key]}</p>}
                  </div>
                ))}
              </div>
            </fieldset>
          ))}
        </form>

        <div className="min-w-0 space-y-5" aria-live="polite">
          {(program.isError || saved.isError) && <Problem error={program.error ?? saved.error} />}
          {result.isError && <Problem error={result.error} retry={() => result.refetch()} />}
          {Object.keys(errors).length > 0 && <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">Fix the marked fields to update the results below.</p>}
          {!out && !result.isError && <Loading>Calculating</Loading>}
          {out && active && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-800/90 bg-card p-4" data-testid="affordability-card">
                <div><p className={`flex items-center gap-2 font-heading text-lg font-bold ${verdict.cls}`}><verdict.Icon className="size-5" />{verdict.text}</p>
                  <p className="mt-1 text-sm text-muted-foreground">The EMI takes {Math.round(out.affordability.dti_ratio * 100)}% of what is left in year one after tax and US living costs.</p>
                  {out.affordability.notes.map((n) => <p key={n} className="mt-1 text-sm text-muted-foreground">{n}</p>)}</div>
              </div>
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <MetricTile label="Total cost" value={<Count value={out.total_cost_usd} format={fmtCompact} />} sub={`Loan ${fmtCompact(out.funding.loan_usd)}`} testid="metric-total-cost" />
                <MetricTile label="Monthly EMI" value={<Count value={active.emi_monthly_usd} format={fmt} />} sub={`Over ${out.loan.payoff_years} years`} testid="metric-emi" />
                <MetricTile label="Net present value" value={<Count value={active.npv_usd} format={fmtCompact} />} tone={active.npv_usd >= 0 ? "positive" : "negative"} sub={`ROI ${Math.round(active.roi_percent)}%`} testid="metric-npv" />
                <MetricTile label="Payback" value={months(active.payback_months)} sub="From the first day" testid="metric-payback" />
              </div>
              <section><h2 className="mb-2 font-bold">What if it goes wrong?</h2>
                <StressTestScenarios scenarios={out.scenarios} selected={active.key} onSelect={setScenario} fmtCompact={fmtCompact} />
                <p className="mt-2 text-sm text-muted-foreground">{active.description} The tiles above show this case.</p></section>
              <MoneyStory out={out} active={active} months={input?.program_months ?? 24} fmtCompact={fmtCompact} jump={asked} />
              <EmiBreakdownCard loan={out.loan} fmt={fmt} fmtCompact={fmtCompact} />
              <MathTransparency formulas={out.formulas} assumptions={out.assumptions} costBreakdown={out.cost_breakdown} fmt={fmt} />
              <section className="rounded-xl border border-slate-800/90 bg-card p-4" data-testid="save-panel">
                <h2 className="mb-3 font-bold">Save this analysis</h2>
                {signedIn ? (
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-56 flex-1"><Label htmlFor="save-title" className="text-xs font-normal text-muted-foreground">Name</Label><Input id="save-title" className="mt-1" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} data-testid="save-title-input" /></div>
                    {isConsultant && <div className="min-w-44"><Label htmlFor="save-client" className="text-xs font-normal text-muted-foreground">Client</Label>
                      <NativeSelect id="save-client" className="mt-1" value={clientId} onChange={(e) => setClientId(e.target.value)} data-testid="save-client-select"><option value="">No client</option>{clients.data?.filter((c) => c.status === "active" || c.id === clientId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect></div>}
                    <Button size="sm" disabled={!input || !title.trim() || save.isPending} onClick={() => save.mutate()} data-testid="save-analysis-button">{save.isPending ? "Saving" : "Save analysis"}</Button>
                    {save.data && <ButtonLink size="sm" variant="outline" to={`/report/${save.data.id}`} data-testid="open-report-link">Open report</ButtonLink>}
                  </div>
                ) : <ButtonLink size="sm" to="/sign-in">Sign in to save</ButtonLink>}
              </section>
            </>
          )}
        </div>
      </div>
    </Page>
  );
}
