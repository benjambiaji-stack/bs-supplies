import { LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';

export default function Topbar() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  return (
    <header className="h-14 border-b border-slate-200 bg-white flex items-center justify-between px-4">
      <div className="text-sm text-slate-600">{user?.name ? `${user.name}` : ''}</div>
      <button
        onClick={logout}
        className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900"
      >
        <LogOut size={16} /> {t('auth.logout')}
      </button>
    </header>
  );
}
