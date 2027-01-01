import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, Package, Layers, Warehouse, Building2, ShoppingCart, BarChart3, FileText, Settings, Shield, MessageSquare } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useBranch } from '../../context/BranchContext';
import { useAuth } from '../../context/AuthContext';
import { useUnread } from '../../context/UnreadContext';
import { can } from '../../lib/roles';

const ITEMS = [
  { to: '/dashboard', key: 'nav.dashboard', Icon: LayoutDashboard, show: () => true },
  { to: '/users', key: 'nav.users', Icon: Users, show: (r) => can.users(r) },
  { to: '/products', key: 'nav.products', Icon: Package, show: () => true },
  { to: '/categories', key: 'nav.categories', Icon: Layers, show: () => true },
  { to: '/stock', key: 'nav.stock', Icon: Warehouse, show: (r) => can.stock.view(r) },
  { to: '/branches', key: 'nav.branches', Icon: Building2, show: (r) => can.branches(r) },
  { to: '/roles', key: 'nav.roles', Icon: Shield, show: (r) => can.roles(r) },
  { to: '/sales', key: 'nav.sales', Icon: ShoppingCart, show: (r) => can.sales.view(r) },
  { to: '/reports', key: 'nav.reports', Icon: BarChart3, show: (r) => can.reports.view(r) },
  { to: '/audit', key: 'nav.audit', Icon: FileText, show: (r) => can.audit(r) },
  { to: '/chat', key: 'nav.chat', Icon: MessageSquare, show: (r) => can.chat(r) },
  { to: '/settings', key: 'nav.settings', Icon: Settings, show: () => true },
];

export default function Sidebar() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { branchId, branches } = useBranch();
  const { unread } = useUnread();
  const role = user?.role;
  const activeBranch = (branches || []).find(b => b.id === branchId);
  const branchLogo = activeBranch?.logo_url || null;
  const items = ITEMS.filter(it => it.show(role));

  return (
    <aside className="w-60 shrink-0 border-r border-slate-200 bg-white h-screen sticky top-0 flex flex-col">
      <div className="h-24 flex items-center justify-center border-b border-slate-200 p-1">
        <img src={branchLogo || '/logos/app-brand.png'} alt="Brand" className="max-h-20 max-w-[200px] object-contain" />
      </div>
      <nav className="p-2 space-y-1 overflow-y-auto">
        {items.map(({ to, key, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md text-sm ${isActive ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50'}`
            }
          >
            <Icon size={16} /> {t(key)}
            {key === 'nav.chat' && unread > 0 && (
              <span className="ml-auto bg-red-600 text-white text-xs rounded-full px-2 py-0.5">{unread}</span>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
