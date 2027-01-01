import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { can } from '../lib/roles';

export default function ProductsPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { branchId, branches } = useBranch();
  const { user } = useAuth();
  const canCreate = can.products.create(user?.role);
  const canDelete = can.products.delete(user?.role);
  const canEdit = can.products.edit(user?.role);
  const [editing, setEditing] = useState(null);

  const products = useQuery({
    queryKey: ['products', branchId],
    queryFn: async () => (await api(branchId ? `/products?branch_id=${branchId}` : '/products')).data,
  });
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api('/categories')).data,
  });

  const save = useMutation({
    mutationFn: async ({ id, payload }) => {
      if (id) return api(`/products/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      return api('/products', { method: 'POST', body: JSON.stringify(payload) });
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['products'] });
      setEditing(null);
      if (res.merged) alert(res.message || 'Stock merged into existing product');
    },
  });

  const remove = useMutation({
    mutationFn: (id) => api(`/products/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });

  const onDelete = (p) => {
    if (!confirm(`Delete "${p.name}" (${p.sku})? This cannot be undone.`)) return;
    remove.mutate(p.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">{t('products.title')}</h1>
        {canCreate && <button onClick={() => setEditing({})} className="flex items-center gap-2 bg-slate-900 text-white text-sm px-3 py-2 rounded-md">
          <Plus size={16} /> {t('products.create')}
        </button>}
      </div>

      {products.isLoading && <div className="text-sm text-slate-500">{t('common.loading')}</div>}
      {products.isError && <div className="text-sm text-red-600">{t('common.error')}</div>}
      {products.data && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-3 py-2">{t('products.sku')}</th>
                <th className="text-left px-3 py-2">{t('products.name')}</th>
                <th className="text-left px-3 py-2">Branch</th>
                <th className="text-left px-3 py-2">{t('products.category')}</th>
                <th className="text-left px-3 py-2">{t('products.brand')}</th>
                <th className="text-right px-3 py-2">{t('products.purchasePrice')}</th>
                <th className="text-right px-3 py-2">{t('products.sellingPrice')}</th>
                <th className="text-right px-3 py-2">{t('products.stock')}</th>
                <th className="text-left px-3 py-2">{t('products.active')}</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {products.data.length === 0 && (
                <tr><td colSpan={10} className="px-3 py-4 text-slate-500">{t('products.empty')}</td></tr>
              )}
              {products.data.map((p) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="px-3 py-2 font-mono text-xs">{p.sku}</td>
                  <td className="px-3 py-2">{p.name}</td>
                  <td className="px-3 py-2 text-slate-600">{p.branch_name || '�'}</td>
                  <td className="px-3 py-2 text-slate-600">{p.category_name || t('products.none')}</td>
                  <td className="px-3 py-2 text-slate-600">{p.brand || t('products.none')}</td>
                  <td className="px-3 py-2 text-right">{p.purchase_price}</td>
                  <td className="px-3 py-2 text-right">{p.selling_price}</td>
                  <td className="px-3 py-2 text-right">{p.stock_quantity}</td>
                  <td className="px-3 py-2">{p.is_active ? t('products.active') : t('products.inactive')}</td>
                  <td className="px-3 py-2 text-right flex gap-2 justify-end">
                    {canEdit && <button onClick={() => setEditing(p)} className="text-slate-500 hover:text-slate-900"><Pencil size={14} /></button>}
                    {canDelete && <button onClick={() => onDelete(p)} className="text-slate-500 hover:text-red-600"><Trash2 size={14} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <ProductDialog
          initial={editing}
          defaultBranchId={branchId || (editing?.branch_id ?? '')}
          branches={branches}
          categories={categories.data || []}
          busy={save.isPending}
          error={save.error?.message}
          onCancel={() => setEditing(null)}
          onSubmit={(payload) => save.mutate({ id: editing.id, payload })}
        />
      )}
    </div>
  );
}

function ProductDialog({ initial, defaultBranchId, branches, categories, busy, error, onCancel, onSubmit }) {
  const { t } = useTranslation();
  const isEdit = Boolean(initial.id);
  const [sku, setSku] = useState(initial.sku || '');
  const [name, setName] = useState(initial.name || '');
  const [description, setDescription] = useState(initial.description || '');
  const [brand, setBrand] = useState(initial.brand || '');
  const [categoryId, setCategoryId] = useState(initial.category_id || '');
  const [branchId, setBranchId] = useState(initial.branch_id || defaultBranchId || '');
  const [purchasePrice, setPurchasePrice] = useState(initial.purchase_price ?? 0);
  const [sellingPrice, setSellingPrice] = useState(initial.selling_price ?? 0);
  const [stockQuantity, setStockQuantity] = useState(initial.stock_quantity ?? 0);
  const [isActive, setIsActive] = useState(initial.is_active ?? true);

  const submit = (e) => {
    e.preventDefault();
    if (!branchId) { alert('Please select a branch'); return; }
    onSubmit({
      sku, name,
      description: description || undefined,
      brand: brand.trim(),
      categoryId: categoryId || null,
      branchId,
      purchasePrice: Number(purchasePrice),
      sellingPrice: Number(sellingPrice),
      stockQuantity: Number(stockQuantity),
      isActive,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onCancel}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit}
        className="w-full max-w-md bg-white rounded-lg p-5 space-y-3 max-h-[90vh] overflow-y-auto">
        <h2 className="font-semibold text-slate-800">{isEdit ? t('products.edit') : t('products.create')}</h2>
        <div className="grid grid-cols-2 gap-2">
          <input required value={sku} onChange={(e) => setSku(e.target.value)} placeholder={t('products.sku')}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm" />
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder={t('products.name')}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm" />
        </div>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" rows={2}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <div className="grid grid-cols-2 gap-2">
          <select required value={branchId} onChange={(e) => setBranchId(e.target.value)}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm">
            <option value="">-- Branch --</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm">
            <option value="">-- Category --</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <input required value={brand} onChange={(e) => setBrand(e.target.value)} placeholder={t('products.brand') + ' *'}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <div className="grid grid-cols-3 gap-2">
          <label className="text-xs text-slate-600">{t('products.purchasePrice')}
            <input type="number" step="0.01" min="0" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)}
              className="mt-1 w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm" />
          </label>
          <label className="text-xs text-slate-600">{t('products.sellingPrice')}
            <input type="number" step="0.01" min="0" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)}
              className="mt-1 w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm" />
          </label>
          <label className="text-xs text-slate-600">{t('products.stock')}
            <input type="number" min="0" value={stockQuantity} onChange={(e) => setStockQuantity(e.target.value)}
              className="mt-1 w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm" />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          {t('products.active')}
        </label>
        {error && <div className="text-sm text-red-600">{t('products.error')}: {error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onCancel} className="text-sm px-3 py-2 rounded-md border border-slate-300">Cancel</button>
          <button disabled={busy} className="text-sm px-3 py-2 rounded-md bg-slate-900 text-white disabled:opacity-60">
            {busy ? t('products.saving') : t('products.save')}
          </button>
        </div>
      </form>
    </div>
  );
}

