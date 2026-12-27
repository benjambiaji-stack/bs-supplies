import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Send } from 'lucide-react';
import { api } from '../lib/api';
import { useBranch } from '../context/BranchContext';
import { connectSocket } from '../lib/socket';

function useChatSocket(onEvent) {
  useEffect(() => {
    const s = connectSocket();
    if (!s) return;
    const handler = (payload) => onEvent(payload);
    s.on('message:new', handler);
    s.on('dm:new', handler);
    return () => {
      s.off('message:new', handler);
      s.off('dm:new', handler);
    };
  }, [onEvent]);
}

export default function ChatPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState('messages');
  const tabs = [
    { key: 'messages', label: t('chat.general') },
    { key: 'branch', label: t('chat.branch') },
    { key: 'dms', label: t('chat.dms') },
    { key: 'announcements', label: t('chat.announcements') },
  ];
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-800">{t('chat.title')}</h1>
      <div className="flex gap-2 border-b border-slate-200 overflow-x-auto">
        {tabs.map((x) => (
          <button key={x.key} onClick={() => setTab(x.key)}
            className={`px-4 py-2 text-sm whitespace-nowrap ${tab === x.key ? 'border-b-2 border-slate-900 font-medium' : 'text-slate-500'}`}>
            {x.label}
          </button>
        ))}
      </div>
      {tab === 'messages' && <MessagesTab channel="general" />}
      {tab === 'branch' && <BranchTab />}
      {tab === 'dms' && <DmsTab />}
      {tab === 'announcements' && <AnnouncementsTab />}
    </div>
  );
}

