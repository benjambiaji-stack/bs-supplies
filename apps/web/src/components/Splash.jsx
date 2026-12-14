import { useState, useEffect } from 'react';

export default function Splash({ children }) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 1500);
    return () => clearTimeout(timer);
  }, []);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-slate-900 flex flex-col items-center justify-center z-[9999]">
        <img src="/logos/splash-brand.png" alt="BS Supplies" className="w-48 h-48 object-contain animate-pulse" />
        <div className="mt-6 text-slate-400 text-sm tracking-widest uppercase">Loading System...</div>
      </div>
    );
  }
  return children;
}
