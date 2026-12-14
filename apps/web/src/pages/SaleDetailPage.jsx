import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';

export default function SaleDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const q = useQuery({
    queryKey: ['sale', id],
    queryFn: async () => (await api(`/sales/${id}`)).data,
  });

  return (
    <div className="space-y-4 max-w-3xl">
      <Link to="/sales" className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft size={14} /> {t('sales.back')}
      </Link>

      {q.isLoading && <div className="text-sm text-slate-500">{t('common.loading')}</div>}
      {q.isError && <div className="text-sm text-red-600">{t('common.error')}</div>}
      {q.data && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
              <img src="/logos/app-brand.png" alt="BS Company" className="h-10 object-contain" />
              <h1 className="text-lg font-semibold text-slate-800">{t('sales.receipt')}</h1>
            </div>
              <div className="text-sm text-slate-600">{new Date(q.data.created_at).toLocaleString()}</div>
            </div>
            <div className="text-sm text-slate-600 text-right">
              <div>{q.data.cashier_email || ''}</div>
              <div className="capitalize">{q.data.payment_method}</div>
              <div className="uppercase text-xs text-slate-500">{q.data.status}</div>
            </div>
          </div>
          {(q.data.customer_name || q.data.customer_phone) && (
            <div className="text-sm text-slate-700">
              {q.data.customer_name} {q.data.customer_phone && <span className="text-slate-500">· {q.data.customer_phone}</span>}
            </div>
          )}
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-3 py-2">{t('products.name')}</th>
                <th className="text-left px-3 py-2">{t('products.sku')}</th>
                <th className="text-right px-3 py-2">{t('sales.quantity')}</th>
                <th className="text-right px-3 py-2">{t('sales.unitPrice')}</th>
                <th className="text-right px-3 py-2">{t('sales.lineTotal')}</th>
              </tr>
            </thead>
            <tbody>
              {q.data.items.map((it) => (
                <tr key={it.id} className="border-t border-slate-100">
                  <td className="px-3 py-2">{it.product_name}</td>
                  <td className="px-3 py-2 font-mono text-xs">{it.sku}</td>
                  <td className="px-3 py-2 text-right">{it.quantity}</td>
                  <td className="px-3 py-2 text-right">{it.unit_price}</td>
                  <td className="px-3 py-2 text-right">{it.total_price}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex justify-end">
            <div className="text-right">
              <div className="text-sm text-slate-600">{t('sales.total')}</div>
              <div className="text-lg font-semibold">{q.data.total_amount}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

