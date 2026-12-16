// Public landing page. The three scroll scenes draw one worked example straight from the finance engine.
import { useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, CircleDashed } from "lucide-react";
import { gsap, useGlobe, useGsap, useSmoothScroll } from "@/components/landing/motion";
import { useRiver } from "@/components/water/useRiver";
import MetricTile from "@/components/finance/MetricTile";
import { MetaBadges } from "@/components/shared/Badges";
import { ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCurrency } from "@/context/CurrencyContext";
import { apiGet, apiPost } from "@/lib/api";
import { useDebounced } from "@/lib/debounce";
import { useMe } from "@/lib/useMe";
import { cn, months } from "@/lib/utils";
import { inputsFromProgram, type AnalysisInput, type AnalysisOutput, type DataSource, type Program, type ProgramList } from "@/types";

const quick = (tuition: number, salary: number, savings: number): AnalysisInput => ({
  ...inputsFromProgram({ id: "", name: "Example", university_name: "", tuition_total_usd: tuition, duration_months: 20, living_monthly_usd: 1800, avg_starting_salary_usd: salary } as Program),
  title: "Example", personal_savings_usd: savings,
});
const EXAMPLE = quick(50_000, 105_000, 10_000);
const useAnalysis = (input: AnalysisInput) => useQuery({ queryKey: ["analyze", JSON.stringify(input)], queryFn: () => apiPost<AnalysisOutput>("/analyze", input), placeholderData: (p) => p, enabled: input.tuition_usd > 0 && input.expected_salary_usd > 0 });

function Hero() {
  const { signedIn } = useMe();
  const root = useRef<HTMLElement>(null), river = useRiver();
  useGsap(root, () => {
    gsap.timeline({ defaults: { ease: "power3.out" } })
      .from("[data-line]", { yPercent: 110, duration: 1, stagger: 0.11 })
      .from("[data-after]", { opacity: 0, y: 14, duration: 0.6, stagger: 0.1 }, "-=0.45");
    gsap.to("[data-hero-copy]", { yPercent: -18, opacity: 0.15, ease: "none", scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true } });
  }, []);
  return (
    <section ref={root} className="relative isolate flex min-h-[calc(100svh-3.5rem)] items-end overflow-hidden lg:items-center" data-testid="landing-hero">
      <canvas ref={river} className="absolute inset-0 -z-20 size-full" aria-hidden data-testid="river" />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-[#090D16] via-[#090D16]/55 to-transparent lg:bg-linear-to-r lg:from-[#090D16] lg:via-[#090D16]/60" aria-hidden />
      <div data-hero-copy className="mx-auto w-full max-w-7xl px-4 pt-64 pb-12 sm:px-6 lg:px-8 lg:py-16">
        <h1 className="text-[clamp(1.6rem,8.8vw,5rem)] lg:text-[clamp(3rem,5.6vw,5rem)] leading-[1.06] font-bold">
          {["Know what your", "degree pays before", "you sign the loan."].map((line) => <span key={line} className="block overflow-hidden pb-[0.08em]"><span data-line className="block">{line}</span></span>)}
        </h1>
        <p data-after className="mt-5 max-w-lg text-lg leading-relaxed text-slate-300">The full cost of a US master&apos;s, the EMI, the year it pays for itself, and what happens if the visa does not come through.</p>
        <div data-after className="mt-7 flex flex-wrap gap-3">
          <ButtonLink size="lg" to="/programs" data-testid="hero-cta-discovery">Explore programs</ButtonLink>
          {signedIn ? <ButtonLink size="lg" variant="outline" className="bg-[#090D16]/60" to="/financial-planner" data-testid="hero-cta-planner">Open the planner</ButtonLink> : <ButtonLink size="lg" variant="outline" className="bg-[#090D16]/60" to="/sign-up" data-testid="hero-cta-signup">Create free account</ButtonLink>}
        </div>
      </div>
    </section>
  );
}

