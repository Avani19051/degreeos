import { Navigate, Route, Routes } from "react-router-dom";
import { Show } from "@/lib/auth";
import { lazy, Suspense, type ReactNode } from "react";
import AuthProvider from "@/components/auth/AuthProvider";
import AppShell from "@/components/layout/AppShell";
import Landing from "@/pages/Landing";
import { CurrencyProvider } from "@/context/CurrencyContext";
import { CompareProvider } from "@/context/CompareContext";

// Each page loads when it is first opened.
const ProgramDiscovery = lazy(() => import("@/pages/ProgramDiscovery"));
const ComparisonView = lazy(() => import("@/pages/ComparisonView"));
const FinancialPlanner = lazy(() => import("@/pages/FinancialPlanner"));
const MyAnalyses = lazy(() => import("@/pages/MyAnalyses"));
const Onboarding = lazy(() => import("@/pages/Onboarding"));
const ConsultantWorkspace = lazy(() => import("@/pages/ConsultantWorkspace"));
const AdminPage = lazy(() => import("@/pages/AdminPage"));
const BrandedReportView = lazy(() => import("@/pages/BrandedReportView"));
const SignInPage = lazy(() => import("@/pages/SignIn"));
const SignUpPage = lazy(() => import("@/pages/SignUp"));

// Signed-in-only pages send signed-out visitors to /sign-in (per the Clerk web recipe).
function RequireAuth({ children }: { children: ReactNode }) {
  return (
    <>
      <Show when="signed-in">{children}</Show>
      <Show when="signed-out">
        <Navigate to="/sign-in" replace />
      </Show>
    </>
  );
}

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return (
    <AuthProvider>
      <CurrencyProvider>
        <CompareProvider>
          <AppShell>
            <Suspense fallback={<div className="min-h-screen" />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/programs" element={<ProgramDiscovery />} />
              <Route path="/comparison" element={<ComparisonView />} />
              <Route path="/financial-planner" element={<FinancialPlanner />} />
              <Route path="/sign-in/*" element={<SignInPage />} />
              <Route path="/sign-up/*" element={<SignUpPage />} />
              <Route
                path="/onboarding"
                element={
                  <RequireAuth>
                    <Onboarding />
                  </RequireAuth>
                }
              />
              <Route
                path="/my-analyses"
                element={
                  <RequireAuth>
                    <MyAnalyses />
                  </RequireAuth>
                }
              />
              <Route
                path="/consultant"
                element={
                  <RequireAuth>
                    <ConsultantWorkspace />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin"
                element={
                  <RequireAuth>
                    <AdminPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/report/:analysisId"
                element={
                  <RequireAuth>
                    <BrandedReportView />
                  </RequireAuth>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </Suspense>
          </AppShell>
        </CompareProvider>
      </CurrencyProvider>
    </AuthProvider>
  );
}
