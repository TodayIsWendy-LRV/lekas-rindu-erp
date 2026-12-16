import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  CheckCircle2,
  Trash2,
  Edit2,
  UserPlus,
  Receipt,
  Link2,
  Check,
  Upload,
  Eye,
  Download,
  FileText,
  Users,
  Lock,
  ShieldAlert,
  Shuffle,
  MessageCircle,
  X,
} from 'lucide-react';
import type {
  Booking,
  Expense,
  ExpenseCategory,
  FreelanceFee,
  Freelancer,
} from '../types';
import {
  BULAN_INDONESIA,
  formatDateID,
  formatRupiah,
  generateId,
  getStatusBadgeClass,
  getTodayISO,
  normalizePhoneWA,
} from '../utils/formatters';

interface ExpensesPageProps {
  freelancers: Freelancer[];
  freelanceFees: FreelanceFee[];
  expenses: Expense[];
  bookings: Booking[];
  workspaceId?: string;
  onSaveFreelancer: (f: Freelancer, isNew: boolean) => void;
  onDeleteFreelancer: (id: string) => void;
  onSaveFee: (fee: FreelanceFee, isNew: boolean) => void;
  onDeleteFee: (id: string) => void;
  onSaveExpense: (exp: Expense, isNew: boolean) => void;
  onDeleteExpense: (id: string) => void;
  onPreviewSlip: (fee: FreelanceFee) => void;
  onAttachCrewToBooking?: (bookingId: string, freelancerId: string) => void;
  quickTrigger?: 'expense' | 'fee' | null;
  onConsumeTrigger?: () => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Sewa Lensa/Kamera',
  'Cetak Album & Frame',
  'Transportasi & Akomodasi Crew',
  'Konsumsi',
  'Langganan Software/Cloud',
  'Marketing',
  'Operasional Studio',
];

const ROLES: Freelancer['role'][] = [
  'Second Photographer',
  'Videographer',
  'Editor',
  'Asisten Lighting',
  'Drone Pilot',
];

const SESSION_OPTIONS = [
  'Wedding',
  'Akad',
  'Resepsi',
  'Prewedding',
  'Engagement',
  'Wisuda',
  'Commercial',
  'Family',
  'Isi Manual',
];

function generateRandomPin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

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

