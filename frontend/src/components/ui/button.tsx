import { Button as Base } from "@base-ui/react/button";
import type { ComponentProps } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

const variants = {
  default: "bg-primary text-white hover:bg-[#0d857b]", secondary: "bg-secondary text-secondary-foreground hover:bg-slate-700",
  outline: "border border-slate-700 hover:bg-secondary", ghost: "hover:bg-secondary", destructive: "border border-red-500/40 text-red-300 hover:bg-red-500/10",
};
const sizes = { xs: "h-7 px-2 text-xs", sm: "h-9 px-3 text-sm", default: "h-10 px-4 text-sm", lg: "h-11 px-5 text-base", "icon-sm": "size-9" };
type Look = { variant?: keyof typeof variants; size?: keyof typeof sizes };
const look = ({ variant = "default", size = "default" }: Look, className?: string) =>
  cn("inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50", variants[variant], sizes[size], className);

export function Button({ variant, size, className, ...props }: Omit<ComponentProps<typeof Base>, "className"> & Look & { className?: string }) {
  return <Base className={look({ variant, size }, className)} {...props} />;
}
/** A link that looks like a button. The whole area is the link. */
export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & Look) {
  return <Link className={look({ variant, size }, className)} {...props} />;
}
