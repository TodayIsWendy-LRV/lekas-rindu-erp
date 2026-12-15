import React, { useState } from 'react';
import { Lock, ShieldCheck, KeyRound, AlertCircle } from 'lucide-react';
import type { StudioSettings } from '../types';
import { fetchGoogleUserInfo, requestGoogleAccessToken } from '../utils/googleSync';

interface AdminLockGateProps {
  studio: StudioSettings;
  googleClientId: string;
  isUnlocked: boolean;
  onUnlock: (unlockedBy?: string) => void;
}

export const AdminLockGate: React.FC<AdminLockGateProps> = ({
  studio,
  googleClientId,
  isUnlocked,
  onUnlock,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checkingGoogle, setCheckingGoogle] = useState(false);

  const hasPin = Boolean(studio.adminPin && studio.adminPin.trim().length > 0);
  const whitelist = (studio.adminWhitelistEmails || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const hasWhitelist = whitelist.length > 0;

  if (isUnlocked || (!hasPin && !hasWhitelist)) {
    return null;
  }

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === (studio.adminPin || '').trim()) {
      setError(null);
      onUnlock('PIN Admin');
    } else {
      setError('PIN Admin salah. Silakan coba lagi.');
    }
  };

  const handleGoogleLogin = async () => {
    if (!googleClientId) {
      setError('Google Client ID belum terkonfigurasi.');
      return;
    }
    try {
      setError(null);
      setCheckingGoogle(true);
      const token = await requestGoogleAccessToken(googleClientId, 'select_account');
      const user = await fetchGoogleUserInfo(token);
      if (whitelist.includes(user.email.toLowerCase())) {
        onUnlock(user.email);
      } else {
        setError(`Email ${user.email} tidak terdaftar sebagai Admin ${studio.name}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login Google gagal.');
    } finally {
      setCheckingGoogle(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-6 bg-[#1B365D] text-white text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight">{studio.name || 'LEKAS RINDU'}</h1>
          <p className="text-xs text-slate-200">
            Area Khusus Admin &amp; Tim Studio — Silakan Verifikasi Akses
          </p>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {hasPin && (
            <form onSubmit={handlePinSubmit} className="space-y-3">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#334155]">
                <KeyRound className="w-4 h-4 text-[#1B365D]" />
                <span>Masukkan PIN Keamanan Studio</span>
              </label>
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                required
                placeholder="••••••"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] px-4 py-3 text-center text-lg font-extrabold tracking-[0.4em] focus:outline-none focus:border-[#1B365D]"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#1B365D] hover:bg-[#132744] text-white text-xs font-bold shadow-sm"
              >
                Buka Dashboard Admin
              </button>
            </form>
          )}

          {hasPin && hasWhitelist && googleClientId && (
            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-[#E2E8F0]" />
              <span className="shrink mx-3 text-[11px] font-bold text-[#94A3B8] uppercase">
                Atau
              </span>
              <div className="flex-grow border-t border-[#E2E8F0]" />
            </div>
          )}

          {hasWhitelist && googleClientId && (
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={checkingGoogle}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl border border-[#1B365D] text-[#1B365D] hover:bg-[#1B365D]/5 text-xs font-bold disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {checkingGoogle
                  ? 'Memeriksa Akun Google...'
                  : 'Masuk dengan Akun Google Admin'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
