import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { t } = useTranslation();
  const { user, login } = useAuth();
  const [tenantId, setTenantId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    if (!tenantId || !email || !password) { setError(t('auth.required')); return; }
    setBusy(true);
    try { await login({ tenantId: tenantId.trim(), email: email.trim(), password }); }
    catch { setError(t('auth.invalid')); }
    finally { setBusy(false); }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <form onSubmit={onSubmit} className="w-full max-w-sm bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex justify-center mb-4"><img src="/logos/login-brand.png" alt="BS Company" className="h-32 object-contain" /></div>
        <h1 className="text-lg font-semibold text-slate-800 text-center">{t('auth.login')}</h1>
        <input value={tenantId} onChange={(e) => setTenantId(e.target.value)} placeholder={t('auth.tenantId')}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('auth.email')} type="email"
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <div className="relative">
          <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('auth.password')} type={showPassword ? 'text' : 'password'}
            className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm pr-10" />
          <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600">
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        {error && <div className="text-sm text-red-600">{error}</div>}
        <button disabled={busy} className="w-full bg-slate-900 text-white rounded-md py-2 text-sm disabled:opacity-60">
          {busy ? t('auth.signingIn') : t('auth.login')}
        </button>
        <div className="text-sm text-slate-600 text-center">
          <Link to="/signup" className="text-slate-900 underline">{t('signup.title')}</Link>
        </div>
      </form>
    </div>
  );
}