export const ExpensesPage: React.FC<ExpensesPageProps> = ({
  freelancers,
  freelanceFees,
  expenses,
  bookings,
  workspaceId,
  onSaveFreelancer,
  onDeleteFreelancer,
  onSaveFee,
  onDeleteFee,
  onSaveExpense,
  onDeleteExpense,
  onPreviewSlip,
  onAttachCrewToBooking,
  quickTrigger,
  onConsumeTrigger,
}) => {
  const [subTab, setSubTab] = useState<'fees' | 'expenses'>('fees');
  const [monthFilter, setMonthFilter] = useState<string>('Semua');
  const [catFilter, setCatFilter] = useState<string>('Semua');
  const [copiedCrewId, setCopiedCrewId] = useState<string | null>(null);

  const [crewModal, setCrewModal] = useState(false);
  const [editingCrew, setEditingCrew] = useState<Freelancer | null>(null);
  const [crewForm, setCrewForm] = useState<Omit<Freelancer, 'id'>>({
    name: '',
    role: 'Second Photographer',
    whatsapp: '',
    email: '',
    accountInfo: '',
    standardRate: 1000000,
    portalPin: '',
    requireGoogleAuth: false,
  });

  const [feeModal, setFeeModal] = useState(false);
  const [feeSessionChoice, setFeeSessionChoice] = useState('Wedding');
  const [feeCustomSession, setFeeCustomSession] = useState('');
  const [autoAttachToBooking, setAutoAttachToBooking] = useState(true);
  const [feeForm, setFeeForm] = useState<Omit<FreelanceFee, 'id'>>({
    freelancerId: '',
    freelancerName: '',
    role: '',
    bookingId: '',
    eventLabel: '',
    sessionType: 'Wedding',
    date: getTodayISO(),
    amount: 0,
    status: 'Belum Dibayar',
    notes: '',
    receiptDataUrl: '',
    receiptFileName: '',
  });

  const [uploadingFeeReceipt, setUploadingFeeReceipt] = useState(false);
  const [previewFeeReceipt, setPreviewFeeReceipt] = useState<FreelanceFee | null>(null);
  const feeModalReceiptRef = useRef<HTMLInputElement>(null);
  const rowReceiptInputRef = useRef<HTMLInputElement>(null);
  const [rowReceiptTargetId, setRowReceiptTargetId] = useState<string | null>(null);

  const [expModal, setExpModal] = useState(false);
  const [editingExp, setEditingExp] = useState<Expense | null>(null);
  const [expForm, setExpForm] = useState<Omit<Expense, 'id'>>({
    title: '',
    category: 'Operasional Studio',
    date: getTodayISO(),
    amount: 0,
    bookingId: '',
    notes: '',
  });

  React.useEffect(() => {
    if (quickTrigger === 'expense') {
      setSubTab('expenses');
      openNewExpense();
      onConsumeTrigger?.();
    } else if (quickTrigger === 'fee') {
      setSubTab('fees');
      openNewFee();
      onConsumeTrigger?.();
    }
  }, [quickTrigger]);

  const openNewCrew = (f?: Freelancer) => {
    if (f) {
      setEditingCrew(f);
      setCrewForm({
        name: f.name,
        role: f.role,
        whatsapp: f.whatsapp,
        email: f.email || '',
        accountInfo: f.accountInfo,
        standardRate: f.standardRate,
        portalPin: f.portalPin || '',
        requireGoogleAuth: Boolean(f.requireGoogleAuth),
      });
    } else {
      setEditingCrew(null);
      setCrewForm({
        name: '',
        role: 'Second Photographer',
        whatsapp: '',
        email: '',
        accountInfo: '',
        standardRate: 1000000,
        portalPin: generateRandomPin(),
        requireGoogleAuth: false,
      });
    }
    setCrewModal(true);
  };

  const openNewFee = () => {
    const firstCrew = freelancers[0];
    const firstBkg = bookings[0];
    const initSession = firstBkg?.category || 'Wedding';
    const isStd = SESSION_OPTIONS.includes(initSession) && initSession !== 'Isi Manual';
    setFeeSessionChoice(isStd ? initSession : 'Isi Manual');
    setFeeCustomSession(isStd ? '' : initSession);
    setAutoAttachToBooking(true);
    setFeeForm({
      freelancerId: firstCrew?.id || '',
      freelancerName: firstCrew?.name || '',
      role: firstCrew?.role || '',
      bookingId: firstBkg?.id || '',
      eventLabel: firstBkg ? `${initSession} ${firstBkg.clientName}` : '',
      sessionType: initSession,
      date: firstBkg?.date || getTodayISO(),
      amount: firstCrew?.standardRate || 1000000,
      status: 'Belum Dibayar',
      notes: '',
      receiptDataUrl: '',
      receiptFileName: '',
    });
    setFeeModal(true);
  };

  const openNewExpense = (exp?: Expense) => {
    if (exp) {
      setEditingExp(exp);
      setExpForm({
        title: exp.title,
        category: exp.category,
        date: exp.date,
        amount: exp.amount,
        bookingId: exp.bookingId || '',
        notes: exp.notes,
      });
    } else {
      setEditingExp(null);
      setExpForm({
        title: '',
        category: 'Operasional Studio',
        date: getTodayISO(),
        amount: 0,
        bookingId: '',
        notes: '',
      });
    }
    setExpModal(true);
  };

  const getCrewPortalUrl = (crewId: string) => {
    const wsPart =
      workspaceId && workspaceId !== 'lekas-rindu-main'
        ? `&ws=${encodeURIComponent(workspaceId)}`
        : '';
    return `${window.location.origin}/?crew=${encodeURIComponent(crewId)}${wsPart}`;
  };

  const handleCopyCrewPortal = async (crewId: string) => {
    await navigator.clipboard.writeText(getCrewPortalUrl(crewId));
    setCopiedCrewId(crewId);
    setTimeout(() => setCopiedCrewId(null), 2000);
  };

  const getCrewWhatsAppAccessUrl = (fr: Freelancer) => {
    const num = normalizePhoneWA(fr.whatsapp);
    const url = getCrewPortalUrl(fr.id);
    const rules: string[] = [];
    if (fr.requireGoogleAuth && fr.email) {
      rules.push(`• *Login Akun Google:* ${fr.email}`);
    }
    if (fr.portalPin) {
      rules.push(`• *PIN Akses Pribadi:* ${fr.portalPin}`);
    }
    const text =
      `Halo *${fr.name}*,\n` +
      `Berikut adalah link *Portal Jadwal & Slip Fee* pribadi kamu dari *LEKAS RINDU*:\n${url}\n\n` +
      `${
        rules.length > 0
          ? `*Info Akses Keamanan (Jangan dibagikan ke orang lain):*\n${rules.join('\n')}\n\n`
          : ''
      }` +
      `Silakan simpan link ini untuk cek jadwal liputan, rundown, gear, dan bukti transfer fee.`;
    return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
  };

  const selectedBookingForFee = useMemo(
    () => bookings.find((b) => b.id === feeForm.bookingId) || null,
    [bookings, feeForm.bookingId]
  );

  const crewOnSelectedEvent = useMemo(() => {
    if (!feeForm.bookingId) return [];
    const items: { id: string; name: string; role: string; info: string }[] = [];
    const bkg = selectedBookingForFee;
    const feesOnEvent = freelanceFees.filter((f) => f.bookingId === feeForm.bookingId);

    feesOnEvent.forEach((f) => {
      items.push({
        id: f.id,
        name: f.freelancerName,
        role: f.sessionType ? `${f.role} • ${f.sessionType}` : f.role,
        info: `${formatRupiah(f.amount)} (${f.status})`,
      });
    });

    (bkg?.crewIds || []).forEach((cid) => {
      const alreadyInFees = feesOnEvent.some((f) => f.freelancerId === cid);
      if (!alreadyInFees) {
        const fr = freelancers.find((x) => x.id === cid);
        if (fr) {
          items.push({
            id: `assigned-${cid}`,
            name: fr.name,
            role: fr.role,
            info: 'Terjadwal di Booking (belum input fee)',
          });
        }
      }
    });

    return items;
  }, [feeForm.bookingId, selectedBookingForFee, freelanceFees, freelancers]);

  const handleFeeModalReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('Ukuran file maksimal 10 MB.');
      return;
    }
    try {
      setUploadingFeeReceipt(true);
      const url = await compressReceiptImage(file);
      setFeeForm((prev) => ({
        ...prev,
        receiptDataUrl: url,
        receiptFileName: file.name,
        status: 'Sudah Transfer',
        paidDate: prev.paidDate || getTodayISO(),
      }));
    } catch {
      alert('Gagal memproses foto bukti transfer.');
    } finally {
      setUploadingFeeReceipt(false);
    }
  };

  const handleRowReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !rowReceiptTargetId) return;
    const targetFee = freelanceFees.find((f) => f.id === rowReceiptTargetId);
    if (!targetFee) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('Ukuran file maksimal 10 MB.');
      return;
    }
    try {
      setUploadingFeeReceipt(true);
      const url = await compressReceiptImage(file);
      onSaveFee(
        {
          ...targetFee,
          receiptDataUrl: url,
          receiptFileName: file.name,
          status: 'Sudah Transfer',
          paidDate: targetFee.paidDate || getTodayISO(),
        },
        false
      );
    } catch {
      alert('Gagal mengunggah bukti pembayaran.');
    } finally {
      setUploadingFeeReceipt(false);
      setRowReceiptTargetId(null);
    }
  };

  const filteredExpenses = useMemo(() => {
    return expenses
      .filter((e) => {
        const matchMonth =
          monthFilter === 'Semua' || e.date.slice(5, 7) === monthFilter;
        const matchCat = catFilter === 'Semua' || e.category === catFilter;
        return matchMonth && matchCat;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses, monthFilter, catFilter]);

  const feeSummary = useMemo(() => {
    const unpaid = freelanceFees
      .filter((f) => f.status === 'Belum Dibayar')
      .reduce((s, f) => s + f.amount, 0);
    const paid = freelanceFees
      .filter((f) => f.status === 'Sudah Transfer')
      .reduce((s, f) => s + f.amount, 0);
    return { unpaid, paid };
  }, [freelanceFees]);

  const handleFeeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedSession =
      feeSessionChoice === 'Isi Manual' ? feeCustomSession.trim() || 'Acara Khusus' : feeSessionChoice;
    const resolvedLabel = selectedBookingForFee
      ? `${resolvedSession} — ${selectedBookingForFee.clientName}`
      : feeForm.eventLabel.trim() || resolvedSession;

    const slipNum = `FEE-${String(freelanceFees.length + 1).padStart(3, '0')}`;
    const newFee: FreelanceFee = {
      id: generateId('fee'),
      ...feeForm,
      sessionType: resolvedSession,
      eventLabel: resolvedLabel,
      slipNumber: slipNum,
    };
    onSaveFee(newFee, true);
    if (autoAttachToBooking && feeForm.bookingId && feeForm.freelancerId && onAttachCrewToBooking) {
      onAttachCrewToBooking(feeForm.bookingId, feeForm.freelancerId);
    }
    setFeeModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1B365D]">
            Pengeluaran &amp; Fee Freelance
          </h2>
          <p className="text-xs text-[#64748B]">
            Terhubung langsung ke Profit Bersih Studio, Slip Invoice Freelance, &amp; Portal Kru Terkunci
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white border border-[#E2E8F0] p-1">
          <button
            onClick={() => setSubTab('fees')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              subTab === 'fees' ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
            }`}
          >
            Fee Kru Freelance
          </button>
          <button
            onClick={() => setSubTab('expenses')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              subTab === 'expenses' ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
            }`}
          >
            Pengeluaran Operasional
          </button>
        </div>
      </div>

      {subTab === 'fees' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-sm">
              <p className="text-xs font-bold text-[#64748B]">Fee Kru Belum Dibayar</p>
              <p className="text-xl font-extrabold text-[#B91C1C] mt-1 tabular-nums">
                {formatRupiah(feeSummary.unpaid)}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-sm">
              <p className="text-xs font-bold text-[#64748B]">Fee Kru Sudah Transfer</p>
              <p className="text-xl font-extrabold text-emerald-700 mt-1 tabular-nums">
                {formatRupiah(feeSummary.paid)}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => openNewCrew()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#1B365D] text-[#1B365D] text-xs font-bold hover:bg-[#1B365D]/5"
              >
                <UserPlus className="w-4 h-4" />
                <span>Tambah Kru</span>
              </button>
              <button
                onClick={openNewFee}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744]"
              >
                <Plus className="w-4 h-4" />
                <span>Tugaskan Fee Event</span>
              </button>
            </div>
          </div>

          <input
            ref={rowReceiptInputRef}
            type="file"
            accept="image/*"
            onChange={handleRowReceiptChange}
            className="hidden"
          />

          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-x-auto">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0]">
              <h3 className="text-sm font-bold text-[#1E293B]">
                Daftar Penugasan &amp; Pelunasan Fee Freelance
              </h3>
            </div>
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold uppercase text-[#64748B]">
                  <th className="py-3 px-4">Nama Kru</th>
                  <th className="py-3 px-4">Acara / Sesi &amp; Tanggal</th>
                  <th className="py-3 px-4 text-right">Nominal Fee</th>
                  <th className="py-3 px-4">Status &amp; Bukti</th>
                  <th className="py-3 px-4 text-right">Aksi &amp; Slip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {[...freelanceFees]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((fee) => (
                    <tr key={fee.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#1E293B]">{fee.freelancerName}</p>
                        <p className="text-xs text-[#64748B]">{fee.role}</p>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-medium text-[#334155]">{fee.eventLabel}</p>
                          {fee.sessionType && (
                            <span className="px-2 py-0.5 rounded-md bg-[#1B365D]/10 text-[#1B365D] text-[10px] font-bold">
                              {fee.sessionType}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#64748B] mt-0.5">{formatDateID(fee.date)}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-[#1B365D] tabular-nums">
                        {formatRupiah(fee.amount)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${getStatusBadgeClass(
                              fee.status
                            )}`}
                          >
                            {fee.status}
                          </span>
                          {fee.receiptDataUrl ? (
                            <button
                              type="button"
                              onClick={() => setPreviewFeeReceipt(fee)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#1B365D]/10 text-[#1B365D] text-[11px] font-bold hover:bg-[#1B365D]/20"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Resi</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={uploadingFeeReceipt}
                              onClick={() => {
                                setRowReceiptTargetId(fee.id);
                                rowReceiptInputRef.current?.click();
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-dashed border-[#1B365D] text-[#1B365D] text-[11px] font-bold hover:bg-[#1B365D]/5"
                            >
                              <Upload className="w-3 h-3" />
                              <span>+ Bukti</span>
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onPreviewSlip(fee)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-[#1B365D] text-[11px] font-bold hover:bg-slate-200"
                            title="Lihat / Cetak Invoice Simpel Freelance"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Slip Fee</span>
                          </button>
                          {fee.receiptDataUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setRowReceiptTargetId(fee.id);
                                rowReceiptInputRef.current?.click();
                              }}
                              className="px-2 py-1.5 rounded-lg border border-[#E2E8F0] text-[11px] font-semibold text-[#475569] hover:bg-slate-50"
                              title="Ganti Bukti Transfer"
                            >
                              Ganti Resi
                            </button>
                          )}
                          <button
                            onClick={() =>
                              onSaveFee(
                                {
                                  ...fee,
                                  status:
                                    fee.status === 'Belum Dibayar'
                                      ? 'Sudah Transfer'
                                      : 'Belum Dibayar',
                                  paidDate:
                                    fee.status === 'Belum Dibayar' ? getTodayISO() : undefined,
                                },
                                false
                              )
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${
                              fee.status === 'Belum Dibayar'
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'bg-slate-100 text-[#475569] hover:bg-slate-200'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              {fee.status === 'Belum Dibayar' ? 'Tandai Lunas' : 'Batalkan'}
                            </span>
                          </button>
                          <button
                            onClick={() => onDeleteFee(fee.id)}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
            <h3 className="text-sm font-bold text-[#1E293B] mb-3">
              Database Kru Freelance Studio ({freelancers.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {freelancers.map((fr) => {
                const hasGoogleLock = Boolean(fr.requireGoogleAuth && fr.email);
                const hasPinLock = Boolean(fr.portalPin);
                const isProtected = hasGoogleLock || hasPinLock;
                return (
                  <div
                    key={fr.id}
                    className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-bold text-sm text-[#1E293B]">{fr.name}</p>
                          <span className="text-[11px] font-semibold text-[#1B365D]">{fr.role}</span>
                        </div>
                        <div className="flex gap-1">
                          <button
                            onClick={() => openNewCrew(fr)}
                            className="p-1 text-[#64748B] hover:text-[#1B365D]"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteFreelancer(fr.id)}
                            className="p-1 text-rose-600 hover:text-rose-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[#475569] mt-2">{fr.accountInfo}</p>
                      <p className="text-xs text-[#64748B]">WA: {fr.whatsapp}</p>
                      {fr.email && <p className="text-xs text-[#1B365D]">Email: {fr.email}</p>}

                      <div className="mt-2">
                        {isProtected ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                            <Lock className="w-3 h-3" />
                            <span>
                              {hasGoogleLock && hasPinLock
                                ? `Google + PIN: ${fr.portalPin}`
                                : hasGoogleLock
                                ? 'Terkunci Akun Google'
                                : `PIN Portal: ${fr.portalPin}`}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                            <ShieldAlert className="w-3 h-3" />
                            <span>Belum Terkunci (Edit untuk pasang PIN/Email)</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                      <p className="text-xs font-extrabold text-[#1B365D] tabular-nums">
                        Tarif Standar: {formatRupiah(fr.standardRate)}
                      </p>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyCrewPortal(fr.id)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-white border border-[#1B365D]/30 text-[#1B365D] hover:bg-[#1B365D] hover:text-white text-[11px] font-bold transition-colors"
                        >
                          {copiedCrewId === fr.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                              <span>Disalin!</span>
                            </>
                          ) : (
                            <>
                              <Link2 className="w-3.5 h-3.5" />
                              <span>Salin Link Portal</span>
                            </>
                          )}
                        </button>
                        {fr.whatsapp && (
                          <a
                            href={getCrewWhatsAppAccessUrl(fr)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                            title="Kirim Link Portal & PIN ke WA Kru"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WA</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-semibold"
              >
                <option value="Semua">Semua Bulan</option>
                {BULAN_INDONESIA.map((b, i) => (
                  <option key={b} value={String(i + 1).padStart(2, '0')}>
                    {b}
                  </option>
                ))}
              </select>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-semibold"
              >
                <option value="Semua">Semua Kategori</option>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => openNewExpense()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744]"
            >
              <Receipt className="w-4 h-4" />
              <span>Catat Pengeluaran</span>
            </button>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[720px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold uppercase text-[#64748B]">
                  <th className="py-3.5 px-4">Tanggal</th>
                  <th className="py-3.5 px-4">Keterangan Pengeluaran</th>
                  <th className="py-3.5 px-4">Kategori</th>
                  <th className="py-3.5 px-4 text-right">Nominal</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs font-semibold text-[#475569]">
                      {formatDateID(exp.date)}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1E293B]">{exp.title}</p>
                      {exp.notes && <p className="text-xs text-[#64748B]">{exp.notes}</p>}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-md bg-slate-100 text-[#334155] text-[11px] font-semibold">
                        {exp.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-[#B91C1C] tabular-nums">
                      {formatRupiah(exp.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex gap-1.5">
                        <button
                          onClick={() => openNewExpense(exp)}
                          className="p-1.5 rounded-lg bg-slate-100 text-[#334155]"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onDeleteExpense(exp.id)}
                          className="p-1.5 rounded-lg bg-rose-50 text-rose-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {crewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">
                {editingCrew ? 'Edit Data & Keamanan Kru' : 'Tambah Kru Freelance'}
              </h3>
              <button onClick={() => setCrewModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (crewForm.requireGoogleAuth && !(crewForm.email || '').includes('@')) {
                  alert('Isi Email Google kru terlebih dahulu jika mengaktifkan Wajib Login Akun Google.');
                  return;
                }
                onSaveFreelancer(
                  { id: editingCrew ? editingCrew.id : generateId('fr'), ...crewForm },
                  !editingCrew
                );
                setCrewModal(false);
              }}
              className="p-5 overflow-y-auto space-y-3"
            >
              <input
                required
                placeholder="Nama Lengkap"
                value={crewForm.name}
                onChange={(e) => setCrewForm({ ...crewForm, name: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <select
                value={crewForm.role}
                onChange={(e) => setCrewForm({ ...crewForm, role: e.target.value as Freelancer['role'] })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              >
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              <input
                placeholder="No. WhatsApp"
                value={crewForm.whatsapp}
                onChange={(e) => setCrewForm({ ...crewForm, whatsapp: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <input
                type="email"
                placeholder="Email Google Kru (mis: yahya@gmail.com)"
                value={crewForm.email || ''}
                onChange={(e) => setCrewForm({ ...crewForm, email: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <input
                placeholder="No. Rekening / E-Wallet"
                value={crewForm.accountInfo}
                onChange={(e) => setCrewForm({ ...crewForm, accountInfo: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <div>
                <label className="block text-[11px] font-bold text-[#64748B] mb-1">
                  Tarif Standar (Rp)
                </label>
                <input
                  type="number"
                  placeholder="Tarif Standar (Rp)"
                  value={crewForm.standardRate}
                  onChange={(e) => setCrewForm({ ...crewForm, standardRate: Number(e.target.value) || 0 })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                />
              </div>

              {/* Keamanan Akses Portal Kru */}
              <div className="p-3.5 rounded-xl bg-[#1B365D]/5 border border-[#1B365D]/20 space-y-2.5">
                <p className="text-xs font-extrabold text-[#1B365D] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Kunci Keamanan Portal Khusus Kru</span>
                </p>

                <div>
                  <label className="block text-[11px] font-bold text-[#334155] mb-1">
                    PIN Akses Pribadi Kru (4–6 Digit)
                  </label>
                  <div className="flex gap-2">
                    <input
                      placeholder="Kosongkan jika tidak pakai PIN"
                      value={crewForm.portalPin || ''}
                      onChange={(e) => setCrewForm({ ...crewForm, portalPin: e.target.value })}
                      className="flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-bold tracking-widest tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setCrewForm({ ...crewForm, portalPin: generateRandomPin() })}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-[#1B365D] hover:bg-slate-50"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>Acak PIN</span>
                    </button>
                  </div>
                </div>

                <label className="flex items-start gap-2 text-xs font-semibold text-[#334155] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={Boolean(crewForm.requireGoogleAuth)}
                    onChange={(e) =>
                      setCrewForm({ ...crewForm, requireGoogleAuth: e.target.checked })
                    }
                    className="rounded mt-0.5"
                  />
                  <span>
                    Wajib verifikasi <strong>Akun Google</strong> (hanya email kru di atas yang bisa membuka portal)
                  </span>
                </label>
              </div>

              <button className="w-full py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold">
                Simpan Kru
              </button>
            </form>
          </div>
        </div>
      )}

      {feeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">Catat Fee Freelance Event</h3>
              <button onClick={() => setFeeModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleFeeSubmit} className="p-5 overflow-y-auto space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Pilih Kru *</label>
                <select
                  required
                  value={feeForm.freelancerId}
                  onChange={(e) => {
                    const fr = freelancers.find((f) => f.id === e.target.value);
                    if (fr) {
                      setFeeForm({
                        ...feeForm,
                        freelancerId: fr.id,
                        freelancerName: fr.name,
                        role: fr.role,
                        amount: fr.standardRate,
                      });
                    }
                  }}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                >
                  {freelancers.length === 0 && <option value="">-- Tambah Kru Dulu --</option>}
                  {freelancers.map((fr) => (
                    <option key={fr.id} value={fr.id}>
                      {fr.name} ({fr.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Pilih Jadwal Event</label>
                <select
                  value={feeForm.bookingId}
                  onChange={(e) => {
                    const b = bookings.find((bk) => bk.id === e.target.value);
                    if (b) {
                      const catStr = String(b.category);
                      const isStd = SESSION_OPTIONS.includes(catStr) && catStr !== 'Isi Manual';
                      setFeeSessionChoice(isStd ? catStr : 'Isi Manual');
                      setFeeCustomSession(isStd ? '' : catStr);
                      setFeeForm({
                        ...feeForm,
                        bookingId: b.id,
                        eventLabel: `${catStr} — ${b.clientName}`,
                        date: b.date,
                      });
                    } else {
                      setFeeForm({
                        ...feeForm,
                        bookingId: '',
                        eventLabel: '',
                      });
                    }
                  }}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                >
                  {bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.clientName} — {formatDateID(b.date)} ({b.category})
                    </option>
                  ))}
                  <option value="">-- Acara Manual / Non-Booking --</option>
                </select>
              </div>

              {feeForm.bookingId && (
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                  <p className="text-[11px] font-extrabold text-[#1B365D] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    <span>Kru Terdaftar di Acara Ini ({crewOnSelectedEvent.length}):</span>
                  </p>
                  {crewOnSelectedEvent.length === 0 ? (
                    <p className="text-[11px] text-[#64748B]">
                      Belum ada kru lain yang ditugaskan di acara ini.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {crewOnSelectedEvent.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between text-[11px] bg-white px-2.5 py-1.5 rounded-lg border border-[#E2E8F0]"
                        >
                          <span className="font-bold text-[#1E293B]">
                            {c.name} <span className="font-normal text-[#64748B]">({c.role})</span>
                          </span>
                          <span className="font-semibold text-[#1B365D] tabular-nums">{c.info}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#334155]">
                  Jenis Acara / Sesi Tugas
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SESSION_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt}
                      onClick={() => setFeeSessionChoice(opt)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                        feeSessionChoice === opt
                          ? 'bg-[#1B365D] text-white border-[#1B365D]'
                          : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {feeSessionChoice === 'Isi Manual' && (
                  <input
                    required
                    placeholder="Ketik nama sesi/acara manual (mis: Akad & Temu Manten)"
                    value={feeCustomSession}
                    onChange={(e) => setFeeCustomSession(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                )}
              </div>

              {!feeForm.bookingId && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Nama Client / Acara Manual"
                    value={feeForm.eventLabel}
                    onChange={(e) => setFeeForm({ ...feeForm, eventLabel: e.target.value })}
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                  <input
                    type="date"
                    required
                    value={feeForm.date}
                    onChange={(e) => setFeeForm({ ...feeForm, date: e.target.value })}
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Nominal Fee (Rp)</label>
                  <input
                    type="number"
                    required
                    value={feeForm.amount}
                    onChange={(e) => setFeeForm({ ...feeForm, amount: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Status Awal</label>
                  <select
                    value={feeForm.status}
                    onChange={(e) =>
                      setFeeForm({
                        ...feeForm,
                        status: e.target.value as FreelanceFee['status'],
                        paidDate: e.target.value === 'Sudah Transfer' ? getTodayISO() : undefined,
                      })
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  >
                    <option value="Belum Dibayar">Belum Dibayar</option>
                    <option value="Sudah Transfer">Sudah Transfer</option>
                  </select>
                </div>
              </div>

              {feeForm.bookingId && (
                <label className="flex items-center gap-2 text-xs font-semibold text-[#1B365D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoAttachToBooking}
                    onChange={(e) => setAutoAttachToBooking(e.target.checked)}
                    className="rounded"
                  />
                  <span>Otomatis tampilkan jadwal ini di Portal Jadwal Kru tersebut</span>
                </label>
              )}

              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1]">
                <input
                  ref={feeModalReceiptRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFeeModalReceiptChange}
                  className="hidden"
                />
                {feeForm.receiptDataUrl ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={feeForm.receiptDataUrl}
                      alt="Preview Resi"
                      className="w-11 h-11 rounded-lg object-cover border border-[#E2E8F0]"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-[#1B365D] truncate">
                        {feeForm.receiptFileName || 'Bukti Transfer Terpilih'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          if (feeModalReceiptRef.current) feeModalReceiptRef.current.value = '';
                          setFeeForm({ ...feeForm, receiptDataUrl: '', receiptFileName: '' });
                        }}
                        className="text-[11px] font-bold text-rose-600 hover:underline"
                      >
                        Hapus Foto
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#64748B]">
                      Upload bukti transfer fee (opsional)
                    </span>
                    <button
                      type="button"
                      disabled={uploadingFeeReceipt}
                      onClick={() => feeModalReceiptRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-bold text-[#1B365D]"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingFeeReceipt ? 'Memproses...' : 'Pilih Bukti'}</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={!feeForm.freelancerId || uploadingFeeReceipt}
                className="w-full py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744] disabled:opacity-50"
              >
                Simpan Fee Freelance
              </button>
            </form>
          </div>
        </div>
      )}

      {previewFeeReceipt && previewFeeReceipt.receiptDataUrl && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">
                  Bukti Transfer Fee — {previewFeeReceipt.freelancerName}
                </h3>
                <p className="text-xs text-slate-200">
                  {previewFeeReceipt.eventLabel} • {formatRupiah(previewFeeReceipt.amount)}
                </p>
              </div>
              <button onClick={() => setPreviewFeeReceipt(null)} className="p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 bg-[#F8FAFC] flex justify-center">
              <img
                src={previewFeeReceipt.receiptDataUrl}
                alt="Bukti Transfer Fee"
                className="max-h-[65vh] object-contain rounded-xl border border-[#E2E8F0] bg-white"
              />
            </div>
            <div className="px-5 py-3.5 border-t border-[#E2E8F0] flex justify-end gap-2 bg-white">
              <a
                href={previewFeeReceipt.receiptDataUrl}
                download={`Bukti-Fee-${previewFeeReceipt.freelancerName}.jpg`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Download Bukti</span>
              </a>
              <button
                onClick={() => setPreviewFeeReceipt(null)}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {expModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">{editingExp ? 'Edit Pengeluaran' : 'Catat Pengeluaran'}</h3>
              <button onClick={() => setExpModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveExpense(
                  { id: editingExp ? editingExp.id : generateId('exp'), ...expForm },
                  !editingExp
                );
                setExpModal(false);
              }}
              className="p-5 space-y-3"
            >
              <input
                required
                placeholder="Nama Pengeluaran (mis: Sewa Lensa 85mm)"
                value={expForm.title}
                onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <select
                value={expForm.category}
                onChange={(e) => setExpForm({ ...expForm, category: e.target.value as ExpenseCategory })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              >
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  value={expForm.date}
                  onChange={(e) => setExpForm({ ...expForm, date: e.target.value })}
                  className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  required
                  placeholder="Nominal (Rp)"
                  value={expForm.amount}
                  onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) || 0 })}
                  className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Catatan tambahan..."
                value={expForm.notes}
                onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm"
              />
              <button className="w-full py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold">
                Simpan Pengeluaran
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
