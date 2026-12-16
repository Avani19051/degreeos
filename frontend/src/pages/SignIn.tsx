// Branded split auth page — Clerk's <SignIn /> owns the form; we own the room.
import { SignIn } from "@clerk/react";
import LocalSignIn from "@/components/auth/LocalSignIn";
import { useAuth } from "@/lib/auth";
import { GraduationCap, LineChart, ShieldCheck } from "lucide-react";

export default function SignInPage() {
  const { mode } = useAuth();
  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:px-8" data-testid="sign-in-page">
      <div className="hidden lg:flex lg:flex-col lg:justify-center">
        <p className="overline-label">DegreeOS · sign in</p>
        <h1 className="mt-3 font-heading text-4xl font-bold leading-tight tracking-tight">
          Your degree decision, down to the monthly EMI.
        </h1>
        <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
          Save analyses, compare programs over a 10-year horizon, and stress-test the H1B downside — all on a
          deterministic engine where every formula is inspectable.
        </p>
        <ul className="mt-6 space-y-3 text-sm text-muted-foreground">
          <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-accent" /> Role-aware workspaces: students, sponsors, verified consultants, admins</li>
          <li className="flex items-center gap-2"><LineChart className="h-4 w-4 text-accent" /> Saved comparisons and branded client reports</li>
          <li className="flex items-center gap-2"><GraduationCap className="h-4 w-4 text-accent" /> 11 real programs with sources, plus 200 demo programs to practise on</li>
        </ul>
      </div>
      <div className="flex items-center justify-center">
        {mode === "clerk" ? <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp /> : <LocalSignIn />}
      </div>
    </div>
  );
}
