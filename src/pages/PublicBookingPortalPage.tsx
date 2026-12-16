import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CalendarDays,
  MapPin,
  Package,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Upload,
  Send,
  MessageCircle,
  Link2,
  Copy,
  Check,
  CreditCard,
  FileText,
  ChevronLeft,
  ChevronRight,
  Ban,
} from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';
import type {
  BillingDoc,
  BlockedDateItem,
  Booking,
  EventCategory,
  LeadSource,
  PackageItem,
  StudioSettings,
} from '../types';
import { DEFAULT_APP_DATA } from '../data/mockData';
import {
  BULAN_INDONESIA,
  calculateDocTotals,
  formatDateID,
  formatRupiah,
  getTodayISO,
  normalizePhoneWA,
} from '../utils/formatters';
import { generateClientPortalUrl } from '../utils/portalHelper';
import {
  fetchPublicStudioCatalog,
  submitPublicBookingOrder,
  type BookedSlotInfo,
} from '../utils/supabaseSync';
import { SignaturePad } from '../components/SignaturePad';

const CATEGORIES: EventCategory[] = [
  'Wedding',
  'Akad',
  'Resepsi',
  'Prewedding',
  'Engagement',
  'Wisuda',
  'Commercial',
  'Family',
];

const LEAD_SOURCES: LeadSource[] = [
  'Instagram Ads',
  'Instagram Organik',
  'TikTok',
  'WO Rekanan',
  'Referral Client',
  'Google / Website',
  'Lainnya',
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

interface PublicBookingPortalPageProps {
  workspaceId: string | null;
  preselectedPackageId: string | null;
}

export const PublicBookingPortalPage: React.FC<PublicBookingPortalPageProps> = ({
  workspaceId,
  preselectedPackageId,
}) => {
  const ws = workspaceId || 'lekas-rindu-main';
  const [loading, setLoading] = useState(true);
  const [studio, setStudio] = useState<StudioSettings>(DEFAULT_APP_DATA.studioSettings);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [bookedSlots, setBookedSlots] = useState<BookedSlotInfo[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDateItem[]>([]);
  const [maxBookingsPerDay, setMaxBookingsPerDay] = useState(2);
  const [logoError, setLogoError] = useState(false);

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  const [clientName, setClientName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [instagram, setInstagram] = useState('');
  const [address, setAddress] = useState('');
  const [leadSource, setLeadSource] = useState<LeadSource>('Instagram Organik');
  const [referralPartner, setReferralPartner] = useState('');

  const [category, setCategory] = useState<EventCategory>('Wedding');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('16:00');
  const [location, setLocation] = useState('');

  const [mainPackageId, setMainPackageId] = useState('');
  const [customPkgName, setCustomPkgName] = useState('Paket Dokumentasi Konsultasi');
  const [customPkgPrice, setCustomPkgPrice] = useState(0);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [clientSignature, setClientSignature] = useState('');

  const [payDpNow, setPayDpNow] = useState(false);
  const [dpAmount, setDpAmount] = useState(0);
  const [dpMethod, setDpMethod] = useState('Transfer Bank Jago');
  const [dpSenderName, setDpSenderName] = useState('');
  const [dpReceiptUrl, setDpReceiptUrl] = useState('');
  const [dpReceiptName, setDpReceiptName] = useState('');
  const [processingImg, setProcessingImg] = useState(false);
  const dpInputRef = useRef<HTMLInputElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedPortal, setCopiedPortal] = useState(false);

  const [successResult, setSuccessResult] = useState<{
    booking: Booking;
    invoice: BillingDoc;
    portalUrl: string;
    total: number;
    savedToDatabase: boolean;
    hasDpReceipt: boolean;
  } | null>(null);

  useEffect(() => {
    fetchPublicStudioCatalog(ws)
      .then((res) => {
        setStudio(res.studioSettings);
        setPackages(res.packages);
        setBookedSlots(res.bookedSlots);
        setBlockedDates(res.blockedDates);
        setMaxBookingsPerDay(res.maxBookingsPerDay);
        const mainPkgs = res.packages.filter((p) => p.type === 'Paket Utama');
        const pre = preselectedPackageId
          ? res.packages.find((p) => p.id === preselectedPackageId)
          : mainPkgs[0];
        if (pre) {
          setMainPackageId(pre.id);
          if (pre.category !== 'Semua') setCategory(pre.category);
        } else {
          setMainPackageId('custom');
        }
      })
      .finally(() => setLoading(false));
  }, [ws, preselectedPackageId]);

  const mainPackages = useMemo(
    () => packages.filter((p) => p.type === 'Paket Utama'),
    [packages]
  );
  const addonPackages = useMemo(
    () => packages.filter((p) => p.type === 'Add-On'),
    [packages]
  );

  const selectedMainPkg = packages.find((p) => p.id === mainPackageId) || null;
  const isLockedSinglePackage = Boolean(
    preselectedPackageId && selectedMainPkg && selectedMainPkg.id === preselectedPackageId
  );
  const selectedAddons = isLockedSinglePackage
    ? []
    : addonPackages.filter((a) => selectedAddonIds.includes(a.id));

  const mainPrice = selectedMainPkg ? selectedMainPkg.price : customPkgPrice;
  const addonsTotal = selectedAddons.reduce((s, a) => s + a.price, 0);
  const grandTotal = mainPrice + addonsTotal;
  const minDp50 = Math.round(grandTotal * 0.5);

  useEffect(() => {
    if (minDp50 > 0 && dpAmount === 0) {
      setDpAmount(minDp50);
    }
  }, [minDp50]);

  const dateConflicts = useMemo(() => {
    if (!date) return [];
    return bookedSlots.filter((s) => s.date === date);
  }, [bookedSlots, date]);

  const selectedBlocked = useMemo(() => {
    if (!date) return null;
    return blockedDates.find((b) => b.date === date) || null;
  }, [blockedDates, date]);

  const isSelectedDateFull =
    Boolean(selectedBlocked) || dateConflicts.length >= maxBookingsPerDay;

  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay();

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleDpFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Ukuran foto resi maksimal 10 MB.');
      return;
    }
    try {
      setErrorMsg(null);
      setProcessingImg(true);
      const url = await compressReceiptImage(file);
      setDpReceiptUrl(url);
      setDpReceiptName(file.name);
    } catch {
      setErrorMsg('Gagal memproses gambar bukti transfer.');
    } finally {
      setProcessingImg(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!date) {
      setErrorMsg('Silakan pilih tanggal pemotretan.');
      return;
    }
    if (isSelectedDateFull) {
      setErrorMsg(
        `Tanggal ${formatDateID(date)} sudah penuh atau ditutup oleh studio. Silakan pilih tanggal lain yang tersedia (hijau/kuning).`
      );
      return;
    }
    if (!agreeTerms) {
      setErrorMsg('Mohon centang persetujuan Syarat & Ketentuan terlebih dahulu.');
      return;
    }
    if (payDpNow && !dpReceiptUrl) {
      setErrorMsg('Mohon upload bukti resi transfer DP atau nonaktifkan opsi bayar DP sekarang.');
      return;
    }

    try {
      setSubmitting(true);
      const pkgName = selectedMainPkg ? selectedMainPkg.name : customPkgName;
      const result = await submitPublicBookingOrder({
        workspaceId: ws,
        clientName,
        whatsapp,
        instagram,
        address,
        leadSource,
        referralPartner,
        category,
        date,
        startTime,
        endTime,
        location,
        mainPackageId: selectedMainPkg ? selectedMainPkg.id : '',
        mainPackageName: pkgName,
        mainPackagePrice: mainPrice,
        addonItems: selectedAddons.map((a) => ({ id: a.id, name: a.name, price: a.price })),
        notes,
        clientSignatureDataUrl: clientSignature || undefined,
        dpSubmission:
          payDpNow && dpReceiptUrl
            ? {
                amount: dpAmount || minDp50,
                method: dpMethod,
                senderName: dpSenderName || clientName,
                date: getTodayISO(),
                receiptDataUrl: dpReceiptUrl,
                receiptFileName: dpReceiptName,
              }
            : undefined,
      });

      const portalUrl = generateClientPortalUrl(
        result.booking,
        [result.invoice],
        result.studioSettings,
        ws
      );
      const { total } = calculateDocTotals(result.invoice);

      setSuccessResult({
        booking: result.booking,
        invoice: result.invoice,
        portalUrl,
        total,
        savedToDatabase: result.savedToDatabase,
        hasDpReceipt: Boolean(payDpNow && dpReceiptUrl),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat mengirim booking. Silakan coba lagi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const waNum = normalizePhoneWA(studio.whatsapp);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-[#1B365D] text-white flex items-center justify-center mx-auto animate-pulse">
            <Camera className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#1B365D]">Memuat Form Booking LEKAS RINDU...</p>
        </div>
      </div>
    );
  }

  if (successResult) {
    const waConfirmMsg =
      `Halo Admin *${studio.name}*,\n` +
      `Saya sudah mengisi Form Booking Online:\n\n` +
      `• *Nama:* ${successResult.booking.clientName}\n` +
      `• *No. Invoice:* ${successResult.invoice.docNumber}\n` +
      `• *Acara:* ${successResult.booking.category} (${formatDateID(
        successResult.booking.date
      )})\n` +
      `• *Paket:* ${successResult.booking.packageName}\n` +
      `• *Total Tagihan:* ${formatRupiah(successResult.total)}\n` +
      `${
        successResult.hasDpReceipt
          ? `• *Status DP:* Bukti resi transfer DP sudah di-upload di portal (segera diverifikasi admin)\n`
          : ''
      }` +
      `• *Link Portal Saya:* ${successResult.portalUrl}\n\n` +
      `Mohon konfirmasinya ya Kak. Terima kasih!`;

    return (
      <div className="min-h-screen bg-[#F8FAFC] py-10 px-4">
        <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden">
          <div className="p-6 sm:p-8 bg-[#1B365D] text-white text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-white flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold">
              Booking &amp; Invoice Berhasil Dibuat!
            </h1>
            <p className="text-xs text-slate-200">
              {successResult.savedToDatabase
                ? `Jadwal Anda resmi tercatat di sistem ${studio.name} dan Invoice otomatis telah diterbitkan.`
                : 'Ringkasan booking & invoice Anda siap dikirim ke WhatsApp admin.'}
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <p className="text-[#64748B] font-bold uppercase text-[10px]">Nomor Invoice</p>
                <p className="text-lg font-extrabold text-[#1B365D] mt-1 tabular-nums">
                  {successResult.invoice.docNumber}
                </p>
                <p className="text-[#475569] mt-0.5">{successResult.booking.clientName}</p>
              </div>
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <p className="text-[#64748B] font-bold uppercase text-[10px]">Total Tagihan</p>
                <p className="text-lg font-extrabold text-[#1E293B] mt-1 tabular-nums">
                  {formatRupiah(successResult.total)}
                </p>
                <p className="text-[#475569] mt-0.5">
                  {formatDateID(successResult.booking.date)} ({successResult.booking.startTime}–
                  {successResult.booking.endTime})
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#1B365D]/5 border border-[#1B365D]/20 space-y-2.5">
              <p className="text-xs font-extrabold text-[#1B365D]">
                Link Portal Pribadi Anda (Simpan Link Ini):
              </p>
              <p className="text-xs text-[#475569] leading-relaxed">
                Gunakan link ini kapan saja untuk mengecek status pembayaran DP, pelunasan, jadwal,
                progres editing, hingga download link foto Google Drive.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <a
                  href={successResult.portalUrl}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744]"
                >
                  <Link2 className="w-4 h-4" />
                  <span>Buka Portal Client Saya</span>
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(successResult.portalUrl);
                    setCopiedPortal(true);
                    setTimeout(() => setCopiedPortal(false), 2000);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-white border border-[#1B365D] text-[#1B365D] text-xs font-bold"
                >
                  {copiedPortal ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span>Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Salin Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {waNum && (
              <a
                href={`https://wa.me/${waNum}?text=${encodeURIComponent(waConfirmMsg)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Kabari Admin via WhatsApp Sekarang</span>
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6"><div className="flex justify-end"><ThemeToggle /></div>
        <div className="rounded-2xl bg-[#1B365D] text-white p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {!logoError ? (
                <img
                  src="/logo.png"
                  alt={studio.name}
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
                  Form Booking Resmi
                </p>
                <h1 className="text-2xl font-extrabold tracking-tight">{studio.name}</h1>
              </div>
            </div>
            {waNum && (
              <a
                href={`https://wa.me/${waNum}?text=${encodeURIComponent(
                  `Halo Admin ${studio.name}, saya ingin konsultasi sebelum mengisi form booking.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Konsultasi WA</span>
              </a>
            )}
          </div>
          <p className="text-xs text-slate-200 mt-4 leading-relaxed">
            Silakan lengkapi data pemotretan di bawah ini. Tanggal acara, rincian paket, dan Invoice
            resmi akan langsung tercatat di sistem studio kami.
          </p>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-extrabold text-[#1B365D]">1. Data Client / Pasangan</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Nama Lengkap / Pasangan *
                </label>
                <input
                  required
                  placeholder="Contoh: Nanda & Arif"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Nomor WhatsApp Aktif *
                </label>
                <input
                  required
                  placeholder="0812xxxxxxxx"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Username Instagram (Opsional)
                </label>
                <input
                  placeholder="@username"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Alamat Domisili
                </label>
                <input
                  placeholder="Kota / Alamat lengkap"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Mengetahui {studio.name} dari mana?
                </label>
                <select
                  value={leadSource}
                  onChange={(e) => setLeadSource(e.target.value as LeadSource)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm"
                >
                  {LEAD_SOURCES.map((ls) => (
                    <option key={ls} value={ls}>
                      {ls}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Nama WO (Jika ada)
                </label>
                <input
                  placeholder="Opsional — mempermudah koordinasi acara"
                  value={referralPartner}
                  onChange={(e) => setReferralPartner(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-extrabold text-[#1B365D] flex items-center gap-2">
              <CalendarDays className="w-4 h-4" />
              <span>2. Cek Kalender Ketersediaan, Waktu &amp; Lokasi</span>
            </h2>

            {/* Kalender Ketersediaan Publik */}
            <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 0) {
                      setCalYear((y) => y - 1);
                      setCalMonth(11);
                    } else {
                      setCalMonth((m) => m - 1);
                    }
                  }}
                  className="p-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-extrabold text-[#1B365D]">
                  {BULAN_INDONESIA[calMonth]} {calYear}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 11) {
                      setCalYear((y) => y + 1);
                      setCalMonth(0);
                    } else {
                      setCalMonth((m) => m + 1);
                    }
                  }}
                  className="p-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-7 text-center py-1.5 bg-white border-b border-[#E2E8F0] text-[10px] font-bold text-[#64748B]">
                {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 p-2 bg-white">
                {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                  <div key={`e-${i}`} className="h-9" />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(
                    day
                  ).padStart(2, '0')}`;
                  const isPast = iso < getTodayISO();
                  const count = bookedSlots.filter((b) => b.date === iso).length;
                  const isBlocked = blockedDates.some((b) => b.date === iso);
                  const isFull = isBlocked || count >= maxBookingsPerDay;
                  const isPartial = !isFull && count > 0;
                  const isSelected = date === iso;

                  let style = 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100';
                  if (isPast) {
                    style = 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed';
                  } else if (isFull) {
                    style = 'bg-rose-50 text-rose-500 border-rose-200 line-through cursor-not-allowed';
                  } else if (isPartial) {
                    style = 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100';
                  }
                  if (isSelected) {
                    style = 'bg-[#1B365D] text-white border-[#1B365D] ring-2 ring-[#1B365D]/30';
                  }

                  return (
                    <button
                      type="button"
                      key={iso}
                      disabled={isPast || isFull}
                      onClick={() => setDate(iso)}
                      className={`h-9 rounded-lg border text-xs font-bold tabular-nums transition-all ${style}`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
              <div className="px-3 py-2 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap gap-3 text-[10px] font-semibold text-[#475569]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" /> Tersedia
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> Terisi Sebagian (Cek Jam)
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-400" /> Penuh / Tutup
                </span>
              </div>
            </div>

            {selectedBlocked && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-800 text-xs">
                <Ban className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    Tanggal {formatDateID(date)} Ditutup ({selectedBlocked.reason || 'Full Booked'}).
                  </p>
                  <p>Silakan pilih tanggal lain yang berwarna hijau atau kuning pada kalender.</p>
                </div>
              </div>
            )}

            {!selectedBlocked && dateConflicts.length > 0 && (
              <div
                className={`p-3.5 rounded-xl border flex items-start gap-3 text-xs ${
                  isSelectedDateFull
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {isSelectedDateFull
                      ? `Slot tanggal ${formatDateID(date)} sudah penuh (maks ${maxBookingsPerDay} event/hari).`
                      : `Info Ketersediaan: Pada tanggal ${formatDateID(date)} sudah ada ${dateConflicts.length} jadwal:`}
                  </p>
                  <ul className="mt-1 list-disc list-inside">
                    {dateConflicts.map((c, idx) => (
                      <li key={idx}>
                        Sesi {c.category} ({c.startTime}–{c.endTime} WIB)
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Kategori Acara *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as EventCategory)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Tanggal Pemotretan *
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Jam Mulai</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Jam Selesai</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Lokasi / Nama Venue Acara *
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    placeholder="Contoh: Grand Mahakam, Samarinda"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-extrabold text-[#1B365D] flex items-center gap-2">
              <Package className="w-4 h-4" />
              <span>
                {isLockedSinglePackage
                  ? '3. Detail Paket Dokumentasi Anda'
                  : '3. Pilihan Paket Dokumentasi & Add-On'}
              </span>
            </h2>

            {isLockedSinglePackage && selectedMainPkg ? (
              <div className="p-5 rounded-xl border-2 border-[#1B365D] bg-[#1B365D]/5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1B365D] text-white text-[10px] font-bold uppercase">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Paket Sesuai Konsultasi</span>
                  </span>
                  <span className="text-xs font-bold text-[#475569]">
                    {selectedMainPkg.category} •{' '}
                    {selectedMainPkg.workHours > 0
                      ? `${selectedMainPkg.workHours} Jam Kerja`
                      : 'Full Event'}{' '}
                    • {selectedMainPkg.crewCount} Kru
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 pt-1">
                  <h3 className="text-lg font-extrabold text-[#1E293B]">
                    {selectedMainPkg.name}
                  </h3>
                  <p className="text-xl font-extrabold text-[#1B365D] tabular-nums">
                    {formatRupiah(selectedMainPkg.price)}
                  </p>
                </div>
                {selectedMainPkg.description && (
                  <p className="text-xs text-[#475569] leading-relaxed">
                    {selectedMainPkg.description}
                  </p>
                )}
                <div className="pt-2 border-t border-[#1B365D]/15 flex flex-wrap gap-3 text-[11px] font-semibold text-[#334155]">
                  {selectedMainPkg.editedPhotos && <span>• {selectedMainPkg.editedPhotos}</span>}
                  {selectedMainPkg.printDeliverables && (
                    <span>• {selectedMainPkg.printDeliverables}</span>
                  )}
                </div>
              </div>
            ) : (
              <>
                {mainPackages.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {mainPackages.map((pkg) => {
                      const active = mainPackageId === pkg.id;
                      return (
                        <button
                          type="button"
                          key={pkg.id}
                          onClick={() => {
                            setMainPackageId(pkg.id);
                            if (pkg.category !== 'Semua') setCategory(pkg.category);
                          }}
                          className={`text-left p-4 rounded-xl border transition-all ${
                            active
                              ? 'border-[#1B365D] bg-[#1B365D]/5 ring-2 ring-[#1B365D]/20'
                              : 'border-[#E2E8F0] hover:border-[#1B365D]/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase text-[#64748B]">
                              {pkg.category} •{' '}
                              {pkg.workHours > 0 ? `${pkg.workHours} Jam` : 'Full Event'}
                            </span>
                            {active && <CheckCircle2 className="w-4 h-4 text-[#1B365D]" />}
                          </div>
                          <p className="text-sm font-extrabold text-[#1E293B] mt-1">{pkg.name}</p>
                          <p className="text-base font-extrabold text-[#1B365D] mt-0.5 tabular-nums">
                            {formatRupiah(pkg.price)}
                          </p>
                          <p className="text-[11px] text-[#64748B] mt-1.5 leading-relaxed">
                            {pkg.description || pkg.editedPhotos}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div>
                      <label className="block text-xs font-bold text-[#334155] mb-1">
                        Nama Paket yang Dikonsultasikan *
                      </label>
                      <input
                        required
                        value={customPkgName}
                        onChange={(e) => setCustomPkgName(e.target.value)}
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#334155] mb-1">
                        Harga Paket Kesepakatan (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={customPkgPrice}
                        onChange={(e) => setCustomPkgPrice(Number(e.target.value) || 0)}
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                  </div>
                )}

                {addonPackages.length > 0 && (
                  <div className="pt-2 space-y-2">
                    <p className="text-xs font-bold text-[#334155]">
                      Layanan Tambahan / Add-On (Opsional):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {addonPackages.map((ad) => {
                        const checked = selectedAddonIds.includes(ad.id);
                        return (
                          <label
                            key={ad.id}
                            className={`flex items-center justify-between gap-2 p-3 rounded-xl border cursor-pointer text-xs ${
                              checked
                                ? 'border-[#1B365D] bg-[#1B365D]/5 font-bold'
                                : 'border-[#E2E8F0] bg-[#F8FAFC]'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleAddon(ad.id)}
                                className="rounded"
                              />
                              <span>{ad.name}</span>
                            </div>
                            <span className="text-[#1B365D] font-extrabold tabular-nums">
                              +{formatRupiah(ad.price)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">
                Catatan Khusus / Request Konsep / Rundown
              </label>
              <textarea
                rows={2}
                placeholder="Mis: Nuansa foto warm candid, atau catatan lokasi..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-extrabold text-[#1B365D] flex items-center gap-2">
              <CreditCard className="w-4 h-4" />
              <span>4. Ringkasan Tagihan, Tanda Tangan &amp; Konfirmasi</span>
            </h2>

            <div className="p-4 rounded-xl bg-[#1B365D] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-200">Total Estimasi Invoice</p>
                <p className="text-2xl font-extrabold tabular-nums">{formatRupiah(grandTotal)}</p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-[11px] text-slate-200">Minimal DP 50% untuk Kunci Tanggal</p>
                <p className="text-base font-extrabold text-emerald-300 tabular-nums">
                  {formatRupiah(minDp50)}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1">
              <p className="font-bold text-[#1B365D]">Rekening Resmi {studio.name}:</p>
              <p className="font-extrabold text-sm text-[#1E293B] tabular-nums">
                {studio.bankName} — {studio.bankAccountNumber}
              </p>
              <p className="text-[#475569]">a.n. {studio.bankAccountHolder}</p>
            </div>

            <label className="flex items-center gap-2.5 p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] cursor-pointer text-xs font-bold text-[#1B365D]">
              <input
                type="checkbox"
                checked={payDpNow}
                onChange={(e) => setPayDpNow(e.target.checked)}
                className="rounded"
              />
              <span>Saya sudah transfer DP sekarang &amp; ingin langsung upload bukti resi</span>
            </label>

            {payDpNow && (
              <div className="p-4 rounded-xl border border-[#CBD5E1] bg-white space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[#334155] mb-1">
                      Nominal DP (Rp)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={dpAmount}
                      onChange={(e) => setDpAmount(Number(e.target.value) || 0)}
                      className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#334155] mb-1">
                      Metode Transfer
                    </label>
                    <select
                      value={dpMethod}
                      onChange={(e) => setDpMethod(e.target.value)}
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
                      Atas Nama Pengirim
                    </label>
                    <input
                      placeholder="Nama rekening pengirim"
                      value={dpSenderName}
                      onChange={(e) => setDpSenderName(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1]">
                  <input
                    ref={dpInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleDpFileChange}
                    className="hidden"
                  />
                  {dpReceiptUrl ? (
                    <div className="flex items-center gap-3">
                      <img
                        src={dpReceiptUrl}
                        alt="Preview Resi"
                        className="w-12 h-12 rounded-lg object-cover border border-[#E2E8F0]"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#1B365D] truncate">{dpReceiptName}</p>
                        <button
                          type="button"
                          onClick={() => {
                            if (dpInputRef.current) dpInputRef.current.value = '';
                            setDpReceiptUrl('');
                            setDpReceiptName('');
                          }}
                          className="text-[11px] font-bold text-rose-600 hover:underline"
                        >
                          Hapus Foto Resi
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#64748B]">
                        Pilih foto / screenshot resi transfer DP
                      </span>
                      <button
                        type="button"
                        disabled={processingImg}
                        onClick={() => dpInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#1B365D] text-[#1B365D] text-xs font-bold"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{processingImg ? 'Memproses...' : 'Upload Resi'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1B365D] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                <span>Syarat &amp; Ketentuan Kerja Sama {studio.name}</span>
              </p>
              <p className="text-[11px] text-[#475569] whitespace-pre-line leading-relaxed max-h-36 overflow-y-auto">
                {studio.termsAndConditions}
              </p>
              <label className="flex items-center gap-2 pt-2 border-t border-[#E2E8F0] text-xs font-bold text-[#1E293B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="rounded"
                />
                <span>Saya telah membaca dan menyetujui Syarat &amp; Ketentuan di atas.</span>
              </label>
            </div>

            {/* Tanda Tangan Digital Client */}
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <SignaturePad value={clientSignature} onChange={setClientSignature} />
            </div>

            <button
              type="submit"
              disabled={submitting || processingImg || isSelectedDateFull}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#1B365D] hover:bg-[#132744] text-white text-sm font-bold shadow-sm disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Mengirim Booking & Membuat Invoice...'
                  : 'Kirim Form Booking & Terbitkan Invoice'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
