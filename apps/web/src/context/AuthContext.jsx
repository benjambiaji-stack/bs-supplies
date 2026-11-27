import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, setAccessToken, setOnAuthLost, refreshAccessToken } from '../lib/api';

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
    (async () => {
      try {
        await refreshAccessToken();
        const me = await api('/tenants/me');
        setUser(me.data);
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
  }, []);

  return <Ctx.Provider value={{ user, booting, login, logout }}>{children}</Ctx.Provider>;
}
