import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';

export default function DashboardPage() {
  const { t } = useTranslation();
  const summary = useQuery({ queryKey: ['dash-summary'], queryFn: async () => (await api('/reports/summary?days=1')).data });
  const low = useQuery({ queryKey: ['dash-low'], queryFn: async () => (await api('/reports/low-stock?threshold=5')).data });
  const recent = useQuery({ queryKey: ['dash-recent'], queryFn: async () => (await api('/sales')).data });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <img src="/logos/app-brand.png" alt="BS Company" className="h-20 object-contain" />
        <h1 className="text-xl font-semibold text-slate-800">{t('dashboard.title')}</h1>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Tile label={t('dashboard.revenueToday')} value={summary.data?.total_revenue ?? '—'} />
        <Tile label={t('dashboard.salesToday')} value={summary.data?.total_sales ?? '—'} />
        <Tile label={t('dashboard.lowStock')} value={low.data?.length ?? '—'} />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">{t('dashboard.recent')}</span>
          <Link to="/sales" className="text-xs text-slate-600 hover:text-slate-900">{t('dashboard.viewAll')}</Link>
        </div>
        <table className="w-full text-sm">
          <tbody>
            {(recent.data || []).slice(0, 5).map((s) => (
              <tr key={s.id} className="border-t border-slate-100">
                <td className="px-3 py-2 text-slate-600">{new Date(s.created_at).toLocaleString()}</td>
                <td className="px-3 py-2 text-slate-600">{s.customer_name || '—'}</td>
                <td className="px-3 py-2 text-right font-medium">{s.total_amount}</td>
              </tr>
            ))}
            {(recent.data || []).length === 0 && (
              <tr><td className="px-3 py-3 text-slate-500">{t('sales.empty')}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Tile({ label, value }) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-2xl font-semibold text-slate-800 mt-1">{value}</div>
    </div>
  );
}


