import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { Toaster } from '@/components/ui/sonner';
import { DashboardPage } from '@/pages/dashboard';
import { ModulePlaceholder } from '@/pages/module-placeholder';
import { NotFoundPage } from '@/pages/not-found';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/inventory" element={<ModulePlaceholder moduleKey="inventory" />} />
          <Route path="/sales" element={<ModulePlaceholder moduleKey="sales" />} />
          <Route path="/finance" element={<ModulePlaceholder moduleKey="finance" />} />
          <Route path="/crm" element={<ModulePlaceholder moduleKey="crm" />} />
          <Route path="/ocr" element={<ModulePlaceholder moduleKey="ocr" />} />
          <Route path="/ai" element={<ModulePlaceholder moduleKey="ai" />} />
          <Route path="/reports" element={<ModulePlaceholder moduleKey="reports" />} />
          <Route path="/settings" element={<ModulePlaceholder moduleKey="settings" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
      <Toaster />
    </BrowserRouter>
  );
}
