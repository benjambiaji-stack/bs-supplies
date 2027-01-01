import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import AppShell from './components/layout/AppShell';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import DashboardPage from './pages/DashboardPage';
import UsersPage from './pages/UsersPage';
import ProductsPage from './pages/ProductsPage';
import CategoriesPage from './pages/CategoriesPage';
import StockPage from './pages/StockPage';
import BranchesPage from './pages/BranchesPage';
import RolesPage from './pages/RolesPage';
import SalesPage from './pages/SalesPage';
import SaleDetailPage from './pages/SaleDetailPage';
import ReportsPage from './pages/ReportsPage';
import AuditLogsPage from './pages/AuditLogsPage';
import ChatPage from './pages/ChatPage';
import SettingsPage from './pages/SettingsPage';
import { can } from './lib/roles';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route element={<AdminRoute check={can.users} />}>
            <Route path="/users" element={<UsersPage />} />
          </Route>
          <Route element={<AdminRoute check={can.roles} />}>
            <Route path="/roles" element={<RolesPage />} />
          </Route>
          <Route element={<AdminRoute check={can.branches} />}>
            <Route path="/branches" element={<BranchesPage />} />
          </Route>
          <Route element={<AdminRoute check={can.audit} />}>
            <Route path="/audit" element={<AuditLogsPage />} />
          </Route>
          <Route element={<AdminRoute check={can.stock.view} />}>
            <Route path="/stock" element={<StockPage />} />
          </Route>
          <Route element={<AdminRoute check={can.reports.view} />}>
            <Route path="/reports" element={<ReportsPage />} />
          </Route>
          <Route element={<AdminRoute check={can.sales.view} />}>
            <Route path="/sales" element={<SalesPage />} />
            <Route path="/sales/:id" element={<SaleDetailPage />} />
          </Route>
          <Route element={<AdminRoute check={can.chat} />}>
            <Route path="/chat" element={<ChatPage />} />
          </Route>
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
