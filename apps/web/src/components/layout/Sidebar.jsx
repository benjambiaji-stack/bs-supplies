import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, Package, Layers, Warehouse, Building2, ShoppingCart, BarChart3, FileText, Settings, Shield } from 'lucide-react';
import { useTranslation } from 'react-i18next';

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
  { to: '/settings', key: 'nav.settings', Icon: Settings },
];

export default function Sidebar() {
  const { t } = useTranslation();
  return (
    <aside className="w-60 shrink-0 border-r border-slate-200 bg-white h-screen sticky top-0 flex flex-col">
      <div className="h-14 flex items-center px-4 border-b border-slate-200 font-semibold text-slate-800">
        {t('app.name')}
      </div>
      <nav className="p-2 space-y-1">
        {items.map(({ to, key, Icon, disabled }) => (
          <NavLink
            key={to}
            to={disabled ? '#' : to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md text-sm ${
                isActive && !disabled ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50'
              } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`
            }
            onClick={(e) => disabled && e.preventDefault()}
          >
            <Icon size={16} /> {t(key)}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}











