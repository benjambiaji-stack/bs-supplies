import { LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useBranch } from '../../context/BranchContext';

export default function Topbar() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { branchId, setBranchId, branches } = useBranch();
  const canPick = user?.role === 'owner' || user?.role === 'admin';

  return (
    <header className="h-14 border-b border-slate-200 bg-white flex items-center justify-between px-4 gap-3">
      <div className="flex items-center gap-2 min-w-0">
        {canPick && branches.length > 0 && (
          <select value={branchId} onChange={(e) => setBranchId(e.target.value)}
            className="border border-slate-300 rounded-md px-2 py-1 text-sm">
            <option value="">{t('branches.all')}</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
      </div>
      <div className="flex items-center gap-3">
        <div className="text-sm text-slate-600">{user?.name || user?.email || ''}</div>
        <button onClick={logout} className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900">
          <LogOut size={16} /> {t('auth.logout')}
        </button>
      </div>
    </header>
  );
}
