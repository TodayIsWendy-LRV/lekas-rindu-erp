import React, { useState } from 'react';
import {
  Cloud,
  CloudUpload,
  CloudDownload,
  LogOut,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  X,
} from 'lucide-react';
import type { GoogleUser, SyncStatus } from '../utils/googleSync';

interface GoogleSyncModalProps {
  open: boolean;
  onClose: () => void;
  googleUser: GoogleUser | null;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  clientId: string;
  hasEnvClientId: boolean;
  onSaveClientId: (id: string) => void;
  onConnectGoogle: () => Promise<void>;
  onPullFromDrive: () => Promise<void>;
  onPushToDrive: () => Promise<void>;
  onDisconnect: () => void;
}

export const GoogleSyncModal: React.FC<GoogleSyncModalProps> = ({
  open,
  onClose,
  googleUser,
  syncStatus,
  lastSyncedAt,
  syncError,
  clientId,
  hasEnvClientId,
  onSaveClientId,
  onConnectGoogle,
  onPullFromDrive,
  onPushToDrive,
  onDisconnect,
}) => {
  const [inputClientId, setInputClientId] = useState(clientId);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm print:hidden">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#1B365D] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5" />
            <div>
              <h3 className="font-bold text-sm">Sinkronisasi Cloud Google Drive</h3>
              <p className="text-xs text-slate-200">
                Simpan & akses data LEKAS RINDU lintas perangkat
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!hasEnvClientId && (
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#1B365D]">
                <KeyRound className="w-4 h-4" />
                <span>Google OAuth Client ID</span>
              </label>
              <div className="flex gap-2">
                <input
                  placeholder="xxxxx.apps.googleusercontent.com"
                  value={inputClientId}
                  onChange={(e) => setInputClientId(e.target.value)}
                  className="flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => onSaveClientId(inputClientId)}
                  className="px-3 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold"
                >
                  Simpan
                </button>
              </div>
              <p className="text-[11px] text-[#64748B]">
                Jika sudah mengisi <code>VITE_GOOGLE_CLIENT_ID</code> di Vercel /{' '}
                <code>.env.local</code>, kolom ini tidak perlu diisi manual.
              </p>
            </div>
          )}

          {syncError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{syncError}</span>
            </div>
          )}

          {googleUser ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {googleUser.picture ? (
                    <img
                      src={googleUser.picture}
                      alt={googleUser.name}
                      className="w-10 h-10 rounded-full border border-[#E2E8F0]"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#1B365D] text-white flex items-center justify-center font-bold">
                      {googleUser.name.charAt(0)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1E293B] truncate">{googleUser.name}</p>
                    <p className="text-xs text-[#64748B] truncate">{googleUser.email}</p>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                    syncStatus === 'synced'
                      ? 'bg-[#D1FAE5] text-[#047857]'
                      : syncStatus === 'syncing'
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : 'bg-[#FEE2E2] text-[#B91C1C]'
                  }`}
                >
                  {syncStatus === 'syncing' ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3" />
                  )}
                  <span>
                    {syncStatus === 'synced'
                      ? 'Tersinkron'
                      : syncStatus === 'syncing'
                      ? 'Menyinkronkan...'
                      : syncStatus === 'expired'
                      ? 'Perlu Login Ulang'
                      : 'Error'}
                  </span>
                </span>
              </div>

              {lastSyncedAt && (
                <p className="text-xs text-center text-[#64748B]">
                  Sinkronisasi terakhir: <span className="font-semibold">{lastSyncedAt}</span>
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  onClick={onPullFromDrive}
                  disabled={syncStatus === 'syncing'}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#1B365D] text-[#1B365D] text-xs font-bold hover:bg-[#1B365D]/5 disabled:opacity-50"
                >
                  <CloudDownload className="w-4 h-4" />
                  <span>Ambil dari Drive</span>
                </button>
                <button
                  onClick={onPushToDrive}
                  disabled={syncStatus === 'syncing'}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744] disabled:opacity-50"
                >
                  <CloudUpload className="w-4 h-4" />
                  <span>Simpan ke Drive</span>
                </button>
              </div>

              {syncStatus === 'expired' && (
                <button
                  onClick={onConnectGoogle}
                  className="w-full py-2.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700"
                >
                  Perbarui Sesi Login Google
                </button>
              )}

              <button
                onClick={onDisconnect}
                className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50"
              >
                <LogOut className="w-4 h-4" />
                <span>Putuskan Akun Google</span>
              </button>
            </div>
          ) : (
            <div className="text-center space-y-4 py-2">
              <div className="w-14 h-14 rounded-2xl bg-[#1B365D]/10 text-[#1B365D] flex items-center justify-center mx-auto">
                <Cloud className="w-7 h-7" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-[#1E293B]">
                  Hubungkan dengan Google Drive Pribadi
                </h4>
                <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                  Seluruh data booking, invoice, dan keuangan akan tersimpan aman di ruang khusus
                  aplikasi Google Drive akun Google Anda dan otomatis tersinkron.
                </p>
              </div>
              <button
                onClick={onConnectGoogle}
                disabled={!clientId || syncStatus === 'syncing'}
                className="w-full inline-flex items-center justify-center gap-2.5 py-3 rounded-xl bg-[#1B365D] hover:bg-[#132744] text-white text-xs font-bold shadow-sm disabled:opacity-50"
              >
                <Cloud className="w-4 h-4" />
                <span>
                  {syncStatus === 'syncing'
                    ? 'Menghubungkan...'
                    : 'Login & Sinkronkan dengan Google'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};