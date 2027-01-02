import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useBranch } from '../context/BranchContext';

export default function SalesPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const { branchId } = useBranch();

  const sales = useQuery({
    queryKey: ['sales', branchId],
    queryFn: async () => (await api(branchId ? `/sales?branch_id=${branchId}` : '/sales')).data,
    staleTime: 0
  });

const create = useMutation({
    mutationFn: async (payload) => {
      const clientId = (await import('../lib/offline-sales')).genUuid();
      const full = { ...payload, clientId };
      if (!navigator.onLine) {
        const { enqueueSale } = await import('../lib/offline-sales');
        await enqueueSale({ ...full, queuedAt: new Date().toISOString() });
        return { queued: true };
      }
      try {
        return await api('/sales', { method: 'POST', body: JSON.stringify(full) });
      } catch (err) {
        // If network fails mid-request, queue it
        if (err.message === 'Failed to fetch' || err.name === 'TypeError') {
          const { enqueueSale } = await import('../lib/offline-sales');
          await enqueueSale({ ...full, queuedAt: new Date().toISOString() });
          return { queued: true };
        }
        throw err;
      }
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['sales'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      setOpen(false);
      if (res.queued) alert('Offline — sale saved locally. Will sync when online.');
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">{t('sales.title')}</h1>
        <button onClick={() => setOpen(true)} className="flex items-center gap-2 bg-slate-900 text-white text-sm px-3 py-2 rounded-md">
          <Plus size={16} /> {t('sales.new')}
        </button>
      </div>

      {sales.isLoading && <div className="text-sm text-slate-500">{t('common.loading')}</div>}
      {sales.isError && <div className="text-sm text-red-600">{t('common.error')}</div>}
      {sales.data && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-3 py-2">{t('sales.date')}</th>
                <th className="text-left px-3 py-2">{t('sales.branch')}</th>
                <th className="text-left px-3 py-2">{t('sales.customer')}</th>
                <th className="text-right px-3 py-2">{t('sales.items')}</th>
                <th className="text-right px-3 py-2">{t('sales.total')}</th>
                <th className="text-left px-3 py-2">{t('sales.payment')}</th>
              </tr>
            </thead>
            <tbody>
              {sales.data.length === 0 && (
                <tr><td colSpan={6} className="px-3 py-4 text-slate-500">{t('sales.empty')}</td></tr>
              )}
              {sales.data.map((s) => (
                <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2">
                    <Link to={`/sales/${s.id}`} className="text-slate-900 hover:underline">
                      {new Date(s.created_at).toLocaleString()}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-slate-600">{s.branch_name || 'ï¿½'}</td>
                  <td className="px-3 py-2 text-slate-600">{s.customer_name || 'ï¿½'}</td>
                  <td className="px-3 py-2 text-right">{s.item_count}</td>
                  <td className="px-3 py-2 text-right font-medium">{s.total_amount}</td>
                  <td className="px-3 py-2">{s.payment_method}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <NewSaleDialog
          busy={create.isPending}
          error={create.error?.message}
          onCancel={() => setOpen(false)}
          onSubmit={(p) => create.mutate(p)}
        />
      )}
    </div>
  );
}

function NewSaleDialog({ busy, error, onCancel, onSubmit }) {
  const { t } = useTranslation();
  const { branchId } = useBranch();
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  const products = useQuery({
    queryKey: ['products'],
    queryFn: async () => (await api('/products')).data,
  });

  const filtered = useMemo(() => {
    const list = (products.data || []).filter((p) => p.is_active && p.stock_quantity > 0);
    const q = search.trim().toLowerCase();
    if (!q) return list.slice(0, 20);
    return list.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)).slice(0, 20);
  }, [products.data, search]);

  const total = cart.reduce((a, i) => a + i.price * i.qty, 0);

  const add = (p) => {
    setCart((c) => {
      const found = c.find((i) => i.productId === p.id);
      if (found) return c.map((i) => i.productId === p.id ? { ...i, qty: Math.min(i.qty + 1, i.max) } : i);
      return [...c, { productId: p.id, name: p.name, price: Number(p.selling_price), qty: 1, max: p.stock_quantity }];
    });
  };
  const setQty = (id, qty) => setCart((c) => c.map((i) => i.productId === id ? { ...i, qty: Math.max(1, Math.min(Number(qty) || 1, i.max)) } : i));
  const remove = (id) => setCart((c) => c.filter((i) => i.productId !== id));

  const submit = () => {
    if (cart.length === 0) return;
    onSubmit({
      items: cart.map((i) => ({ productId: i.productId, quantity: i.qty })),
      paymentMethod,
      customerName: customerName || undefined,
      customerPhone: customerPhone || undefined,
      branchId: branchId || undefined,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onCancel}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl bg-white rounded-lg p-5 max-h-[90vh] overflow-y-auto space-y-3">
        <h2 className="font-semibold text-slate-800">{t('sales.new')}</h2>

        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('sales.search')}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <div className="border border-slate-200 rounded-md max-h-40 overflow-y-auto">
          {filtered.length === 0 && <div className="px-3 py-2 text-sm text-slate-500">{t('products.empty')}</div>}
          {filtered.map((p) => (
            <button key={p.id} onClick={() => add(p)}
              className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 border-b border-slate-100 last:border-0 flex justify-between">
              <span>{p.name} <span className="text-slate-400 font-mono text-xs">{p.sku}</span></span>
              <span className="text-slate-600">{p.selling_price} ï¿½ {p.stock_quantity} {t('products.stock')}</span>
            </button>
          ))}
        </div>

        <div className="border border-slate-200 rounded-md">
          <div className="px-3 py-2 bg-slate-50 text-sm font-medium">{t('sales.cart')}</div>
          {cart.length === 0 && <div className="px-3 py-3 text-sm text-slate-500">{t('sales.cartEmpty')}</div>}
          {cart.map((i) => (
            <div key={i.productId} className="flex items-center gap-2 px-3 py-2 border-t border-slate-100 text-sm">
              <span className="flex-1">{i.name}</span>
              <input type="number" min={1} max={i.max} value={i.qty} onChange={(e) => setQty(i.productId, e.target.value)}
                className="w-16 border border-slate-300 rounded px-2 py-1 text-sm text-right" />
              <span className="w-20 text-right">{ (i.price * i.qty).toFixed(2) }</span>
              <button onClick={() => remove(i.productId)} className="text-slate-400 hover:text-red-600"><Trash2 size={14} /></button>
            </div>
          ))}
          <div className="flex justify-between px-3 py-2 border-t border-slate-200 font-medium">
            <span>{t('sales.total')}</span>
            <span>{total.toFixed(2)}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder={t('sales.customerName')}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm" />
          <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder={t('sales.customerPhone')}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm" />
        </div>

        <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm">
          <option value="cash">{t('sales.paymentCash')}</option>
          <option value="card">{t('sales.paymentCard')}</option>
          <option value="mobile">{t('sales.paymentMobile')}</option>
        </select>

        {error && <div className="text-sm text-red-600">{t('sales.error')}: {error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onCancel} className="text-sm px-3 py-2 rounded-md border border-slate-300">Cancel</button>
          <button onClick={submit} disabled={busy || cart.length === 0}
            className="text-sm px-3 py-2 rounded-md bg-slate-900 text-white disabled:opacity-60">
            {busy ? t('sales.checkingOut') : t('sales.checkout')}
          </button>
        </div>
      </div>
    </div>
  );
}


