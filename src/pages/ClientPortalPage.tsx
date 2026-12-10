import React, { useEffect, useState } from 'react';
import {
  Camera,
  CalendarDays,
  Clock,
  MapPin,
  Download,
  CheckCircle2,
  MessageCircle,
  CreditCard,
  FileText,
} from 'lucide-react';
import type { ClientPortalSnapshot, EditingStage } from '../types';
import {
  formatDateID,
  formatRupiah,
  getStatusBadgeClass,
  normalizePhoneWA,
} from '../utils/formatters';
import { decodePortalSnapshot } from '../utils/portalHelper';
import { fetchLivePortalSnapshot } from '../utils/supabaseSync';

const STAGES: EditingStage[] = [
  'Menunggu Pemotretan',
  'Backup & Seleksi Foto',
  'Proses Editing',
  'Revisi Client',
  'Selesai & Link G-Drive Terkirim',
];

interface ClientPortalPageProps {
  portalId: string | null;
  workspaceId: string | null;
  encodedData: string | null;
}

export const ClientPortalPage: React.FC<ClientPortalPageProps> = ({
  portalId,
  workspaceId,
  encodedData,
}) => {
  const [snapshot, setSnapshot] = useState<ClientPortalSnapshot | null>(() =>
    encodedData ? decodePortalSnapshot(encodedData) : null
  );
  const [loading, setLoading] = useState(Boolean(portalId));
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    if (!portalId) {
      setLoading(false);
      return;
    }
    fetchLivePortalSnapshot(portalId, workspaceId || 'lekas-rindu-main')
      .then((live) => {
        if (live) setSnapshot(live);
      })
      .finally(() => setLoading(false));
  }, [portalId, workspaceId]);

  if (loading && !snapshot) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-[#1B365D] text-white flex items-center justify-center mx-auto animate-pulse">
            <Camera className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#1B365D]">Memuat Portal Client...</p>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 max-w-md text-center shadow-sm space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#1B365D] text-white flex items-center justify-center mx-auto">
            <Camera className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-extrabold text-[#1B365D]">Link Portal Tidak Valid</h1>
          <p className="text-xs text-[#64748B]">
            Maaf, tautan portal client sudah kedaluwarsa atau tidak lengkap. Silakan hubungi admin{' '}
            <strong>LEKAS RINDU</strong> untuk mendapatkan tautan terbaru.
          </p>
        </div>
      </div>
    );
  }

  const stageIdx = Math.max(0, STAGES.indexOf(snapshot.editingStage));
  const progressPct = Math.round(((stageIdx + 1) / STAGES.length) * 100);
  const waNum = normalizePhoneWA(snapshot.studioWhatsapp);
  const waLink = `https://wa.me/${waNum}?text=${encodeURIComponent(
    `Halo Admin ${snapshot.studioName}, saya ${snapshot.clientName} ingin menanyakan jadwal acara ${snapshot.category} tanggal ${formatDateID(
      snapshot.date
    )}.`
  )}`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-2xl bg-[#1B365D] text-white p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {!logoError ? (
                <img
                  src="/logo.png"
                  alt={snapshot.studioName}
                  onError={() => setLogoError(true)}
                  className="w-12 h-12 rounded-xl object-contain bg-white p-1 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center">
                  <Camera className="w-6 h-6 text-white" />
                </div>
              )}
              <div>
                <p className="text-xs font-semibold text-slate-200 uppercase tracking-wider">
                  Portal Khusus Client
                </p>
                <h1 className="text-2xl font-extrabold tracking-tight">{snapshot.studioName}</h1>
              </div>
            </div>
            {waNum && (
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-sm"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Chat Admin via WA</span>
              </a>
            )}
          </div>

          <div className="mt-6 pt-6 border-t border-white/15">
            <p className="text-xs text-slate-200">Halo Kak,</p>
            <h2 className="text-xl sm:text-2xl font-extrabold mt-0.5">{snapshot.clientName}</h2>
            <p className="text-xs text-slate-200 mt-1">
              Berikut adalah rincian jadwal pemotretan, progres editing file, dan tagihan Anda.
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-extrabold text-[#1B365D] flex items-center gap-2">
              <CalendarDays className="w-4 h-4" />
              <span>Detail Jadwal Pemotretan</span>
            </h3>
            <span className="px-3 py-1 rounded-full bg-[#1B365D]/10 text-[#1B365D] text-xs font-bold">
              {snapshot.category}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-[11px] font-bold text-[#64748B] uppercase">Tanggal & Jam</p>
              <p className="font-bold text-[#1E293B] mt-1">{formatDateID(snapshot.date)}</p>
              <p className="text-xs text-[#475569] flex items-center gap-1 mt-0.5 tabular-nums">
                <Clock className="w-3.5 h-3.5" /> {snapshot.startTime} – {snapshot.endTime} WIB
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-[11px] font-bold text-[#64748B] uppercase">Lokasi & Paket</p>
              <p className="font-bold text-[#1E293B] mt-1">{snapshot.packageName || 'Paket Custom'}</p>
              <p className="text-xs text-[#475569] flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 shrink-0" /> {snapshot.location}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-extrabold text-[#1B365D]">
              Progres Pasca-Produksi & File Foto
            </h3>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusBadgeClass(
                snapshot.editingStage
              )}`}
            >
              {snapshot.editingStage}
            </span>
          </div>

          <div className="space-y-2">
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1B365D] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-1">
              {STAGES.map((st, idx) => {
                const done = idx <= stageIdx;
                return (
                  <div
                    key={st}
                    className={`flex items-center gap-1.5 text-[11px] ${
                      done ? 'text-[#1B365D] font-bold' : 'text-[#94A3B8]'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-3.5 h-3.5 shrink-0 ${
                        done ? 'text-emerald-600' : 'text-slate-300'
                      }`}
                    />
                    <span>{st}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {snapshot.gdriveLink ? (
            <div className="pt-2">
              <a
                href={snapshot.gdriveLink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm"
              >
                <Download className="w-5 h-5" />
                <span>Download Hasil Foto & Video (Google Drive)</span>
              </a>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#64748B] text-center">
              Link Google Drive akan otomatis tersedia di sini setelah tahap editing selesai.
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#1B365D] flex items-center gap-2">
              <CreditCard className="w-4 h-4" />
              <span>
                Informasi Pembayaran {snapshot.docNumber ? `(${snapshot.docNumber})` : ''}
              </span>
            </h3>
            {snapshot.paymentStatus && (
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusBadgeClass(
                  snapshot.paymentStatus
                )}`}
              >
                {snapshot.paymentStatus}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-[11px] font-bold text-[#64748B] uppercase">Total Paket</p>
              <p className="text-base font-extrabold text-[#1E293B] mt-1 tabular-nums">
                {formatRupiah(snapshot.totalAmount)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
              <p className="text-[11px] font-bold text-emerald-700 uppercase">Sudah Masuk</p>
              <p className="text-base font-extrabold text-emerald-700 mt-1 tabular-nums">
                {formatRupiah(snapshot.paidAmount)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
              <p className="text-[11px] font-bold text-[#B45309] uppercase">Sisa Tagihan</p>
              <p className="text-base font-extrabold text-[#B91C1C] mt-1 tabular-nums">
                {formatRupiah(snapshot.remainingAmount)}
              </p>
            </div>
          </div>

          {snapshot.payments.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#334155]">Riwayat Pembayaran Diterima</p>
              {snapshot.payments.map((p) => (
                <div
                  key={p.id}
                  className="flex justify-between items-center text-xs bg-[#F8FAFC] px-3.5 py-2.5 rounded-xl border border-[#E2E8F0]"
                >
                  <div>
                    <span className="font-bold text-[#1E293B]">{p.label}</span>
                    <span className="text-[#64748B] ml-2">
                      ({formatDateID(p.date)} • {p.method})
                    </span>
                  </div>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {formatRupiah(p.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1">
            <p className="font-bold text-[#1B365D]">Rekening Resmi {snapshot.studioName}:</p>
            <p className="font-extrabold text-sm text-[#1E293B] tabular-nums">
              {snapshot.bankName} — {snapshot.bankAccountNumber}
            </p>
            <p className="text-[#475569]">a.n. {snapshot.bankAccountHolder}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1B365D] flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            <span>Syarat & Ketentuan</span>
          </h3>
          <p className="text-xs text-[#475569] whitespace-pre-line leading-relaxed">
            {snapshot.termsAndConditions}
          </p>
        </div>

        <p className="text-center text-[11px] text-[#64748B] pb-4">
          {snapshot.studioName} • {snapshot.studioAddress}
        </p>
      </div>
    </div>
  );
};