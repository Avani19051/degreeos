// Plays the plan year by year: the cost going out while studying, then the extra pay winning it back.
// Every point is an engine figure: minus the total cost, plus the cumulative gain for that year.
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { gsap, MOTION } from "@/components/landing/motion";
import WaterTank from "@/components/water/WaterTank";
import { Button } from "@/components/ui/button";
import type { AnalysisOutput, ScenarioResult } from "@/types";

const H = 290, L = 76, R = 14, T = 16, B = 30;
const COLOR: Record<string, string> = { base: "#34D399", moderate: "#FBBF24", severe: "#F87171" };
const SECONDS_PER_YEAR = 0.75;
type Point = [x: number, y: number];

/** The value on the line at time x. */
function at(points: Point[], x: number): number {
  const i = points.findIndex(([px]) => px >= x);
  if (i <= 0) return points[i < 0 ? points.length - 1 : 0][1];
  const [x0, y0] = points[i - 1], [x1, y1] = points[i];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

export default function MoneyStory({ out, active, months, fmtCompact, jump }: { out: AnalysisOutput; active: ScenarioResult; months: number; fmtCompact: (usd: number) => string; jump: string | null }) {
  const study = months / 12;
  const lines = useMemo(() => out.scenarios.map((s) => ({ key: s.key, points: [[-study, 0], [0, -out.total_cost_usd], ...s.annual.map((y): Point => [y.year, y.cumulative_usd - out.total_cost_usd])] as Point[] })), [out, study]);
  const end = out.scenarios[0].annual.length;
  const [W, setW] = useState(() => (innerWidth < 640 ? 380 : 720)); // a narrower drawing keeps the labels readable on phones
  useEffect(() => { const q = matchMedia("(max-width: 639px)"), fit = () => setW(q.matches ? 380 : 720); fit(); q.addEventListener("change", fit); return () => q.removeEventListener("change", fit); }, []);
  const [now, setNow] = useState(end);
  const [playing, setPlaying] = useState(false);
  const box = useRef<HTMLElement>(null), clock = useRef<gsap.core.Tween | null>(null), started = useRef(false);

  const stop = () => { clock.current?.kill(); clock.current = null; setPlaying(false); };
  const play = (from: number) => {
    stop();
    const t = { v: from };
    setNow(from); setPlaying(true);
    clock.current = gsap.to(t, { v: end, duration: (end - from) * SECONDS_PER_YEAR, ease: "none", onUpdate: () => setNow(t.v), onComplete: () => { setNow(end); setPlaying(false); } });
  };
  const latest = useRef(play);
  latest.current = play;

  // Plays once when it first scrolls into view, and again when another case is picked.
  useEffect(() => {
    if (!matchMedia(MOTION).matches || !box.current) return;
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); started.current = true; latest.current(-study); } }, { threshold: 0.5 });
    seen.observe(box.current);
    return () => { seen.disconnect(); clock.current?.kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Another case, or a program of a different length: start over if it has been seen, otherwise wait showing the finished picture.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (started.current) latest.current(-study); else setNow(end); }, [active.key, end, study]);
  useEffect(() => { if (jump) box.current?.scrollIntoView({ block: "center" }); }, [jump]);

  const ys = lines.flatMap((l) => l.points.map((p) => p[1]));
  const low = Math.min(0, ...ys) * 1.08, high = Math.max(0, ...ys) * 1.05 || 1;
  const X = (x: number) => L + ((x + study) / (end + study)) * (W - L - R), Y = (y: number) => T + ((high - y) / (high - low)) * (H - T - B);
  const path = (points: Point[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join("");
  const line = lines.find((l) => l.key === active.key) ?? lines[0];
  const color = COLOR[active.key] ?? COLOR.base, value = at(line.points, now);
  const paid = active.payback_months === null ? null : (active.payback_months - months) / 12;
  const past: Point[] = [...line.points.filter(([x]) => x < now), [now, value]];
  const year = Math.max(1, Math.ceil(now));
  const row = active.annual[Math.min(year, end) - 1];

  // The tank holds what has been won back. It starts full to the line, which is the total cost.
  const cost = out.total_cost_usd, held = Math.max(0, value + cost), room = Math.max(cost, ...ys.map((y) => y + cost)) * 1.08;
  const best = Math.max(1, ...out.scenarios.flatMap((s) => s.annual.map((y) => y.incremental_usd)));
  const flow = now > 0 && (playing || now < end) ? Math.max(0, row.incremental_usd) / best : 0;

  let caption: string;
  if (now < 0) caption = "Studying. Tuition, rent and living costs go out, and nothing comes in yet.";
  else if (now >= end) caption = paid !== null ? `Paid back. After ${end} working years you are ${fmtCompact(value)} ahead of staying in India.` : value >= 0 ? `After ${end} working years you are level with staying in India.` : `After ${end} working years you are still ${fmtCompact(-value)} behind staying in India.`;
  else if (active.key === "severe" && now > 3) caption = "The H-1B didn't come through. You are back in India, and the extra pay slows right down.";
  else if (now <= 1) caption = "First working year. The job search eats into your first salary.";
  else if (paid !== null && now >= paid) caption = "The degree has paid for itself. From here on you are ahead.";
  else caption = row.incremental_usd > 0 ? `Working year ${year}. You bring home ${fmtCompact(row.incremental_usd)} more than you would in India.` : `Working year ${year}. You bring home less than you would in India.`;

  const label = now < 0 ? "Studying" : now === 0 ? "Graduation" : `Working year ${Math.min(year, end)}`;
  return (
    <section ref={box} aria-live="off" className="scroll-mt-24 rounded-xl border border-slate-800/90 bg-[#111C2E] p-4" data-testid="money-story">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-bold">Watch your money, year by year</h2><p className="text-sm text-muted-foreground">{active.label}. Compared with staying in India.</p></div>
        <div className="text-right"><p className="text-xs text-muted-foreground" data-testid="story-when">{label}</p><p className="num text-2xl leading-tight" style={{ color: value >= 0 ? "#34D399" : "#F87171" }} data-testid="story-value">{fmtCompact(value)}</p></div>
      </div>
      <div className="mt-3 grid items-center gap-4 sm:grid-cols-[9.5rem_1fr]">
      <figure className="relative h-36 overflow-hidden rounded-b-2xl rounded-t-sm border-x-2 border-b-2 border-slate-500/70 bg-[#0B1220] sm:h-64">
        <WaterTank className="absolute inset-0 size-full" level={held / room} line={cost / room} flow={flow} draining={now < 0 && playing} label={`A tank holding ${fmtCompact(held)}. The line marks the total cost, ${fmtCompact(cost)}.`} />
        <figcaption className="pointer-events-none absolute left-2 text-xs font-medium text-white [text-shadow:0_1px_3px_#000]" style={{ bottom: `calc(${(cost / room) * 100}% + 3px)` }}>Cost {fmtCompact(cost)}</figcaption>
      </figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-0" role="img" aria-label={`${active.label}: you go down ${fmtCompact(out.total_cost_usd)} while studying and end at ${fmtCompact(at(line.points, end))} after ${end} working years.`}>
        <rect x={X(-study)} y={T} width={X(0) - X(-study)} height={H - T - B} fill="#0B1220" />
        <text x={(X(-study) + X(0)) / 2} y={H - 10} textAnchor="middle" fontSize="13" fill="#94A3B8">Study</text>
        {active.annual.map((y) => ((end <= 12 && W > 500) || y.year % 2 === 0) && <text key={y.year} x={X(y.year)} y={H - 10} textAnchor="middle" fontSize="13" fill="#94A3B8">{y.year}</text>)}
        {[high / 1.05, 0, low / 1.08].filter((v, i, all) => all.findIndex((o) => Math.abs(Y(o) - Y(v)) < 16) === i).map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? "#64748B" : "#1E293B"} /><text x={L - 8} y={Y(v) + 4} textAnchor="end" fontSize="12.5" fill="#94A3B8">{v === 0 ? "Level" : fmtCompact(v)}</text></g>)}
        {lines.filter((l) => l !== line).map((l) => <path key={l.key} d={path(l.points)} fill="none" stroke={COLOR[l.key]} strokeOpacity="0.28" strokeWidth="1.5" />)}
        <path d={`${path(past)}L${X(now)} ${Y(0)}L${X(-study)} ${Y(0)}Z`} fill={color} fillOpacity="0.1" />
        <path d={path(past)} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {paid !== null && now >= paid && <g><circle cx={X(paid)} cy={Y(0)} r="6" fill="#111C2E" stroke="#F8FAFC" strokeWidth="2" /><text x={X(paid) + 12} y={Y(0) + 20} fontSize="13" fill="#F8FAFC">Paid back</text></g>}
        <circle cx={X(now)} cy={Y(value)} r="6" fill={color} stroke="#111C2E" strokeWidth="2" />
      </svg>
      </div>
      <p className="mt-3 min-h-10 text-sm sm:min-h-5" data-testid="story-caption">{caption}</p>
      <div className="no-print mt-3 flex items-center gap-3">
        <Button size="icon-sm" variant="secondary" aria-label={playing ? "Pause" : now >= end ? "Play again" : "Play"} data-testid="story-play" onClick={() => playing ? stop() : play(now >= end ? -study : now)}>
          {playing ? <Pause className="size-4" /> : now >= end ? <RotateCcw className="size-4" /> : <Play className="size-4" />}</Button>
        <input type="range" min={-study} max={end} step="any" value={now} aria-label="Move through the years" aria-valuetext={`${label}, ${fmtCompact(value)}`} className="h-9 min-w-0 flex-1 cursor-pointer accent-[#10B981]"
          onChange={(e) => { stop(); setNow(Number(e.target.value)); }} onKeyDown={(e) => { const step = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[e.key]; if (step) { e.preventDefault(); stop(); setNow((n) => Math.min(end, Math.max(-study, n + step))); } }} data-testid="story-scrub" />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">{out.scenarios.map((s) => <span key={s.key} className="inline-flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4" style={{ background: COLOR[s.key], opacity: s.key === active.key ? 1 : 0.45 }} />{s.label}</span>)}</div>
      <p className="mt-2 text-xs text-muted-foreground">The tank drains as you pay for the degree, then refills from your extra pay. Past the line, you are ahead. Amounts are simply added up. NPV above also discounts later years, so it is lower. Loan interest is not included.</p>
    </section>
  );
}
