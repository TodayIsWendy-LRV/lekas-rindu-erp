import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Printer,
  ArrowRightCircle,
  CreditCard,
  MessageCircle,
  Edit2,
  Trash2,
  Upload,
  Eye,
  Download,
  Paperclip,
  CheckCircle2,
  RefreshCw,
  Bell,
  X,
} from 'lucide-react';
import type {
  BillingDoc,
  Booking,
  Client,
  ClientPaymentSubmission,
  DocStatus,
  EventCategory,
  LineItem,
  PackageItem,
  PaymentRecord,
  WhatsAppPayload,
} from '../types';
import {
  calculateDocTotals,
  formatDateID,
  formatRupiah,
  generateId,
  generateNextDocNumber,
  getStatusBadgeClass,
  getTodayISO,
} from '../utils/formatters';
import {
  fetchPendingPortalConfirmations,
  isSupabaseConfigured,
  removePortalConfirmation,
} from '../utils/supabaseSync';

interface BillingPageProps {
  docs: BillingDoc[];
  packages: PackageItem[];
  bookings: Booking[];
  clients: Client[];
  workspaceId?: string;
  onSaveDoc: (doc: BillingDoc, isNew: boolean) => void;
  onDeleteDoc: (id: string) => void;
  onConvertToInvoice: (quo: BillingDoc) => void;
  onPreviewPrint: (doc: BillingDoc) => void;
  onOpenWA: (payload: WhatsAppPayload) => void;
  triggerNewQuo?: boolean;
  onConsumeTrigger?: () => void;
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

export const BillingPage: React.FC<BillingPageProps> = ({
  docs,
  packages,
  bookings,
  clients,
  workspaceId,
  onSaveDoc,
  onDeleteDoc,
  onConvertToInvoice,
  onPreviewPrint,
  onOpenWA,
  triggerNewQuo,
  onConsumeTrigger,
}) => {
  const [tab, setTab] = useState<'Semua' | 'Quotation' | 'Invoice'>('Semua');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');

  const [docModalOpen, setDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<BillingDoc | null>(null);
  const [docForm, setDocForm] = useState<Omit<BillingDoc, 'id'>>({
    docNumber: '',
    type: 'Quotation',
    clientId: '',
    clientName: '',
    clientWhatsapp: '',
    bookingId: '',
    eventCategory: 'Wedding',
    eventDate: getTodayISO(),
    issueDate: getTodayISO(),
    dueDate: getTodayISO(),
    items: [{ id: generateId('it'), description: '', qty: 1, price: 0 }],
    discount: 0,
    status: 'Draft',
    payments: [],
    notes: '',
  });

  const [payModalDocId, setPayModalDocId] = useState<string | null>(null);
  const [payForm, setPayForm] = useState({
    label: 'DP 1 / Booking Fee',
    amount: 0,
    date: getTodayISO(),
    method: 'Transfer Bank Jago',
    notes: '',
    receiptDataUrl: '',
    receiptFileName: '',
  });
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [previewReceipt, setPreviewReceipt] = useState<{
    docNumber: string;
    clientName: string;
    payment: PaymentRecord;
  } | null>(null);

  const [pendingConfirmations, setPendingConfirmations] = useState<ClientPaymentSubmission[]>([]);
  const [pendingLoading, setPendingLoading] = useState(false);
  const hasSupabase = isSupabaseConfigured();

  const newReceiptInputRef = useRef<HTMLInputElement>(null);
  const replaceReceiptInputRef = useRef<HTMLInputElement>(null);
  const [replaceTargetPayId, setReplaceTargetPayId] = useState<string | null>(null);

  const loadPendingConfirmations = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    try {
      setPendingLoading(true);
      const list = await fetchPendingPortalConfirmations(workspaceId || 'lekas-rindu-main');
      setPendingConfirmations(list);
    } catch {
      // ignore silent fetch failure
    } finally {
      setPendingLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void loadPendingConfirmations();
  }, [loadPendingConfirmations]);

  useEffect(() => {
    if (triggerNewQuo) {
      openCreateModal('Quotation');
      onConsumeTrigger?.();
    }
  }, [triggerNewQuo]);

  const openCreateModal = (type: 'Quotation' | 'Invoice') => {
    setEditingDoc(null);
    setDocForm({
      docNumber: generateNextDocNumber(docs, type),
      type,
      clientId: '',
      clientName: '',
      clientWhatsapp: '',
      bookingId: '',
      eventCategory: 'Wedding',
      eventDate: getTodayISO(),
      issueDate: getTodayISO(),
      dueDate: getTodayISO(),
      items: [{ id: generateId('it'), description: '', qty: 1, price: 0 }],
      discount: 0,
      status: type === 'Quotation' ? 'Draft' : 'Belum Dibayar',
      payments: [],
      notes: '',
    });
    setDocModalOpen(true);
  };

  const openEditModal = (doc: BillingDoc) => {
    setEditingDoc(doc);
    setDocForm({ ...doc });
    setDocModalOpen(true);
  };

  const filteredDocs = useMemo(() => {
    return docs
      .filter((d) => {
        const matchTab = tab === 'Semua' || d.type === tab;
        const matchStatus = statusFilter === 'Semua' || d.status === statusFilter;
        const q = search.toLowerCase();
        const matchQ =
          !q ||
          d.docNumber.toLowerCase().includes(q) ||
          d.clientName.toLowerCase().includes(q);
        return matchTab && matchStatus && matchQ;
      })
      .sort((a, b) => b.issueDate.localeCompare(a.issueDate));
  }, [docs, tab, statusFilter, search]);

  const handleSelectBooking = (bookingId: string) => {
    const b = bookings.find((bk) => bk.id === bookingId);
    if (!b) return;
    const pkg = packages.find((p) => p.id === b.packageId);
    const items: LineItem[] = pkg
      ? [{ id: generateId('it'), description: pkg.name, qty: 1, price: pkg.price }]
      : docForm.items;
    setDocForm((prev) => ({
      ...prev,
      bookingId: b.id,
      clientId: b.clientId,
      clientName: b.clientName,
      clientWhatsapp: b.whatsapp,
      eventCategory: b.category,
      eventDate: b.date,
      items,
    }));
  };

  const handleAddPackageItem = (pkgId: string) => {
    const pkg = packages.find((p) => p.id === pkgId);
    if (!pkg) return;
    setDocForm((prev) => ({
      ...prev,
      items: [
        ...prev.items.filter((i) => i.description.trim() !== ''),
        { id: generateId('it'), description: pkg.name, qty: 1, price: pkg.price },
      ],
    }));
  };

  const handleSaveDocSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedItems = docForm.items.filter((i) => i.description.trim() !== '');
    const payload: BillingDoc = {
      id: editingDoc ? editingDoc.id : generateId('doc'),
      ...docForm,
      items: cleanedItems.length > 0 ? cleanedItems : docForm.items,
    };
    onSaveDoc(payload, !editingDoc);
    setDocModalOpen(false);
  };

