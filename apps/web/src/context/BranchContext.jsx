import { createContext, useContext, useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';

const Ctx = createContext({ branchId: '', branches: [], setBranchId: () => {} });
export const useBranch = () => useContext(Ctx);

export function BranchProvider({ children }) {
  const { user, booting } = useAuth();
  const [branchId, setBranchId] = useState(localStorage.getItem('branchId') || '');
  const q = useQuery({
    queryKey: ['branches', user?.id || 'anon'],
    queryFn: async () => (await api('/branches')).data,
    enabled: !booting && !!user,
    retry: false,
  });

  useEffect(() => { localStorage.setItem('branchId', branchId); }, [branchId]);

  return <Ctx.Provider value={{ branchId, setBranchId, branches: q.data || [] }}>{children}</Ctx.Provider>;
}
