import React, { useEffect, useRef, useState } from 'react';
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
  Upload,
  Copy,
  Check,
  Send,
  AlertCircle,
  ListChecks,
  Users,
  ExternalLink,
} from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';
import type {
  ClientPaymentSubmission,
  ClientPortalSnapshot,
  EditingStage,
} from '../types';
import {
  formatDateID,
  formatRupiah,
  generateId,
  getStatusBadgeClass,
  getTodayISO,
  normalizePhoneWA,
} from '../utils/formatters';
import { decodePortalSnapshot } from '../utils/portalHelper';
import {
  fetchLivePortalSnapshot,
  isSupabaseConfigured,
  submitClientPortalPayment,
} from '../utils/supabaseSync';

const STAGES: EditingStage[] = [
  'Menunggu Pemotretan',
  'Backup & Seleksi Foto',
  'Proses Editing',
  'Revisi Client',
  'Selesai & Link G-Drive Terkirim',
];

function compressReceiptImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file resi.'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      if (!file.type.startsWith('image/')) {
        resolve(rawUrl);
        return;
      }
      const img = new window.Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const maxW = 1000;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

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

  const [payLabel, setPayLabel] = useState('Pelunasan Sisa Tagihan');
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payDate, setPayDate] = useState<string>(getTodayISO());
  const [payMethod, setPayMethod] = useState('Transfer Bank Jago');
  const [senderName, setSenderName] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [processingImg, setProcessingImg] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<{
    waText: string;
    savedToCloud: boolean;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedWaText, setCopiedWaText] = useState(false);
  const receiptInputRef = useRef<HTMLInputElement>(null);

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

  useEffect(() => {
    if (snapshot) {
      setPayAmount(snapshot.remainingAmount || 0);
      setPayLabel(
        snapshot.paidAmount > 0 ? 'Pelunasan Sisa Tagihan' : 'DP / Booking Fee'
      );
    }
  }, [snapshot?.remainingAmount, snapshot?.paidAmount]);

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
  const waQuickLink = `https://wa.me/${waNum}?text=${encodeURIComponent(
    `Halo Admin ${snapshot.studioName}, saya ${snapshot.clientName} ingin menanyakan jadwal acara ${snapshot.category} tanggal ${formatDateID(
      snapshot.date
    )}.`
  )}`;

  const handleReceiptSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setFormError('Ukuran foto resi maksimal 10 MB.');
      return;
    }
    try {
      setFormError(null);
      setProcessingImg(true);
      const dataUrl = await compressReceiptImage(file);
      setReceiptDataUrl(dataUrl);
      setReceiptFileName(file.name);
    } catch {
      setFormError('Gagal membaca gambar resi. Silakan coba foto lain.');
    } finally {
      setProcessingImg(false);
    }
  };

  const handleSubmitConfirmation = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (payAmount <= 0) {
      setFormError('Masukkan nominal transfer yang valid.');
      return;
    }
    if (!receiptDataUrl) {
      setFormError('Mohon upload foto / screenshot bukti resi transfer terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    let savedToCloud = false;

    const submission: ClientPaymentSubmission = {
      id: generateId('sub'),
      bookingId: portalId || 'offline',
      clientName: snapshot.clientName,
      docNumber: snapshot.docNumber,
      label: payLabel,
      amount: payAmount,
      date: payDate,
      method: payMethod,
      senderName: senderName.trim() || snapshot.clientName,
      notes: payNotes.trim(),
      receiptDataUrl,
      receiptFileName,
      submittedAt: new Date().toISOString(),
    };

    if (portalId && isSupabaseConfigured()) {
      try {
        savedToCloud = await submitClientPortalPayment(
          portalId,
          workspaceId || 'lekas-rindu-main',
          submission,
          snapshot
        );
        if (savedToCloud) {
          setSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  pendingConfirmations: [submission, ...(prev.pendingConfirmations || [])],
                }
              : prev
          );
        }
      } catch {
        savedToCloud = false;
      }
    }

    const sisaAfter = Math.max(0, snapshot.remainingAmount - payAmount);
    const waText =
      `Halo Admin *${snapshot.studioName}*,\n` +
      `Saya ingin mengkonfirmasi pembayaran untuk jadwal berikut:\n\n` +
      `• *Nama Client:* ${snapshot.clientName}\n` +
      `${snapshot.docNumber ? `• *No. Invoice:* ${snapshot.docNumber}\n` : ''}` +
      `• *Acara:* ${snapshot.category} (${formatDateID(snapshot.date)})\n` +
      `• *Jenis Pembayaran:* ${payLabel}\n` +
      `• *Nominal Transfer:* ${formatRupiah(payAmount)}\n` +
      `• *Tanggal Transfer:* ${formatDateID(payDate)}\n` +
      `• *Metode / Tujuan:* ${payMethod}\n` +
      `• *Atas Nama Pengirim:* ${senderName.trim() || snapshot.clientName}\n` +
      `• *Sisa Tagihan Setelah Bayar:* ${formatRupiah(sisaAfter)}${
        sisaAfter === 0 ? ' (LUNAS)' : ''
      }\n` +
      `${payNotes.trim() ? `• *Catatan:* ${payNotes.trim()}\n` : ''}` +
      `• *Bukti Resi:* ${
        savedToCloud
          ? 'Sudah di-upload di Portal Client & akan saya kirimkan juga fotonya di chat ini'
          : 'Akan saya lampirkan fotonya langsung di chat WhatsApp ini'
      }\n\n` +
      `Mohon bantu dicek dan diverifikasi ya Kak. Terima kasih!`;

    setSubmittedRecord({ waText, savedToCloud });
    setSubmitting(false);
  };

  const hasPrepInfo =
    Boolean(snapshot.moodboardLink) ||
    (snapshot.rundownItems && snapshot.rundownItems.length > 0) ||
    (snapshot.familyShotList && snapshot.familyShotList.length > 0);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6"><div className="flex justify-end"><ThemeToggle /></div>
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
                href={waQuickLink}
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
              Berikut adalah rincian jadwal pemotretan, progres editing file, dan informasi
              pembayaran Anda.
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
              <p className="text-[11px] font-bold text-[#64748B] uppercase">Tanggal &amp; Jam</p>
              <p className="font-bold text-[#1E293B] mt-1">{formatDateID(snapshot.date)}</p>
              <p className="text-xs text-[#475569] flex items-center gap-1 mt-0.5 tabular-nums">
                <Clock className="w-3.5 h-3.5" /> {snapshot.startTime} – {snapshot.endTime} WIB
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-[11px] font-bold text-[#64748B] uppercase">Lokasi &amp; Paket</p>
              <p className="font-bold text-[#1E293B] mt-1">
                {snapshot.packageName || 'Paket Custom'}
              </p>
              <p className="text-xs text-[#475569] flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 shrink-0" /> {snapshot.location}
              </p>
            </div>
          </div>
        </div>

        {hasPrepInfo && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#1B365D] flex items-center gap-2">
                <ListChecks className="w-4 h-4" />
                <span>Rundown, Moodboard &amp; Daftar Foto Wajib</span>
              </h3>
              {snapshot.moodboardLink && (
                <a
                  href={snapshot.moodboardLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#1B365D] text-[#1B365D] text-xs font-bold hover:bg-[#1B365D]/5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Lihat Moodboard Referensi</span>
                </a>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {snapshot.rundownItems && snapshot.rundownItems.length > 0 && (
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                  <p className="text-xs font-extrabold text-[#1B365D]">Rundown Hari-H</p>
                  <div className="space-y-1.5 text-xs">
                    {snapshot.rundownItems.map((r) => (
                      <div key={r.id} className="flex gap-2">
                        <span className="font-bold text-[#1B365D] tabular-nums shrink-0">
                          {r.time}
                        </span>
                        <span className="text-[#334155]">{r.activity}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {snapshot.familyShotList && snapshot.familyShotList.length > 0 && (
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                  <p className="text-xs font-extrabold text-[#1B365D] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    <span>Family &amp; VIP Shot List</span>
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-xs text-[#334155]">
                    {snapshot.familyShotList.map((f) => (
                      <li key={f.id}>{f.groupName}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-extrabold text-[#1B365D]">
              Progres Pasca-Produksi &amp; File Foto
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
                <span>Download Hasil Foto &amp; Video (Google Drive)</span>
              </a>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#64748B] text-center">
              Link Google Drive akan otomatis tersedia di sini setelah tahap editing selesai.
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm space-y-5">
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

          {snapshot.pendingConfirmations && snapshot.pendingConfirmations.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
              <p className="text-xs font-bold text-amber-900">
                Menunggu Verifikasi Admin ({snapshot.pendingConfirmations.length}):
              </p>
              {snapshot.pendingConfirmations.map((pc) => (
                <div
                  key={pc.id}
                  className="flex justify-between items-center text-xs bg-white px-3 py-2 rounded-lg border border-amber-200"
                >
                  <div>
                    <span className="font-bold text-[#1E293B]">{pc.label}</span>
                    <span className="text-[#64748B] ml-2">
                      ({formatDateID(pc.date)} • {pc.method})
                    </span>
                  </div>
                  <span className="font-bold text-amber-700 tabular-nums">
                    {formatRupiah(pc.amount)}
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

          {snapshot.remainingAmount > 0 && (
            <div className="pt-4 border-t border-[#E2E8F0] space-y-4">
              <div>
                <h4 className="text-sm font-extrabold text-[#1B365D]">
                  Konfirmasi Pelunasan / Pembayaran &amp; Upload Resi
                </h4>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Sudah melakukan transfer? Isi nominal, upload foto resi transfer, lalu kirim
                  konfirmasi otomatis ke WhatsApp admin kami.
                </p>
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {!submittedRecord ? (
                <form onSubmit={handleSubmitConfirmation} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-[#334155] mb-1">
                        Jenis Pembayaran
                      </label>
                      <select
                        value={payLabel}
                        onChange={(e) => setPayLabel(e.target.value)}
                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-semibold"
                      >
                        <option value="Pelunasan Sisa Tagihan">Pelunasan Sisa Tagihan</option>
                        <option value="Termin 2">Termin 2</option>
                        <option value="DP / Booking Fee">DP / Booking Fee</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#334155] mb-1">
                        Nominal Transfer (Rp)
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={payAmount}
                        onChange={(e) => setPayAmount(Number(e.target.value) || 0)}
                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#334155] mb-1">
                        Tanggal Transfer
                      </label>
                      <input
                        type="date"
                        required
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#334155] mb-1">
                        Metode / Bank Tujuan
                      </label>
                      <select
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value)}
                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                      >
                        <option value="Transfer Bank Jago">Transfer Bank Jago</option>
                        <option value="Transfer Mandiri">Transfer Mandiri</option>
                        <option value="Transfer BRI">Transfer BRI</option>
                        <option value="Transfer BNI">Transfer BNI</option>
                        <option value="QRIS">QRIS</option>
                        <option value="Cash">Cash</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#334155] mb-1">
                        Atas Nama Rekening Pengirim
                      </label>
                      <input
                        required
                        placeholder="Nama pemilik rekening pengirim"
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#334155] mb-1">
                        Catatan (Opsional)
                      </label>
                      <input
                        placeholder="Mis: Pelunasan H-10 acara"
                        value={payNotes}
                        onChange={(e) => setPayNotes(e.target.value)}
                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1]">
                    <input
                      ref={receiptInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleReceiptSelect}
                      className="hidden"
                    />
                    {receiptDataUrl ? (
                      <div className="flex items-center gap-3">
                        <img
                          src={receiptDataUrl}
                          alt="Preview Resi Transfer"
                          className="w-16 h-16 rounded-xl object-cover border border-[#E2E8F0] bg-white shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-[#1B365D] truncate">
                            {receiptFileName || 'Foto Resi Siap Dikirim'}
                          </p>
                          <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                            ✓ Foto resi berhasil dipilih
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              if (receiptInputRef.current) receiptInputRef.current.value = '';
                              setReceiptDataUrl('');
                              setReceiptFileName('');
                            }}
                            className="text-[11px] font-bold text-rose-600 hover:underline mt-1"
                          >
                            Ganti / Hapus Foto
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold text-[#1E293B]">
                            Upload Bukti Resi Transfer *
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            Format JPG / PNG / Screenshot M-Banking
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={processingImg}
                          onClick={() => receiptInputRef.current?.click()}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#1B365D] text-[#1B365D] text-xs font-bold hover:bg-[#1B365D]/5 shrink-0"
                        >
                          <Upload className="w-4 h-4" />
                          <span>{processingImg ? 'Memproses...' : 'Pilih Foto Resi'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || processingImg}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#1B365D] hover:bg-[#132744] text-white text-xs font-bold shadow-sm disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {submitting
                        ? 'Menyimpan Bukti Pembayaran...'
                        : 'Simpan Resi & Buat Format Konfirmasi WA'}
                    </span>
                  </button>
                </form>
              ) : (
                <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-4">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <h5 className="text-sm font-extrabold text-emerald-900">
                        {submittedRecord.savedToCloud
                          ? 'Bukti Resi Tersimpan ke Sistem Studio!'
                          : 'Format Konfirmasi Pembayaran Siap Dikirim!'}
                      </h5>
                      <p className="text-xs text-emerald-800 mt-0.5">
                        Ikuti panduan singkat berikut untuk menyelesaikan konfirmasi ke Admin{' '}
                        <strong>{snapshot.studioName}</strong>:
                      </p>
                    </div>
                  </div>

                  <ol className="text-xs text-emerald-950 space-y-1.5 list-decimal list-inside bg-white/80 p-3.5 rounded-xl border border-emerald-200">
                    <li>Periksa kembali format pesan konfirmasi otomatis di bawah ini.</li>
                    <li>
                      Klik tombol hijau <strong>Kirim Konfirmasi ke WhatsApp Admin</strong>.
                    </li>
                    <li>
                      Setelah ruang chat WhatsApp terbuka,{' '}
                      <strong>
                        kirim teks tersebut lalu lampirkan juga foto resi transfernya
                      </strong>{' '}
                      di chat WhatsApp agar admin langsung memverifikasi pelunasan Anda.
                    </li>
                  </ol>

                  <div>
                    <label className="block text-[11px] font-bold text-emerald-900 mb-1">
                      Preview Format Pesan Konfirmasi WhatsApp:
                    </label>
                    <textarea
                      readOnly
                      rows={9}
                      value={submittedRecord.waText}
                      className="w-full rounded-xl border border-emerald-200 bg-white p-3 text-xs text-[#1E293B] leading-relaxed"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(submittedRecord.waText);
                        setCopiedWaText(true);
                        setTimeout(() => setCopiedWaText(false), 2000);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-emerald-300 text-emerald-900 text-xs font-bold hover:bg-emerald-100"
                    >
                      {copiedWaText ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600" />
                          <span>Format Tersalin!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Salin Format Pesan</span>
                        </>
                      )}
                    </button>

                    {waNum && (
                      <a
                        href={`https://wa.me/${waNum}?text=${encodeURIComponent(
                          submittedRecord.waText
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>Kirim Konfirmasi ke WhatsApp Admin</span>
                      </a>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSubmittedRecord(null)}
                    className="text-[11px] font-semibold text-emerald-800 hover:underline"
                  >
                    + Kirim konfirmasi pembayaran lainnya
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1B365D] flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            <span>Syarat &amp; Ketentuan Kerja Sama</span>
          </h3>
          <p className="text-xs text-[#475569] whitespace-pre-line leading-relaxed">
            {snapshot.termsAndConditions}
          </p>
          {snapshot.clientSignatureDataUrl && (
            <div className="pt-3 border-t border-[#E2E8F0] flex items-center gap-4">
              <img
                src={snapshot.clientSignatureDataUrl}
                alt="Tanda Tangan Client"
                className="h-14 rounded-lg border border-[#E2E8F0] bg-white p-1"
              />
              <div className="text-xs">
                <p className="font-bold text-emerald-700">✓ Kontrak Telah Ditandatangani Digital</p>
                {snapshot.signedAt && (
                  <p className="text-[#64748B]">Tanggal: {formatDateID(snapshot.signedAt)}</p>
                )}
              </div>
            </div>
          )}
        </div>

        <p className="text-center text-[11px] text-[#64748B] pb-4">
          {snapshot.studioName} • {snapshot.studioAddress}
        </p>
      </div>
    </div>
  );
};
