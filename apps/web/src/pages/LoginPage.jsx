import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { t } = useTranslation();
  const { user, login } = useAuth();
  const [tenantId, setTenantId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    if (!tenantId || !email || !password) { setError(t('auth.required')); return; }
    setBusy(true);
    try {
      await login({ tenantId: tenantId.trim(), email: email.trim(), password });
    } catch (err) {
      // Show the REAL error from the API — not a generic "invalid credentials"
      const status = err?.status;
      const msg = err?.body?.message || err?.message || '';
      if (status === 429) {
        setError(msg || 'Too many attempts. Please wait a minute and try again.');
      } else if (status === 401) {
        setError(t('auth.invalid'));
      } else if (status >= 500) {
        setError('Server is waking up or unavailable. Please try again in a moment.');
      } else {
        setError(msg || t('auth.invalid'));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <form onSubmit={onSubmit} className="w-full max-w-sm bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h1 className="text-lg font-semibold text-slate-800">{t('auth.login')}</h1>
        <input value={tenantId} onChange={(e) => setTenantId(e.target.value)} placeholder={t('auth.tenantId')}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('auth.email')} type="email"
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('auth.password')} type="password"
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        {error && <div className="text-sm text-red-600 whitespace-pre-wrap">{error}</div>}
        <button disabled={busy} className="w-full bg-slate-900 text-white rounded-md py-2 text-sm disabled:opacity-60">
          {busy ? t('auth.signingIn') : t('auth.login')}
        </button>
      </form>
    </div>
  );
}
