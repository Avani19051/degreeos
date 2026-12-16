import { Select as Base } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Select = ({ value, onValueChange, children }: { value: string; onValueChange: (v: string) => void; children: ReactNode }) => (
  <Base.Root value={value} onValueChange={(v) => onValueChange(String(v ?? ""))}>{children}</Base.Root>
);
export const SelectTrigger = ({ className, children, size: _size, ...props }: { className?: string; size?: "sm"; children: ReactNode; "aria-label"?: string }) => (
  <Base.Trigger className={cn("flex h-9 cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-700 bg-[#111C2E] px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring", className)} {...props}>
    <span className="truncate">{children}</span><ChevronDown className="size-4 shrink-0 text-muted-foreground" />
  </Base.Trigger>
);
export const SelectValue = ({ children }: { children?: (v: string) => ReactNode }) => <Base.Value>{children}</Base.Value>;
export const SelectContent = ({ children }: { children: ReactNode }) => (
  <Base.Portal>
    <Base.Positioner sideOffset={4} alignItemWithTrigger={false} className="z-50">
      <Base.Popup className="max-h-72 min-w-(--anchor-width) overflow-y-auto rounded-xl border border-slate-700 bg-popover p-1 shadow-xl outline-none">{children}</Base.Popup>
    </Base.Positioner>
  </Base.Portal>
);
export const SelectItem = ({ value, children }: { value: string; children: ReactNode }) => (
  <Base.Item value={value} className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-sm outline-none data-highlighted:bg-secondary">
    <Base.ItemText>{children}</Base.ItemText><Base.ItemIndicator><Check className="size-3.5 text-accent" /></Base.ItemIndicator>
  </Base.Item>
);
