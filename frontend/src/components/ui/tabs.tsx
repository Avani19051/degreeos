import { Tabs as Base } from "@base-ui/react/tabs";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Props { className?: string; children: ReactNode; "data-testid"?: string }
export const Tabs = ({ defaultValue, value, onValueChange, ...p }: Props & { defaultValue?: string; value?: string; onValueChange?: (v: string) => void }) => (
  <Base.Root defaultValue={defaultValue} value={value} onValueChange={(v) => onValueChange?.(String(v))} {...p} />
);
export const TabsList = ({ className, ...p }: Props) => <Base.List className={cn("inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-muted p-1", className)} {...p} />;
export const TabsTrigger = ({ className, ...p }: Props & { value: string }) => (
  <Base.Tab className={cn("cursor-pointer rounded-lg px-3 py-1.5 text-sm whitespace-nowrap text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring data-active:bg-secondary data-active:text-foreground", className)} {...p} />
);
export const TabsContent = ({ className, ...p }: Props & { value: string }) => <Base.Panel className={cn("outline-none", className)} {...p} />;
