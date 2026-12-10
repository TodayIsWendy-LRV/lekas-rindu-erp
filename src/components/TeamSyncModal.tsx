import React, { useState } from 'react';
import {
  Users,
  Copy,
  Check,
  Radio,
  AlertCircle,
  CloudUpload,
  CloudDownload,
  LogOut,
  X,
} from 'lucide-react';
import { SUPABASE_SETUP_SQL } from '../utils/supabaseSync';
import type { SupabaseConfig, TeamSyncStatus } from '../utils/supabaseSync';

interface TeamSyncModalProps {
  open: boolean;
  onClose: () => void;
  config: SupabaseConfig;
  status: TeamSyncStatus;
  onlineAdmins: string[];
  lastUpdatedBy: string | null;
  errorMsg: string | null;
  onConnect: (cfg: SupabaseConfig) => Promise<void>;
  onPull: () => Promise<void>;
  onPush: () => Promise<void>;
  onDisconnect: () => void;
}

export const TeamSyncModal: React.FC<TeamSyncModalProps> = ({
  open,
  onClose,
  config,
  status,
  onlineAdmins,
  lastUpdatedBy,
  errorMsg,
  onConnect,
  onPull,
  onPush,
  onDisconnect,
}) => {
  const [form, setForm] = useState<SupabaseConfig>(config);
  const [copiedSql, setCopiedSql] = useState(false);

  if (!open) return null;

  const handleCopySql = async () => {
    await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm print:hidden">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-[#1B365D] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5" />
            <div>
              <h3 className="font-bold text-sm">Multi-Admin Real-Time (Supabase)</h3>
              <p className="text-xs text-slate-200">
                Kolaborasi langsung antar Owner, Admin, dan Editor dalam satu waktu
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {status === 'live' && (
            <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                  <Radio className="w-4 h-4 text-emerald-600 animate-pulse" />
                  <span>Terhubung Live — Workspace: {config.workspaceId}</span>
                </span>
                {lastUpdatedBy && (
                  <span className="text-[11px] text-emerald-700 font-medium">
                    Update terakhir oleh: <strong>{lastUpdatedBy}</strong>
                  </span>
                )}
              </div>

              <div>
                <p className="text-[11px] font-bold text-emerald-900 mb-1.5">
                  Tim Sedang Online ({onlineAdmins.length}):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {onlineAdmins.map((name) => (
                    <span
                      key={name}
                      className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-[11px] font-bold text-emerald-800"
                    >
                      ● {name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <button
                  onClick={onPull}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-bold hover:bg-emerald-50"
                >
                  <CloudDownload className="w-4 h-4" />
                  <span>Tarik Data</span>
                </button>
                <button
                  onClick={onPush}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744]"
                >
                  <CloudUpload className="w-4 h-4" />
                  <span>Kirim Data</span>
                </button>
                <button
                  onClick={onDisconnect}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Putuskan</span>
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onConnect(form);
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Nama Admin / Editor Anda
                </label>
                <input
                  required
                  placeholder="Contoh: Raka (Owner) / Dina (Admin)"
                  value={form.adminName}
                  onChange={(e) => setForm({ ...form, adminName: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  ID Workspace Studio
                </label>
                <input
                  required
                  placeholder="lekas-rindu-main"
                  value={form.workspaceId}
                  onChange={(e) => setForm({ ...form, workspaceId: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">
                Supabase Project URL
              </label>
              <input
                required
                placeholder="https://xxxxx.supabase.co"
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">
                Supabase Anon / Publishable Key
              </label>
              <input
                required
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                value={form.anonKey}
                onChange={(e) => setForm({ ...form, anonKey: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={status === 'connecting'}
              className="w-full py-2.5 rounded-xl bg-[#1B365D] hover:bg-[#132744] text-white text-xs font-bold disabled:opacity-50"
            >
              {status === 'connecting'
                ? 'Menghubungkan ke Supabase...'
                : status === 'live'
                ? 'Simpan & Hubungkan Ulang'
                : 'Hubungkan Tim Real-Time'}
            </button>
          </form>

          {/* Panduan SQL Supabase */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#1B365D]">
                Setup 1 Kali di Supabase (SQL Editor)
              </p>
              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[11px] font-bold text-[#1B365D] hover:bg-slate-50"
              >
                {copiedSql ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>SQL Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin SQL Setup</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-[#64748B] leading-relaxed">
              Buat project gratis di <strong>supabase.com</strong> → buka{' '}
              <strong>SQL Editor</strong> → tempel SQL di atas lalu klik <strong>Run</strong>.
              Setelah itu masukkan <em>Project URL</em> &amp; <em>Anon Key</em> dari menu{' '}
              <strong>Project Settings → API</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};