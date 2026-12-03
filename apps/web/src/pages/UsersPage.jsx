import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { UserPlus } from 'lucide-react';
import { api } from '../lib/api';
import { useBranch } from '../context/BranchContext';

const ROLES = ['owner', 'admin', 'manager', 'seller', 'storekeeper', 'accountant'];

export default function UsersPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const list = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await api('/auth/users')).data,
  });

  const create = useMutation({
    mutationFn: (payload) => api('/auth/create-user', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); setOpen(false); },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">{t('users.title')}</h1>
        <button onClick={() => setOpen(true)} className="flex items-center gap-2 bg-slate-900 text-white text-sm px-3 py-2 rounded-md">
          <UserPlus size={16} /> {t('users.create')}
        </button>
      </div>

      {list.isLoading && <div className="text-sm text-slate-500">{t('common.loading')}</div>}
      {list.isError && <div className="text-sm text-red-600">{t('common.error')}</div>}
      {list.data && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-3 py-2">{t('users.email')}</th>
                <th className="text-left px-3 py-2">{t('users.firstName')}</th>
                <th className="text-left px-3 py-2">{t('users.lastName')}</th>
                <th className="text-left px-3 py-2">{t('users.role')}</th>
                <th className="text-left px-3 py-2">{t('users.active')}</th>
              </tr>
            </thead>
            <tbody>
              {list.data.length === 0 && (
                <tr><td colSpan={5} className="px-3 py-4 text-slate-500">{t('users.empty')}</td></tr>
              )}
              {list.data.map((u) => (
                <tr key={u.id} className="border-t border-slate-100">
                  <td className="px-3 py-2">{u.email}</td>
                  <td className="px-3 py-2">{u.firstName}</td>
                  <td className="px-3 py-2">{u.lastName}</td>
                  <td className="px-3 py-2">{t(`users.roles.${u.role}`)}</td>
                  <td className="px-3 py-2">{u.isActive ? t('users.active') : t('users.inactive')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <CreateUserDialog
          busy={create.isPending}
          error={create.error?.message}
          onCancel={() => setOpen(false)}
          onSubmit={(p) => create.mutate(p)}
        />
      )}
    </div>
  );
}

function CreateUserDialog({ busy, error, onCancel, onSubmit }) {
  const { t } = useTranslation();
  const { branches } = useBranch();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [role, setRole] = useState('seller');
  const [branchId, setBranchId] = useState('');

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onCancel}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onSubmit({ email, password, firstName, lastName, role, branchId: branchId || undefined }); }}
        className="w-full max-w-sm bg-white rounded-lg p-5 space-y-3"
      >
        <h2 className="font-semibold text-slate-800">{t('users.create')}</h2>
        <input required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('users.email')} type="email"
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <input required value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('auth.password')} type="password" minLength={8}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder={t('users.firstName')}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <input required value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder={t('users.lastName')}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <select value={role} onChange={(e) => setRole(e.target.value)}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm">
          {ROLES.map((r) => <option key={r} value={r}>{t(`users.roles.${r}`)}</option>)}
        </select>
        {error && <div className="text-sm text-red-600">{t('users.createError')}: {error}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onCancel} className="text-sm px-3 py-2 rounded-md border border-slate-300">{t('common.error') && 'Cancel'}</button>
          <button disabled={busy} className="text-sm px-3 py-2 rounded-md bg-slate-900 text-white disabled:opacity-60">
            {busy ? t('users.creating') : t('users.create')}
          </button>
        </div>
      </form>
    </div>
  );
}

