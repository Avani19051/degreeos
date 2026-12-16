// Shown in place of Clerk's form until Clerk keys are set.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";

export default function LocalSignIn() {
  const { mode, personas, signInDemo } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  if (mode === "off")
    return <div className="w-full max-w-sm rounded-xl border border-slate-800 bg-card p-6"><h2 className="text-lg font-bold">Accounts are not open yet</h2><p className="mt-2 text-sm text-muted-foreground">You can browse programs, compare them, use the planner and ask the chat without one.</p></div>;
  return (
    <div className="w-full max-w-sm rounded-xl border border-slate-800 bg-card p-6" data-testid="demo-sign-in">
      <h2 className="text-lg font-bold">Try it as</h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">Local demo sign-in, no password. It turns off once Clerk is connected.</p>
      <div className="space-y-2">
        {personas.map((p) => (
          <Button key={p.id} variant="outline" className="w-full justify-start" disabled={busy} data-testid={`persona-${p.id}`}
            onClick={async () => {
              setBusy(true);
              try { await signInDemo(p.id); navigate("/programs"); } catch (e) { toast.error(String(e)); setBusy(false); }
            }}>{p.label}</Button>
        ))}
      </div>
    </div>
  );
}
