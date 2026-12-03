import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';

export default function RolesPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState({});

  const q = useQuery({ queryKey: ['roles'], queryFn: async () => (await api('/roles')).data });

  useEffect(() => {
    if (q.data && !selected && q.data.roles.length > 0) {
      const first = q.data.roles[0];
      setSelected(first.id);
      setDraft({ [first.id]: grantsFor(q.data, first.id) });
    }
  }, [q.data, selected]);

  const save = useMutation({
    mutationFn: ({ roleId, codes }) => api(`/roles/${roleId}/permissions`, { method: 'PUT', body: JSON.stringify({ codes }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['roles'] }),
  });

  if (q.isLoading) return <div className="text-sm text-slate-500">{t('common.loading')}</div>;
  if (q.isError) return <div className="text-sm text-red-600">{t('common.error')}</div>;

  const { roles, permissions } = q.data;
  const activeRole = roles.find(r => r.id === selected);
  const activeCodes = draft[selected] || grantsFor(q.data, selected);
  const isOwner = activeRole?.name === 'owner';

  const toggle = (code) => {
    if (isOwner) return;
    setDraft((d) => {
      const cur = new Set(d[selected] || grantsFor(q.data, selected));
      cur.has(code) ? cur.delete(code) : cur.add(code);
      return { ...d, [selected]: Array.from(cur) };
    });
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-800">{t('roles.title')}</h1>
      <p className="text-xs text-slate-500">{t('roles.note')}</p>
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {roles.map((r) => (
            <button key={r.id} onClick={() => setSelected(r.id)}
              className={`w-full text-left px-3 py-2 text-sm border-b border-slate-100 last:border-0 ${selected === r.id ? 'bg-slate-100' : 'hover:bg-slate-50'}`}>
              <div>{r.display_name}</div>
              <div className="text-xs text-slate-500">{r.name}{r.is_system ? ` · ${t('roles.system')}` : ''}</div>
            </button>
          ))}
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-[60vh] overflow-y-auto">
            {permissions.map((p) => {
              const checked = isOwner || activeCodes.includes(p.code);
              return (
                <label key={p.code} className="flex items-start gap-2 text-sm py-1">
                  <input type="checkbox" checked={checked} disabled={isOwner} onChange={() => toggle(p.code)} className="mt-0.5" />
                  <span>
                    <span className="font-mono text-xs text-slate-500">{p.code}</span>
                    <span className="block text-slate-700">{p.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <div className="flex justify-end pt-3">
            <button disabled={isOwner || save.isPending} onClick={() => save.mutate({ roleId: selected, codes: draft[selected] || grantsFor(q.data, selected) })}
              className="text-sm px-3 py-2 rounded-md bg-slate-900 text-white disabled:opacity-60">
              {save.isPending ? t('roles.saving') : t('roles.save')}
            </button>
          </div>
          {save.isSuccess && <div className="text-xs text-green-700 text-right pt-1">{t('roles.saved')}</div>}
          {save.isError && <div className="text-xs text-red-600 text-right pt-1">{t('roles.error')}: {save.error.message}</div>}
        </div>
      </div>
    </div>
  );
}

function grantsFor(data, roleId) {
  return data.grants.filter(g => g.role_id === roleId).map(g => g.code);
}
