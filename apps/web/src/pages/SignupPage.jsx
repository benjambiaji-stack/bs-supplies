import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, setAccessToken } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function SignupPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { user } = useAuth();
  const [businessName, setBusinessName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [requestKey, setRequestKey] = useState('');
  const [error, setError] = useState('');
  const [createdTenantId, setCreatedTenantId] = useState(null);
  const [createdTenantId, setCreatedTenantId] = useState(null);
  const [createdTenantId, setCreatedTenantId] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const r = await api('/auth/signup', {
        method: 'POST',
        headers: { 'X-Tenant-Request-Key': requestKey },
        body: JSON.stringify({ businessName, firstName, lastName, email, password }),
      });
      setAccessToken(r.data.token);
      alert(SUCCESS! Your Business ID is: . Please write this down. You will need it to log in.);
      window.location.href = '/login';
    } catch (err) {
      setError(err.message || t('signup.error'));
    } finally {
      setBusy(false);
    }
  };

  if (createdTenantId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 py-8">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4 text-center">
          <h1 className="text-lg font-semibold text-green-600">Account Created Successfully!</h1>
          <p className="text-sm text-slate-600">Please save your Business ID. You will need it to log in.</p>
          <div className="bg-slate-100 p-3 rounded-md font-mono text-sm select-all">{createdTenantId}</div>
          <button onClick={() => window.location.href='/login'} className="w-full bg-slate-900 text-white rounded-md py-2 text-sm">Go to Login</button>
        </div>
      </div>
    );
  }

  if (createdTenantId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 py-8">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4 text-center">
          <h1 className="text-lg font-semibold text-green-600">Account Created Successfully!</h1>
          <p className="text-sm text-slate-600">Please save your Business ID. You will need it to log in.</p>
          <div className="bg-slate-100 p-3 rounded-md font-mono text-sm select-all">{createdTenantId}</div>
          <button onClick={() => window.location.href='/login'} className="w-full bg-slate-900 text-white rounded-md py-2 text-sm">Go to Login</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 py-8">
      <form onSubmit={onSubmit} className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-3">
        <h1 className="text-lg font-semibold text-slate-800">{t('signup.title')}</h1>
        <input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder={t('signup.businessName')}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <div className="grid grid-cols-2 gap-2">
          <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder={t('signup.firstName')}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm" />
          <input required value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder={t('signup.lastName')}
            className="border border-slate-300 rounded-md px-3 py-2 text-sm" />
        </div>
        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('signup.email')}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <div className="relative">
          <input required type={showPassword ? 'text' : 'password'} minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('signup.password')}
            className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm pr-10" />
          <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600">
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <input required value={requestKey} onChange={(e) => setRequestKey(e.target.value)} placeholder={t('signup.requestKey')}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        {error && <div className="text-sm text-red-600">{error}</div>}
        <button disabled={busy} className="w-full bg-slate-900 text-white rounded-md py-2 text-sm disabled:opacity-60">
          {busy ? t('signup.submitting') : t('signup.submit')}
        </button>
        <div className="text-sm text-slate-600 text-center">
          {t('signup.haveAccount')} <Link to="/login" className="text-slate-900 underline">{t('signup.signin')}</Link>
        </div>
      </form>
    </div>
  );
}





