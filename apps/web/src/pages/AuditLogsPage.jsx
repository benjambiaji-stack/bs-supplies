import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { api } from '../lib/api';

const ACTIONS = ['', 'user.created', 'product.created', 'product.updated', 'category.created', 'sale.created'];
const ENTITIES = ['', 'user', 'product', 'category', 'sale'];
const PAGE = 50;

export default function AuditLogsPage() {
  const { t } = useTranslation();
  const [action, setAction] = useState('');
  const [entity, setEntity] = useState('');
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(null);

  const qs = new URLSearchParams();
  qs.set('limit', PAGE);
  qs.set('offset', offset);
  if (action) qs.set('action', action);
  if (entity) qs.set('entity_type', entity);

  const q = useQuery({
    queryKey: ['audit', action, entity, offset],
    queryFn: async () => await api(`/audit-logs?${qs.toString()}`),
  });

  const rows = q.data?.data || [];
  const total = q.data?.pagination?.total || 0;
  const hasNext = offset + PAGE < total;
  const hasPrev = offset > 0;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-800">{t('audit.title')}</h1>

      <div className="flex flex-wrap items-center gap-2">
        <select value={action} onChange={(e) => { setAction(e.target.value); setOffset(0); }}
          className="border border-slate-300 rounded-md px-3 py-2 text-sm">
          {ACTIONS.map((a) => <option key={a} value={a}>{a || t('audit.filterAction')}</option>)}
        </select>
        <select value={entity} onChange={(e) => { setEntity(e.target.value); setOffset(0); }}
          className="border border-slate-300 rounded-md px-3 py-2 text-sm">
          {ENTITIES.map((e) => <option key={e} value={e}>{e || t('audit.filterEntity')}</option>)}
        </select>
        {(action || entity) && (
          <button onClick={() => { setAction(''); setEntity(''); setOffset(0); }}
            className="text-sm text-slate-600 hover:text-slate-900">{t('audit.clear')}</button>
        )}
      </div>

      {q.isLoading && <div className="text-sm text-slate-500">{t('common.loading')}</div>}
      {q.isError && <div className="text-sm text-red-600">{t('common.error')}</div>}
      {q.data && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-3 py-2">{t('audit.time')}</th>
                <th className="text-left px-3 py-2">{t('audit.action')}</th>
                <th className="text-left px-3 py-2">{t('audit.entity')}</th>
                <th className="text-left px-3 py-2">{t('audit.user')}</th>
                <th className="text-left px-3 py-2">{t('audit.ip')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={5} className="px-3 py-4 text-slate-500">{t('audit.empty')}</td></tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50 cursor-pointer" onClick={() => setSelected(r)}>
                  <td className="px-3 py-2 text-slate-600">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="px-3 py-2 font-medium">{r.action}</td>
                  <td className="px-3 py-2">{r.entity_type}{r.entity_id ? <span className="text-slate-400 text-xs"> · {r.entity_id.slice(0,8)}…</span> : null}</td>
                  <td className="px-3 py-2 text-slate-600">{r.user_id ? r.user_id.slice(0,8) + '…' : t('audit.none')}</td>
                  <td className="px-3 py-2 text-slate-600">{r.ip_address || t('audit.none')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between px-3 py-2 border-t border-slate-200 text-sm text-slate-600">
            <span>{t('audit.page')} {Math.floor(offset / PAGE) + 1} · {total}</span>
            <div className="flex gap-2">
              <button disabled={!hasPrev} onClick={() => setOffset(Math.max(0, offset - PAGE))}
                className="px-2 py-1 border border-slate-300 rounded disabled:opacity-50">{t('audit.prev')}</button>
              <button disabled={!hasNext} onClick={() => setOffset(offset + PAGE)}
                className="px-2 py-1 border border-slate-300 rounded disabled:opacity-50">{t('audit.next')}</button>
            </div>
          </div>
        </div>
      )}

      {selected && <AuditDetail row={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function AuditDetail({ row, onClose }) {
  const { t } = useTranslation();
  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-2xl bg-white rounded-lg p-5 max-h-[90vh] overflow-y-auto space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-800">{t('audit.detail')}</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-900"><X size={18} /></button>
        </div>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt className="text-slate-500">{t('audit.time')}</dt><dd>{new Date(row.created_at).toLocaleString()}</dd>
          <dt className="text-slate-500">{t('audit.action')}</dt><dd>{row.action}</dd>
          <dt className="text-slate-500">{t('audit.entity')}</dt><dd>{row.entity_type} {row.entity_id || ''}</dd>
          <dt className="text-slate-500">{t('audit.user')}</dt><dd>{row.user_id || '—'}</dd>
          <dt className="text-slate-500">{t('audit.ip')}</dt><dd>{row.ip_address || '—'}</dd>
        </dl>
        <div>
          <div className="text-sm font-medium text-slate-700 mb-1">{t('audit.before')}</div>
          <pre className="text-xs bg-slate-50 border border-slate-200 rounded p-2 overflow-x-auto">{JSON.stringify(row.before_data, null, 2) || 'null'}</pre>
        </div>
        <div>
          <div className="text-sm font-medium text-slate-700 mb-1">{t('audit.after')}</div>
          <pre className="text-xs bg-slate-50 border border-slate-200 rounded p-2 overflow-x-auto">{JSON.stringify(row.after_data, null, 2) || 'null'}</pre>
        </div>
      </div>
    </div>
  );
}
