// "Math & assumption transparency" drawer — formulas with substituted values,
// the assumptions register, and the cost breakdown. Explanability is the product.
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AssumptionNote, CostLine, FormulaLine } from "@/types";

export default function MathTransparency({
  formulas,
  assumptions,
  costBreakdown,
  fmt,
  defaultOpen = false,
}: {
  formulas: FormulaLine[];
  assumptions: AssumptionNote[];
  costBreakdown: CostLine[];
  fmt: (usd: number) => string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#111C2E]" data-testid="math-transparency">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between p-4 text-left"
        data-testid="math-transparency-toggle"
      >
        <span>
          <span className="text-sm font-semibold">Math &amp; assumption transparency</span>
          <span className="ml-2 text-xs text-muted-foreground">every formula, every assumption</span>
        </span>
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-6 border-t border-slate-800/80 p-4">
          <div>
            <p className="overline-label">Cost breakdown</p>
            <table className="mt-2 w-full text-sm" data-testid="cost-breakdown-table">
              <tbody>
                {costBreakdown.map((c) => (
                  <tr key={c.label} className="border-b border-slate-800/60 last:border-0">
                    <td className="py-1.5 pr-3 text-muted-foreground">{c.label}</td>
                    <td className="num py-1.5 pr-3 text-right">{fmt(c.amount_usd)}</td>
                    <td className="hidden py-1.5 pl-3 font-mono text-xs text-muted-foreground md:table-cell">{c.formula}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <p className="overline-label">Formulas</p>
            <ul className="mt-2 space-y-2" data-testid="formula-list">
              {formulas.map((f) => (
                <li key={f.name} className="rounded-lg border border-slate-800/70 p-3">
                  <p className="text-sm font-semibold">{f.name}</p>
                  <p className="mt-1 font-mono text-xs text-accent">{f.expression}</p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">{f.values}</p>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="overline-label">Assumptions register</p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2" data-testid="assumptions-list">
              {assumptions.map((a) => (
                <li key={a.label} className="rounded-lg border border-slate-800/70 p-3">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">{a.label}</p>
                  <p className="num mt-0.5 text-sm">{a.value}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{a.note}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
