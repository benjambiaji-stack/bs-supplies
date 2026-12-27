import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, Package, Layers, Warehouse, Building2, ShoppingCart, BarChart3, FileText, Settings, Shield, MessageSquare } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useBranch } from '../../context/BranchContext';
import { useUnread } from '../../context/UnreadContext';

const items = [
  { to: '/dashboard', key: 'nav.dashboard', Icon: LayoutDashboard },
  { to: '/users', key: 'nav.users', Icon: Users },
  { to: '/products', key: 'nav.products', Icon: Package },
  { to: '/categories', key: 'nav.categories', Icon: Layers },
  { to: '/stock', key: 'nav.stock', Icon: Warehouse },
  { to: '/branches', key: 'nav.branches', Icon: Building2 },
  { to: '/roles', key: 'nav.roles', Icon: Shield },
  { to: '/sales', key: 'nav.sales', Icon: ShoppingCart },
  { to: '/reports', key: 'nav.reports', Icon: BarChart3 },
  { to: '/audit', key: 'nav.audit', Icon: FileText },
  { to: '/chat', key: 'nav.chat', Icon: MessageSquare },
  { to: '/settings', key: 'nav.settings', Icon: Settings },
];

export default function Sidebar() {
  const { t } = useTranslation();
  const { branchId, branches } = useBranch();
  const { unread } = useUnread();
  const activeBranch = (branches || []).find(b => b.id === branchId);
  const branchLogo = activeBranch?.logo_url || null;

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
              `flex items-center gap-3 px-3 py-2 rounded-md text-sm ${
                isActive ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50'
              }`
            }
          >
            <Icon size={16} /> {t(key)}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}


