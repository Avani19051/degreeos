// Picks the sign-in mode from the backend's runtime config, so switching to Clerk needs no rebuild.
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import type { ClerkConfig } from "@/components/auth/ClerkAuthProvider";
import { setTokenSource } from "@/lib/api";
import { AuthContext, type AuthState, type Persona } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";

const ClerkAuthProvider = lazy(() => import("@/components/auth/ClerkAuthProvider"));
type Config = { kind: "clerk"; clerk: ClerkConfig } | { kind: "demo"; personas: Persona[] } | { kind: "off" };
const KEY = "degreeos.demo-session";

async function loadConfig(): Promise<Config> {
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const clerk = (await (await fetch("/api/clerk/config")).json()) as ClerkConfig;
      if (clerk.enabled) return { kind: "clerk", clerk };
      const demo = (await (await fetch("/api/demo/config")).json()) as { enabled: boolean; personas: Persona[] };
      return demo.enabled ? { kind: "demo", personas: demo.personas } : { kind: "off" };
    } catch {
      await new Promise((r) => setTimeout(r, 1200)); // the backend may still be starting
    }
  }
  return { kind: "off" };
}

function readSession(): { token: string; user_id: string } | null {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? "null"); } catch { return null; }
}

function LocalAuth({ mode, personas, children }: { mode: "demo" | "off"; personas: Persona[]; children: ReactNode }) {
  const [session, setSession] = useState(mode === "demo" ? readSession : null);
  const [loaded, setLoaded] = useState(false);

  // Demo tokens die when the backend restarts, so check a remembered one before trusting it.
  useEffect(() => {
    if (!session) return setLoaded(true);
    setTokenSource(async () => readSession()?.token ?? null);
    fetch("/api/me", { headers: { Authorization: `Bearer ${session.token}` } })
      .then((r) => { if (r.status === 401) { sessionStorage.removeItem(KEY); setSession(null); } })
      .catch(() => {})
      .finally(() => setLoaded(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<AuthState>(() => ({
    mode, loaded, personas, userId: session?.user_id ?? null,
    signInDemo: async (persona) => {
      const res = await fetch(`/api/demo/session/${persona}`, { method: "POST" });
      if (!res.ok) throw new Error("Demo sign-in is not available");
      const next = await res.json();
      sessionStorage.setItem(KEY, JSON.stringify(next));
      setTokenSource(async () => next.token);
      queryClient.clear();
      setSession(next);
    },
    signOut: async () => {
      sessionStorage.removeItem(KEY);
      setTokenSource(async () => null);
      queryClient.clear();
      setSession(null);
    },
  }), [mode, loaded, personas, session]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<Config | null>(null);
  useEffect(() => { loadConfig().then(setConfig); }, []);
  if (!config) return null;
  if (config.kind === "clerk") return <Suspense fallback={null}><ClerkAuthProvider config={config.clerk}>{children}</ClerkAuthProvider></Suspense>;
  return <LocalAuth mode={config.kind} personas={config.kind === "demo" ? config.personas : []}>{children}</LocalAuth>;
}
