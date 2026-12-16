// The signed-in principal from GET /api/me — the server re-reads the role on
// every request; this hook just surfaces it. Enabled only while signed in.
import { useAuth } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import type { Me } from "@/types";

export function useMe() {
  const { isSignedIn, userId } = useAuth();
  const query = useQuery({
    queryKey: ["me", userId],
    queryFn: () => apiGet<Me>("/me"),
    enabled: !!isSignedIn,
    retry: false,
    staleTime: 30_000,
  });
  return {
    ...query,
    me: query.data ?? null,
    isAdmin: query.data?.role === "admin",
    isConsultant: query.data?.role === "consultant" && query.data?.verification_status === "approved",
    signedIn: !!isSignedIn,
  };
}
