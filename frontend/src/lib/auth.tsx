// The app asks this module who is signed in and never talks to Clerk directly, so it runs
// the same with Clerk, with local demo sign-in, or with no sign-in configured at all.
import { createContext, useContext, type ReactNode } from "react";

export interface Persona { id: string; label: string }
export interface AuthState {
  mode: "clerk" | "demo" | "off";
  loaded: boolean;
  userId: string | null;
  personas: Persona[];
  signInDemo: (persona: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState & { isSignedIn: boolean } {
  const state = useContext(AuthContext);
  if (!state) throw new Error("useAuth must be used inside AuthProvider");
  return { ...state, isSignedIn: state.loaded && state.userId !== null };
}

export function Show({ when, children }: { when: "signed-in" | "signed-out"; children: ReactNode }) {
  const { loaded, isSignedIn } = useAuth();
  return loaded && isSignedIn === (when === "signed-in") ? <>{children}</> : null;
}
