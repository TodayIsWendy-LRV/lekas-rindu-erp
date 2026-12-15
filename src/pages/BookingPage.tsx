import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  List,
  Plus,
  Search,
  AlertTriangle,
  MessageCircle,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Clock,
  Link2,
  Check,
  ClipboardList,
  X,
} from 'lucide-react';
import type {
  BillingDoc,
  Booking,
  Client,
  EventCategory,
  Freelancer,
  LeadSource,
  PackageItem,
  StudioSettings,
  WhatsAppPayload,
} from '../types';
import {
  BULAN_INDONESIA,
  formatDateID,
  generateId,
  getTodayISO,
} from '../utils/formatters';
import { generateClientPortalUrl } from '../utils/portalHelper';

interface BookingPageProps {
  bookings: Booking[];
  billingDocs: BillingDoc[];
  studioSettings: StudioSettings;
  workspaceId?: string;
  packages: PackageItem[];
  freelancers: Freelancer[];
  clients: Client[];
  onSaveBooking: (booking: Booking, isNew: boolean) => void;
  onDeleteBooking: (id: string) => void;
  onOpenWA: (payload: WhatsAppPayload) => void;
  triggerNewModal?: boolean;
  onConsumeTrigger?: () => void;
}

const CATEGORIES: EventCategory[] = [
  'Wedding',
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

export const BookingPage: React.FC<BookingPageProps> = ({
  bookings,
  billingDocs,
  studioSettings,
  workspaceId,
  packages,
  freelancers,
  clients,
  onSaveBooking,
  onDeleteBooking,
  onOpenWA,
  triggerNewModal,
  onConsumeTrigger,
}) => {
  const [viewMode, setViewMode] = useState<'calendar' | 'table'>('calendar');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('Semua');
  const [copiedPortalId, setCopiedPortalId] = useState<string | null>(null);
  const [copiedOrderForm, setCopiedOrderForm] = useState(false);

  const [calYear, setCalYear] = useState(2026);
  const [calMonth, setCalMonth] = useState(11);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Booking, 'id' | 'createdAt'>>({
    clientId: '',
    clientName: '',
    whatsapp: '',
    category: 'Wedding',
    date: getTodayISO(),
    startTime: '08:00',
    endTime: '16:00',
    location: '',
    packageId: '',
    packageName: '',
    notes: '',
    crewIds: [],
    editingStage: 'Menunggu Pemotretan',
    gdriveLink: '',
    leadSource: 'Instagram Organik',
    referralPartner: '',
    referralCommission: 0,
    referralPaid: false,
  });

  React.useEffect(() => {
    if (triggerNewModal) {
      openCreateModal(getTodayISO());
      onConsumeTrigger?.();
    }
  }, [triggerNewModal]);

  const openCreateModal = (dateStr?: string) => {
    const defaultPkg = packages.find((p) => p.type === 'Paket Utama');
    setEditingId(null);
    setForm({
      clientId: '',
      clientName: '',
      whatsapp: '',
      category: 'Wedding',
      date: dateStr || getTodayISO(),
      startTime: '08:00',
      endTime: '16:00',
      location: '',
      packageId: defaultPkg?.id || '',
      packageName: defaultPkg?.name || '',
      notes: '',
      crewIds: [],
      editingStage: 'Menunggu Pemotretan',
      gdriveLink: '',
      leadSource: 'Instagram Organik',
      referralPartner: '',
      referralCommission: 0,
      referralPaid: false,
    });
    setModalOpen(true);
  };

  const openEditModal = (b: Booking) => {
    setEditingId(b.id);
    setForm({
      clientId: b.clientId,
      clientName: b.clientName,
      whatsapp: b.whatsapp,
      category: b.category,
      date: b.date,
      startTime: b.startTime,
      endTime: b.endTime,
      location: b.location,
      packageId: b.packageId,
      packageName: b.packageName,
      notes: b.notes,
      crewIds: b.crewIds || [],
      editingStage: b.editingStage,
      gdriveLink: b.gdriveLink,
      leadSource: b.leadSource || 'Instagram Organik',
      referralPartner: b.referralPartner || '',
      referralCommission: b.referralCommission || 0,
      referralPaid: Boolean(b.referralPaid),
    });
    setModalOpen(true);
  };

  const dateConflicts = useMemo(() => {
    if (!form.date) return [];
    return bookings.filter((b) => b.date === form.date && b.id !== editingId);
  }, [bookings, form.date, editingId]);

  const filteredBookings = useMemo(() => {
    return bookings
      .filter((b) => {
        const matchCat = catFilter === 'Semua' || b.category === catFilter;
        const q = search.toLowerCase();
        const matchQ =
          !q ||
          b.clientName.toLowerCase().includes(q) ||
          b.location.toLowerCase().includes(q) ||
          b.packageName.toLowerCase().includes(q);
        return matchCat && matchQ;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [bookings, catFilter, search]);

  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay();

  const handlePrevMonth = () => {
    if (calMonth === 0) {
      setCalYear((y) => y - 1);
      setCalMonth(11);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth === 11) {
      setCalYear((y) => y + 1);
      setCalMonth(0);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pkg = packages.find((p) => p.id === form.packageId);
    const payload: Booking = {
      id: editingId || generateId('bkg'),
      createdAt: getTodayISO(),
      ...form,
      packageName: pkg ? pkg.name : form.packageName,
    };
    onSaveBooking(payload, !editingId);
    setModalOpen(false);
  };

  const toggleCrew = (id: string) => {
    setForm((prev) => ({
      ...prev,
      crewIds: prev.crewIds.includes(id)
        ? prev.crewIds.filter((c) => c !== id)
        : [...prev.crewIds, id],
    }));
  };

  const handleCopyPortal = async (b: Booking) => {
    const url = generateClientPortalUrl(b, billingDocs, studioSettings, workspaceId);
    await navigator.clipboard.writeText(url);
    setCopiedPortalId(b.id);
    setTimeout(() => setCopiedPortalId(null), 2000);
  };

  const handleCopyOrderFormLink = async () => {
    const wsPart =
      workspaceId && workspaceId !== 'lekas-rindu-main'
        ? `&ws=${encodeURIComponent(workspaceId)}`
        : '';
    const url = `${window.location.origin}/?order=new${wsPart}`;
    await navigator.clipboard.writeText(url);
    setCopiedOrderForm(true);
    setTimeout(() => setCopiedOrderForm(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1B365D]">
            Booking &amp; Kalender Jadwal
          </h2>
          <p className="text-xs text-[#64748B]">
            Kelola agenda pemotretan, deteksi bentrok jadwal, &amp; bagikan link form booking client
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleCopyOrderFormLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#1B365D] bg-white text-[#1B365D] hover:bg-[#1B365D]/5 text-xs font-bold shadow-sm"
            title="Kirim link ini agar client mengisi sendiri data booking & invoice"
          >
            {copiedOrderForm ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span>Link Form Disalin!</span>
              </>
            ) : (
              <>
                <ClipboardList className="w-4 h-4" />
                <span>Salin Link Form Booking Client</span>
              </>
            )}
          </button>

          <div className="inline-flex rounded-xl bg-white border border-[#E2E8F0] p-1">
            <button
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'calendar'
                  ? 'bg-[#1B365D] text-white'
                  : 'text-[#64748B] hover:text-[#1B365D]'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Kalender Bulanan</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'table'
                  ? 'bg-[#1B365D] text-white'
                  : 'text-[#64748B] hover:text-[#1B365D]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Daftar Tabel</span>
            </button>
          </div>
          <button
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B365D] hover:bg-[#132744] text-white text-xs font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Booking</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            placeholder="Cari nama client, lokasi, atau paket..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] text-xs focus:outline-none focus:border-[#1B365D]"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#334155]"
        >
          <option value="Semua">Semua Kategori</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {viewMode === 'calendar' ? (
        <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <h3 className="text-base font-extrabold text-[#1B365D]">
              {BULAN_INDONESIA[calMonth]} {calYear}
            </h3>
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrevMonth}
                className="p-2 rounded-lg border border-[#E2E8F0] hover:bg-slate-50 text-[#334155]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setCalYear(2026);
                  setCalMonth(11);
                }}
                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-bold text-[#1B365D] hover:bg-slate-50"
              >
                Des 2026
              </button>
              <button
                onClick={handleNextMonth}
                className="p-2 rounded-lg border border-[#E2E8F0] hover:bg-slate-50 text-[#334155]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 bg-[#F8FAFC] border-b border-[#E2E8F0] text-center py-2.5 text-[11px] font-bold text-[#64748B] uppercase">
            {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-[#E2E8F0]">
            {Array.from({ length: firstDayOfWeek }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[104px] bg-slate-50/50" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const dateISO = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(
                day
              ).padStart(2, '0')}`;
              const dayEvents = filteredBookings.filter((b) => b.date === dateISO);
              const isToday = dateISO === getTodayISO();

              return (
                <div
                  key={dateISO}
                  onClick={() => openCreateModal(dateISO)}
                  className="min-h-[108px] p-2 hover:bg-[#F8FAFC] cursor-pointer transition-colors group"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tabular-nums ${
                        isToday ? 'bg-[#1B365D] text-white' : 'text-[#334155]'
                      }`}
                    >
                      {day}
                    </span>
                    <span className="opacity-0 group-hover:opacity-100 text-[10px] font-bold text-[#1B365D]">
                      + Add
                    </span>
                  </div>
                  <div className="space-y-1">
                    {dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditModal(ev);
                        }}
                        className="px-2 py-1 rounded-md bg-[#1B365D]/10 border border-[#1B365D]/20 text-[#1B365D] text-[10px] font-bold truncate hover:bg-[#1B365D] hover:text-white transition-colors"
                        title={`${ev.category}: ${ev.clientName} (${ev.startTime})`}
                      >
                        {ev.startTime} {ev.clientName}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[880px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="py-3.5 px-4">Tanggal &amp; Jam</th>
                <th className="py-3.5 px-4">Client &amp; Sumber</th>
                <th className="py-3.5 px-4">Paket &amp; Lokasi</th>
                <th className="py-3.5 px-4">Kru Bertugas</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {filteredBookings.map((b) => {
                const crewNames = (b.crewIds || [])
                  .map((id) => freelancers.find((f) => f.id === id)?.name)
                  .filter(Boolean);
                return (
                  <tr key={b.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-bold text-[#1B365D] tabular-nums">
                        {formatDateID(b.date)}
                      </p>
                      <p className="text-xs text-[#64748B] flex items-center gap-1 mt-0.5 tabular-nums">
                        <Clock className="w-3 h-3" /> {b.startTime} - {b.endTime}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1E293B]">{b.clientName}</p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#334155] text-[10px] font-semibold">
                          {b.category}
                        </span>
                        {b.leadSource && (
                          <span className="px-2 py-0.5 rounded-md bg-[#1B365D]/10 text-[#1B365D] text-[10px] font-semibold">
                            {b.leadSource}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <p className="font-semibold text-[#334155] truncate">{b.packageName}</p>
                      <p className="text-xs text-[#64748B] flex items-center gap-1 truncate mt-0.5">
                        <MapPin className="w-3 h-3 shrink-0" /> {b.location}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      {crewNames.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {crewNames.map((n, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md bg-[#1B365D]/10 text-[#1B365D] text-[11px] font-semibold"
                            >
                              {n}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-[#64748B]">Lead Studio Only</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleCopyPortal(b)}
                          className="p-2 rounded-lg bg-[#1B365D]/10 text-[#1B365D] hover:bg-[#1B365D]/20"
                          title="Salin Link Portal Client"
                        >
                          {copiedPortalId === b.id ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Link2 className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() =>
                            onOpenWA({
                              clientName: b.clientName,
                              phone: b.whatsapp,
                              eventCategory: b.category,
                              eventDate: b.date,
                              eventTime: `${b.startTime} - ${b.endTime}`,
                              location: b.location,
                            })
                          }
                          className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          title="Kirim Pengingat WA"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(b)}
                          className="p-2 rounded-lg bg-slate-100 text-[#334155] hover:bg-slate-200"
                          title="Edit Booking"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Hapus jadwal ${b.clientName}?`)) {
                              onDeleteBooking(b.id);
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
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-[#1B365D] text-white flex items-center justify-between">
              <h3 className="font-bold text-base">
                {editingId ? 'Edit Jadwal Pemotretan' : 'Tambah Booking Baru'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
              {dateConflicts.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-3 text-amber-900">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-bold">
                      Perhatian: Sudah ada {dateConflicts.length} jadwal pada tanggal{' '}
                      {formatDateID(form.date)}!
                    </p>
                    <ul className="mt-1 list-disc list-inside space-y-0.5">
                      {dateConflicts.map((c) => (
                        <li key={c.id}>
                          {c.category} — {c.clientName} ({c.startTime}–{c.endTime})
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Pilih Client Terdaftar (Opsional)
                  </label>
                  <select
                    value={form.clientId}
                    onChange={(e) => {
                      const c = clients.find((cl) => cl.id === e.target.value);
                      if (c) {
                        setForm({
                          ...form,
                          clientId: c.id,
                          clientName: c.name,
                          whatsapp: c.whatsapp,
                        });
                      } else {
                        setForm({ ...form, clientId: '' });
                      }
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  >
                    <option value="">-- Ketik Client Baru --</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Nama Client / Pasangan *
                  </label>
                  <input
                    required
                    value={form.clientName}
                    onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                    placeholder="Contoh: Arga & Nadine"
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    No. WhatsApp *
                  </label>
                  <input
                    required
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                    placeholder="0812xxxxxxxx"
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Kategori Acara
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as EventCategory })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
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
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Jam Mulai</label>
                    <input
                      type="time"
                      value={form.startTime}
                      onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                      className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Jam Selesai</label>
                    <input
                      type="time"
                      value={form.endTime}
                      onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                      className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Lokasi Pemotretan *
                </label>
                <input
                  required
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Contoh: Hotel Mulia Senayan, Jakarta"
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Pilihan Paket Foto
                </label>
                <select
                  value={form.packageId}
                  onChange={(e) => {
                    const pkg = packages.find((p) => p.id === e.target.value);
                    setForm({
                      ...form,
                      packageId: e.target.value,
                      packageName: pkg?.name || '',
                    });
                  }}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                >
                  <option value="">-- Pilih Paket --</option>
                  {packages
                    .filter((p) => p.type === 'Paket Utama')
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#334155] mb-1">
                    Sumber Client
                  </label>
                  <select
                    value={form.leadSource || 'Instagram Organik'}
                    onChange={(e) =>
                      setForm({ ...form, leadSource: e.target.value as LeadSource })
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold"
                  >
                    {LEAD_SOURCES.map((ls) => (
                      <option key={ls} value={ls}>
                        {ls}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155] mb-1">
                    Nama WO / Pemberi Referral
                  </label>
                  <input
                    placeholder="Opsional (mis: WO Anggun)"
                    value={form.referralPartner || ''}
                    onChange={(e) => setForm({ ...form, referralPartner: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155] mb-1">
                    Komisi Referral (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.referralCommission || 0}
                    onChange={(e) =>
                      setForm({ ...form, referralCommission: Number(e.target.value) || 0 })
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1.5">
                  Tim / Kru Freelance Bertugas
                </label>
                <div className="flex flex-wrap gap-2">
                  {freelancers.map((fr) => {
                    const checked = form.crewIds.includes(fr.id);
                    return (
                      <button
                        type="button"
                        key={fr.id}
                        onClick={() => toggleCrew(fr.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                          checked
                            ? 'bg-[#1B365D] text-white border-[#1B365D]'
                            : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0]'
                        }`}
                      >
                        {fr.name} ({fr.role})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Catatan Teknis / Moodboard
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Catatan lighting, rundown khusus, atau request klien..."
                  className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#334155]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744]"
                >
                  Simpan Jadwal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
