import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { useBranch } from '../context/BranchContext';

const PERIODS = [
  { key: 'today', days: 1 },
  { key: '7d', days: 7 },
  { key: '30d', days: 30 },
  { key: 'all', days: 0 },
];

export default function ReportsPage() {
  const { t } = useTranslation();
  const { branchId } = useBranch();
  const [period, setPeriod] = useState('7d');
  const days = PERIODS.find((p) => p.key === period)?.days ?? 7;

  const base = days ? `?days=${days}` : '?days=0';
  const qs = base + (branchId ? `&branch_id=${branchId}` : '');

  const summary = useQuery({ queryKey: ['report-summary', period, branchId], queryFn: async () => (await api(`/reports/summary${qs}`)).data, staleTime: 0 });
  const top = useQuery({ queryKey: ['report-top', period, branchId], queryFn: async () => (await api(`/reports/top-products${qs}`)).data, staleTime: 0 });
  const low = useQuery({ queryKey: ['report-low'], queryFn: async () => (await api('/reports/low-stock?threshold=5')).data, staleTime: 0 });
  const trendDays = days || 30;
  const trendQs = `?days=${trendDays}` + (branchId ? `&branch_id=${branchId}` : '');
  const trend = useQuery({ queryKey: ['report-trend', period, branchId], queryFn: async () => (await api(`/reports/revenue-trend${trendQs}`)).data, staleTime: 0 });

  const maxRev = Math.max(1, ...(trend.data || []).map((d) => Number(d.revenue)));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">{t('reports.title')}</h1>
        <select value={period} onChange={(e) => setPeriod(e.target.value)}
          className="border border-slate-300 rounded-md px-3 py-2 text-sm">
          {PERIODS.map((p) => <option key={p.key} value={p.key}>{t(`reports.${p.key}`)}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card label={t('reports.revenue')} value={summary.data?.total_revenue ?? '—'} />
        <Card label={t('reports.sales')} value={summary.data?.total_sales ?? '—'} />
        <Card label={t('reports.avgTicket')} value={summary.data?.avg_ticket ?? '—'} />
      </div>

      <Section title={t('reports.trend')}>
        {trend.data && trend.data.length > 0 ? (
          <div className="flex items-end gap-1 h-32">
            {trend.data.map((d) => (
              <div key={d.day} className="flex-1 flex flex-col items-center justify-end">
                <div className="w-full bg-slate-800 rounded-t" style={{ height: `${(Number(d.revenue) / maxRev) * 100}%`, minHeight: '2px' }} title={`${d.day}: ${d.revenue}`} />
                <div className="text-[10px] text-slate-500 mt-1">{d.day.slice(5)}</div>
              </div>
            ))}
          </div>
        ) : <Empty label={t('reports.empty')} />}
      </Section>

      <Section title={t('reports.topProducts')}>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="text-left px-3 py-2">{t('reports.product')}</th>
              <th className="text-left px-3 py-2">{t('reports.sku')}</th>
              <th className="text-right px-3 py-2">{t('reports.units')}</th>
              <th className="text-right px-3 py-2">{t('reports.revenue')}</th>
            </tr>
          </thead>
          <tbody>
            {(top.data || []).length === 0 && <tr><td colSpan={4} className="px-3 py-3 text-slate-500">{t('reports.empty')}</td></tr>}
            {(top.data || []).map((p) => (
              <tr key={p.id} className="border-t border-slate-100">
                <td className="px-3 py-2">{p.name}</td>
                <td className="px-3 py-2 font-mono text-xs">{p.sku}</td>
                <td className="px-3 py-2 text-right">{p.units}</td>
                <td className="px-3 py-2 text-right">{p.revenue}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title={t('reports.lowStock')}>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="text-left px-3 py-2">{t('reports.product')}</th>
              <th className="text-left px-3 py-2">{t('reports.sku')}</th>
              <th className="text-right px-3 py-2">{t('reports.stock')}</th>
            </tr>
          </thead>
          <tbody>
            {(low.data || []).length === 0 && <tr><td colSpan={3} className="px-3 py-3 text-slate-500">{t('reports.empty')}</td></tr>}
            {(low.data || []).map((p) => (
              <tr key={p.id} className="border-t border-slate-100">
                <td className="px-3 py-2">{p.name}</td>
                <td className="px-3 py-2 font-mono text-xs">{p.sku}</td>
                <td className="px-3 py-2 text-right">{p.stock_quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </div>
  );
}

function Card({ label, value }) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-2xl font-semibold text-slate-800 mt-1">{value}</div>
    </div>
  );
}
function Section({ title, children }) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg">
      <div className="px-3 py-2 border-b border-slate-200 text-sm font-medium text-slate-700">{title}</div>
      <div className="p-3">{children}</div>
    </div>
  );
}
function Empty({ label }) { return <div className="text-sm text-slate-500 py-3">{label}</div>; }
