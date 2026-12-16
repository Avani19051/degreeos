// Clerk mode: loads Clerk with the key the backend hands out, and feeds its session to lib/auth.
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ClerkProvider, useAuth as useClerkAuth } from "@clerk/react";
import { dark } from "@clerk/ui/themes";
import { setTokenSource } from "@/lib/api";
import { AuthContext, type AuthState } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";

const appearance = {
  theme: dark,
  variables: {
    colorPrimary: "#10B981",
    colorPrimaryForeground: "#042F2E",
    colorBackground: "#0F172A",
    colorForeground: "#F1F5F9",
    colorInput: "#111C2E",
    colorInputForeground: "#F1F5F9",
    colorBorder: "#1E293B",
    borderRadius: "0.75rem",
    fontFamily: "'Instrument Sans Variable', sans-serif",
  },
  captcha: { theme: "dark" as const },
};

export interface ClerkConfig {
  enabled: boolean;
  publishable_key: string;
  proxy_url: string;
}

function AuthBridge({ children }: { children: ReactNode }) {
  const { isLoaded, userId, getToken, signOut } = useClerkAuth();
  const lastUser = useRef<string | null | undefined>(undefined);

  useLayoutEffect(() => setTokenSource(() => getToken()), [getToken]);

  // Signed out, or a different account in this tab: drop the previous account's data.
  useEffect(() => {
    if (!isLoaded) return;
    if (lastUser.current && lastUser.current !== userId) queryClient.clear();
    lastUser.current = userId;
  }, [isLoaded, userId]);

  const value = useMemo<AuthState>(() => ({
    mode: "clerk", loaded: isLoaded, userId: userId ?? null, personas: [],
    signInDemo: async () => {},
    signOut: async () => { await signOut({ redirectUrl: "/" }); },
  }), [isLoaded, userId, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default function ClerkAuthProvider({ config, children }: { config: ClerkConfig; children: ReactNode }) {
  const navigate = useNavigate();
  return (
    <ClerkProvider
      publishableKey={config.publishable_key}
      proxyUrl={config.proxy_url || undefined}
      appearance={appearance}
      routerPush={(to: string) => navigate(to)}
      routerReplace={(to: string) => navigate(to, { replace: true })}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      afterSignOutUrl="/"
    >
      <AuthBridge>{children}</AuthBridge>
    </ClerkProvider>
  );
}
