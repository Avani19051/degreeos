import { lazy, Suspense, useEffect, useState } from "react";
import { NavLink, Link } from "react-router-dom";
import { GraduationCap, LogOut, Menu, Pencil, Scale } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { useCurrency } from "@/context/CurrencyContext";
import { useCompare } from "@/context/CompareContext";
import { useMe } from "@/lib/useMe";
import { Show, useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const UserButton = lazy(() => import("@clerk/react").then((m) => ({ default: m.UserButton })));

interface NavItem {
  to: string;
  label: string;
  testid: string;
  show: "always" | "auth" | "consultant" | "admin";
}

const NAV_ITEMS: NavItem[] = [
  { to: "/programs", label: "Discovery", testid: "nav-link-discovery", show: "always" },
  { to: "/comparison", label: "Compare", testid: "nav-link-compare", show: "always" },
  { to: "/financial-planner", label: "Planner", testid: "nav-link-planner", show: "always" },
  { to: "/my-analyses", label: "My Analyses", testid: "nav-link-analyses", show: "auth" },
  { to: "/consultant", label: "Consultant", testid: "nav-link-consultant", show: "consultant" },
  { to: "/admin", label: "Admin", testid: "nav-link-admin", show: "admin" },
];

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2" data-testid="nav-brand-link">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-accent ring-1 ring-accent/30">
        <GraduationCap className="h-5 w-5" />
      </span>
      <span className="font-heading text-lg font-bold tracking-tight">DegreeOS</span>
    </Link>
  );
}

function CurrencyControls() {
  const { currency, rate, setCurrency, setRate } = useCurrency();
  const [draft, setDraft] = useState(String(rate));
  useEffect(() => setDraft(String(rate)), [rate]);
  return (
    <div className="flex items-center gap-1" data-testid="currency-toggle-group">
      {(["USD", "INR"] as const).map((c) => (
        <Button
          key={c}
          size="xs"
          variant={currency === c ? "default" : "ghost"}
          onClick={() => setCurrency(c)}
          data-testid={`currency-toggle-${c.toLowerCase()}`}
          className={cn("font-mono", currency === c && "text-white")}
        >
          {c}
        </Button>
      ))}
      {currency === "INR" && (
        <Popover>
          <PopoverTrigger
            render={
              <Button size="xs" variant="ghost" data-testid="currency-rate-button" aria-label="Edit INR rate">
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            }
          />
          <PopoverContent className="w-56 p-3" data-testid="currency-rate-popover">
            <Label htmlFor="inr-rate" className="overline-label">
              INR per USD
            </Label>
            <Input
              id="inr-rate"
              type="number"
              step="0.05"
              min="1"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="num mt-1"
              data-testid="currency-rate-input"
            />
            <Button
              size="xs"
              className="mt-2 w-full"
              onClick={() => setRate(parseFloat(draft) || rate)}
              data-testid="currency-rate-apply"
            >
              Apply rate
            </Button>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

export default function Navbar() {
  const { me, signedIn, isAdmin, isConsultant } = useMe();
  const { ids } = useCompare();
  const { mode, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  const visible = (item: NavItem) =>
    item.show === "always" ||
    (item.show === "auth" && signedIn) ||
    (item.show === "consultant" && isConsultant) ||
    (item.show === "admin" && isAdmin);

  const links = NAV_ITEMS.filter(visible);
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "rounded-md px-3 py-1.5 text-sm transition-colors",
      isActive ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
    );

  return (
    <header className="glass-nav sticky top-0 z-40">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Brand />
        </div>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {links.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkClass} data-testid={item.testid}>
              <span className="inline-flex items-center gap-1.5">
                {item.to === "/comparison" && (
                  <span data-testid="nav-compare-count" className="num text-xs text-accent">
                    <Scale className="mr-0.5 inline h-3.5 w-3.5" />
                    {ids.length}
                  </span>
                )}
                {item.label}
              </span>
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <CurrencyControls />
          <Show when="signed-out">
            <ButtonLink to="/sign-in" size="sm" data-testid="nav-sign-in-button">
              Sign in
            </ButtonLink>
          </Show>
          <Show when="signed-in">
            {mode === "clerk" ? (
              <Suspense fallback={null}><UserButton /></Suspense>
            ) : (
              <Button size="sm" variant="outline" onClick={signOut} title={me?.name} data-testid="nav-sign-out-button">
                <LogOut className="h-4 w-4" /> <span className="max-sm:sr-only">Sign out</span>
              </Button>
            )}
          </Show>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              render={
                <Button size="icon-sm" variant="ghost" className="lg:hidden" aria-label="Open menu" data-testid="nav-menu-button">
                  <Menu className="h-5 w-5" />
                </Button>
              }
            />
            <SheetContent side="right" className="w-64">
              <SheetTitle className="font-heading">DegreeOS</SheetTitle>
              <nav className="mt-4 flex flex-col gap-1" aria-label="Mobile">
                {links.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setOpen(false)}
                    className={linkClass}
                    data-testid={`${item.testid}-mobile`}
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
