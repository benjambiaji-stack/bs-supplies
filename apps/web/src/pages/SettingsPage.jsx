import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const FONTS = {
  system: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
};

export default function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });

  const me = useQuery({ queryKey: ['tenants-me'], queryFn: async () => (await api('/tenants/me')).data });

  const changePw = useMutation({
    mutationFn: (p) => api('/auth/change-password', { method: 'POST', body: JSON.stringify(p) }),
    onSuccess: () => { setPwMsg({ type: 'ok', text: 'Password updated' }); setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); },
    onError: (e) => setPwMsg({ type: 'err', text: e.message }),
  });

  const submitPw = (e) => {
    e.preventDefault();
    setPwMsg({ type: '', text: '' });
    if (newPassword.length < 8) return setPwMsg({ type: 'err', text: 'New password must be at least 8 characters' });
    if (newPassword !== confirmPassword) return setPwMsg({ type: 'err', text: 'Passwords do not match' });
    changePw.mutate({ currentPassword, newPassword });
  };

  const changeLang = (lng) => {
    i18n.changeLanguage(lng);
    localStorage.setItem('lang', lng);
    api('/user-preferences', { method: 'PUT', body: JSON.stringify({ language: lng }) }).catch(()=>{});
  };
  const changeFont = (key) => {
    document.documentElement.style.setProperty('--font-sans', FONTS[key]);
    localStorage.setItem('font', key);
    api('/user-preferences', { method: 'PUT', body: JSON.stringify({ fontFamily: key }) }).catch(()=>{});
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <h1 className="text-xl font-semibold text-slate-800">{t('settings.title')}</h1>

      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="text-sm font-medium text-slate-700">{t('settings.language')}</div>
        <div className="flex gap-2">
          <button onClick={() => changeLang('en')} className={`px-3 py-1.5 rounded-md text-sm border ${i18n.language === 'en' ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-300'}`}>{t('settings.english')}</button>
          <button onClick={() => changeLang('sw')} className={`px-3 py-1.5 rounded-md text-sm border ${i18n.language === 'sw' ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-300'}`}>{t('settings.swahili')}</button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="text-sm font-medium text-slate-700">{t('settings.font')}</div>
        <div className="flex gap-2 flex-wrap">
          {Object.keys(FONTS).map((k) => (
            <button key={k} onClick={() => changeFont(k)} className="px-3 py-1.5 rounded-md text-sm border border-slate-300 hover:bg-slate-50">{t(`settings.font${k.charAt(0).toUpperCase() + k.slice(1)}`)}</button>
          ))}
        </div>
      </div>

      <form onSubmit={submitPw} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="text-sm font-medium text-slate-700">Change password</div>
        <input required type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current password" className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <input required type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (8+)" className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <input required type="password" minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm new password" className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        {pwMsg.text && <div className={`text-sm ${pwMsg.type === 'ok' ? 'text-green-700' : 'text-red-600'}`}>{pwMsg.text}</div>}
        <div className="flex justify-end">
          <button disabled={changePw.isPending} className="text-sm px-3 py-2 rounded-md bg-slate-900 text-white disabled:opacity-60">{changePw.isPending ? 'Updating…' : 'Update password'}</button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
        <div className="text-sm font-medium text-slate-700">{t('settings.about')}</div>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt className="text-slate-500">{t('settings.app')}</dt><dd>{t('app.name')}</dd>
          <dt className="text-slate-500">{t('settings.version')}</dt><dd>0.1.0</dd>
          <dt className="text-slate-500">{t('settings.tenant')}</dt><dd className="font-mono text-xs">{me.data?.id || user?.tenantId || '—'}</dd>
          <dt className="text-slate-500">{t('settings.role')}</dt><dd>{user?.role || '—'}</dd>
        </dl>
      </div>
    </div>
  );
}
