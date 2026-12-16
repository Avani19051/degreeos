// Branded split registration — Clerk's <SignUp /> owns the form; the pathway
// (student / sponsor / consultant) is chosen right after, on /onboarding.
import { SignUp } from "@clerk/react";
import LocalSignIn from "@/components/auth/LocalSignIn";
import { useAuth } from "@/lib/auth";

export default function SignUpPage() {
  const { mode } = useAuth();
  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:px-8" data-testid="sign-up-page">
      <div className="hidden lg:flex lg:flex-col lg:justify-center">
        <p className="overline-label">DegreeOS · create account</p>
        <h1 className="mt-3 font-heading text-4xl font-bold leading-tight tracking-tight">
          Plan with math, not brochures.
        </h1>
        <p className="mt-4 text-sm text-muted-foreground">
          Students and sponsors get instant access. Consultant applicants are reviewed by an administrator
          before client workspaces unlock.
        </p>
      </div>
      <div className="flex items-center justify-center">
        {mode === "clerk" ? <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" /> : <LocalSignIn />}
      </div>
    </div>
  );
}
