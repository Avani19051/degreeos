// Data-provenance badges — demo labeling is a product requirement, not a footnote.
import type { MetaBlock } from "@/types";

export function DemoBadge({ label = "Demo data" }: { label?: string }) {
  return <span className="badge-demo">{label}</span>;
}

export function VerifiedBadge({ label = "Verified" }: { label?: string }) {
  return <span className="badge-verified">{label}</span>;
}

// Verification pill + source/year/currency context for any catalog record.
export function MetaBadges({ meta, compact = false }: { meta: MetaBlock; compact?: boolean }) {
  const verified = meta.verification !== "demo";
  return (
    <span className="flex shrink-0 flex-wrap items-center gap-1.5">
      {verified ? <VerifiedBadge label={meta.verification} /> : <DemoBadge />}
      {!compact && (
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          {meta.academic_year} · {meta.currency}
        </span>
      )}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { cls: string; label: string }> = {
    approved: { cls: "badge-verified", label: "Approved" },
    pending: { cls: "badge-demo", label: "Pending verification" },
    rejected: { cls: "badge-demo", label: "Rejected" },
    suspended: { cls: "badge-demo", label: "Suspended" },
    revoked: { cls: "badge-demo", label: "Revoked" },
  };
  const it = map[status] ?? { cls: "badge-demo", label: status };
  return <span className={it.cls}>{it.label}</span>;
}
