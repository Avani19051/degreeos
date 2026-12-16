import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button, ButtonLink } from "@/components/ui/button";
import { useCurrency } from "@/context/CurrencyContext";
import { apiDelete } from "@/lib/api";
import { months, shortDate } from "@/lib/utils";
import type { Analysis } from "@/types";

export default function AnalysisList({ items }: { items: Analysis[] }) {
  const { fmt, fmtCompact } = useCurrency();
  const cache = useQueryClient();
  const [confirm, setConfirm] = useState("");
  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/analyses/${id}`),
    onSuccess: () => { cache.invalidateQueries({ queryKey: ["analyses"] }); cache.invalidateQueries({ queryKey: ["client-analyses"] }); toast.success("Analysis deleted"); },
    onError: (e) => toast.error("Could not delete", { description: e.message }),
  });
  return (
    <ul className="space-y-3" data-testid="analysis-list">
      {items.map((a) => (
        <li key={a.id} className="rounded-xl border border-slate-800/90 bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0"><h3 className="font-bold">{a.title}</h3><p className="text-sm text-muted-foreground">{a.university_name ? `${a.program_name}, ${a.university_name}` : a.program_name}. Saved {shortDate(a.created_at)}{a.client_name && ` for ${a.client_name}`}</p></div>
            <div className="flex flex-wrap gap-2">
              <ButtonLink size="sm" to={`/report/${a.id}`}>Report</ButtonLink><ButtonLink size="sm" variant="outline" to={`/financial-planner?analysis=${a.id}`}>Edit a copy</ButtonLink>
              {confirm === a.id ? <Button size="sm" variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate(a.id)}>Delete for good</Button> : <Button size="sm" variant="ghost" onClick={() => setConfirm(a.id)}>Delete</Button>}
            </div>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            {[["Total cost", fmtCompact(a.outputs.total_cost_usd)], ["Monthly EMI", fmt(a.outputs.loan.emi_monthly_usd)], ["NPV", fmtCompact(a.outputs.roi.npv_usd)], ["Payback", months(a.outputs.roi.payback_months)]].map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="num">{v}</dd></div>)}
          </dl>
        </li>
      ))}
    </ul>
  );
}
