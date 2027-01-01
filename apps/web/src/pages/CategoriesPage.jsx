import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { can } from '../lib/roles';

export default function CategoriesPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const canCreate = can.categories.create(user?.role);
  const canDelete = can.categories.delete(user?.role);

  const list = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api('/categories')).data,
  });

  const create = useMutation({
    mutationFn: (p) => api('/categories', { method: 'POST', body: JSON.stringify(p) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['categories'] }); setOpen(false); },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">{t('categories.title')}</h1>
        {canCreate && <button onClick={() => setOpen(true)} className="flex items-center gap-2 bg-slate-900 text-white text-sm px-3 py-2 rounded-md">
          <Plus size={16} /> {t('categories.create')}
        </button>}
      </div>

      {list.isLoading && <div className="text-sm text-slate-500">{t('common.loading')}</div>}
      {list.isError && <div className="text-sm text-red-600">{t('common.error')}</div>}
      {list.data && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-3 py-2">{t('categories.name')}</th>
                <th className="text-left px-3 py-2">{t('categories.description')}</th>
                <th className="text-left px-3 py-2">{t('products.active')}</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {list.data.length === 0 && (
                <tr><td colSpan={4} className="px-3 py-4 text-slate-500">{t('categories.empty')}</td></tr>
              )}
              {list.data.map((c) => (
                <tr key={c.id} className="border-t border-slate-100">
                  <td className="px-3 py-2">{c.name}</td>
                  <td className="px-3 py-2 text-slate-600">{c.description || t('products.none')}</td>
                  <td className="px-3 py-2">{c.is_active ? t('products.active') : t('products.inactive')}</td>
                  <td className="px-3 py-2 text-right">
                    {canDelete && <button onClick={() => { if (confirm('Delete category?')) del.mutate(c.id); }} className="text-slate-500 hover:text-red-600"><Trash2 size={14} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <CategoryDialog
          busy={create.isPending}
          error={create.error?.message}
          onCancel={() => setOpen(false)}
          onSubmit={(p) => create.mutate(p)}
        />
      )}
    </div>
  );
}

function CategoryDialog({ busy, error, onCancel, onSubmit }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onCancel}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); onSubmit({ name, description: description || undefined }); }}
        className="w-full max-w-sm bg-white rounded-lg p-5 space-y-3">
        <h2 className="font-semibold text-slate-800">{t('categories.create')}</h2>
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder={t('categories.name')}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('categories.description')}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" rows={3} />
        {error && <div className="text-sm text-red-600">{t('categories.error')}: {error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onCancel} className="text-sm px-3 py-2 rounded-md border border-slate-300">Cancel</button>
          <button disabled={busy} className="text-sm px-3 py-2 rounded-md bg-slate-900 text-white disabled:opacity-60">
            {busy ? t('categories.saving') : t('categories.save')}
          </button>
        </div>
      </form>
    </div>
  );
}


