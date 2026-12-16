import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const field = "w-full min-w-0 rounded-lg border border-slate-700 bg-[#111C2E] px-3 text-sm outline-none placeholder:text-slate-500 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 aria-invalid:border-red-400 disabled:opacity-50";
export const Input = ({ className, ...props }: ComponentProps<"input">) => <input className={cn(field, "h-9", className)} {...props} />;
export const Textarea = ({ className, ...props }: ComponentProps<"textarea">) => <textarea className={cn(field, "min-h-20 py-2", className)} {...props} />;
export const NativeSelect = ({ className, ...props }: ComponentProps<"select">) => <select className={cn(field, "h-9 cursor-pointer", className)} {...props} />;
