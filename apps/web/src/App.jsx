import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

export default function App() {
  const [health, setHealth] = useState({ state: 'loading' });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/v1/health')
      .then((r) => r.json().then((body) => ({ ok: r.ok, body })))
      .then((result) => {
        if (!cancelled) setHealth({ state: result.ok ? 'ok' : 'fail', body: result.body });
      })
      .catch((err) => {
        if (!cancelled) setHealth({ state: 'fail', error: String(err) });
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="min-h-full flex items-center justify-center p-8">
      <div className="max-w-xl w-full bg-white rounded-2xl shadow-sm ring-1 ring-slate-200 p-8">
        <h1 className="text-2xl font-semibold text-slate-900">BS Supplies</h1>
        <p className="text-sm text-slate-500 mt-1">Milestone 1 — React + Vite + Tailwind scaffold</p>

        <div className="mt-6 flex items-center gap-3 rounded-lg bg-slate-50 p-4 ring-1 ring-slate-200">
          {health.state === 'loading' && <span className="text-slate-600 text-sm">Checking API health…</span>}
          {health.state === 'ok' && (
            <>
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <span className="text-sm text-slate-800">API health: <strong>{health.body?.status ?? 'ok'}</strong></span>
            </>
          )}
          {health.state === 'fail' && (
            <>
              <XCircle className="h-5 w-5 text-red-600" />
              <span className="text-sm text-slate-800">API health: failed — see console</span>
            </>
          )}
        </div>

        <p className="text-xs text-slate-400 mt-6">
          This page confirms three things at once: (1) React mounted, (2) Tailwind compiled,
          (3) the Vite dev proxy reached the API on port 4000.
        </p>
      </div>
    </div>
  );
}