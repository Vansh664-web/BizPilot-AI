import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { LoginPage } from '@/pages/auth/login';
import { OnboardingPage } from '@/pages/auth/onboarding';
import { SignupPage } from '@/pages/auth/signup';
import { DashboardPage } from '@/pages/dashboard';
import { FinancePage } from '@/pages/finance';
import { CrmPage } from '@/pages/crm';
import { OcrPage } from '@/pages/ocr';
import { AiAssistantPage } from '@/pages/ai-assistant';
import { ReportsPage } from '@/pages/reports';
import { InventoryPage } from '@/pages/inventory';
import { LandingPage } from '@/pages/landing';
import { ModulePlaceholder } from '@/pages/module-placeholder';
import { TransactionsPage } from '@/pages/transactions';
import { NotFoundPage } from '@/pages/not-found';

/** Every route under /app is authenticated and belongs to a workspace. */
function ProtectedApp() {
  const { isLoading, session, businesses } = useAuth();
  if (isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
        Loading workspace…
      </div>
    );
  }
  if (!session) return <Navigate to="/login" replace />;
  if (businesses.length === 0) return <Navigate to="/onboarding" replace />;
  return <AppShell />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />

          <Route path="/app" element={<ProtectedApp />}>
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="sales" element={<ModulePlaceholder moduleKey="sales" />} />
            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="finance" element={<FinancePage />} />
            <Route path="crm" element={<CrmPage />} />
            <Route path="ocr" element={<OcrPage />} />
            <Route path="ai-assistant" element={<AiAssistantPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<ModulePlaceholder moduleKey="settings" />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
      <Toaster />
    </BrowserRouter>
  );
}
