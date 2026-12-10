import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { Toaster } from '@/components/ui/sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { ThemeProvider } from '@/hooks/use-theme';
import { VoiceActionProvider } from '@/components/voice/VoiceActionProvider';
import { PageMeta } from '@/components/seo/page-meta';

const LoginPage = lazy(() => import('@/pages/auth/login').then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => import('@/pages/auth/signup').then((m) => ({ default: m.SignupPage })));
const OnboardingPage = lazy(() => import('@/pages/auth/onboarding').then((m) => ({ default: m.OnboardingPage })));
const LandingPage = lazy(() => import('@/pages/landing').then((m) => ({ default: m.LandingPage })));
const DashboardPage = lazy(() => import('@/pages/dashboard').then((m) => ({ default: m.DashboardPage })));
const InventoryPage = lazy(() => import('@/pages/inventory').then((m) => ({ default: m.InventoryPage })));
const TransactionsPage = lazy(() => import('@/pages/transactions').then((m) => ({ default: m.TransactionsPage })));
const FinancePage = lazy(() => import('@/pages/finance').then((m) => ({ default: m.FinancePage })));
const ClientsPage = lazy(() => import('@/pages/clients').then((m) => ({ default: m.ClientsPage })));
const AutomationsPage = lazy(() => import('@/pages/automations').then((m) => ({ default: m.AutomationsPage })));
const OcrPage = lazy(() => import('@/pages/ocr').then((m) => ({ default: m.OcrPage })));
const DocumentsPage = lazy(() => import('@/pages/documents').then((m) => ({ default: m.DocumentsPage })));
const AiAssistantPage = lazy(() => import('@/pages/ai-assistant').then((m) => ({ default: m.AiAssistantPage })));
const OperatorPage = lazy(() => import('@/pages/operator').then((m) => ({ default: m.OperatorPage })));
const SettingsPage = lazy(() => import('@/pages/settings').then((m) => ({ default: m.SettingsPage })));
const ReportsPage = lazy(() => import('@/pages/reports').then((m) => ({ default: m.ReportsPage })));
const NotFoundPage = lazy(() => import('@/pages/not-found').then((m) => ({ default: m.NotFoundPage })));
const DemoPage = lazy(() => import('@/pages/demo').then((m) => ({ default: m.DemoPage })));
const DesignSystemPage = lazy(() => import('@/pages/design-system').then((m) => ({ default: m.DesignSystemPage })));
const PricingPage = lazy(() => import('@/pages/pricing').then((m) => ({ default: m.PricingPage })));
const PrivacyPage = lazy(() => import('@/pages/legal/privacy').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('@/pages/legal/terms').then((m) => ({ default: m.TermsPage })));
const SecurityPage = lazy(() => import('@/pages/legal/security').then((m) => ({ default: m.SecurityPage })));
const RefundPage = lazy(() => import('@/pages/legal/refund').then((m) => ({ default: m.RefundPage })));
const GstBillingSoftwarePage = lazy(() => import('@/pages/seo/gst-billing').then((m) => ({ default: m.GstBillingSoftwarePage })));
const InventoryWholesalersPage = lazy(() => import('@/pages/seo/inventory-wholesalers').then((m) => ({ default: m.InventoryWholesalersPage })));
const ProfitTrackingPage = lazy(() => import('@/pages/seo/profit-tracking').then((m) => ({ default: m.ProfitTrackingPage })));
const ReceivablesDistributorsPage = lazy(() => import('@/pages/seo/receivables-distributors').then((m) => ({ default: m.ReceivablesDistributorsPage })));
const AiDashboardIndiaPage = lazy(() => import('@/pages/seo/ai-dashboard-india').then((m) => ({ default: m.AiDashboardIndiaPage })));

function RouteSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-5 px-4 py-6 sm:px-6 lg:px-8" aria-busy="true">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}

/** Every route under /app is authenticated and belongs to a workspace. */
function ProtectedApp() {
  const { isLoading, session, businesses } = useAuth();
  if (isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <RouteSkeleton />
      </div>
    );
  }
  if (!session) return <Navigate to="/login" replace />;
  if (businesses.length === 0) return <Navigate to="/onboarding" replace />;
  return (
    <VoiceActionProvider>
      <AppShell />
    </VoiceActionProvider>
  );
}

/**
 * /dashboard — friendly alias for the workspace dashboard.
 * Logged out visitors are redirected to /login; signed-in users land on the real dashboard.
 */
function DashboardAlias() {
  const { isLoading, session } = useAuth();
  if (isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <RouteSkeleton />
      </div>
    );
  }
  if (!session) return <Navigate to="/login" replace />;
  return <Navigate to="/app/dashboard" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <PageMeta />
      <ThemeProvider>
      <AuthProvider>
        <Suspense fallback={<RouteSkeleton />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/gst-billing-software-for-shop" element={<GstBillingSoftwarePage />} />
            <Route path="/inventory-management-for-wholesalers" element={<InventoryWholesalersPage />} />
            <Route path="/profit-tracking-software-india" element={<ProfitTrackingPage />} />
            <Route path="/receivables-management-for-distributors" element={<ReceivablesDistributorsPage />} />
            <Route path="/ai-business-dashboard-india" element={<AiDashboardIndiaPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/security" element={<SecurityPage />} />
            <Route path="/refund-policy" element={<RefundPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/design-system" element={<DesignSystemPage />} />
            <Route path="/design-trial" element={<Navigate to="/design-system" replace />} />
            <Route path="/dashboard" element={<DashboardAlias />} />

            <Route element={<AppShell />}>
              <Route path="/demo" element={<DemoPage />} />
            </Route>

            <Route path="/app" element={<ProtectedApp />}>
              <Route index element={<Navigate to="/app/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="sales" element={<TransactionsPage />} />
              <Route path="purchases" element={<TransactionsPage />} />
              <Route path="suppliers" element={<ClientsPage contactType="supplier" />} />
              <Route path="invoices" element={<TransactionsPage />} />
              <Route path="transactions" element={<TransactionsPage />} />
              <Route path="finance" element={<FinancePage />} />
              <Route path="expenses" element={<Navigate to="/app/finance" replace />} />
              <Route path="clients" element={<ClientsPage />} />
              <Route path="crm" element={<Navigate to="/app/clients" replace />} />
              <Route path="ocr" element={<OcrPage />} />
              <Route path="documents" element={<DocumentsPage />} />
              <Route path="automations" element={<AutomationsPage />} />
              <Route path="operator" element={<OperatorPage />} />
              <Route path="ai-assistant" element={<AiAssistantPage />} />
              <Route path="ai" element={<Navigate to="/app/ai-assistant" replace />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </AuthProvider>
      <Toaster />
      </ThemeProvider>
    </BrowserRouter>
  );
}
