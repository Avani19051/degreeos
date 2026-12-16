import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

export function Page({ title, lead, action, children, testid }: { title: string; lead?: ReactNode; action?: ReactNode; children: ReactNode; testid?: string }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8" data-testid={testid}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
          {lead && <div className="mt-1 max-w-3xl text-sm text-muted-foreground">{lead}</div>}
        </div>
        {action}
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}
export const Loading = ({ children = "Loading" }: { children?: ReactNode }) => <div role="status" className="flex items-center gap-2 py-14 text-muted-foreground"><Loader2 className="size-4 animate-spin" />{children}</div>;
export const Problem = ({ error, retry }: { error: unknown; retry?: () => void }) => (
  <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm">{error instanceof Error ? error.message : String(error)}{retry && <button type="button" onClick={retry} className="ml-3 cursor-pointer underline">Try again</button>}</div>
);
export const Empty = ({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) => (
  <div className="rounded-xl border border-dashed border-slate-700 px-6 py-12 text-center"><h2 className="text-lg font-bold">{title}</h2><p className="mx-auto mt-1 mb-4 max-w-md text-sm text-muted-foreground">{children}</p>{action}</div>
);
