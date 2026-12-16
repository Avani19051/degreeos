// One-time pathway selection after sign-up. Consultants apply here and stay
// pending until an administrator verifies them.
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { GraduationCap, Landmark, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { apiPost } from "@/lib/api";
import { useMe } from "@/lib/useMe";
import type { Me } from "@/types";

type Pathway = "student" | "sponsor" | "consultant";

const PATHWAYS: { key: Pathway; title: string; body: string; icon: typeof GraduationCap }[] = [
  { key: "student", title: "Student", body: "Plan your own MS in the US: discovery, comparisons, loan math and saved scenarios.", icon: GraduationCap },
  { key: "sponsor", title: "Parent / Sponsor", body: "Evaluate affordability, EMI burden and downside risk for the student you're funding.", icon: Landmark },
  { key: "consultant", title: "Education Consultant", body: "Multi-client workspace with isolated data and branded reports. Reviewed by an admin before activation.", icon: ShieldAlert },
];

export default function Onboarding() {
  const { me } = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Pathway>("student");
  const [agency, setAgency] = useState("");

  const mutation = useMutation({
    mutationFn: (body: { role: Pathway; agency_name: string }) => apiPost<Me>("/me/pathway", body),
    onSuccess: (updated) => {
      // Update the cached profile first, or the pathway gate sends this page straight back here.
      queryClient.setQueriesData({ queryKey: ["me"] }, updated);
      if (updated.verification_status === "pending") {
        toast.success("Application received", { description: "An administrator will verify your consultant account." });
        navigate("/consultant");
      } else {
        toast.success("Workspace ready");
        navigate("/programs");
      }
    },
    onError: (err) => toast.error("Could not save your choice", { description: String(err) }),
  });

  // Not while a choice is being saved: the success handler decides where to go next.
  if (me?.role_chosen && mutation.isIdle) return <Navigate to="/" replace />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8" data-testid="onboarding-page">
      <h1 className="font-heading text-3xl font-bold tracking-tight">Choose your pathway</h1>
      <p className="mt-2 text-muted-foreground">
        This sets up your workspace and what the platform lets you do. Students and sponsors start right away. Consultants are verified by an administrator before client data unlocks.
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {PATHWAYS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => setSelected(p.key)}
            data-testid={`pathway-${p.key}`}
            className={cn(
              "rounded-xl border p-4 text-left transition-all duration-200 hover:-translate-y-1 active:scale-[0.98]",
              selected === p.key ? "border-accent/60 bg-accent/10 ring-1 ring-accent/40" : "border-slate-800/90 bg-card hover:border-slate-700",
            )}
          >
            <p.icon className={cn("h-5 w-5", selected === p.key ? "text-accent" : "text-muted-foreground")} />
            <p className="mt-2 font-heading font-bold">{p.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{p.body}</p>
          </button>
        ))}
      </div>

      {selected === "consultant" && (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle className="text-base">Agency / business details</CardTitle>
            <CardDescription>Submitted to the administrator with your verification request.</CardDescription>
          </CardHeader>
          <CardContent>
            <Label htmlFor="agency-name" className="overline-label">Agency or business name</Label>
            <Input
              id="agency-name"
              value={agency}
              onChange={(e) => setAgency(e.target.value)}
              placeholder="e.g. GlobalSTEM Advisors"
              className="mt-1"
              data-testid="consultant-agency-input"
            />
          </CardContent>
        </Card>
      )}

      <Button
        size="lg"
        className="mt-6"
        disabled={mutation.isPending || (selected === "consultant" && agency.trim().length < 2)}
        onClick={() => mutation.mutate({ role: selected, agency_name: agency.trim() })}
        data-testid="onboarding-submit-button"
      >
        {mutation.isPending ? "Saving…" : selected === "consultant" ? "Submit for verification" : "Enter my workspace"}
      </Button>
    </div>
  );
}
