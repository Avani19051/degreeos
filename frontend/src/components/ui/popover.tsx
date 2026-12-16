import { Popover as Base } from "@base-ui/react/popover";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Popover = Base.Root;
export const PopoverTrigger = Base.Trigger;
export const PopoverContent = ({ className, children, ...props }: { className?: string; children: ReactNode }) => (
  <Base.Portal>
    <Base.Positioner sideOffset={6} className="z-50">
      <Base.Popup className={cn("rounded-xl border border-slate-700 bg-popover shadow-xl outline-none", className)} {...props}>{children}</Base.Popup>
    </Base.Positioner>
  </Base.Portal>
);
