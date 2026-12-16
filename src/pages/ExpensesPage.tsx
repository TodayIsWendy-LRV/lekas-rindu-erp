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
  CreditCard,
  X,
} from 'lucide-react';
import type {
  Booking,
  Expense,
  ExpenseCategory,
  FreelanceFee,
  Freelancer,
  PaymentRecord,
} from '../types';
import {
  BULAN_INDONESIA,
  calculateFeeTotals,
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

function getLatestFeeReceipt(fee: FreelanceFee): string | null {
  if (fee.payments && fee.payments.length > 0) {
    const found = [...fee.payments].reverse().find((p) => Boolean(p.receiptDataUrl));
    if (found?.receiptDataUrl) return found.receiptDataUrl;
  }
  return fee.receiptDataUrl || null;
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

  // Modal Catat Fee Baru (dengan pilihan Belum Dibayar / Bayar DP Dulu / Langsung Lunas)
  const [feeModal, setFeeModal] = useState(false);
  const [feeSessionChoice, setFeeSessionChoice] = useState('Wedding');
  const [feeCustomSession, setFeeCustomSession] = useState('');
  const [autoAttachToBooking, setAutoAttachToBooking] = useState(true);
  const [initialPayMode, setInitialPayMode] = useState<'unpaid' | 'dp' | 'full'>('unpaid');
  const [initialDpAmount, setInitialDpAmount] = useState(0);
  const [initialPayMethod, setInitialPayMethod] = useState('Transfer Bank Jago');
  const [initialPayDate, setInitialPayDate] = useState(getTodayISO());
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

  // Modal Manajemen Pembayaran / DP Fee Kru
  const [payModalFeeId, setPayModalFeeId] = useState<string | null>(null);
  const [feePayForm, setFeePayForm] = useState({
    label: 'DP Fee Kru',
    amount: 0,
    date: getTodayISO(),
    method: 'Transfer Bank Jago',
    receiptDataUrl: '',
    receiptFileName: '',
  });
  const feePayReceiptRef = useRef<HTMLInputElement>(null);
  const existingPayReceiptRef = useRef<HTMLInputElement>(null);
  const [existingPayTargetId, setExistingPayTargetId] = useState<string | null>(null);

  const [uploadingFeeReceipt, setUploadingFeeReceipt] = useState(false);
  const [previewReceiptModal, setPreviewReceiptModal] = useState<{
    title: string;
    subtitle: string;
    url: string;
  } | null>(null);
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
    const baseRate = firstCrew?.standardRate || 1000000;
    setFeeSessionChoice(isStd ? initSession : 'Isi Manual');
    setFeeCustomSession(isStd ? '' : initSession);
    setAutoAttachToBooking(true);
    setInitialPayMode('unpaid');
    setInitialDpAmount(Math.round(baseRate * 0.5));
    setInitialPayMethod('Transfer Bank Jago');
    setInitialPayDate(getTodayISO());
    setFeeForm({
      freelancerId: firstCrew?.id || '',
      freelancerName: firstCrew?.name || '',
      role: firstCrew?.role || '',
      bookingId: firstBkg?.id || '',
      eventLabel: firstBkg ? `${initSession} ${firstBkg.clientName}` : '',
      sessionType: initSession,
      date: firstBkg?.date || getTodayISO(),
      amount: baseRate,
      status: 'Belum Dibayar',
      notes: '',
      receiptDataUrl: '',
      receiptFileName: '',
    });
    setFeeModal(true);
  };

  const openPayModal = (fee: FreelanceFee) => {
    const { paid, remaining } = calculateFeeTotals(fee);
    setPayModalFeeId(fee.id);
    setFeePayForm({
      label: paid === 0 ? 'DP Fee Kru' : 'Pelunasan Fee',
      amount: paid === 0 ? Math.round(fee.amount * 0.5) : remaining,
      date: getTodayISO(),
      method: 'Transfer Bank Jago',
      receiptDataUrl: '',
      receiptFileName: '',
    });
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
      }));
      if (initialPayMode === 'unpaid') {
        setInitialPayMode('full');
      }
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
      const existingPayments = targetFee.payments || [];
      const updatedPayments: PaymentRecord[] =
        existingPayments.length > 0
          ? existingPayments.map((p, idx) =>
              idx === existingPayments.length - 1
                ? { ...p, receiptDataUrl: url, receiptFileName: file.name }
                : p
            )
          : [
              {
                id: generateId('fpay'),
                label: 'Pelunasan Fee',
                amount: targetFee.amount,
                date: targetFee.paidDate || getTodayISO(),
                method: 'Transfer Bank Jago',
                receiptDataUrl: url,
                receiptFileName: file.name,
              },
            ];
      const nextFee: FreelanceFee = {
        ...targetFee,
        receiptDataUrl: url,
        receiptFileName: file.name,
        payments: updatedPayments,
      };
      const { remaining, paid } = calculateFeeTotals(nextFee);
      onSaveFee(
        {
          ...nextFee,
          status: remaining === 0 ? 'Sudah Transfer' : paid > 0 ? 'DP Masuk' : 'Belum Dibayar',
          paidDate: nextFee.paidDate || getTodayISO(),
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

  const payModalFee = freelanceFees.find((f) => f.id === payModalFeeId) || null;

  const handleSelectPayModalReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('Ukuran file maksimal 10 MB.');
      return;
    }
    try {
      setUploadingFeeReceipt(true);
      const url = await compressReceiptImage(file);
      setFeePayForm((prev) => ({
        ...prev,
        receiptDataUrl: url,
        receiptFileName: file.name,
      }));
    } catch {
      alert('Gagal memproses foto resi.');
    } finally {
      setUploadingFeeReceipt(false);
    }
  };

  const handleReplaceExistingPayReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !payModalFee || !existingPayTargetId) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('Ukuran file maksimal 10 MB.');
      return;
    }
    try {
      setUploadingFeeReceipt(true);
      const url = await compressReceiptImage(file);
      const updatedPayments = (payModalFee.payments || []).map((p) =>
        p.id === existingPayTargetId
          ? { ...p, receiptDataUrl: url, receiptFileName: file.name }
          : p
      );
      onSaveFee(
        {
          ...payModalFee,
          payments: updatedPayments,
          receiptDataUrl: url,
          receiptFileName: file.name,
        },
        false
      );
    } catch {
      alert('Gagal mengunggah bukti transfer.');
    } finally {
      setUploadingFeeReceipt(false);
      setExistingPayTargetId(null);
    }
  };

  const handleAddFeePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalFee || feePayForm.amount <= 0) return;

    const newPayment: PaymentRecord = {
      id: generateId('fpay'),
      label: feePayForm.label.trim() || 'Pembayaran Fee',
      amount: feePayForm.amount,
      date: feePayForm.date,
      method: feePayForm.method,
      receiptDataUrl: feePayForm.receiptDataUrl || undefined,
      receiptFileName: feePayForm.receiptFileName || undefined,
    };

    const currentPayments =
      payModalFee.payments && payModalFee.payments.length > 0
        ? payModalFee.payments
        : payModalFee.status === 'Sudah Transfer'
        ? [
            {
              id: generateId('fpay'),
              label: 'Pembayaran Sebelumnya',
              amount: payModalFee.amount,
              date: payModalFee.paidDate || payModalFee.date,
              method: 'Transfer Bank Jago',
              receiptDataUrl: payModalFee.receiptDataUrl,
              receiptFileName: payModalFee.receiptFileName,
            },
          ]
        : [];

    const updatedPayments = [...currentPayments, newPayment];
    const draftFee: FreelanceFee = {
      ...payModalFee,
      payments: updatedPayments,
      receiptDataUrl: feePayForm.receiptDataUrl || payModalFee.receiptDataUrl,
      receiptFileName: feePayForm.receiptFileName || payModalFee.receiptFileName,
    };
    const { paid, remaining } = calculateFeeTotals(draftFee);
    const nextStatus: FreelanceFee['status'] =
      remaining === 0 ? 'Sudah Transfer' : paid > 0 ? 'DP Masuk' : 'Belum Dibayar';

    onSaveFee(
      {
        ...draftFee,
        status: nextStatus,
        paidDate: feePayForm.date,
      },
      false
    );

    if (feePayReceiptRef.current) feePayReceiptRef.current.value = '';
    setFeePayForm({
      label: remaining > 0 ? 'Pelunasan Fee' : 'Pembayaran Tambahan',
      amount: remaining,
      date: getTodayISO(),
      method: 'Transfer Bank Jago',
      receiptDataUrl: '',
      receiptFileName: '',
    });
  };

  const handleRemoveFeePayment = (paymentId: string) => {
    if (!payModalFee) return;
    const updatedPayments = (payModalFee.payments || []).filter((p) => p.id !== paymentId);
    const draftFee: FreelanceFee = {
      ...payModalFee,
      payments: updatedPayments,
    };
    const { paid, remaining } = calculateFeeTotals(draftFee);
    const nextStatus: FreelanceFee['status'] =
      remaining === 0 && paid > 0
        ? 'Sudah Transfer'
        : paid > 0
        ? 'DP Masuk'
        : 'Belum Dibayar';

    onSaveFee(
      {
        ...draftFee,
        status: nextStatus,
        paidDate: paid > 0 ? updatedPayments[updatedPayments.length - 1]?.date : undefined,
      },
      false
    );
  };

  const handleQuickFullPayFee = (fee: FreelanceFee) => {
    const { paid, remaining } = calculateFeeTotals(fee);
    if (remaining <= 0) return;
    const currentPayments = fee.payments || [];
    const newPay: PaymentRecord = {
      id: generateId('fpay'),
      label: paid > 0 ? 'Pelunasan Fee' : 'Pelunasan Langsung',
      amount: remaining,
      date: getTodayISO(),
      method: 'Transfer Bank Jago',
    };
    onSaveFee(
      {
        ...fee,
        payments: [...currentPayments, newPay],
        status: 'Sudah Transfer',
        paidDate: getTodayISO(),
      },
      false
    );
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
    let unpaid = 0;
    let paid = 0;
    freelanceFees.forEach((f) => {
      const totals = calculateFeeTotals(f);
      unpaid += totals.remaining;
      paid += totals.paid;
    });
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
    const totalFee = Number(feeForm.amount) || 0;

    let payments: PaymentRecord[] = [];
    let status: FreelanceFee['status'] = 'Belum Dibayar';
    let paidDate: string | undefined;

    if (initialPayMode === 'dp' && initialDpAmount > 0) {
      const dpVal = Math.min(totalFee, initialDpAmount);
      payments = [
        {
          id: generateId('fpay'),
          label: 'DP Fee Kru',
          amount: dpVal,
          date: initialPayDate,
          method: initialPayMethod,
          receiptDataUrl: feeForm.receiptDataUrl || undefined,
          receiptFileName: feeForm.receiptFileName || undefined,
        },
      ];
      status = dpVal >= totalFee ? 'Sudah Transfer' : 'DP Masuk';
      paidDate = initialPayDate;
    } else if (initialPayMode === 'full' && totalFee > 0) {
      payments = [
        {
          id: generateId('fpay'),
          label: 'Pelunasan Langsung',
          amount: totalFee,
          date: initialPayDate,
          method: initialPayMethod,
          receiptDataUrl: feeForm.receiptDataUrl || undefined,
          receiptFileName: feeForm.receiptFileName || undefined,
        },
      ];
      status = 'Sudah Transfer';
      paidDate = initialPayDate;
    }

    const newFee: FreelanceFee = {
      id: generateId('fee'),
      ...feeForm,
      sessionType: resolvedSession,
      eventLabel: resolvedLabel,
      slipNumber: slipNum,
      status,
      paidDate,
      payments,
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
            Terhubung langsung ke Profit Bersih Studio, Pelunasan / DP Fee Kru, &amp; Portal Kru Terkunci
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
              <p className="text-xs font-bold text-[#64748B]">Sisa Fee Belum Dibayar</p>
              <p className="text-xl font-extrabold text-[#B91C1C] mt-1 tabular-nums">
                {formatRupiah(feeSummary.unpaid)}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-sm">
              <p className="text-xs font-bold text-[#64748B]">Total Fee Sudah Ditransfer (DP + Lunas)</p>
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
            <table className="w-full text-left border-collapse min-w-[940px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold uppercase text-[#64748B]">
                  <th className="py-3 px-4">Nama Kru</th>
                  <th className="py-3 px-4">Acara / Sesi &amp; Tanggal</th>
                  <th className="py-3 px-4 text-right">Rincian Fee</th>
                  <th className="py-3 px-4">Status &amp; Bukti</th>
                  <th className="py-3 px-4 text-right">Aksi &amp; Slip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {[...freelanceFees]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((fee) => {
                    const { total, paid, remaining } = calculateFeeTotals(fee);
                    const receiptUrl = getLatestFeeReceipt(fee);
                    return (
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
                        <td className="py-3 px-4 text-right tabular-nums">
                          <p className="font-bold text-[#1B365D]">{formatRupiah(total)}</p>
                          {paid > 0 && remaining > 0 && (
                            <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                              Masuk: {formatRupiah(paid)} • Sisa: {formatRupiah(remaining)}
                            </p>
                          )}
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
                            {receiptUrl ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewReceiptModal({
                                    title: `Bukti Transfer Fee — ${fee.freelancerName}`,
                                    subtitle: `${fee.eventLabel} • ${formatRupiah(paid || total)}`,
                                    url: receiptUrl,
                                  })
                                }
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
                              onClick={() => openPayModal(fee)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold hover:bg-amber-100"
                              title="Bayar DP atau Pelunasan Bertahap"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>Bayar / DP</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onPreviewSlip(fee)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-[#1B365D] text-[11px] font-bold hover:bg-slate-200"
                              title="Lihat / Cetak Slip Fee Freelance"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Slip Fee</span>
                            </button>
                            {remaining > 0 && (
                              <button
                                type="button"
                                onClick={() => handleQuickFullPayFee(fee)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700"
                                title="Lunasi Sisa Sekaligus"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Lunas</span>
                              </button>
                            )}
                            <button
                              onClick={() => onDeleteFee(fee.id)}
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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

      {/* Modal Catat Fee Freelance Event (dengan pilihan Belum Dibayar / DP Dulu / Langsung Lunas) */}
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
                      setInitialDpAmount(Math.round(fr.standardRate * 0.5));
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

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Total Fee (Rp)</label>
                <input
                  type="number"
                  required
                  value={feeForm.amount}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 0;
                    setFeeForm({ ...feeForm, amount: val });
                    setInitialDpAmount(Math.round(val * 0.5));
                  }}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm font-bold tabular-nums"
                />
              </div>

              {/* Skema Pembayaran Fee: Belum Dibayar / Bayar DP Dulu / Langsung Lunas */}
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <label className="block text-xs font-bold text-[#1B365D]">
                  Skema Pembayaran ke Kru
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setInitialPayMode('unpaid')}
                    className={`py-2 px-2 rounded-lg text-[11px] font-bold border transition-all ${
                      initialPayMode === 'unpaid'
                        ? 'bg-[#1B365D] text-white border-[#1B365D]'
                        : 'bg-white text-[#334155] border-[#E2E8F0]'
                    }`}
                  >
                    Belum Dibayar
                  </button>
                  <button
                    type="button"
                    onClick={() => setInitialPayMode('dp')}
                    className={`py-2 px-2 rounded-lg text-[11px] font-bold border transition-all ${
                      initialPayMode === 'dp'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white text-[#334155] border-[#E2E8F0]'
                    }`}
                  >
                    Bayar DP Dulu
                  </button>
                  <button
                    type="button"
                    onClick={() => setInitialPayMode('full')}
                    className={`py-2 px-2 rounded-lg text-[11px] font-bold border transition-all ${
                      initialPayMode === 'full'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-[#334155] border-[#E2E8F0]'
                    }`}
                  >
                    Langsung Lunas
                  </button>
                </div>

                {initialPayMode !== 'unpaid' && (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {initialPayMode === 'dp' && (
                        <div>
                          <label className="block text-[10px] font-bold text-[#64748B] mb-1">
                            Nominal DP (Rp)
                          </label>
                          <input
                            type="number"
                            required
                            min={1}
                            value={initialDpAmount}
                            onChange={(e) => setInitialDpAmount(Number(e.target.value) || 0)}
                            className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums"
                          />
                        </div>
                      )}
                      <div>
                        <label className="block text-[10px] font-bold text-[#64748B] mb-1">
                          Tanggal Transfer
                        </label>
                        <input
                          type="date"
                          value={initialPayDate}
                          onChange={(e) => setInitialPayDate(e.target.value)}
                          className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className={initialPayMode === 'full' ? 'sm:col-span-2' : ''}>
                        <label className="block text-[10px] font-bold text-[#64748B] mb-1">
                          Metode Transfer
                        </label>
                        <select
                          value={initialPayMethod}
                          onChange={(e) => setInitialPayMethod(e.target.value)}
                          className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="Transfer Bank Jago">Transfer Bank Jago</option>
                          <option value="Transfer Mandiri">Transfer Mandiri</option>
                          <option value="Transfer BRI">Transfer BRI</option>
                          <option value="Transfer BNI">Transfer BNI</option>
                          <option value="QRIS">QRIS</option>
                          <option value="Cash">Cash</option>
                        </select>
                      </div>
                    </div>

                    {initialPayMode === 'dp' && (
                      <p className="text-[11px] font-semibold text-[#B45309] tabular-nums">
                        Sisa yang akan dibayar nanti:{' '}
                        {formatRupiah(Math.max(0, (Number(feeForm.amount) || 0) - initialDpAmount))}
                      </p>
                    )}

                    <div className="p-2.5 rounded-xl bg-white border border-dashed border-[#CBD5E1]">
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
                            className="w-10 h-10 rounded-lg object-cover border border-[#E2E8F0]"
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
                          <span className="text-[11px] text-[#64748B]">
                            Upload bukti transfer (opsional)
                          </span>
                          <button
                            type="button"
                            disabled={uploadingFeeReceipt}
                            onClick={() => feeModalReceiptRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-bold text-[#1B365D]"
                          >
                            <Upload className="w-3 h-3" />
                            <span>{uploadingFeeReceipt ? 'Memproses...' : 'Pilih Bukti'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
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

      {/* Modal Manajemen Pembayaran & DP Fee Kru */}
      {payModalFee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-[#1B365D] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">
                  Pembayaran &amp; DP Fee — {payModalFee.freelancerName}
                </h3>
                <p className="text-xs text-slate-200">{payModalFee.eventLabel}</p>
              </div>
              <button onClick={() => setPayModalFeeId(null)} className="p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {(() => {
                const { total, paid, remaining } = calculateFeeTotals(payModalFee);
                return (
                  <div className="grid grid-cols-3 gap-2 text-center p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div>
                      <p className="text-[10px] font-bold text-[#64748B] uppercase">Total Fee</p>
                      <p className="text-xs font-extrabold text-[#1E293B] tabular-nums">
                        {formatRupiah(total)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-[#64748B] uppercase">Sudah Transfer</p>
                      <p className="text-xs font-extrabold text-emerald-700 tabular-nums">
                        {formatRupiah(paid)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-[#64748B] uppercase">Sisa Fee</p>
                      <p className="text-xs font-extrabold text-[#B91C1C] tabular-nums">
                        {formatRupiah(remaining)}
                      </p>
                    </div>
                  </div>
                );
              })()}

              <input
                ref={existingPayReceiptRef}
                type="file"
                accept="image/*"
                onChange={handleReplaceExistingPayReceipt}
                className="hidden"
              />

              <div className="space-y-2 max-h-52 overflow-y-auto">
                <p className="text-xs font-bold text-[#334155]">Riwayat Transfer Fee ke Kru</p>
                {(!payModalFee.payments || payModalFee.payments.length === 0) ? (
                  <p className="text-xs text-[#64748B]">
                    {payModalFee.status === 'Sudah Transfer'
                      ? 'Fee sudah ditandai lunas sebelumnya.'
                      : 'Belum ada pembayaran DP / pelunasan tercatat.'}
                  </p>
                ) : (
                  payModalFee.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-[#E2E8F0] text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#1E293B]">{p.label}</p>
                        <p className="text-[#64748B]">
                          {formatDateID(p.date)} • {p.method}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <span className="font-bold text-emerald-700 tabular-nums">
                          {formatRupiah(p.amount)}
                        </span>
                        {p.receiptDataUrl ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewReceiptModal({
                                  title: `Bukti ${p.label} — ${payModalFee.freelancerName}`,
                                  subtitle: `${formatDateID(p.date)} • ${p.method} • ${formatRupiah(p.amount)}`,
                                  url: p.receiptDataUrl!,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1B365D]/10 text-[#1B365D] font-bold"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Lihat</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setExistingPayTargetId(p.id);
                                existingPayReceiptRef.current?.click();
                              }}
                              className="px-2 py-1 rounded-lg border border-[#E2E8F0] text-[#475569] font-semibold"
                            >
                              Ganti
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setExistingPayTargetId(p.id);
                              existingPayReceiptRef.current?.click();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-dashed border-[#1B365D] text-[#1B365D] font-bold"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>+ Resi</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveFeePayment(p.id)}
                          className="text-rose-600 hover:text-rose-800 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddFeePayment} className="space-y-3 pt-3 border-t border-[#E2E8F0]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#1B365D]">Catat Pembayaran Baru</p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const { remaining } = calculateFeeTotals(payModalFee);
                        setFeePayForm((prev) => ({
                          ...prev,
                          label: 'DP Fee Kru',
                          amount: Math.round((remaining || payModalFee.amount) * 0.5),
                        }));
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold"
                    >
                      Set DP 50%
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const { remaining } = calculateFeeTotals(payModalFee);
                        setFeePayForm((prev) => ({
                          ...prev,
                          label: 'Pelunasan Fee',
                          amount: remaining,
                        }));
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold"
                    >
                      Pelunasan Sisa
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    required
                    placeholder="Keterangan (mis: DP / Pelunasan)"
                    value={feePayForm.label}
                    onChange={(e) => setFeePayForm({ ...feePayForm, label: e.target.value })}
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                  <input
                    required
                    type="number"
                    min={1}
                    placeholder="Nominal (Rp)"
                    value={feePayForm.amount}
                    onChange={(e) =>
                      setFeePayForm({ ...feePayForm, amount: Number(e.target.value) || 0 })
                    }
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-bold tabular-nums"
                  />
                  <input
                    required
                    type="date"
                    value={feePayForm.date}
                    onChange={(e) => setFeePayForm({ ...feePayForm, date: e.target.value })}
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                  <select
                    value={feePayForm.method}
                    onChange={(e) => setFeePayForm({ ...feePayForm, method: e.target.value })}
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  >
                    <option value="Transfer Bank Jago">Transfer Bank Jago</option>
                    <option value="Transfer Mandiri">Transfer Mandiri</option>
                    <option value="Transfer BRI">Transfer BRI</option>
                    <option value="Transfer BNI">Transfer BNI</option>
                    <option value="QRIS">QRIS</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>

                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1]">
                  <input
                    ref={feePayReceiptRef}
                    type="file"
                    accept="image/*"
                    onChange={handleSelectPayModalReceipt}
                    className="hidden"
                  />
                  {feePayForm.receiptDataUrl ? (
                    <div className="flex items-center gap-3">
                      <img
                        src={feePayForm.receiptDataUrl}
                        alt="Preview Resi"
                        className="w-11 h-11 rounded-lg object-cover border border-[#E2E8F0]"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#1B365D] truncate">
                          {feePayForm.receiptFileName || 'Bukti Transfer Terpilih'}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            if (feePayReceiptRef.current) feePayReceiptRef.current.value = '';
                            setFeePayForm({ ...feePayForm, receiptDataUrl: '', receiptFileName: '' });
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
                        Lampirkan bukti resi transfer (opsional)
                      </span>
                      <button
                        type="button"
                        disabled={uploadingFeeReceipt}
                        onClick={() => feePayReceiptRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-bold text-[#1B365D]"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingFeeReceipt ? 'Memproses...' : 'Pilih Foto Resi'}</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={uploadingFeeReceipt}
                  className="w-full py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744] disabled:opacity-50"
                >
                  + Simpan Pembayaran Fee Kru
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {previewReceiptModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">{previewReceiptModal.title}</h3>
                <p className="text-xs text-slate-200">{previewReceiptModal.subtitle}</p>
              </div>
              <button onClick={() => setPreviewReceiptModal(null)} className="p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 bg-[#F8FAFC] flex justify-center">
              <img
                src={previewReceiptModal.url}
                alt="Bukti Transfer Fee"
                className="max-h-[65vh] object-contain rounded-xl border border-[#E2E8F0] bg-white"
              />
            </div>
            <div className="px-5 py-3.5 border-t border-[#E2E8F0] flex justify-end gap-2 bg-white">
              <a
                href={previewReceiptModal.url}
                download="Bukti-Transfer-Fee.jpg"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Download Bukti</span>
              </a>
              <button
                onClick={() => setPreviewReceiptModal(null)}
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
