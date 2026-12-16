import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type Div = ComponentProps<"div">;
export const Card = ({ className, ...p }: Div) => <div className={cn("rounded-xl border border-slate-800/90 bg-card", className)} {...p} />;
export const CardHeader = ({ className, ...p }: Div) => <div className={cn("p-4 pb-0", className)} {...p} />;
export const CardTitle = ({ className, ...p }: ComponentProps<"h3">) => <h3 className={cn("font-bold", className)} {...p} />;
export const CardDescription = ({ className, ...p }: Div) => <div className={cn("mt-1 text-sm text-muted-foreground", className)} {...p} />;
export const CardContent = ({ className, ...p }: Div) => <div className={cn("p-4", className)} {...p} />;
