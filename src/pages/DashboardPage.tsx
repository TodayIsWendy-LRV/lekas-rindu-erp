import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  CalendarPlus,
  CalendarDays,
  TrendingUp,
  Wallet,
  CreditCard,
  AlertCircle,
  Users,
  Briefcase,
  MapPin,
  Plus,
  FilePlus,
  Receipt,
  UserPlus,
} from 'lucide-react';
import type { AppData, DocStatus, MenuTab } from '../types';
import {
  BULAN_SINGKAT,
  calculateDocTotals,
  formatDateID,
  formatDateWithDayID,
  formatRupiah,
  getStatusBadgeClass,
  getTodayISO,
} from '../utils/formatters';

interface DashboardPageProps {
  data: AppData;
  onNavigate: (tab: MenuTab) => void;
  onQuickAction: (action: 'new-booking' | 'new-quotation' | 'new-expense' | 'new-fee') => void;
  onUpdateDocStatus: (docId: string, status: DocStatus) => void;
}

type ChartMetric = 'omzet' | 'profit' | 'bookings';

export const DashboardPage: React.FC<DashboardPageProps> = ({
  data,
  onNavigate,
  onQuickAction,
  onUpdateDocStatus,
}) => {
  const [selectedYear, setSelectedYear] = useState<'2025' | '2026' | '2027'>('2026');
  const [metric, setMetric] = useState<ChartMetric>('omzet');
  const [fabOpen, setFabOpen] = useState(false);

  const todayISO = getTodayISO();
  const todayText = formatDateWithDayID(new Date());

  const kpi = useMemo(() => {
    const totalBooking = data.bookings.length;
    const booking2026 = data.bookings.filter((b) => b.date.startsWith('2026')).length;

    const activeInvoices = data.billingDocs.filter(
      (d) => d.type === 'Invoice' || d.status === 'Disetujui'
    );

    let totalOmzet = 0;
    let danaDiterima = 0;
    let sisaTagihan = 0;

    activeInvoices.forEach((doc) => {
      if (doc.status === 'Draft') return;
      const { total, paid, remaining } = calculateDocTotals(doc);
      totalOmzet += total;
      danaDiterima += paid;
      sisaTagihan += remaining;
    });

    const totalOps = data.expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalFees = data.freelanceFees.reduce((s, f) => s + (Number(f.amount) || 0), 0);
    const totalPrints = data.printOrders.reduce((s, p) => s + (Number(p.cost) || 0), 0);
    const totalPengeluaran = totalOps + totalFees + totalPrints;

    const profitBersih = totalOmzet - totalPengeluaran;
    const marginPercent = totalOmzet > 0 ? ((profitBersih / totalOmzet) * 100).toFixed(1) : '0.0';

    return {
      totalBooking,
      booking2026,
      totalOmzet,
      danaDiterima,
      sisaTagihan,
      totalPengeluaran,
      totalOps,
      totalFees,
      totalPrints,
      profitBersih,
      marginPercent,
    };
  }, [data]);

  const chartData = useMemo(() => {
    return BULAN_SINGKAT.map((label, idx) => {
      const monthStr = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;

      const monthBookings = data.bookings.filter((b) => b.date.startsWith(monthStr)).length;

      const monthOmzet = data.billingDocs
        .filter(
          (d) =>
            (d.type === 'Invoice' || d.status === 'Disetujui') &&
            d.status !== 'Draft' &&
            (d.eventDate || d.issueDate).startsWith(monthStr)
        )
        .reduce((sum, d) => sum + calculateDocTotals(d).total, 0);

      const monthExpenses =
        data.expenses
          .filter((e) => e.date.startsWith(monthStr))
          .reduce((s, e) => s + e.amount, 0) +
        data.freelanceFees
          .filter((f) => f.date.startsWith(monthStr))
          .reduce((s, f) => s + f.amount, 0) +
        data.printOrders
          .filter((p) => p.orderDate.startsWith(monthStr))
          .reduce((s, p) => s + p.cost, 0);

      const monthProfit = monthOmzet - monthExpenses;

      return {
        bulan: label,
        value:
          metric === 'omzet'
            ? monthOmzet
            : metric === 'profit'
            ? monthProfit
            : monthBookings,
      };
    });
  }, [data, selectedYear, metric]);

  const latestDocs = useMemo(() => {
    return [...data.billingDocs]
      .sort((a, b) => b.issueDate.localeCompare(a.issueDate))
      .slice(0, 5);
  }, [data.billingDocs]);

  const upcomingBookings = useMemo(() => {
    return data.bookings
      .filter((b) => b.date >= todayISO)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 5);
  }, [data.bookings, todayISO]);

  const getBookingPaymentBadge = (bookingId: string) => {
    const linked = data.billingDocs.find((d) => d.bookingId === bookingId);
    return linked ? linked.status : 'Belum Ditagih';
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="rounded-2xl bg-[#1B365D] text-white p-6 md:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-slate-100 mb-3">
              {todayText}
            </span>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              Halo, {data.studioSettings.name}
            </h2>
            <p className="text-sm text-slate-200 mt-1.5 max-w-2xl leading-relaxed">
              Pantau jadwal pemotretan, arus kas client, pelunasan kru freelance, dan progres editing
              dalam satu layar
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => onQuickAction('new-booking')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#1B365D] text-xs font-bold hover:bg-slate-100 shadow-sm transition-all"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>+ Booking Baru</span>
            </button>
            <button
              onClick={() => onNavigate('booking')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 transition-all"
            >
              <CalendarDays className="w-4 h-4" />
              <span>Cek Kalender</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Total Booking
            </p>
            <div className="w-9 h-9 rounded-lg bg-[#1B365D]/10 text-[#1B365D] flex items-center justify-center">
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#1E293B] mt-3 tabular-nums">
            {kpi.totalBooking} Event
          </p>
          <p className="text-xs text-[#64748B] mt-1 tabular-nums">
            {kpi.booking2026} event terdaftar di tahun 2026
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Total Omzet
            </p>
            <div className="w-9 h-9 rounded-lg bg-[#1B365D]/10 text-[#1B365D] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#1E293B] mt-3 tabular-nums">
            {formatRupiah(kpi.totalOmzet)}
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            Akumulasi seluruh invoice aktif & disetujui
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Dana Diterima
            </p>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 mt-3 tabular-nums">
            {formatRupiah(kpi.danaDiterima)}
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            Total DP + termin + pelunasan masuk
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Sisa Tagihan Client
            </p>
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#B45309] mt-3 tabular-nums">
            {formatRupiah(kpi.sisaTagihan)}
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            Piutang client yang belum dilunasi
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Pengeluaran & Fee Kru
            </p>
            <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#B91C1C] mt-3 tabular-nums">
            {formatRupiah(kpi.totalPengeluaran)}
          </p>
          <p className="text-xs text-[#64748B] mt-1 tabular-nums">
            Ops {formatRupiah(kpi.totalOps)} • Kru {formatRupiah(kpi.totalFees)} • Cetak{' '}
            {formatRupiah(kpi.totalPrints)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Profit Bersih Studio
            </p>
            <div className="w-9 h-9 rounded-lg bg-[#1B365D]/10 text-[#1B365D] flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2.5 mt-3">
            <p className="text-2xl font-extrabold text-[#1B365D] tabular-nums">
              {formatRupiah(kpi.profitBersih)}
            </p>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#D1FAE5] text-[#047857] tabular-nums">
              Margin {kpi.marginPercent}%
            </span>
          </div>
          <p className="text-xs text-[#64748B] mt-1">
            Total Omzet dikurangi Operasional, Fee Kru & Cetak
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-bold text-[#1E293B]">
              Analitik Performa Bulanan
            </h3>
            <p className="text-xs text-[#64748B]">
              Grafik performa studio Januari – Desember tahun {selectedYear}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value as '2025' | '2026' | '2027')}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#334155] focus:outline-none focus:border-[#1B365D]"
            >
              <option value="2025">Tahun 2025</option>
              <option value="2026">Tahun 2026</option>
              <option value="2027">Tahun 2027</option>
            </select>
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value as ChartMetric)}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#334155] focus:outline-none focus:border-[#1B365D]"
            >
              <option value="omzet">Total Omzet (Rp)</option>
              <option value="profit">Profit Bersih (Rp)</option>
              <option value="bookings">Jumlah Booking</option>
            </select>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="bulan"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 11 }}
                tickFormatter={(val) =>
                  metric === 'bookings'
                    ? `${val}`
                    : val >= 1000000
                    ? `${(val / 1000000).toFixed(0)}jt`
                    : `${val}`
                }
              />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #E2E8F0',
                  boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                  fontSize: '12px',
                }}
                formatter={(value: unknown) => {
                  const num = Number(value) || 0;
                  if (metric === 'bookings') return [`${num} Event`, 'Jumlah Booking'];
                  return [
                    formatRupiah(num),
                    metric === 'omzet' ? 'Total Omzet' : 'Profit Bersih',
                  ];
                }}
              />
              <Bar dataKey="value" fill="#1B365D" radius={[6, 6, 0, 0]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#1E293B]">
                Quotation & Invoice Terbaru
              </h3>
              <p className="text-xs text-[#64748B]">5 transaksi terakhir dengan ubah status cepat</p>
            </div>
            <button
              onClick={() => onNavigate('billing')}
              className="text-xs font-bold text-[#1B365D] hover:underline"
            >
              Lihat Semua →
            </button>
          </div>

          <div className="divide-y divide-[#E2E8F0]">
            {latestDocs.map((doc) => {
              const { total } = calculateDocTotals(doc);
              return (
                <div
                  key={doc.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-[#1B365D] tabular-nums">
                        {doc.docNumber}
                      </span>
                      <span className="text-[11px] text-[#64748B]">
                        • {formatDateID(doc.eventDate)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#1E293B] truncate mt-0.5">
                      {doc.clientName}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="text-sm font-bold text-[#1E293B] tabular-nums">
                      {formatRupiah(total)}
                    </span>
                    <select
                      value={doc.status}
                      onChange={(e) => onUpdateDocStatus(doc.id, e.target.value as DocStatus)}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full cursor-pointer focus:outline-none ${getStatusBadgeClass(
                        doc.status
                      )}`}
                    >
                      <option value="Draft">Draft</option>
                      <option value="Belum Dibayar">Belum Dibayar</option>
                      <option value="DP Masuk">DP Masuk</option>
                      <option value="Lunas">Lunas</option>
                      <option value="Jatuh Tempo">Jatuh Tempo</option>
                      <option value="Disetujui">Disetujui</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#1E293B]">
                Jadwal Pemotretan Terdekat
              </h3>
              <p className="text-xs text-[#64748B]">Agenda foto terdekat mulai hari ini</p>
            </div>
            <button
              onClick={() => onNavigate('booking')}
              className="text-xs font-bold text-[#1B365D] hover:underline"
            >
              Buka Kalender →
            </button>
          </div>

          <div className="space-y-3">
            {upcomingBookings.length === 0 ? (
              <p className="text-sm text-[#64748B] py-8 text-center">
                Belum ada jadwal mendatang terdaftar.
              </p>
            ) : (
              upcomingBookings.map((b) => {
                const [, m, d] = b.date.split('-').map(Number);
                const payStatus = getBookingPaymentBadge(b.id);
                return (
                  <div
                    key={b.id}
                    className="flex items-center gap-4 p-3 rounded-xl border border-[#E2E8F0] hover:bg-[#F8FAFC] transition-colors"
                  >
                    <div className="w-12 h-12 rounded-xl bg-[#1B365D] text-white flex flex-col items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-85">
                        {BULAN_SINGKAT[(m || 1) - 1]}
                      </span>
                      <span className="text-lg font-extrabold leading-none tabular-nums">
                        {d}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-[#1E293B] truncate">
                          {b.clientName}
                        </p>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#334155] text-[10px] font-bold">
                          {b.category}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] flex items-center gap-1 truncate mt-0.5">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {b.location} • {b.startTime}-{b.endTime}
                        </span>
                      </p>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${getStatusBadgeClass(
                        payStatus
                      )}`}
                    >
                      {payStatus}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="fixed bottom-6 right-6 z-40 print:hidden">
        {fabOpen && (
          <div className="mb-3 flex flex-col items-end gap-2">
            <button
              onClick={() => {
                setFabOpen(false);
                onQuickAction('new-booking');
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] shadow-lg text-xs font-bold text-[#1B365D] hover:bg-slate-50"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Tambah Booking</span>
            </button>
            <button
              onClick={() => {
                setFabOpen(false);
                onQuickAction('new-quotation');
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] shadow-lg text-xs font-bold text-[#1B365D] hover:bg-slate-50"
            >
              <FilePlus className="w-4 h-4" />
              <span>Buat Quotation</span>
            </button>
            <button
              onClick={() => {
                setFabOpen(false);
                onQuickAction('new-expense');
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] shadow-lg text-xs font-bold text-[#1B365D] hover:bg-slate-50"
            >
              <Receipt className="w-4 h-4" />
              <span>Catat Pengeluaran</span>
            </button>
            <button
              onClick={() => {
                setFabOpen(false);
                onQuickAction('new-fee');
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] shadow-lg text-xs font-bold text-[#1B365D] hover:bg-slate-50"
            >
              <UserPlus className="w-4 h-4" />
              <span>Catat Fee Freelance</span>
            </button>
          </div>
        )}

        <button
          onClick={() => setFabOpen((o) => !o)}
          className="w-14 h-14 rounded-full bg-[#1B365D] hover:bg-[#132744] text-white shadow-xl flex items-center justify-center transition-transform active:scale-95"
          aria-label="Aksi Cepat"
        >
          <Plus className={`w-6 h-6 transition-transform ${fabOpen ? 'rotate-45' : ''}`} />
        </button>
      </div>
    </div>
  );
};