/** A tall section whose content stays on screen while the visitor scrolls through it. */
function Scene({ refer, title, text, children, testid }: { refer: React.RefObject<HTMLElement | null>; title: string; text: ReactNode; children: ReactNode; testid: string }) {
  return (
    <section ref={refer} className="motion-safe:h-[240vh]" data-testid={testid}>
      <div className="flex flex-col justify-center py-16 motion-safe:sticky motion-safe:top-14 motion-safe:h-[calc(100svh-3.5rem)] motion-safe:py-6">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_1.35fr] lg:gap-16 lg:px-8">
          <div><h2 className="text-[clamp(1.75rem,3.6vw,3rem)] leading-[1.1] font-bold">{title}</h2><div className="mt-3 max-w-md leading-relaxed text-slate-300 lg:mt-5 lg:text-lg">{text}</div></div>
          <div className="min-w-0">{children}</div>
        </div>
      </div>
    </section>
  );
}
const scrub = (trigger: HTMLElement) => ({ trigger, start: "top top+=56", end: "bottom bottom", scrub: 0.6 });

const BILL = [["Tuition", "#0F766E"], ["Living costs", "#10B981"], ["Health insurance", "#38BDF8"], ["Visa, travel, deposits", "#FBBF24"], ["Price and forex buffer", "#94A3B8"]];
function BillScene({ out }: { out: AnalysisOutput }) {
  const root = useRef<HTMLElement>(null), total = useRef<HTMLSpanElement>(null), { fmtCompact, currency, rate } = useCurrency();
  const lines = out.cost_breakdown, share = (n: number) => (n / out.total_cost_usd) * 100;
  useGsap(root, (el) => {
    const bars = gsap.utils.toArray<HTMLElement>("[data-bar]", el), rows = gsap.utils.toArray<HTMLElement>("[data-row]", el);
    const sum = { v: lines[0].amount_usd }, tl = gsap.timeline({ defaults: { ease: "power1.inOut" }, scrollTrigger: scrub(el) });
    const write = () => { if (total.current) total.current.textContent = fmtCompact(sum.v); };
    write();
    tl.to({}, { duration: 0.35 });
    let running = lines[0].amount_usd;
    lines.slice(1).forEach((l, i) => {
      running += l.amount_usd;
      tl.from(bars[i + 1], { scaleY: 0, duration: 1 }).from(rows[i + 1], { opacity: 0.12, duration: 0.6 }, "<").to(sum, { v: running, duration: 1, onUpdate: write }, "<");
    });
    tl.to({}, { duration: 0.6 });
    return () => { if (total.current) total.current.textContent = fmtCompact(out.total_cost_usd); };
  }, [out, currency, rate]);
  return (
    <Scene refer={root} testid="scene-bill" title="The brochure shows one number." text="Tuition is only part of the bill. Rent, insurance, flights and a weaker rupee stack on top of it.">
      <div className="flex items-stretch gap-5 sm:gap-10">
        <div className="flex h-[46svh] w-24 shrink-0 flex-col-reverse gap-[3px] sm:w-40 lg:h-[62svh]" aria-hidden>{lines.map((l, i) => <div key={l.label} data-bar className="origin-bottom first:rounded-b-lg last:rounded-t-lg" style={{ height: `${share(l.amount_usd)}%`, background: BILL[i][1] }} />)}</div>
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <p><span className="text-sm text-muted-foreground">What you really pay</span><br /><span ref={total} className="font-heading text-[clamp(2.2rem,6vw,4.5rem)] leading-none font-bold tabular-nums">{fmtCompact(out.total_cost_usd)}</span></p>
          <ul className="space-y-2.5 text-sm sm:text-base">{lines.map((l, i) => <li key={l.label} data-row className="flex items-center gap-2.5"><i className="size-3 shrink-0 rounded-sm" style={{ background: BILL[i][1] }} /><span className="min-w-0 flex-1">{BILL[i][0]}</span><span className="font-semibold tabular-nums">{fmtCompact(l.amount_usd)}</span></li>)}</ul>
        </div>
      </div>
    </Scene>
  );
}

