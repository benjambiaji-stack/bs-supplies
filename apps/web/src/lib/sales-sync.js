import { api } from './api';
import { listPendingSales, removePendingSale } from './offline-sales';

let syncing = false;

export async function flushPendingSales() {
  if (syncing) return;
  syncing = true;
  try {
    const pending = await listPendingSales();
    for (const s of pending) {
      try {
        await api('/sales', {
          method: 'POST',
          body: JSON.stringify({
            items: s.items,
            paymentMethod: s.paymentMethod,
            customerName: s.customerName,
            customerPhone: s.customerPhone,
            branchId: s.branchId,
            clientId: s.clientId,
          }),
        });
        await removePendingSale(s.clientId);
      } catch (err) {
        // 401 → stop; retry later
        if (err.status === 401) break;
        // Other error → keep in queue, try again next time
      }
    }
  } finally {
    syncing = false;
  }
}

export function startSalesSync() {
  // Flush on reconnect
  window.addEventListener('online', flushPendingSales);
  // Periodic retry every 30s
  setInterval(() => {
    if (navigator.onLine) flushPendingSales();
  }, 30000);
  // Also flush on boot
  if (navigator.onLine) flushPendingSales();
}
