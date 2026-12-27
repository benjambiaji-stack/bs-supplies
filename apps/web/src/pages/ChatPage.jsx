import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Send } from 'lucide-react';
import { api } from '../lib/api';

export default function ChatPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState('messages');

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-800">{t('chat.title')}</h1>
      <div className="flex gap-2 border-b border-slate-200">
        <button onClick={() => setTab('messages')}
          className={`px-4 py-2 text-sm ${tab === 'messages' ? 'border-b-2 border-slate-900 font-medium' : 'text-slate-500'}`}>
          {t('chat.general')}
        </button>
        <button onClick={() => setTab('announcements')}
          className={`px-4 py-2 text-sm ${tab === 'announcements' ? 'border-b-2 border-slate-900 font-medium' : 'text-slate-500'}`}>
          {t('chat.announcements')}
        </button>
      </div>
      {tab === 'messages' ? <MessagesTab /> : <AnnouncementsTab />}
    </div>
  );
}

function MessagesTab() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [body, setBody] = useState('');

  const q = useQuery({
    queryKey: ['messages', 'general'],
    queryFn: async () => (await api('/chat/messages?channel=general')).data,
    refetchInterval: 5000,
  });

  const send = useMutation({
    mutationFn: (payload) => api('/chat/messages', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => { setBody(''); qc.invalidateQueries({ queryKey: ['messages', 'general'] }); },
  });

  const submit = (e) => {
    e.preventDefault();
    if (!body.trim()) return;
    send.mutate({ body: body.trim(), channel: 'general' });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg flex flex-col h-[60vh]">
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {(q.data || []).length === 0 && <div className="text-sm text-slate-500 text-center py-8">{t('chat.noMessages')}</div>}
        {(q.data || []).map((m) => (
          <div key={m.id} className="text-sm">
            <div className="text-slate-500 text-xs">{m.author_name} · {new Date(m.created_at).toLocaleString()}</div>
            <div className="text-slate-800 whitespace-pre-wrap">{m.body}</div>
          </div>
        ))}
      </div>
      <form onSubmit={submit} className="border-t border-slate-200 p-2 flex gap-2">
        <input value={body} onChange={(e) => setBody(e.target.value)} placeholder={t('chat.typeMessage')}
          className="flex-1 border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <button disabled={send.isPending || !body.trim()} className="bg-slate-900 text-white rounded-md px-3 py-2 disabled:opacity-60">
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}

function AnnouncementsTab() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const q = useQuery({
    queryKey: ['announcements'],
    queryFn: async () => (await api('/chat/announcements')).data,
  });

  const create = useMutation({
    mutationFn: (payload) => api('/chat/announcements', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => { setOpen(false); setTitle(''); setBody(''); qc.invalidateQueries({ queryKey: ['announcements'] }); },
  });

  const markRead = useMutation({
    mutationFn: (id) => api(`/chat/announcements/${id}/read`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['announcements'] }),
  });

  const submit = (e) => {
    e.preventDefault();
    create.mutate({ title: title.trim(), body: body.trim(), isPinned: false });
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button onClick={() => setOpen(true)} className="bg-slate-900 text-white text-sm px-3 py-2 rounded-md">+ {t('chat.newAnnouncement')}</button>
      </div>
      {(q.data || []).length === 0 && <div className="bg-white border border-slate-200 rounded-lg p-4 text-sm text-slate-500">{t('chat.noAnnouncements')}</div>}
      {(q.data || []).map((a) => (
        <div key={a.id} className={`bg-white border rounded-lg p-4 ${a.is_read ? 'border-slate-200' : 'border-blue-300'}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-semibold text-slate-800">{a.is_pinned && '📌 '}{a.title}</div>
              <div className="text-xs text-slate-500">{a.author_name} · {new Date(a.created_at).toLocaleString()} · {t('chat.readBy')} {a.read_count}</div>
            </div>
            {!a.is_read && <button onClick={() => markRead.mutate(a.id)} className="text-xs text-blue-600 hover:underline">{t('chat.markRead')}</button>}
          </div>
          <div className="mt-2 text-sm text-slate-700 whitespace-pre-wrap">{a.body}</div>
        </div>
      ))}
      {open && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setOpen(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="w-full max-w-md bg-white rounded-lg p-5 space-y-3">
            <h2 className="font-semibold text-slate-800">{t('chat.newAnnouncement')}</h2>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('chat.announcementTitle')}
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
            <textarea required value={body} onChange={(e) => setBody(e.target.value)} placeholder={t('chat.announcementBody')} rows={5}
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="text-sm px-3 py-2 rounded-md border border-slate-300">Cancel</button>
              <button disabled={create.isPending} className="text-sm px-3 py-2 rounded-md bg-slate-900 text-white disabled:opacity-60">
                {create.isPending ? t('chat.posting') : t('chat.post')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