function PaybackScene({ out, input }: { out: AnalysisOutput; input: AnalysisInput }) {
  const root = useRef<HTMLElement>(null), year = useRef<HTMLSpanElement>(null), { fmtCompact } = useCurrency();
  // Position over time: the cost builds up while studying, then each working year pays some back.
  const start = input.program_months / 12, points: [number, number][] = [[0, 0], [start, -out.total_cost_usd], ...out.roi.annual.map((r): [number, number] => [start + r.year, r.cumulative_usd - out.total_cost_usd])];
  const end = points.at(-1)![0], top = Math.max(...points.map((p) => p[1])), low = -out.total_cost_usd, W = 640, H = 400;
  const x = (t: number) => (t / end) * W, y = (v: number) => 14 + ((top - v) / (top - low)) * (H - 28);
  const path = points.map(([t, v], i) => `${i ? "L" : "M"}${x(t).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const payback = out.roi.payback_months == null ? null : out.roi.payback_months / 12;
  useGsap(root, (el) => {
    const line = el.querySelector<SVGPathElement>("[data-path]")!, dot = el.querySelector("[data-dot]")!, length = line.getTotalLength(), p = { v: 0 };
    const draw = () => {
      const at = line.getPointAtLength(length * p.v), t = (at.x / W) * end;
      gsap.set(line, { strokeDashoffset: length * (1 - p.v) });
      gsap.set(dot, { attr: { cx: at.x, cy: at.y } });
      gsap.set("[data-area]", { attr: { width: Math.max(0, at.x) } });
      gsap.set("[data-mark]", { opacity: payback != null && t >= payback ? 1 : 0 });
      if (year.current) year.current.textContent = t.toFixed(1);
    };
    gsap.set(line, { strokeDasharray: length });
    draw();
    gsap.timeline({ scrollTrigger: scrub(el) }).to(p, { v: 1, duration: 1, ease: "none", onUpdate: draw }).to({}, { duration: 0.15 });
    return () => { if (year.current) year.current.textContent = end.toFixed(1); };
  }, [out]);
  return (
    <Scene refer={root} testid="scene-payback" title="Then it has to climb back out." text={<>You start in debt. Each working year pays some of it back, until you are ahead of staying home.{payback != null && <> In this example that takes <strong className="text-foreground">{payback.toFixed(1)} years</strong> from the first day of class.</>}</>}>
      <p className="mb-2 text-sm text-muted-foreground">Year <span ref={year} className="font-heading text-2xl font-bold text-foreground tabular-nums">{end.toFixed(1)}</span></p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img" aria-label={`Position over ${end.toFixed(0)} years, from ${fmtCompact(low)} to ${fmtCompact(points.at(-1)![1])}`}>
        <defs><clipPath id="drawn"><rect data-area x="0" y="0" width={W} height={H} /></clipPath><clipPath id="above"><rect x="0" y="0" width={W} height={y(0)} /></clipPath><clipPath id="below"><rect x="0" y={y(0)} width={W} height={H} /></clipPath></defs>
        <g clipPath="url(#drawn)"><path d={`${path}L${W},${y(0)}L0,${y(0)}Z`} fill="#F87171" fillOpacity=".16" clipPath="url(#below)" /><path d={`${path}L${W},${y(0)}L0,${y(0)}Z`} fill="#10B981" fillOpacity=".2" clipPath="url(#above)" /></g>
        <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="#64748B" strokeWidth="1.5" />
        <path data-path d={path} fill="none" stroke="#F8FAFC" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
        {payback != null && <g data-mark><line x1={x(payback)} x2={x(payback)} y1={y(0) - 64} y2={y(0)} stroke="#34D399" strokeWidth="2" /><circle cx={x(payback)} cy={y(0)} r="7" fill="#34D399" /><text x={x(payback) - 10} y={y(0) - 48} textAnchor="end" fill="#34D399" fontSize="21" fontWeight="600">Paid back</text></g>}
        <circle data-dot cx={W} cy={y(points.at(-1)![1])} r="8" fill="#F8FAFC" />
      </svg>
      <div className="mt-2 flex justify-between text-sm text-muted-foreground"><span>First day of class</span><span>{input.horizon_years} years after graduating</span></div>
    </Scene>
  );
}

function StressScene({ out }: { out: AnalysisOutput }) {
  const root = useRef<HTMLElement>(null), { fmtCompact } = useCurrency(), values = out.scenarios.map((s) => s.npv_usd);
  const top = Math.max(...values, 0), low = Math.min(...values, 0), span = top - low || 1, zero = (top / span) * 100;
  const names = ["As planned", "Slow start", "No H-1B"];
  useGsap(root, (el) => {
    const tl = gsap.timeline({ scrollTrigger: scrub(el) });
    gsap.utils.toArray<HTMLElement>("[data-npv]", el).forEach((bar, i) => tl.from(bar, { scaleY: 0, duration: 1, ease: "power2.out" }).from(`[data-npv-label="${i}"]`, { opacity: 0, duration: 0.4 }, "-=0.5"));
    tl.to({}, { duration: 0.5 });
  }, [out]);
  return (
    <Scene refer={root} testid="scene-stress" title="Now break the plan." text="A lower salary and a slow job search hurt. Missing the H-1B and going home after three years can undo the whole investment. See that before you borrow.">
      <div className="relative grid h-[44svh] grid-cols-3 gap-4 sm:gap-8 lg:h-[56svh]">
        <div className="absolute inset-x-0 border-t border-slate-500" style={{ top: `${zero}%` }} aria-hidden />
        {out.scenarios.map((s, i) => { const up = s.npv_usd >= 0, h = (Math.abs(s.npv_usd) / span) * 100; return (
          <div key={s.key} className="relative"><div data-npv className={cn("absolute inset-x-0", up ? "origin-bottom rounded-t-lg bg-[#10B981]" : "origin-top rounded-b-lg bg-[#F87171]")} style={{ top: `${up ? zero - h : zero}%`, height: `${h}%` }} />
            <p data-npv-label={i} className={cn("absolute inset-x-0 px-1 text-center font-heading text-base font-bold tabular-nums sm:text-2xl", h > 16 && "text-[#052e2b]", h > 16 && !up && "text-[#3b0a0a]")} style={up ? { top: `calc(${zero - h}% + ${h > 16 ? "0.6rem" : "-2rem"})` } : { top: h > 16 ? `calc(${zero}% + 0.6rem)` : `calc(${zero}% - 2.2rem)` }}>{fmtCompact(s.npv_usd)}</p></div>); })}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-4 text-center text-sm sm:gap-8 sm:text-base">{names.map((n) => <span key={n}>{n}</span>)}</div>
      <p className="mt-3 text-sm text-muted-foreground">Net present value over ten working years, compared with staying home.</p>
    </Scene>
  );
}

function Simulator() {
  const { fmt, fmtCompact } = useCurrency();
  const [v, setV] = useState({ tuition: "50000", salary: "105000", savings: "10000" });
  const n = useDebounced(v, 300), { data } = useAnalysis(quick(Number(n.tuition) || 0, Number(n.salary) || 0, Math.max(0, Number(n.savings) || 0)));
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28" data-testid="quick-simulator">
      <h2 className="text-[clamp(1.75rem,3.6vw,3rem)] leading-[1.1] font-bold">Put your own numbers in.</h2>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">{([["tuition", "Total tuition"], ["salary", "Starting salary"], ["savings", "Your savings"]] as const).map(([k, label]) => <div key={k}><Label htmlFor={`sim-${k}`}>{label} ($)</Label><Input id={`sim-${k}`} type="number" min={k === "savings" ? 0 : 1} className="num mt-1.5 h-12 text-lg" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} data-testid={`sim-${k}-input`} /></div>)}</div>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-live="polite">
        <MetricTile label="Total cost" value={fmtCompact(data?.total_cost_usd ?? NaN)} testid="sim-total-cost" /><MetricTile label="Monthly EMI" value={fmt(data?.loan.emi_monthly_usd ?? NaN)} testid="sim-emi" />
        <MetricTile label="Net present value" value={fmtCompact(data?.roi.npv_usd ?? NaN)} tone={(data?.roi.npv_usd ?? 0) >= 0 ? "positive" : "negative"} testid="sim-npv" /><MetricTile label="Payback" value={data ? months(data.roi.payback_months) : "—"} testid="sim-payback" />
      </div>
      <p className="mt-4 text-sm text-muted-foreground">Assumes 20 months of study, an 8% loan over 10 years and 25% US tax. <ButtonLink variant="ghost" size="xs" className="text-sm text-[#38BDF8]" to="/financial-planner" data-testid="sim-planner-link">Change everything in the planner</ButtonLink></p>
    </section>
  );
}

function ProgramRail() {
  const root = useRef<HTMLElement>(null), track = useRef<HTMLDivElement>(null), { fmtCompact } = useCurrency();
  const { data } = useQuery({ queryKey: ["landing-programs"], queryFn: () => apiGet<ProgramList>("/programs?data=real&sort=tuition_asc&limit=12") });
  const items = data?.items ?? [];
  useGsap(root, (el) => {
    if (!items.length || !matchMedia("(min-width: 1024px)").matches) return; // phones swipe the row instead
    const shift = () => Math.max(0, track.current!.scrollWidth - innerWidth + 32);
    gsap.fromTo(track.current, { x: 0 }, { x: () => -shift(), ease: "none", scrollTrigger: { trigger: el, start: "top 75%", end: "bottom 15%", scrub: 0.6, invalidateOnRefresh: true } });
    gsap.utils.toArray<HTMLElement>("[data-card]", el).forEach((card) => {
      const to = gsap.quickTo(card, "y", { duration: 0.35, ease: "power2.out" });
      card.addEventListener("pointerenter", () => to(-8)); card.addEventListener("pointerleave", () => to(0));
    });
  }, [items.length]);
  return (
    <section ref={root} className="overflow-x-clip py-16" data-testid="program-rail">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><h2 className="text-[clamp(1.75rem,3.6vw,3rem)] leading-[1.1] font-bold">Real programs, with receipts.</h2><p className="mt-3 max-w-xl text-slate-300">Tuition and living costs read from each university's own pages, with links so you can check them. Another 200 demo programs are there to practise on.</p></div>
      <div className="mt-8 max-lg:snap-x max-lg:overflow-x-auto"><div ref={track} className="flex w-max gap-4 px-4 pb-3 sm:px-6 lg:px-8">{items.map((p) => (
        <ButtonLink key={p.id} data-card variant="ghost" to={`/financial-planner?program=${p.id}`} className="block h-auto w-72 snap-center rounded-xl border border-slate-800 bg-card p-5 text-left font-normal whitespace-normal hover:border-slate-600 hover:bg-card">
          <span className="block font-heading text-lg leading-snug font-bold">{p.name}</span><span className="mt-1 block min-h-10 text-sm text-muted-foreground">{p.university_name}, {p.state}</span>
          <span className="my-4 flex justify-between text-sm"><span>Tuition and fees<br /><b className="text-base">{fmtCompact(p.tuition_total_usd)}</b></span><span className="text-right">Living, per month<br /><b className="text-base">{fmtCompact(p.living_monthly_usd)}</b></span></span><MetaBadges meta={p.meta} compact />
        </ButtonLink>))}</div></div>
    </section>
  );
}

function Closing() {
  const globe = useGlobe();
  const { data } = useQuery({ queryKey: ["data-sources"], queryFn: () => apiGet<DataSource[]>("/data-sources") });
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-[clamp(1.75rem,3.6vw,3rem)] leading-[1.1] font-bold">Made for everyone at the table.</h2>
        <dl className="mt-8 divide-y divide-slate-800 border-y border-slate-800">{[["Students", "Compare up to four programs on the same assumptions and save every version of the plan."], ["Parents and sponsors", "See the EMI, how long it lasts, and what the family would carry if things go wrong."], ["Consultants", "Keep each client's records private, run their numbers and hand over a report with your agency's name on it."]].map(([k, t]) => <div key={k} className="grid gap-1 py-6 md:grid-cols-[18rem_1fr]"><dt className="font-heading text-xl font-bold">{k}</dt><dd className="max-w-2xl text-slate-300">{t}</dd></div>)}</dl>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8" data-testid="data-sources-strip">
        <h2 className="text-2xl font-bold">What is connected today</h2>
        <ul className="mt-5 grid gap-x-10 gap-y-3 sm:grid-cols-2">{data?.map((s) => <li key={s.name} className="flex items-start gap-3 text-sm">{s.status === "active" ? <BadgeCheck className="mt-0.5 size-4 shrink-0 text-accent" /> : <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}<span><span className="font-medium">{s.name}</span><span className="text-muted-foreground">, {s.status === "active" ? "in use" : "planned"}</span></span></li>)}</ul>
      </section>
      <section className="relative isolate overflow-hidden" data-testid="closing">
        <div ref={globe} className="absolute inset-0 -z-20" aria-hidden /><div className="absolute inset-0 -z-10 bg-linear-to-r from-[#090D16] via-[#090D16]/70 to-transparent" aria-hidden />
        <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8 lg:py-40">
        <h2 className="max-w-4xl text-[clamp(2.2rem,6vw,4.6rem)] leading-[1.05] font-bold">Run the numbers before the bank does.</h2>
        <div className="mt-8"><ButtonLink size="lg" to="/financial-planner">Open the planner</ButtonLink></div>
        </div>
      </section>
    </>
  );
}

export default function Landing() {
  useSmoothScroll();
  const { data } = useAnalysis(EXAMPLE);
  return (
    <div data-testid="landing-page">
      <Hero />
      {data ? <><BillScene out={data} /><PaybackScene out={data} input={EXAMPLE} /><StressScene out={data} /></> : <div className="h-screen" />}
      <Simulator />
      <ProgramRail />
      <Closing />
    </div>
  );
}
