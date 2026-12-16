import { useEffect, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ChatWidget from "@/components/chat/ChatWidget";
import { useMe } from "@/lib/useMe";

// Signed in but hasn't picked a pathway yet → onboarding owns the screen.
function PathwayGate({ children }: { children: ReactNode }) {
  const { me, signedIn } = useMe();
  const location = useLocation();
  if (signedIn && me && !me.role_chosen && location.pathname !== "/onboarding") {
    return <Navigate to="/onboarding" replace />;
  }
  return <>{children}</>;
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <div className="no-print contents"><Navbar /></div>
      <main className="flex-1">
        <PathwayGate>{children}</PathwayGate>
      </main>
      <div className="no-print"><Footer /></div>
      <ChatWidget />
      <Toaster theme="dark" richColors position="bottom-left" />
    </div>
  );
}
