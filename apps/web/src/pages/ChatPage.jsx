import { useState, useEffect, useCallback, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Send, Pencil, Trash2, Smile } from 'lucide-react';
import Picker from '@emoji-mart/react';
import emojiData from '@emoji-mart/data';
import { api } from '../lib/api';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { connectSocket } from '../lib/socket';

function useChatSocket(onEvent) {
  useEffect(() => {
    const s = connectSocket();
    if (!s) return;
    const h = (p) => onEvent(p);
    s.on('message:new', h); s.on('message:edited', h); s.on('message:deleted', h);
    s.on('dm:new', h); s.on('dm:edited', h); s.on('dm:deleted', h);
    return () => {
      s.off('message:new', h); s.off('message:edited', h); s.off('message:deleted', h);
      s.off('dm:new', h); s.off('dm:edited', h); s.off('dm:deleted', h);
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

function MessageBubble({ m, currentUserId, onEdit, onDelete, t }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(m.body);
  const [confirmDel, setConfirmDel] = useState(false);
  const isOwn = m.author_id === currentUserId;
  const isDeleted = m.body === '[deleted]';

  const saveEdit = () => {
    if (!draft.trim() || draft.trim() === m.body) { setEditing(false); return; }
    onEdit(m.id, draft.trim(), () => setEditing(false));
  };

  if (isDeleted) {
    return (
      <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
        <div className="max-w-[70%] px-3 py-2 rounded-2xl bg-slate-100 text-slate-400 text-xs italic">
          {t('chat.deleted')}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} group`}>
      <div className={`max-w-[70%] flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
        <div className="text-xs text-slate-500 mb-0.5 px-1">
          {m.author_name} · {new Date(m.created_at).toLocaleTimeString()}
          {m.updated_at && m.updated_at !== m.created_at && (
            <span className="ml-1">(edited)</span>
          )}
        </div>
        {editing ? (
          <div className="flex gap-1 items-center">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus
              className="border border-slate-300 rounded-md px-2 py-1 text-sm" />
            <button onClick={saveEdit} className="text-xs bg-slate-900 text-white px-2 py-1 rounded">Save</button>
            <button onClick={() => { setEditing(false); setDraft(m.body); }} className="text-xs px-2 py-1 rounded border border-slate-300">Cancel</button>
          </div>
        ) : isOwn ? (
          <div className="px-3 py-2 rounded-2xl rounded-br-sm text-sm whitespace-pre-wrap break-words bg-slate-900 text-white">
            {m.body}
          </div>
        ) : (
          <div className="px-3 py-2 rounded-2xl rounded-bl-sm text-sm whitespace-pre-wrap break-words bg-white border border-slate-200 text-slate-800">
            {m.body}
          </div>
        )}
        {isOwn && !editing && (
          <div className="flex gap-1 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            <button onClick={() => setEditing(true)} className="text-slate-400 hover:text-slate-700 p-0.5">
              <Pencil size={12} />
            </button>
            {confirmDel ? (
              <>
                <button onClick={() => onDelete(m.id, () => setConfirmDel(false))}
                  className="text-xs text-red-600 hover:underline">Confirm</button>
                <button onClick={() => setConfirmDel(false)} className="text-xs text-slate-500">Cancel</button>
              </>
            ) : (
              <button onClick={() => setConfirmDel(true)} className="text-slate-400 hover:text-red-600 p-0.5">
                <Trash2 size={12} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function MessagesTab({ channel }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [body, setBody] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const scrollRef = useRef(null);
  const bottomRef = useRef(null);
  const wasNearBottom = useRef(true);

  const q = useQuery({
    queryKey: ['messages', channel],
    queryFn: async () => (await api(`/chat/messages?channel=${channel}`)).data,
  });

  useChatSocket(useCallback((payload) => {
    if (payload?.channel === channel) qc.invalidateQueries({ queryKey: ['messages', channel] });
  }, [channel, qc]));

  useEffect(() => {
    const s = connectSocket();
    if (!s) return;
    const join = () => s.emit('chat:join', channel);
    if (s.connected) join();
    s.on('connect', join);
    return () => { s.off('connect', join); if (s.connected) s.emit('chat:leave', channel); };
  }, [channel]);

  useEffect(() => {
    if (wasNearBottom.current && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [q.data]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    wasNearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  const send = useMutation({
    mutationFn: (payload) => api('/chat/messages', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => { setBody(''); qc.invalidateQueries({ queryKey: ['messages', channel] }); },
  });

  const edit = useMutation({
    mutationFn: ({ id, body }) => api(`/chat/messages/${id}`, { method: 'PATCH', body: JSON.stringify({ body }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['messages', channel] }),
  });

  const del = useMutation({
    mutationFn: (id) => api(`/chat/messages/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['messages', channel] }),
  });

  const submit = (e) => {
    e.preventDefault();
    if (!body.trim()) return;
    send.mutate({ body: body.trim(), channel });
    wasNearBottom.current = true;
  };

  const addEmoji = (emoji) => { setBody((b) => b + emoji.native); setPickerOpen(false); };

  return (
    <div className="bg-white border border-slate-200 rounded-lg flex flex-col h-[65vh]">
      <div ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto p-3 space-y-3">
        {(q.data || []).length === 0 && (
          <div className="text-sm text-slate-500 text-center py-8">{t('chat.noMessages')}</div>
        )}
        {(q.data || []).map((m) => (
          <MessageBubble key={m.id} m={m} currentUserId={user?.userId || user?.id}
            onEdit={(id, b, done) => edit.mutate({ id, body: b }, { onSuccess: done })}
            onDelete={(id, done) => del.mutate(id, { onSuccess: done })} t={t} />
        ))}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={submit} className="border-t border-slate-200 p-2 flex gap-2 relative">
        <button type="button" onClick={() => setPickerOpen(!pickerOpen)}
          className="text-slate-500 hover:text-slate-900 px-2">
          <Smile size={18} />
        </button>
        {pickerOpen && (
          <div className="absolute bottom-full left-2 mb-2 z-50">
            <Picker data={emojiData} onEmojiSelect={addEmoji} onClose={() => setPickerOpen(false)} theme="light" />
          </div>
        )}
        <input value={body} onChange={(e) => setBody(e.target.value)} placeholder={t('chat.typeMessage')}
          className="flex-1 border border-slate-300 rounded-md px-3 py-2 text-sm" />
        <button disabled={send.isPending || !body.trim()}
          className="bg-slate-900 text-white rounded-md px-3 py-2 disabled:opacity-60">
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
  const { user } = useAuth();
  const qc = useQueryClient();
  const [selected, setSelected] = useState(null);
  const [body, setBody] = useState('');
  const [userPickerOpen, setUserPickerOpen] = useState(false);
  const bottomRef = useRef(null);
  const scrollRef = useRef(null);
  const wasNearBottom = useRef(true);

  const users = useQuery({
    queryKey: ['chat-users'],
    queryFn: async () => (await api('/chat/users')).data,
    enabled: userPickerOpen,
  });

  const start = useMutation({
    mutationFn: (userId) => api('/chat/conversations', { method: 'POST', body: JSON.stringify({ userId }) }),
    onSuccess: (res) => { setUserPickerOpen(false); setSelected(res.data.id); qc.invalidateQueries({ queryKey: ['conversations'] }); },
  });

  const convs = useQuery({ queryKey: ['conversations'], queryFn: async () => (await api('/chat/conversations')).data });

  const msgs = useQuery({
    queryKey: ['dm-messages', selected],
    queryFn: async () => selected ? (await api(`/chat/conversations/${selected}/messages`)).data : [],
    enabled: !!selected,
  });

  useChatSocket(useCallback((payload) => {
    qc.invalidateQueries({ queryKey: ['conversations'] });
    if (payload?.conversationId === selected) qc.invalidateQueries({ queryKey: ['dm-messages', selected] });
  }, [selected, qc]));

  useEffect(() => {
    if (wasNearBottom.current && bottomRef.current) bottomRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [msgs.data]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    wasNearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  const send = useMutation({
    mutationFn: (payload) => api(`/chat/conversations/${selected}/messages`, { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => { setBody(''); qc.invalidateQueries({ queryKey: ['dm-messages', selected] }); qc.invalidateQueries({ queryKey: ['conversations'] }); },
  });

  const edit = useMutation({
    mutationFn: ({ id, body }) => api(`/chat/conversations/${selected}/messages/${id}`, { method: 'PATCH', body: JSON.stringify({ body }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dm-messages', selected] }),
  });

  const del = useMutation({
    mutationFn: (id) => api(`/chat/conversations/${selected}/messages/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dm-messages', selected] }),
  });

  const submit = (e) => {
    e.preventDefault();
    if (!body.trim() || !selected) return;
    send.mutate({ body: body.trim() });
    wasNearBottom.current = true;
  };

  const addEmoji = (emoji) => { setBody((b) => b + emoji.native); setPickerOpen(false); };

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <button onClick={() => setUserPickerOpen(true)}
          className="bg-slate-900 text-white text-sm px-3 py-2 rounded-md">
          + {t('chat.newMessage')}
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-3">
        <div className="bg-white border border-slate-200 rounded-lg overflow-y-auto max-h-[65vh]">
          {(convs.data || []).length === 0 && (
            <div className="p-3 text-sm text-slate-500">{t('chat.noConversations')}</div>
          )}
          {(convs.data || []).map((c) => (
            <button key={c.id} onClick={() => setSelected(c.id)}
              className={`w-full text-left px-3 py-2 text-sm border-b border-slate-100 ${selected === c.id ? 'bg-slate-100' : 'hover:bg-slate-50'}`}>
              <div className="flex items-center justify-between">
                <span>{c.other_name || c.other_email}</span>
                {c.unread > 0 && (
                  <span className="bg-blue-600 text-white rounded-full px-2 text-xs">{c.unread}</span>
                )}
              </div>
              <div className="text-xs text-slate-500 truncate">{c.last_message || ''}</div>
            </button>
          ))}
        </div>
        <div className="bg-white border border-slate-200 rounded-lg flex flex-col h-[65vh]">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
              {t('chat.pickConversation')}
            </div>
          ) : (
            <>
              <div ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto p-3 space-y-3">
                {(msgs.data || []).map((m) => (
                  <MessageBubble key={m.id} m={m} currentUserId={user?.userId || user?.id}
                    onEdit={(id, b, done) => edit.mutate({ id, body: b }, { onSuccess: done })}
                    onDelete={(id, done) => del.mutate(id, { onSuccess: done })} t={t} />
                ))}
                <div ref={bottomRef} />
              </div>
              <form onSubmit={submit} className="border-t border-slate-200 p-2 flex gap-2 relative">
                <button type="button" onClick={() => setPickerOpen(!pickerOpen)}
                  className="text-slate-500 hover:text-slate-900 px-2">
                  <Smile size={18} />
                </button>
                {userPickerOpen && (
                  <div className="absolute bottom-full left-2 mb-2 z-50">
                    <Picker data={emojiData} onEmojiSelect={addEmoji} onClose={() => setPickerOpen(false)} theme="light" />
                  </div>
                )}
                <input value={body} onChange={(e) => setBody(e.target.value)} placeholder={t('chat.typeMessage')}
                  className="flex-1 border border-slate-300 rounded-md px-3 py-2 text-sm" />
                <button disabled={send.isPending || !body.trim()}
                  className="bg-slate-900 text-white rounded-md px-3 py-2 disabled:opacity-60">
                  <Send size={16} />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
      {userPickerOpen && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setUserPickerOpen(false)}>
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
        <button onClick={() => setOpen(true)}
          className="bg-slate-900 text-white text-sm px-3 py-2 rounded-md">
          + {t('chat.newAnnouncement')}
        </button>
      </div>
      {(q.data || []).length === 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 text-sm text-slate-500">
          {t('chat.noAnnouncements')}
        </div>
      )}
      {(q.data || []).map((a) => (
        <div key={a.id} className={`bg-white border rounded-lg p-4 ${a.is_read ? 'border-slate-200' : 'border-blue-300'}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-semibold text-slate-800">
                {a.is_pinned && '📌 '}{a.title}
              </div>
              <div className="text-xs text-slate-500">
                {a.author_name} · {new Date(a.created_at).toLocaleString()} · {t('chat.readBy')} {a.read_count}
              </div>
            </div>
            {!a.is_read && (
              <button onClick={() => markRead.mutate(a.id)}
                className="text-xs text-blue-600 hover:underline">{t('chat.markRead')}</button>
            )}
          </div>
          <div className="mt-2 text-sm text-slate-700 whitespace-pre-wrap">{a.body}</div>
        </div>
      ))}
      {open && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setOpen(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={submit}
            className="w-full max-w-md bg-white rounded-lg p-5 space-y-3">
            <h2 className="font-semibold text-slate-800">{t('chat.newAnnouncement')}</h2>
            <input required value={title} onChange={(e) => setTitle(e.target.value)}
              placeholder={t('chat.announcementTitle')}
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
            <textarea required value={body} onChange={(e) => setBody(e.target.value)}
              placeholder={t('chat.announcementBody')} rows={5}
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)}
                className="text-sm px-3 py-2 rounded-md border border-slate-300">Cancel</button>
              <button disabled={create.isPending}
                className="text-sm px-3 py-2 rounded-md bg-slate-900 text-white disabled:opacity-60">
                {create.isPending ? t('chat.posting') : t('chat.post')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
