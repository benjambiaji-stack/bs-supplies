import { createContext, useContext, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';

const Ctx = createContext({ unread: 0, detail: { announcements: 0, general: 0, dms: 0 } });
export const useUnread = () => useContext(Ctx);

export function UnreadProvider({ children }) {
  const { user, booting } = useAuth();
  const q = useQuery({
    queryKey: ['chat-unread', user?.id || 'anon'],
    queryFn: async () => (await api('/chat/unread')).data,
    enabled: !booting && !!user,
    refetchInterval: 15000,
    retry: false,
  });
  const d = q.data || { announcements: 0, general: 0, dms: 0 };
  const total = (d.announcements || 0) + (d.general || 0) + (d.dms || 0);
  return <Ctx.Provider value={{ unread: total, detail: d }}>{children}</Ctx.Provider>;
}
