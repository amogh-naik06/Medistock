import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { NotificationProvider } from './context/NotificationContext';
import LoadingSpinner from './components/common/LoadingSpinner';
import DashboardLayout from './layouts/DashboardLayout';

import InitialAdminSetupPage from './pages/InitialAdminSetupPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import MedicinesPage from './pages/MedicinesPage';
import BatchesInventoryPage from './pages/BatchesInventoryPage';
import ExpiryMonitorPage from './pages/ExpiryMonitorPage';
import PosBillingPage from './pages/PosBillingPage';
import SalesHistoryPage from './pages/SalesHistoryPage';
import PurchasesPage from './pages/PurchasesPage';
import SuppliersPage from './pages/SuppliersPage';
import CustomersPage from './pages/CustomersPage';
import NotificationsPage from './pages/NotificationsPage';
import ReportsPage from './pages/ReportsPage';
import StaffManagementPage from './pages/StaffManagementPage';

function ProtectedRoute({ children, adminOnly = false }) {
  const { isAuthenticated, isAdmin, needsSetup, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner fullPage label="Restoring session..." />;
  }
  if (needsSetup) {
    return <Navigate to="/setup-admin" replace />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (adminOnly && !isAdmin) {
    return <Navigate to="/" replace />;
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <NotificationProvider>
            <Routes>
              <Route path="/setup-admin" element={<InitialAdminSetupPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="pos" element={<PosBillingPage />} />
                <Route path="medicines" element={<MedicinesPage />} />
                <Route path="batches" element={<BatchesInventoryPage />} />
                <Route path="expiry" element={<ExpiryMonitorPage />} />
                <Route path="sales" element={<SalesHistoryPage />} />
                <Route path="purchases" element={<PurchasesPage />} />
                <Route path="suppliers" element={<SuppliersPage />} />
                <Route path="customers" element={<CustomersPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route
                  path="staff"
                  element={
                    <ProtectedRoute adminOnly>
                      <StaffManagementPage />
                    </ProtectedRoute>
                  }
                />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </NotificationProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
