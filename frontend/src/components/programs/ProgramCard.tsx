// One STEM program card in discovery / comparison pickers.
import { MapPin, Scale, TrendingUp } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { MetaBadges } from "@/components/shared/Badges";
import { useCurrency } from "@/context/CurrencyContext";
import { useCompare } from "@/context/CompareContext";
import { cn } from "@/lib/utils";
import type { Program } from "@/types";

export default function ProgramCard({ program }: { program: Program }) {
  const { fmt, fmtCompact } = useCurrency();
  const { has, toggle, ids } = useCompare();
  const full = ids.length >= 4;
  const inCompare = has(program.id);

  return (
    <article
      className="flex flex-col rounded-xl border border-slate-800/90 bg-card p-4 transition-all duration-200 hover:-translate-y-1 hover:border-slate-700"
      data-testid={`program-card-${program.id}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="overline-label">{program.field}</p>
          <h3 className="mt-1 truncate font-heading text-base font-bold">{program.name}</h3>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3" />
            {program.university_name}, {program.city}, {program.state}
          </p>
        </div>
        <MetaBadges meta={program.meta} compact />
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-lg bg-[#111C2E] p-2">
          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Tuition</dt>
          <dd className="num mt-0.5" data-testid={`program-tuition-${program.id}`}>{fmtCompact(program.tuition_total_usd)}</dd>
        </div>
        <div className="rounded-lg bg-[#111C2E] p-2">
          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground" title={program.salary_note || undefined}>{program.salary_note ? "US pay for the job" : "Avg salary"}</dt>
          <dd className="num mt-0.5 text-[#34D399]" data-testid={`program-salary-${program.id}`}>{fmtCompact(program.avg_starting_salary_usd)}</dd>
        </div>
        <div className="rounded-lg bg-[#111C2E] p-2">
          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Duration</dt>
          <dd className="num mt-0.5">{program.duration_months} mo</dd>
        </div>
        <div className="rounded-lg bg-[#111C2E] p-2">
          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Placement</dt>
          <dd className="num mt-0.5">{program.placement_rate == null ? "n/a" : `${Math.round(program.placement_rate * 100)}%`}</dd>
        </div>
      </dl>

      <div className="mt-3 flex items-center gap-2">
        <ButtonLink to={`/financial-planner?program=${program.id}`} size="sm" className="flex-1" data-testid={`program-analyze-${program.id}`}>
          <TrendingUp className="h-4 w-4" /> Analyze ROI
        </ButtonLink>
        <Button
          size="sm"
          variant={inCompare ? "default" : "outline"}
          aria-pressed={inCompare}
          disabled={!inCompare && full}
          title={!inCompare && full ? "You can compare up to four" : undefined}
          onClick={() => toggle(program.id)}
          data-testid={`program-compare-${program.id}`}
          className={cn(inCompare && "text-white")}
        >
          <Scale className="h-4 w-4" />
          {inCompare ? "Added" : "Compare"}
        </Button>
      </div>
    </article>
  );
}
