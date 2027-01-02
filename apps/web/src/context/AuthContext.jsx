import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, setAccessToken, setOnAuthLost, refreshAccessToken } from '../lib/api';
import { startSalesSync, flushPendingSales } from '../lib/sales-sync';
import { startSalesSync, flushPendingSales } from '../lib/sales-sync';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  const logout = useCallback(async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch {}
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setOnAuthLost(() => { setAccessToken(null); setUser(null); });
    startSalesSync();
    (async () => {
      try {
        await refreshAccessToken();
        const me = await api('/tenants/me');
        setUser(me.data);
        try { const p = (await api('/user-preferences')).data; if (p.language) (await import('../i18n')).default.changeLanguage(p.language); } catch {}
      } catch { setUser(null); }
      finally { setBooting(false); }
    })();
  }, []);

  const login = useCallback(async ({ tenantId, email, password }) => {
    const r = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ tenantId, email, password }),
    });
    setAccessToken(r.data.token);
    const me = await api('/tenants/me');
    setUser(me.data);
    setBooting(false);
    flushPendingSales();
    try { const p = (await api('/user-preferences')).data; if (p.language) (await import('../i18n')).default.changeLanguage(p.language); } catch {}
  }, []);

  return <Ctx.Provider value={{ user, booting, login, logout }}>{children}</Ctx.Provider>;
}

