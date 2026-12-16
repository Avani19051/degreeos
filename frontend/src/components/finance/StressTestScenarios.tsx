// The three canonical scenarios — base, moderate stress, severe downside —
// rendered as selectable cards; selection drives the scenario detail panel.
import { cn } from "@/lib/utils";
import type { ScenarioResult } from "@/types";

export default function StressTestScenarios({
  scenarios,
  selected,
  onSelect,
  fmtCompact,
}: {
  scenarios: ScenarioResult[];
  selected: string;
  onSelect: (key: string) => void;
  fmtCompact: (usd: number) => string;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3" data-testid="stress-test-scenarios">
      {scenarios.map((s) => {
        const active = s.key === selected;
        const npvPositive = s.npv_usd >= 0;
        return (
          <button
            key={s.key}
            type="button"
            onClick={() => onSelect(s.key)}
            data-testid={`scenario-button-${s.key}`}
            className={cn(
              "rounded-xl border p-3 text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]",
              active ? "border-accent/60 bg-accent/10 ring-1 ring-accent/40" : "border-slate-800/90 bg-[#111C2E] hover:border-slate-700",
            )}
          >
            <p className="text-sm font-semibold">{s.label}</p>
            <p className="num mt-1 text-lg" style={{ color: npvPositive ? "#34D399" : "#F87171" }}>
              NPV {fmtCompact(s.npv_usd)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Payback {s.payback_months === null ? "beyond horizon" : `${Math.round(s.payback_months)} mo`}
            </p>
          </button>
        );
      })}
    </div>
  );
}