  const payModalDoc = docs.find((d) => d.id === payModalDocId) || null;

  const handleSelectNewReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('Ukuran file maksimal 10 MB.');
      return;
    }
    try {
      setUploadingReceipt(true);
      const dataUrl = await compressReceiptImage(file);
      setPayForm((prev) => ({
        ...prev,
        receiptDataUrl: dataUrl,
        receiptFileName: file.name,
      }));
    } catch {
      alert('Gagal memproses gambar bukti transfer.');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleReplaceExistingReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !payModalDoc || !replaceTargetPayId) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('Ukuran file maksimal 10 MB.');
      return;
    }
    try {
      setUploadingReceipt(true);
      const dataUrl = await compressReceiptImage(file);
      const updatedPayments = payModalDoc.payments.map((p) =>
        p.id === replaceTargetPayId
          ? { ...p, receiptDataUrl: dataUrl, receiptFileName: file.name }
          : p
      );
      onSaveDoc({ ...payModalDoc, payments: updatedPayments }, false);
    } catch {
      alert('Gagal mengunggah bukti resi transfer.');
    } finally {
      setUploadingReceipt(false);
      setReplaceTargetPayId(null);
    }
  };

  const handleAddPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalDoc || payForm.amount <= 0) return;

    const newPayment: PaymentRecord = {
      id: generateId('pay'),
      label: payForm.label,
      amount: payForm.amount,
      date: payForm.date,
      method: payForm.method,
      notes: payForm.notes,
      receiptDataUrl: payForm.receiptDataUrl || undefined,
      receiptFileName: payForm.receiptFileName || undefined,
    };
    const updatedPayments = [...payModalDoc.payments, newPayment];
    const updatedDoc: BillingDoc = { ...payModalDoc, payments: updatedPayments };
    const { remaining, paid } = calculateDocTotals(updatedDoc);

    let nextStatus: DocStatus = updatedDoc.status;
    if (remaining === 0) nextStatus = 'Lunas';
    else if (paid > 0) nextStatus = 'DP Masuk';

    onSaveDoc({ ...updatedDoc, status: nextStatus }, false);
    if (newReceiptInputRef.current) newReceiptInputRef.current.value = '';
    setPayForm({
      label: remaining > 0 ? 'Pelunasan' : 'Termin Tambahan',
      amount: remaining,
      date: getTodayISO(),
      method: 'Transfer Bank Jago',
      notes: '',
      receiptDataUrl: '',
      receiptFileName: '',
    });
  };

  const handleRemovePayment = (paymentId: string) => {
    if (!payModalDoc) return;
    const updatedPayments = payModalDoc.payments.filter((p) => p.id !== paymentId);
    const updatedDoc: BillingDoc = { ...payModalDoc, payments: updatedPayments };
    const { remaining, paid } = calculateDocTotals(updatedDoc);

    const nextStatus: DocStatus =
      remaining === 0 ? 'Lunas' : paid > 0 ? 'DP Masuk' : 'Belum Dibayar';
    onSaveDoc({ ...updatedDoc, status: nextStatus }, false);
  };

  const handleApprovePortalConfirmation = async (sub: ClientPaymentSubmission) => {
    const targetDoc =
      docs.find((d) => sub.docNumber && d.docNumber === sub.docNumber && d.type === 'Invoice') ||
      docs.find((d) => d.bookingId === sub.bookingId && d.type === 'Invoice') ||
      docs.find(
        (d) =>
          d.clientName.toLowerCase() === sub.clientName.toLowerCase() && d.type === 'Invoice'
      );

    if (!targetDoc) {
      alert(
        `Invoice untuk ${sub.clientName} belum ditemukan. Jika dokumen masih berbentuk Quotation, konversi ke Invoice terlebih dahulu lalu klik Verifikasi.`
      );
      return;
    }

    const newPayment: PaymentRecord = {
      id: generateId('pay'),
      label: sub.label,
      amount: sub.amount,
      date: sub.date,
      method: sub.method,
      notes: `Pengirim: ${sub.senderName}${sub.notes ? ` • ${sub.notes}` : ''}`,
      receiptDataUrl: sub.receiptDataUrl,
      receiptFileName: sub.receiptFileName,
    };

    const updatedPayments = [...targetDoc.payments, newPayment];
    const updatedDoc: BillingDoc = { ...targetDoc, payments: updatedPayments };
    const { remaining, paid } = calculateDocTotals(updatedDoc);
    const nextStatus: DocStatus =
      remaining === 0 ? 'Lunas' : paid > 0 ? 'DP Masuk' : targetDoc.status;

    onSaveDoc({ ...updatedDoc, status: nextStatus }, false);
    await removePortalConfirmation(sub.bookingId, workspaceId || 'lekas-rindu-main', sub.id);
    setPendingConfirmations((prev) => prev.filter((item) => item.id !== sub.id));
  };

  const handleRejectPortalConfirmation = async (sub: ClientPaymentSubmission) => {
    if (!window.confirm(`Hapus konfirmasi pembayaran dari ${sub.clientName}?`)) return;
    await removePortalConfirmation(sub.bookingId, workspaceId || 'lekas-rindu-main', sub.id);
    setPendingConfirmations((prev) => prev.filter((item) => item.id !== sub.id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1B365D]">
            Quotation &amp; Invoice Otomatis
          </h2>
          <p className="text-xs text-[#64748B]">
            Buat penawaran, konversi satu klik ke invoice, catat termin DP &amp; verifikasi resi transfer
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasSupabase && (
            <button
              onClick={loadPendingConfirmations}
              disabled={pendingLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#1B365D] text-xs font-bold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${pendingLoading ? 'animate-spin' : ''}`} />
              <span>Cek Konfirmasi Portal</span>
            </button>
          )}
          <button
            onClick={() => openCreateModal('Quotation')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#1B365D] text-[#1B365D] hover:bg-[#1B365D]/5 text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Quotation</span>
          </button>
          <button
            onClick={() => openCreateModal('Invoice')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B365D] hover:bg-[#132744] text-white text-xs font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Invoice</span>
          </button>
        </div>
      </div>

      {/* Notifikasi Konfirmasi Pembayaran dari Portal Client */}
      {pendingConfirmations.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-900">
              <Bell className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm font-extrabold">
                Konfirmasi Pembayaran Baru dari Portal Client ({pendingConfirmations.length})
              </h3>
            </div>
            <span className="text-[11px] font-semibold text-amber-800">
              Periksa bukti resi lalu klik Verifikasi
            </span>
          </div>

          <div className="space-y-2.5">
            {pendingConfirmations.map((sub) => (
              <div
                key={sub.id}
                className="bg-white rounded-xl border border-amber-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-[#1E293B]">{sub.clientName}</span>
                    {sub.docNumber && (
                      <span className="px-2 py-0.5 rounded-md bg-[#1B365D]/10 text-[#1B365D] text-[11px] font-bold">
                        {sub.docNumber}
                      </span>
                    )}
                    <span className="text-xs font-bold text-emerald-700 tabular-nums">
                      {formatRupiah(sub.amount)}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B]">
                    {sub.label} • {formatDateID(sub.date)} • {sub.method} • Pengirim:{' '}
                    <span className="font-semibold text-[#334155]">{sub.senderName}</span>
                  </p>
                  {sub.notes && <p className="text-[11px] text-[#64748B]">Catatan: {sub.notes}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {sub.receiptDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewReceipt({
                          docNumber: sub.docNumber || 'Portal',
                          clientName: sub.clientName,
                          payment: {
                            id: sub.id,
                            label: sub.label,
                            amount: sub.amount,
                            date: sub.date,
                            method: sub.method,
                            receiptDataUrl: sub.receiptDataUrl,
                            receiptFileName: sub.receiptFileName,
                          },
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#1B365D] text-[#1B365D] text-xs font-bold hover:bg-[#1B365D]/5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Lihat Resi</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleApprovePortalConfirmation(sub)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Verifikasi &amp; Catat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRejectPortalConfirmation(sub)}
                    className="p-2 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100"
                    title="Hapus Konfirmasi"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-1">
          {(['Semua', 'Quotation', 'Invoice'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                tab === t ? 'bg-[#1B365D] text-white' : 'text-[#64748B] hover:text-[#1B365D]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 flex-1 md:max-w-lg">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              placeholder="Cari nomor dokumen atau nama client..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#334155]"
          >
            <option value="Semua">Semua Status</option>
            <option value="Draft">Draft</option>
            <option value="Disetujui">Disetujui</option>
            <option value="Belum Dibayar">Belum Dibayar</option>
            <option value="DP Masuk">DP Masuk</option>
            <option value="Lunas">Lunas</option>
            <option value="Jatuh Tempo">Jatuh Tempo</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[920px]">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              <th className="py-3.5 px-4">No. Dokumen</th>
              <th className="py-3.5 px-4">Client &amp; Acara</th>
              <th className="py-3.5 px-4 text-right">Total Tagihan</th>
              <th className="py-3.5 px-4 text-right">Dibayar / Sisa</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] text-sm">
            {filteredDocs.map((doc) => {
              const { total, paid, remaining } = calculateDocTotals(doc);
              const receiptCount = doc.payments.filter((p) => Boolean(p.receiptDataUrl)).length;
              return (
                <tr key={doc.id} className="hover:bg-[#F8FAFC]">
                  <td className="py-3.5 px-4">
                    <span className="font-extrabold text-[#1B365D] tabular-nums">
                      {doc.docNumber}
                    </span>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      {doc.type} • Terbit {formatDateID(doc.issueDate)}
                    </p>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-[#1E293B]">{doc.clientName}</p>
                    <p className="text-xs text-[#64748B]">
                      {doc.eventCategory} • {formatDateID(doc.eventDate)}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-right font-bold text-[#1E293B] tabular-nums">
                    {formatRupiah(total)}
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums">
                    {doc.type === 'Invoice' ? (
                      <div>
                        <p className="text-xs font-bold text-emerald-700">
                          Masuk: {formatRupiah(paid)}
                        </p>
                        <p className="text-xs font-semibold text-[#B91C1C]">
                          Sisa: {formatRupiah(remaining)}
                        </p>
                        {receiptCount > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#1B365D] mt-0.5">
                            <Paperclip className="w-3 h-3" /> {receiptCount} Bukti Resi
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-[#64748B]">Penawaran</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${getStatusBadgeClass(
                        doc.status
                      )}`}
                    >
                      {doc.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {doc.type === 'Quotation' && !doc.convertedToInvId && (
                        <button
                          onClick={() => onConvertToInvoice(doc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1B365D] text-white text-[11px] font-bold hover:bg-[#132744]"
                          title="Konversi ke Invoice Resmi"
                        >
                          <ArrowRightCircle className="w-3.5 h-3.5" />
                          <span>Konversi ke Invoice</span>
                        </button>
                      )}
                      {doc.type === 'Invoice' && (
                        <button
                          onClick={() => {
                            setPayModalDocId(doc.id);
                            setPayForm({
                              label: remaining > 0 ? 'Termin / Pelunasan' : 'Pembayaran',
                              amount: remaining,
                              date: getTodayISO(),
                              method: 'Transfer Bank Jago',
                              notes: '',
                              receiptDataUrl: '',
                              receiptFileName: '',
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold hover:bg-amber-100"
                          title="Catat DP / Pelunasan & Resi"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Termin</span>
                        </button>
                      )}
                      <button
                        onClick={() => onPreviewPrint(doc)}
                        className="p-2 rounded-lg bg-slate-100 text-[#1B365D] hover:bg-slate-200"
                        title="Pratinjau & Cetak PDF"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() =>
                          onOpenWA({
                            clientName: doc.clientName,
                            phone: doc.clientWhatsapp,
                            docNumber: doc.docNumber,
                            eventCategory: doc.eventCategory,
                            eventDate: doc.eventDate,
                            totalAmount: total,
                            paidAmount: paid,
                            remainingAmount: remaining,
                          })
                        }
                        className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        title="Kirim WA Template"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openEditModal(doc)}
                        className="p-2 rounded-lg bg-slate-100 text-[#334155] hover:bg-slate-200"
                        title="Edit"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Hapus dokumen ${doc.docNumber}?`)) {
                            onDeleteDoc(doc.id);
                          }
                        }}
                        className="p-2 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
                        title="Hapus"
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

      {docModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-[#1B365D] text-white flex items-center justify-between">
              <h3 className="font-bold text-base">
                {editingDoc ? `Edit ${docForm.docNumber}` : `Buat ${docForm.type} Baru`}
              </h3>
              <button onClick={() => setDocModalOpen(false)} className="p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDocSubmit} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    No. Dokumen
                  </label>
                  <input
                    required
                    value={docForm.docNumber}
                    onChange={(e) => setDocForm({ ...docForm, docNumber: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Tarik dari Booking (Opsional)
                  </label>
                  <select
                    value={docForm.bookingId || ''}
                    onChange={(e) => handleSelectBooking(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  >
                    <option value="">-- Pilih Jadwal Booking --</option>
                    {bookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.clientName} ({formatDateID(b.date)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Status</label>
                  <select
                    value={docForm.status}
                    onChange={(e) => setDocForm({ ...docForm, status: e.target.value as DocStatus })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Disetujui">Disetujui</option>
                    <option value="Belum Dibayar">Belum Dibayar</option>
                    <option value="DP Masuk">DP Masuk</option>
                    <option value="Lunas">Lunas</option>
                    <option value="Jatuh Tempo">Jatuh Tempo</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Nama Client *</label>
                  <input
                    required
                    list="client-suggestions"
                    value={docForm.clientName}
                    onChange={(e) => {
                      const found = clients.find((c) => c.name === e.target.value);
                      setDocForm({
                        ...docForm,
                        clientName: e.target.value,
                        clientId: found?.id || docForm.clientId,
                        clientWhatsapp: found?.whatsapp || docForm.clientWhatsapp,
                      });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                  <datalist id="client-suggestions">
                    {clients.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">No. WhatsApp</label>
                  <input
                    value={docForm.clientWhatsapp}
                    onChange={(e) => setDocForm({ ...docForm, clientWhatsapp: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Kategori</label>
                  <select
                    value={docForm.eventCategory}
                    onChange={(e) =>
                      setDocForm({ ...docForm, eventCategory: e.target.value as EventCategory })
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  >
                    {['Wedding', 'Prewedding', 'Engagement', 'Wisuda', 'Commercial', 'Family'].map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Tanggal Acara</label>
                  <input
                    type="date"
                    value={docForm.eventDate}
                    onChange={(e) => setDocForm({ ...docForm, eventDate: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Tanggal Terbit</label>
                  <input
                    type="date"
                    value={docForm.issueDate}
                    onChange={(e) => setDocForm({ ...docForm, issueDate: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Jatuh Tempo</label>
                  <input
                    type="date"
                    value={docForm.dueDate}
                    onChange={(e) => setDocForm({ ...docForm, dueDate: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#1B365D]">
                    Rincian Paket &amp; Add-On
                  </label>
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) handleAddPackageItem(e.target.value);
                    }}
                    className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1B365D]"
                  >
                    <option value="">+ Tambah dari Katalog Paket...</option>
                    {packages.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{p.type}] {p.name} — {formatRupiah(p.price)}
                      </option>
                    ))}
                  </select>
                </div>

                {docForm.items.map((item, idx) => (
                  <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      placeholder="Deskripsi layanan / add-on"
                      value={item.description}
                      onChange={(e) => {
                        const next = [...docForm.items];
                        next[idx] = { ...item, description: e.target.value };
                        setDocForm({ ...docForm, items: next });
                      }}
                      className="col-span-6 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      value={item.qty}
                      onChange={(e) => {
                        const next = [...docForm.items];
                        next[idx] = { ...item, qty: Number(e.target.value) || 1 };
                        setDocForm({ ...docForm, items: next });
                      }}
                      className="col-span-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-center tabular-nums"
                    />
                    <input
                      type="number"
                      min={0}
                      value={item.price}
                      onChange={(e) => {
                        const next = [...docForm.items];
                        next[idx] = { ...item, price: Number(e.target.value) || 0 };
                        setDocForm({ ...docForm, items: next });
                      }}
                      className="col-span-3 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-right tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDocForm({
                          ...docForm,
                          items: docForm.items.filter((i) => i.id !== item.id),
                        })
                      }
                      className="col-span-1 text-rose-600 hover:text-rose-800 flex justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setDocForm({
                      ...docForm,
                      items: [
                        ...docForm.items,
                        { id: generateId('it'), description: '', qty: 1, price: 0 },
                      ],
                    })
                  }
                  className="text-xs font-bold text-[#1B365D] hover:underline"
                >
                  + Tambah Baris Manual
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Diskon (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={docForm.discount}
                    onChange={(e) =>
                      setDocForm({ ...docForm, discount: Number(e.target.value) || 0 })
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div className="p-3.5 rounded-xl bg-[#1B365D]/5 border border-[#1B365D]/20 text-right">
                  <p className="text-xs text-[#64748B]">Total Akhir</p>
                  <p className="text-xl font-extrabold text-[#1B365D] tabular-nums">
                    {formatRupiah(
                      Math.max(
                        0,
                        docForm.items.reduce((s, i) => s + i.qty * i.price, 0) -
                          (docForm.discount || 0)
                      )
                    )}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Catatan</label>
                <input
                  value={docForm.notes}
                  onChange={(e) => setDocForm({ ...docForm, notes: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDocModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744]"
                >
                  Simpan Dokumen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payModalDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-[#1B365D] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Manajemen Termin — {payModalDoc.docNumber}</h3>
                <p className="text-xs text-slate-200">{payModalDoc.clientName}</p>
              </div>
              <button onClick={() => setPayModalDocId(null)} className="p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {(() => {
                const { total, paid, remaining } = calculateDocTotals(payModalDoc);
                return (
                  <div className="grid grid-cols-3 gap-2 text-center p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div>
                      <p className="text-[10px] font-bold text-[#64748B] uppercase">Total</p>
                      <p className="text-xs font-extrabold text-[#1E293B] tabular-nums">
                        {formatRupiah(total)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-[#64748B] uppercase">Sudah Masuk</p>
                      <p className="text-xs font-extrabold text-emerald-700 tabular-nums">
                        {formatRupiah(paid)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-[#64748B] uppercase">Sisa Tagihan</p>
                      <p className="text-xs font-extrabold text-[#B91C1C] tabular-nums">
                        {formatRupiah(remaining)}
                      </p>
                    </div>
                  </div>
                );
              })()}

              <input
                ref={replaceReceiptInputRef}
                type="file"
                accept="image/*"
                onChange={handleReplaceExistingReceipt}
                className="hidden"
              />

              <div className="space-y-2 max-h-56 overflow-y-auto">
                <p className="text-xs font-bold text-[#334155]">Riwayat Pembayaran &amp; Bukti Resi</p>
                {payModalDoc.payments.length === 0 ? (
                  <p className="text-xs text-[#64748B]">Belum ada pembayaran tercatat.</p>
                ) : (
                  payModalDoc.payments.map((p) => (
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
                                setPreviewReceipt({
                                  docNumber: payModalDoc.docNumber,
                                  clientName: payModalDoc.clientName,
                                  payment: p,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1B365D]/10 text-[#1B365D] font-bold hover:bg-[#1B365D]/20"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Lihat Resi</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setReplaceTargetPayId(p.id);
                                replaceReceiptInputRef.current?.click();
                              }}
                              className="px-2 py-1 rounded-lg border border-[#E2E8F0] text-[#475569] font-semibold hover:bg-slate-50"
                            >
                              Ganti
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setReplaceTargetPayId(p.id);
                              replaceReceiptInputRef.current?.click();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-dashed border-[#1B365D] text-[#1B365D] font-bold hover:bg-[#1B365D]/5"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>+ Upload Resi</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemovePayment(p.id)}
                          className="text-rose-600 hover:text-rose-800 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddPayment} className="space-y-3 pt-3 border-t border-[#E2E8F0]">
                <p className="text-xs font-bold text-[#1B365D]">Catat Pembayaran Baru</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    required
                    placeholder="Keterangan (mis: DP 1 / Pelunasan)"
                    value={payForm.label}
                    onChange={(e) => setPayForm({ ...payForm, label: e.target.value })}
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                  <input
                    required
                    type="number"
                    min={1}
                    placeholder="Nominal (Rp)"
                    value={payForm.amount}
                    onChange={(e) =>
                      setPayForm({ ...payForm, amount: Number(e.target.value) || 0 })
                    }
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs tabular-nums"
                  />
                  <input
                    required
                    type="date"
                    value={payForm.date}
                    onChange={(e) => setPayForm({ ...payForm, date: e.target.value })}
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                  <select
                    value={payForm.method}
                    onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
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

                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] flex items-center justify-between gap-3">
                  <input
                    ref={newReceiptInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleSelectNewReceipt}
                    className="hidden"
                  />
                  {payForm.receiptDataUrl ? (
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <img
                        src={payForm.receiptDataUrl}
                        alt="Preview Resi"
                        className="w-11 h-11 rounded-lg object-cover border border-[#E2E8F0] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#1B365D] truncate">
                          {payForm.receiptFileName || 'Bukti Resi Siap Disimpan'}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            if (newReceiptInputRef.current) newReceiptInputRef.current.value = '';
                            setPayForm({ ...payForm, receiptDataUrl: '', receiptFileName: '' });
                          }}
                          className="text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          Hapus Foto Resi
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between w-full gap-2">
                      <span className="text-xs text-[#64748B]">
                        Lampirkan screenshot / foto resi transfer (opsional)
                      </span>
                      <button
                        type="button"
                        disabled={uploadingReceipt}
                        onClick={() => newReceiptInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-bold text-[#1B365D] hover:border-[#1B365D] shrink-0"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingReceipt ? 'Memproses...' : 'Pilih Foto Resi'}</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={uploadingReceipt}
                  className="w-full py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744] disabled:opacity-50"
                >
                  + Simpan Pembayaran Termin
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {previewReceipt && previewReceipt.payment.receiptDataUrl && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">
                  Bukti Resi — {previewReceipt.payment.label} ({previewReceipt.docNumber})
                </h3>
                <p className="text-xs text-slate-200">
                  {previewReceipt.clientName} • {formatDateID(previewReceipt.payment.date)} •{' '}
                  {previewReceipt.payment.method} • {formatRupiah(previewReceipt.payment.amount)}
                </p>
              </div>
              <button
                onClick={() => setPreviewReceipt(null)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 bg-[#F8FAFC] flex justify-center">
              <img
                src={previewReceipt.payment.receiptDataUrl}
                alt="Bukti Resi Transfer"
                className="max-h-[65vh] object-contain rounded-xl border border-[#E2E8F0] bg-white"
              />
            </div>
            <div className="px-5 py-3.5 border-t border-[#E2E8F0] flex justify-end gap-2 bg-white">
              <a
                href={previewReceipt.payment.receiptDataUrl}
                download={`Resi-${previewReceipt.docNumber}-${previewReceipt.payment.label}.jpg`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744]"
              >
                <Download className="w-4 h-4" />
                <span>Download Resi</span>
              </a>
              <button
                onClick={() => setPreviewReceipt(null)}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#334155]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