function MessagesTab({ channel }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [body, setBody] = useState('');

  const q = useQuery({
    queryKey: ['messages', channel],
    queryFn: async () => (await api(`/chat/messages?channel=${channel}`)).data,
  });

  useChatSocket(useCallback((payload) => {
    if (payload?.channel === channel) {
      qc.invalidateQueries({ queryKey: ['messages', channel] });
    }
  }, [channel, qc]));

  useEffect(() => {
    const s = connectSocket();
    if (!s) return;
    const join = () => s.emit('chat:join', channel);
    if (s.connected) join();
    s.on('connect', join);
    return () => {
      s.off('connect', join);
      if (s.connected) s.emit('chat:leave', channel);
    };
  }, [channel]);

  const send = useMutation({
    mutationFn: async (payload) => {
      const s = connectSocket();
      if (s?.connected) {
        return api('/chat/messages', { method: 'POST', body: JSON.stringify(payload) });
      }
      // Offline — queue it
      const { enqueueMessage } = await import('../lib/offline-queue');
      await enqueueMessage({ channel: payload.channel, body: payload.body });
      return { queued: true };
    },
    onSuccess: () => { setBody(''); qc.invalidateQueries({ queryKey: ['messages', channel] }); },
  });

  const submit = (e) => {
    e.preventDefault();
    if (!body.trim()) return;
    send.mutate({ body: body.trim(), channel });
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

function BranchTab() {
  const { t } = useTranslation();
  const { branches, branchId } = useBranch();
  const [selectedBranch, setSelectedBranch] = useState(branchId || (branches[0]?.id || ''));
  const channel = selectedBranch ? `branch:${selectedBranch}` : null;
  return (
    <div className="space-y-2">
      <select value={selectedBranch} onChange={(e) => setSelectedBranch(e.target.value)}
        className="border border-slate-300 rounded-md px-3 py-2 text-sm">
        {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
      {channel ? <MessagesTab channel={channel} /> : <div className="text-sm text-slate-500">{t('chat.noBranches')}</div>}
    </div>
  );
}

function DmsTab() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [selected, setSelected] = useState(null);
  const [body, setBody] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);

  const users = useQuery({
    queryKey: ['chat-users'],
    queryFn: async () => (await api('/chat/users')).data,
    enabled: pickerOpen,
  });

  const start = useMutation({
    mutationFn: (userId) => api('/chat/conversations', { method: 'POST', body: JSON.stringify({ userId }) }),
    onSuccess: (res) => { setPickerOpen(false); setSelected(res.data.id); qc.invalidateQueries({ queryKey: ['conversations'] }); },
  });

  const convs = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => (await api('/chat/conversations')).data,
  });

  const msgs = useQuery({
    queryKey: ['dm-messages', selected],
    queryFn: async () => selected ? (await api(`/chat/conversations/${selected}/messages`)).data : [],
    enabled: !!selected,
  });

  useChatSocket(useCallback((payload) => {
    qc.invalidateQueries({ queryKey: ['conversations'] });
    if (payload?.conversationId && payload.conversationId === selected) {
      qc.invalidateQueries({ queryKey: ['dm-messages', selected] });
    }
  }, [selected, qc]));

  const send = useMutation({
    mutationFn: async (payload) => {
      const s = connectSocket();
      if (s?.connected) {
        return api(`/chat/conversations/${selected}/messages`, { method: 'POST', body: JSON.stringify(payload) });
      }
      const { enqueueMessage } = await import('../lib/offline-queue');
      await enqueueMessage({ channel: `dm:${selected}`, body: payload.body });
      return { queued: true };
    },
    onSuccess: () => { setBody(''); qc.invalidateQueries({ queryKey: ['dm-messages', selected] }); qc.invalidateQueries({ queryKey: ['conversations'] }); },
  });

  const submit = (e) => {
    e.preventDefault();
    if (!body.trim() || !selected) return;
    send.mutate({ body: body.trim() });
  };

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <button onClick={() => setPickerOpen(true)} className="bg-slate-900 text-white text-sm px-3 py-2 rounded-md">
          + {t('chat.newMessage')}
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-3">
        <div className="bg-white border border-slate-200 rounded-lg overflow-y-auto max-h-[60vh]">
          {(convs.data || []).length === 0 && <div className="p-3 text-sm text-slate-500">{t('chat.noConversations')}</div>}
          {(convs.data || []).map((c) => (
            <button key={c.id} onClick={() => setSelected(c.id)}
              className={`w-full text-left px-3 py-2 text-sm border-b border-slate-100 ${selected === c.id ? 'bg-slate-100' : 'hover:bg-slate-50'}`}>
              <div className="flex items-center justify-between">
                <span>{c.other_name || c.other_email}</span>
                {c.unread > 0 && <span className="bg-blue-600 text-white rounded-full px-2 text-xs">{c.unread}</span>}
              </div>
              <div className="text-xs text-slate-500 truncate">{c.last_message || ''}</div>
            </button>
          ))}
        </div>
        <div className="bg-white border border-slate-200 rounded-lg flex flex-col h-[60vh]">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500">{t('chat.pickConversation')}</div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {(msgs.data || []).map((m) => (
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
            </>
          )}
        </div>
      </div>
      {pickerOpen && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setPickerOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-white rounded-lg p-4 space-y-2 max-h-[60vh] overflow-y-auto">
            <h2 className="font-semibold text-slate-800">{t('chat.newMessage')}</h2>
            {(users.data || []).length === 0 && <div className="text-sm text-slate-500">{t('chat.noUsers')}</div>}
            {(users.data || []).map((u) => (
              <button key={u.id} onClick={() => start.mutate(u.id)}
                className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 border-b border-slate-100">
                {u.name} <span className="text-slate-400 text-xs">{u.email}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AnnouncementsTab() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const q = useQuery({ queryKey: ['announcements'], queryFn: async () => (await api('/chat/announcements')).data });

  const create = useMutation({
    mutationFn: (payload) => api('/chat/announcements', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => { setOpen(false); setTitle(''); setBody(''); qc.invalidateQueries({ queryKey: ['announcements'] }); },
  });

  const markRead = useMutation({
    mutationFn: (id) => api(`/chat/announcements/${id}/read`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['announcements'] }),
  });

  const submit = (e) => { e.preventDefault(); create.mutate({ title: title.trim(), body: body.trim(), isPinned: false }); };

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
              <div className="font-semibold text-slate-800">{a.is_pinned && '?? '}{a.title}</div>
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


