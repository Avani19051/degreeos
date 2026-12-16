import { Link } from "react-router-dom";
import { GraduationCap } from "lucide-react";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-800/80 bg-[#070B12]">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-3 lg:px-8">
        <div>
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-accent" />
            <span className="font-heading font-bold">DegreeOS</span>
          </div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
            University ROI intelligence for study-abroad planning — discovery, comparison, and explainable
            education finance in one workspace.
          </p>
        </div>
        <div className="text-sm">
          <p className="overline-label">Data honesty</p>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            <span className="badge-verified">Sourced</span> programs use costs published by the university.{" "}
            <span className="badge-demo">Demo data</span> programs are invented. Nothing here is a live feed yet.
          </p>
        </div>
        <div className="text-sm">
          <p className="overline-label">Workspace</p>
          <ul className="mt-3 space-y-2 text-muted-foreground">
            <li>
              <Link to="/programs" className="hover:text-foreground" data-testid="footer-discovery-link">
                Program discovery
              </Link>
            </li>
            <li>
              <Link to="/financial-planner" className="hover:text-foreground" data-testid="footer-planner-link">
                Financial planner
              </Link>
            </li>
            <li>
              <Link to="/sign-up" className="hover:text-foreground" data-testid="footer-signup-link">
                Create an account
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800/60 py-4 text-center text-xs text-muted-foreground">
        Estimates for planning, not financial advice. © {new Date().getFullYear()} DegreeOS
      </div>
    </footer>
  );
}
