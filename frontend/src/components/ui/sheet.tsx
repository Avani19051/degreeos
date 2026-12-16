import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Sheet = Dialog.Root;
export const SheetTrigger = Dialog.Trigger;
export const SheetTitle = Dialog.Title;
export const SheetContent = ({ className, children }: { side?: "right"; className?: string; children: ReactNode }) => (
  <Dialog.Portal>
    <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/60 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
    <Dialog.Popup className={cn("fixed inset-y-0 right-0 z-50 border-l border-slate-800 bg-card p-4 outline-none transition-transform duration-200 data-ending-style:translate-x-full data-starting-style:translate-x-full", className)}>
      <Dialog.Close aria-label="Close menu" className="absolute top-3 right-3 cursor-pointer rounded-md p-2 hover:bg-secondary"><X className="size-4" /></Dialog.Close>
      {children}
    </Dialog.Popup>
  </Dialog.Portal>
);
