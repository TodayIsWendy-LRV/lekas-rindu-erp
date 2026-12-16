import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const THEME_KEY = 'lekas_rindu_theme';

export const ThemeToggle: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [dark, setDark] = useState<boolean>(() =>
    document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    const sync = () => setDark(document.documentElement.classList.contains('dark'));
    window.addEventListener('lekas-theme-change', sync);
    return () => window.removeEventListener('lekas-theme-change', sync);
  }, []);

  const toggle = () => {
    const next = !dark;
    if (next) {
      document.documentElement.classList.add('dark');
      localStorage.setItem(THEME_KEY, 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem(THEME_KEY, 'light');
    }
    setDark(next);
    window.dispatchEvent(new Event('lekas-theme-change'));
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggle}
        className="p-2 rounded-lg border border-[#E2E8F0] text-[#334155] hover:bg-slate-100 transition-colors"
        title={dark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
        aria-label="Ganti Tema"
      >
        {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-[#334155] hover:border-[#1B365D] shadow-sm transition-colors"
    >
      {dark ? (
        <>
          <Sun className="w-3.5 h-3.5 text-amber-400" />
          <span>Mode Terang</span>
        </>
      ) : (
        <>
          <Moon className="w-3.5 h-3.5 text-[#1B365D]" />
          <span>Mode Gelap</span>
        </>
      )}
    </button>
  );
};
