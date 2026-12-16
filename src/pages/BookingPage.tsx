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
  Ban,
  ListChecks,
  Users,
  CalendarPlus,
  RefreshCw,
  Download,
  X,
} from 'lucide-react';
import type {
  BillingDoc,
  BlockedDateItem,
  Booking,
  Client,
  EventCategory,
  FamilyShotItem,
  Freelancer,
  LeadSource,
  PackageItem,
  RundownItem,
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
import { buildGoogleCalendarTemplateUrl, downloadBookingsICS } from '../utils/calendarExport';

interface BookingPageProps {
  bookings: Booking[];
  billingDocs: BillingDoc[];
  studioSettings: StudioSettings;
  blockedDates: BlockedDateItem[];
  workspaceId?: string;
  packages: PackageItem[];
  freelancers: Freelancer[];
  clients: Client[];
  onSaveBooking: (booking: Booking, isNew: boolean) => void;
  onDeleteBooking: (id: string) => void;
  onToggleBlockedDate: (date: string, reason?: string) => void;
  onSyncBookingCalendar: (booking: Booking) => Promise<void>;
  onSyncAllCalendar: () => Promise<void>;
  calendarSyncing: boolean;
  onOpenWA: (payload: WhatsAppPayload) => void;
  triggerNewModal?: boolean;
  onConsumeTrigger?: () => void;
}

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

export const BookingPage: React.FC<BookingPageProps> = ({
  bookings,
  billingDocs,
  studioSettings,
  blockedDates,
  workspaceId,
  packages,
  freelancers,
  clients,
  onSaveBooking,
  onDeleteBooking,
  onToggleBlockedDate,
  onSyncBookingCalendar,
  onSyncAllCalendar,
  calendarSyncing,
  onOpenWA,
  triggerNewModal,
  onConsumeTrigger,
}) => {
  const [viewMode, setViewMode] = useState<'calendar' | 'table'>('calendar');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('Semua');
  const [copiedPortalId, setCopiedPortalId] = useState<string | null>(null);
  const [copiedOrderForm, setCopiedOrderForm] = useState(false);

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [blockDateInput, setBlockDateInput] = useState(getTodayISO());
  const [blockReasonInput, setBlockReasonInput] = useState('Full Booked / Libur Tim');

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
    moodboardLink: '',
    rundownItems: [],
    familyShotList: [],
    googleCalendarEventId: undefined,
  });

  React.useEffect(() => {
    if (triggerNewModal) {
      openCreateModal(getTodayISO());
      onConsumeTrigger?.();
    }
  }, [triggerNewModal]);

  const openCreateModal = (dateStr?: string) => {
    const defaultPkg = packages.find((p) => p.type !== 'Add-On');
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
      moodboardLink: '',
      rundownItems: [],
      familyShotList: [],
      googleCalendarEventId: undefined,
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
      moodboardLink: b.moodboardLink || '',
      rundownItems: b.rundownItems || [],
      familyShotList: b.familyShotList || [],
      googleCalendarEventId: b.googleCalendarEventId,
    });
    setModalOpen(true);
  };

  const dateConflicts = useMemo(() => {
    if (!form.date) return [];
    return bookings.filter((b) => b.date === form.date && b.id !== editingId);
  }, [bookings, form.date, editingId]);

  const formBlockedInfo = useMemo(() => {
    if (!form.date) return null;
    return blockedDates.find((bd) => bd.date === form.date) || null;
  }, [blockedDates, form.date]);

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
    const cleanRundowns = (form.rundownItems || []).filter(
      (r) => r.time.trim() !== '' || r.activity.trim() !== ''
    );
    const cleanShots = (form.familyShotList || []).filter((s) => s.groupName.trim() !== '');
    const payload: Booking = {
      id: editingId || generateId('bkg'),
      createdAt: getTodayISO(),
      ...form,
      rundownItems: cleanRundowns,
      familyShotList: cleanShots,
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

  const addRundownRow = () => {
    const next: RundownItem = { id: generateId('rd'), time: '08:00', activity: '' };
    setForm((prev) => ({ ...prev, rundownItems: [...(prev.rundownItems || []), next] }));
  };

  const addShotRow = () => {
    const next: FamilyShotItem = { id: generateId('sh'), groupName: '' };
    setForm((prev) => ({ ...prev, familyShotList: [...(prev.familyShotList || []), next] }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1B365D]">
            Booking &amp; Kalender Jadwal
          </h2>
          <p className="text-xs text-[#64748B]">
            Sinkron ke Google Calendar vendor &amp; kru, deteksi bentrok, tanggal tutup, &amp; rundown
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onSyncAllCalendar}
            disabled={calendarSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold disabled:opacity-50"
            title="Sinkronkan seluruh jadwal ke Google Calendar & kirim undangan ke kru"
          >
            {calendarSyncing ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CalendarPlus className="w-3.5 h-3.5" />
            )}
            <span>{calendarSyncing ? 'Menyinkronkan...' : 'Sinkron Google Calendar'}</span>
          </button>

          <button
            onClick={() => downloadBookingsICS(bookings, studioSettings.name)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#1B365D] text-xs font-bold"
            title="Download seluruh jadwal ke file kalender (.ics)"
          >
            <Download className="w-3.5 h-3.5" />
            <span>.ics</span>
          </button>

          <button
            onClick={() => setBlockModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold"
          >
            <Ban className="w-3.5 h-3.5" />
            <span>Tutup Tgl ({blockedDates.length})</span>
          </button>

          <button
            onClick={handleCopyOrderFormLink}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#1B365D] bg-white text-[#1B365D] hover:bg-[#1B365D]/5 text-xs font-bold shadow-sm"
          >
            {copiedOrderForm ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Link Form Disalin!</span>
              </>
            ) : (
              <>
                <ClipboardList className="w-3.5 h-3.5" />
                <span>Link Form Client</span>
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
              <span>Kalender</span>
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
              <span>Tabel</span>
            </button>
          </div>
          <button
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B365D] hover:bg-[#132744] text-white text-xs font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Booking</span>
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
                  const d = new Date();
                  setCalYear(d.getFullYear());
                  setCalMonth(d.getMonth());
                }}
                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-bold text-[#1B365D] hover:bg-slate-50"
              >
                Bulan Ini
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
              const blocked = blockedDates.find((bd) => bd.date === dateISO);
              const isToday = dateISO === getTodayISO();

              return (
                <div
                  key={dateISO}
                  onClick={() => openCreateModal(dateISO)}
                  className={`min-h-[112px] p-2 cursor-pointer transition-colors group ${
                    blocked ? 'bg-rose-50/70 hover:bg-rose-50' : 'hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tabular-nums ${
                        isToday ? 'bg-[#1B365D] text-white' : 'text-[#334155]'
                      }`}
                    >
                      {day}
                    </span>
                    {blocked ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleBlockedDate(dateISO);
                        }}
                        className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold"
                        title={`${blocked.reason} (Klik untuk buka kembali)`}
                      >
                        TUTUP
                      </button>
                    ) : (
                      <span className="opacity-0 group-hover:opacity-100 text-[10px] font-bold text-[#1B365D]">
                        + Add
                      </span>
                    )}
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
          <table className="w-full text-left border-collapse min-w-[920px]">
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
                      {b.googleCalendarEventId && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                          ✓ Tersinkron G-Cal
                        </span>
                      )}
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
                          onClick={() => onSyncBookingCalendar(b)}
                          disabled={calendarSyncing}
                          className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                          title="Sinkronkan ke Google Calendar (+ Undang Kru)"
                        >
                          <CalendarPlus className="w-4 h-4" />
                        </button>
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
                          title="Edit Booking & Rundown"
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

      {blockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">Kelola Tanggal Tutup / Full Booked</h3>
              <button onClick={() => setBlockModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!blockDateInput) return;
                  if (!blockedDates.some((b) => b.date === blockDateInput)) {
                    onToggleBlockedDate(blockDateInput, blockReasonInput || 'Full Booked');
                  }
                }}
                className="space-y-2.5"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    required
                    value={blockDateInput}
                    onChange={(e) => setBlockDateInput(e.target.value)}
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Alasan (Libur / Full)"
                    value={blockReasonInput}
                    onChange={(e) => setBlockReasonInput(e.target.value)}
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                >
                  + Tutup Tanggal Ini di Form Publik
                </button>
              </form>

              <div className="space-y-2 max-h-56 overflow-y-auto pt-2 border-t border-[#E2E8F0]">
                <p className="text-xs font-bold text-[#334155]">
                  Daftar Tanggal Tertutup ({blockedDates.length}):
                </p>
                {blockedDates.length === 0 ? (
                  <p className="text-xs text-[#64748B]">Belum ada tanggal yang ditutup manual.</p>
                ) : (
                  [...blockedDates]
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .map((bd) => (
                      <div
                        key={bd.date}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs"
                      >
                        <div>
                          <p className="font-bold text-rose-900">{formatDateID(bd.date)}</p>
                          <p className="text-[11px] text-rose-700">{bd.reason}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleBlockedDate(bd.date)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 font-bold hover:bg-rose-100"
                        >
                          Buka
                        </button>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-[#1B365D] text-white flex items-center justify-between">
              <h3 className="font-bold text-base">
                {editingId ? 'Edit Jadwal Pemotretan & Rundown' : 'Tambah Booking Baru'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
              {formBlockedInfo && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 flex items-start gap-3 text-rose-900 text-xs">
                  <Ban className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      Tanggal {formatDateID(form.date)} ditandai TUTUP ({formBlockedInfo.reason}).
                    </p>
                  </div>
                </div>
              )}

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
                    value={CATEGORIES.includes(form.category) ? form.category : '__manual__'}
                    onChange={(e) => {
                      if (e.target.value === '__manual__') {
                        setForm({ ...form, category: '' });
                      } else {
                        setForm({ ...form, category: e.target.value as EventCategory });
                      }
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="__manual__">Isi Manual...</option>
                  </select>
                  {!CATEGORIES.includes(form.category) && (
                    <input
                      required
                      placeholder="Ketik kategori acara manual (mis: Siraman)"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full mt-1.5 rounded-xl border border-[#E2E8F0] px-3 py-1.5 text-xs"
                    />
                  )}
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
                    .filter((p) => p.type !== 'Add-On')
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
                    Nama WO / Partner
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

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#1B365D] mb-1">
                    Link Moodboard / Referensi Foto (Pinterest / G-Drive)
                  </label>
                  <input
                    placeholder="https://pinterest.com/..."
                    value={form.moodboardLink || ''}
                    onChange={(e) => setForm({ ...form, moodboardLink: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1B365D] flex items-center gap-1.5">
                      <ListChecks className="w-3.5 h-3.5" /> Rundown Acara Hari-H
                    </span>
                    <button
                      type="button"
                      onClick={addRundownRow}
                      className="text-xs font-bold text-[#1B365D] hover:underline"
                    >
                      + Tambah Jam
                    </button>
                  </div>
                  {(form.rundownItems || []).map((rd, idx) => (
                    <div key={rd.id} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        placeholder="08:00"
                        value={rd.time}
                        onChange={(e) => {
                          const next = [...(form.rundownItems || [])];
                          next[idx] = { ...rd, time: e.target.value };
                          setForm({ ...form, rundownItems: next });
                        }}
                        className="col-span-3 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        placeholder="Kegiatan (mis: Akad Nikah)"
                        value={rd.activity}
                        onChange={(e) => {
                          const next = [...(form.rundownItems || [])];
                          next[idx] = { ...rd, activity: e.target.value };
                          setForm({ ...form, rundownItems: next });
                        }}
                        className="col-span-8 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            rundownItems: (form.rundownItems || []).filter((x) => x.id !== rd.id),
                          })
                        }
                        className="col-span-1 text-rose-600 flex justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1B365D] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" /> Family &amp; VIP Shot List
                    </span>
                    <button
                      type="button"
                      onClick={addShotRow}
                      className="text-xs font-bold text-[#1B365D] hover:underline"
                    >
                      + Tambah Daftar Foto
                    </button>
                  </div>
                  {(form.familyShotList || []).map((sh, idx) => (
                    <div key={sh.id} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        placeholder="Mis: Mempelai + Orang Tua Kandung Kedua Pihak"
                        value={sh.groupName}
                        onChange={(e) => {
                          const next = [...(form.familyShotList || [])];
                          next[idx] = { ...sh, groupName: e.target.value };
                          setForm({ ...form, familyShotList: next });
                        }}
                        className="col-span-11 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            familyShotList: (form.familyShotList || []).filter(
                              (x) => x.id !== sh.id
                            ),
                          })
                        }
                        className="col-span-1 text-rose-600 flex justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Catatan Teknis Tambahan
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Catatan lighting, rundown khusus, atau request klien..."
                  className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                {editingId ? (
                  <a
                    href={buildGoogleCalendarTemplateUrl(
                      { id: editingId, createdAt: getTodayISO(), ...form },
                      studioSettings.name
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-bold"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>+ Link G-Calendar</span>
                  </a>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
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
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
