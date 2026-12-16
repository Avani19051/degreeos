import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// One dashboard metric tile — the atom of the analyst workspace.
export default function MetricTile({
  label,
  value,
  sub,
  tone = "neutral",
  testid,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  tone?: "positive" | "negative" | "neutral" | "accent";
  testid?: string;
}) {
  const toneCls = {
    positive: "text-[#34D399]",
    negative: "text-[#F87171]",
    neutral: "text-foreground",
    accent: "text-accent",
  }[tone];
  return (
    <div
      className="rounded-xl border border-slate-800/90 bg-[#111C2E] p-4 transition-colors hover:border-slate-700"
      data-testid={testid}
    >
      <p className="overline-label">{label}</p>
      <p className={cn("num mt-2 text-xl leading-none sm:text-2xl", toneCls)}>{value}</p>
      {sub && <p className="mt-1.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}
