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
        <div className="relative flex items-center justify-center">
          <div className="absolute w-52 h-52 border-4 border-slate-700 border-t-red-600 border-r-blue-600 rounded-full animate-spin"></div>
          <img src="/logos/splash-brand.png" alt="BS Supplies" className="w-40 h-40 object-contain" />
        </div>
        <div className="mt-8 text-slate-400 text-sm tracking-widest uppercase">Loading...</div>
      </div>
    );
  }
  return children;
}
