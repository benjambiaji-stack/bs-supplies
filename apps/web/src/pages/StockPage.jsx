import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { api } from '../lib/api';
import { useBranch } from '../context/BranchContext';

export default function StockPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { branchId } = useBranch();
  const [open, setOpen] = useState(false);

  const products = useQuery({ queryKey: ['products'], queryFn: async () => (await api('/products')).data });
  const movements = useQuery({
    queryKey: ['stock-movements', branchId],
    queryFn: async () => (await api(branchId ? `/stock/movements?branch_id=${branchId}` : '/stock/movements')).data,
  });

  const adjust = useMutation({
    mutationFn: (p) => api('/stock/adjust', { method: 'POST', body: JSON.stringify(p) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['stock-movements'] }); qc.invalidateQueries({ queryKey: ['products'] }); setOpen(false); },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">{t('stock.title')}</h1>
        <button onClick={() => setOpen(true)} className="flex items-center gap-2 bg-slate-900 text-white text-sm px-3 py-2 rounded-md">
          <Plus size={16} /> {t('stock.adjust')}
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-3 py-2 bg-slate-50 text-sm font-medium text-slate-700">{t('stock.movements')}</div>
        {movements.isLoading && <div className="p-3 text-sm text-slate-500">{t('common.loading')}</div>}
        {movements.data && (
          <table className="w-full text-sm">
            <thead className="text-slate-600 border-b border-slate-200">
              <tr>
                <th className="text-left px-3 py-2">{t('stock.date')}</th>
                <th className="text-left px-3 py-2">{t('stock.product')}</th>
                <th className="text-left px-3 py-2">{t('stock.branch')}</th>
                <th className="text-left px-3 py-2">{t('stock.type')}</th>
                <th className="text-right px-3 py-2">{t('stock.quantity')}</th>
                <th className="text-right px-3 py-2">{t('stock.before')}</th>
                <th className="text-right px-3 py-2">{t('stock.after')}</th>
                <th className="text-left px-3 py-2">{t('stock.reason')}</th>
              </tr>
            </thead>
            <tbody>
              {movements.data.length === 0 && (
                <tr><td colSpan={8} className="px-3 py-4 text-slate-500">{t('stock.noMovements')}</td></tr>
              )}
              {movements.data.map((m) => (
                <tr key={m.id} className="border-t border-slate-100">
                  <td className="px-3 py-2 text-slate-600">{new Date(m.created_at).toLocaleString()}</td>
                  <td className="px-3 py-2">{m.product_name} <span className="text-slate-400 font-mono text-xs">{m.sku}</span></td>
                  <td className="px-3 py-2 text-slate-600">{m.branch_name || '—'}</td>
                  <td className="px-3 py-2">{t(`stock.type${m.movement_type.charAt(0).toUpperCase() + m.movement_type.slice(1)}`)}</td>
                  <td className={`px-3 py-2 text-right font-medium ${m.quantity > 0 ? 'text-green-700' : 'text-red-700'}`}>
                    {m.quantity > 0 ? '+' : ''}{m.quantity}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-500">{m.quantity_before}</td>
                  <td className="px-3 py-2 text-right">{m.quantity_after}</td>
                  <td className="px-3 py-2 text-slate-600">{m.reason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {open && (
        <AdjustDialog
          products={products.data || []}
          branchId={branchId}
          busy={adjust.isPending}
          error={adjust.error?.message}
          onCancel={() => setOpen(false)}
          onSubmit={(p) => adjust.mutate(p)}
        />
      )}
    </div>
  );
}

function AdjustDialog({ products, branchId, busy, error, onCancel, onSubmit }) {
  const { t } = useTranslation();
  const [productId, setProductId] = useState('');
  const [search, setSearch] = useState('');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [reference, setReference] = useState('');
  const [movementType, setMovementType] = useState('adjustment');

  const selected = products.find(p => p.id === productId);
  const filtered = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase()));

  const submit = (e) => {
    e.preventDefault();
    const q = Number(quantity);
    if (!productId || !q || q === 0) return;
    onSubmit({ productId, quantity: q, reason: reason || undefined, reference: reference || undefined, movementType, branchId: branchId || undefined });
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onCancel}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-lg p-5 space-y-3">
        <h2 className="font-semibold text-slate-800">{t('stock.adjust')}</h2>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products..."
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <select required value={productId} onChange={(e) => setProductId(e.target.value)} size={Math.min(filtered.length + 1, 6)}
          className="w-full border border-slate-300 rounded-md px-3 py-1 text-sm overflow-y-auto">
          <option value="">{t('stock.selectProduct')}</option>
          {filtered.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku}) — {p.stock_quantity}</option>)}
        </select>
        {selected && (
          <div className="text-xs text-slate-500">{t('stock.current')}: {selected.stock_quantity}</div>
        )}
        <select value={movementType} onChange={(e) => setMovementType(e.target.value)}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm">
          <option value="adjustment">{t('stock.typeAdjustment')}</option>
          <option value="purchase">{t('stock.typePurchase')}</option>
          <option value="return">{t('stock.typeReturn')}</option>
          <option value="damage">{t('stock.typeDamage')}</option>
        </select>
        <input required type="number" value={quantity} onChange={(e) => setQuantity(e.target.value)}
          placeholder={`${t('stock.quantity')} (+ add / - subtract)`}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('stock.reason')}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder={t('stock.reference')}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        {error && <div className="text-sm text-red-600">{t('stock.error')}: {error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onCancel} className="text-sm px-3 py-2 rounded-md border border-slate-300">Cancel</button>
          <button disabled={busy} className="text-sm px-3 py-2 rounded-md bg-slate-900 text-white disabled:opacity-60">
            {busy ? t('stock.applying') : t('stock.apply')}
          </button>
        </div>
      </form>
    </div>
  );
}

