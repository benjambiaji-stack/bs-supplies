import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil } from 'lucide-react';
import { api } from '../lib/api';

export default function BranchesPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null);

  const list = useQuery({ queryKey: ['branches'], queryFn: async () => (await api('/branches')).data });
  const save = useMutation({
    mutationFn: ({ id, payload }) => id
      ? api(`/branches/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
      : api('/branches', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['branches'] }); setEditing(null); },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">{t('branches.title')}</h1>
        <button onClick={() => setEditing({})} className="flex items-center gap-2 bg-slate-900 text-white text-sm px-3 py-2 rounded-md">
          <Plus size={16} /> {t('branches.create')}
        </button>
      </div>
      {list.isLoading && <div className="text-sm text-slate-500">{t('common.loading')}</div>}
      {list.isError && <div className="text-sm text-red-600">{t('common.error')}</div>}
      {list.data && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-3 py-2">{t('branches.name')}</th>
                <th className="text-left px-3 py-2">{t('branches.code')}</th>
                <th className="text-left px-3 py-2">{t('branches.phone')}</th>
                <th className="text-left px-3 py-2">{t('branches.active')}</th>
                <th className="text-left px-3 py-2">{t('branches.default')}</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {list.data.length === 0 && <tr><td colSpan={6} className="px-3 py-4 text-slate-500">{t('branches.empty')}</td></tr>}
              {list.data.map((b) => (
                <tr key={b.id} className="border-t border-slate-100">
                  <td className="px-3 py-2">{b.name}</td>
                  <td className="px-3 py-2 font-mono text-xs">{b.code}</td>
                  <td className="px-3 py-2 text-slate-600">{b.phone || t('branches.none')}</td>
                  <td className="px-3 py-2">{b.is_active ? t('branches.active') : t('branches.none')}</td>
                  <td className="px-3 py-2">{b.is_default ? '?' : ''}</td>
                  <td className="px-3 py-2 text-right"><button onClick={() => setEditing(b)} className="text-slate-500 hover:text-slate-900"><Pencil size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <BranchDialog initial={editing} busy={save.isPending} error={save.error?.message}
          onCancel={() => setEditing(null)}
          onSubmit={(p) => save.mutate({ id: editing.id, payload: p })} />
      )}
    </div>
  );
}

function BranchDialog({ initial, busy, error, onCancel, onSubmit }) {
  const { t } = useTranslation();
  const isEdit = Boolean(initial.id);
  const [name, setName] = useState(initial.name || '');
  const [code, setCode] = useState(initial.code || '');
  const [address, setAddress] = useState(initial.address || '');
  const [phone, setPhone] = useState(initial.phone || '');
  const [email, setEmail] = useState(initial.email || '');
  const [isActive, setIsActive] = useState(initial.is_active ?? true);
  const [isDefault, setIsDefault] = useState(initial.is_default ?? false);
  const [logoUrl, setLogoUrl] = useState(initial.logo_url || '');

  const submit = (e) => {
    e.preventDefault();
    onSubmit({
      name, code,
      address: address || undefined,
      phone: phone || undefined,
      email: email || undefined,
      isActive, isDefault,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onCancel}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-lg p-5 space-y-3">
        <h2 className="font-semibold text-slate-800">{isEdit ? t('branches.edit') : t('branches.create')}</h2>
        <div className="grid grid-cols-2 gap-2">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder={t('branches.name')}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm" />
          <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder={t('branches.code')}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm" />
        </div>
        <textarea value={address} onChange={(e) => setAddress(e.target.value)} placeholder={t('branches.address')} rows={2}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <div className="grid grid-cols-2 gap-2">
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('branches.phone')}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm" />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('branches.email')}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm" />
        </div>
        <input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="Logo path (e.g. /logos/branch-toronto.png)" className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> {t('branches.active')}</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} /> {t('branches.setDefault')}</label>
        </div>
        {error && <div className="text-sm text-red-600">{t('branches.error')}: {error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onCancel} className="text-sm px-3 py-2 rounded-md border border-slate-300">Cancel</button>
          <button disabled={busy} className="text-sm px-3 py-2 rounded-md bg-slate-900 text-white disabled:opacity-60">
            {busy ? t('branches.saving') : t('branches.save')}
          </button>
        </div>
      </form>
    </div>
  );
}

