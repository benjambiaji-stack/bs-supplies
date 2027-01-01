import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { can } from '../lib/roles';

export default function AdminRoute({ check }) {
  const { user, booting } = useAuth();
  if (booting) return <div className="p-6 text-sm text-slate-500">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  const allowed = typeof check === 'function' ? check(user.role) : can.admin(user.role);
  if (!allowed) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
