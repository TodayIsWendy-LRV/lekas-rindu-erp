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
  FileSpreadsheet,
  FileText,
  TrendingUp,
  Award,
  CheckCircle2,
  Wallet,
  Users,
} from 'lucide-react';
import type { AppData, LeadSource } from '../types';
import { calculateDocTotals, formatDateID, formatRupiah } from '../utils/formatters';
import {
  buildAnnualTaxReportRows,
  buildExpensesReportRows,
  buildInvoicesReportRows,
  exportToCSV,
  exportToExcelXLS,
} from '../utils/exportReports';

interface ReportsAnalyticsPageProps {
  data: AppData;
  onToggleReferralPaid: (bookingId: string) => void;
}

const LEAD_SOURCES: LeadSource[] = [
  'Instagram Ads',
  'Instagram Organik',
  'TikTok',
  'WO Rekanan',
  'Referral Client',
  'Google / Website',
  'Lainnya',
];

export const ReportsAnalyticsPage: React.FC<ReportsAnalyticsPageProps> = ({
  data,
  onToggleReferralPaid,
}) => {
  const [subTab, setSubTab] = useState<'tax' | 'referral'>('tax');
  const [year, setYear] = useState<'2025' | '2026' | '2027'>('2026');

  const annualReport = useMemo(() => buildAnnualTaxReportRows(data, year), [data, year]);
  const totalRow = annualReport.rows[annualReport.rows.length - 1];

  const sourceAnalytics = useMemo(() => {
    const map: Record<LeadSource, { source: LeadSource; count: number; omzet: number; commission: number }> = {
      'Instagram Ads': { source: 'Instagram Ads', count: 0, omzet: 0, commission: 0 },
      'Instagram Organik': { source: 'Instagram Organik', count: 0, omzet: 0, commission: 0 },
      TikTok: { source: 'TikTok', count: 0, omzet: 0, commission: 0 },
      'WO Rekanan': { source: 'WO Rekanan', count: 0, omzet: 0, commission: 0 },
      'Referral Client': { source: 'Referral Client', count: 0, omzet: 0, commission: 0 },
      'Google / Website': { source: 'Google / Website', count: 0, omzet: 0, commission: 0 },
      Lainnya: { source: 'Lainnya', count: 0, omzet: 0, commission: 0 },
    };

    data.bookings
      .filter((b) => b.date.startsWith(year))
      .forEach((b) => {
        const src: LeadSource = b.leadSource || 'Lainnya';
        const linkedDoc = data.billingDocs.find(
          (d) => d.bookingId === b.id && d.type === 'Invoice' && d.status !== 'Draft'
        );
        const omzet = linkedDoc ? calculateDocTotals(linkedDoc).total : 0;
        map[src].count += 1;
        map[src].omzet += omzet;
        map[src].commission += Number(b.referralCommission) || 0;
      });

    return LEAD_SOURCES.map((s) => map[s]);
  }, [data, year]);

  const bestChannel = useMemo(() => {
    return [...sourceAnalytics].sort((a, b) => b.omzet - a.omzet)[0];
  }, [sourceAnalytics]);

  const referralBookings = useMemo(() => {
    return data.bookings
      .filter(
        (b) =>
          b.date.startsWith(year) &&
          (b.referralPartner || (Number(b.referralCommission) || 0) > 0 || b.leadSource === 'WO Rekanan' || b.leadSource === 'Referral Client')
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.bookings, year]);

  const commissionStats = useMemo(() => {
    const unpaid = referralBookings
      .filter((b) => !b.referralPaid)
      .reduce((s, b) => s + (Number(b.referralCommission) || 0), 0);
    const paid = referralBookings
      .filter((b) => b.referralPaid)
      .reduce((s, b) => s + (Number(b.referralCommission) || 0), 0);
    return { unpaid, paid };
  }, [referralBookings]);

  const handleExportReferralReport = (format: 'xls' | 'csv') => {
    const headers = [
      'Tanggal Acara',
      'Nama Client',
      'Sumber Client',
      'Nama Partner / Pemberi Referral',
      'Komisi Referral (Rp)',
      'Status Komisi',
    ];
    const rows: (string | number)[][] = referralBookings.map((b) => [
      formatDateID(b.date),
      b.clientName,
      b.leadSource || 'Lainnya',
      b.referralPartner || '-',
      Number(b.referralCommission) || 0,
      b.referralPaid ? 'Sudah Dibayar' : 'Belum Dibayar',
    ]);
    if (format === 'csv') {
      exportToCSV(`lekas-rindu-referral-${year}.csv`, headers, rows);
    } else {
      exportToExcelXLS(
        `lekas-rindu-referral-${year}.xls`,
        `Rekap Sumber Client & Komisi Referral ${year} — LEKAS RINDU`,
        headers,
        rows,
        [4]
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1B365D]">
            Laporan Pajak, Pembukuan & Sumber Client
          </h2>
          <p className="text-xs text-[#64748B]">
            Export data ke Excel / CSV untuk akuntansi & pantau performa marketing serta komisi referral
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={year}
            onChange={(e) => setYear(e.target.value as '2025' | '2026' | '2027')}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-bold text-[#1B365D]"
          >
            <option value="2025">Tahun 2025</option>
            <option value="2026">Tahun 2026</option>
            <option value="2027">Tahun 2027</option>
          </select>
          <div className="inline-flex rounded-xl bg-white border border-[#E2E8F0] p-1">
            <button
              onClick={() => setSubTab('tax')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                subTab === 'tax' ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
              }`}
            >
              Pembukuan & Pajak
            </button>
            <button
              onClick={() => setSubTab('referral')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                subTab === 'referral' ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
              }`}
            >
              Sumber Client & Referral
            </button>
          </div>
        </div>
      </div>

      {subTab === 'tax' ? (
        <div className="space-y-6">
          {/* KPI Pajak Tahunan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
              <p className="text-xs font-bold text-[#64748B] uppercase">Omzet Tahun {year}</p>
              <p className="text-xl font-extrabold text-[#1B365D] mt-2 tabular-nums">
                {formatRupiah(Number(totalRow[2]))}
              </p>
              <p className="text-[11px] text-[#64748B] mt-1 tabular-nums">
                Cashflow Masuk: {formatRupiah(Number(totalRow[3]))}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
              <p className="text-xs font-bold text-[#64748B] uppercase">Total Beban & Kru</p>
              <p className="text-xl font-extrabold text-[#B91C1C] mt-2 tabular-nums">
                {formatRupiah(
                  Number(totalRow[4]) + Number(totalRow[5]) + Number(totalRow[6]) + Number(totalRow[7])
                )}
              </p>
              <p className="text-[11px] text-[#64748B] mt-1">
                Ops + Fee Kru + Cetak + Referral
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
              <p className="text-xs font-bold text-[#64748B] uppercase">Profit Bersih {year}</p>
              <p className="text-xl font-extrabold text-emerald-700 mt-2 tabular-nums">
                {formatRupiah(Number(totalRow[8]))}
              </p>
              <p className="text-[11px] text-[#64748B] mt-1">
                Laba bersih sebelum pajak
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
              <p className="text-xs font-bold text-[#64748B] uppercase">
                Estimasi PPh Final (0,5%)
              </p>
              <p className="text-xl font-extrabold text-[#B45309] mt-2 tabular-nums">
                {formatRupiah(Number(totalRow[9]))}
              </p>
              <p className="text-[11px] text-[#64748B] mt-1">
                Simulasi PP 55/2022 UMKM (0,5% x Omzet)
              </p>
            </div>
          </div>

          {/* Kartu Tombol Export Excel & CSV */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-[#1B365D]">
              Export Data Pembukuan ke Excel / CSV
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div>
                  <p className="text-xs font-extrabold text-[#1E293B]">
                    1. Rekap Pembukuan & Pajak {year}
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Ringkasan Jan–Des omzet, beban, profit, & PPh Final 0,5%.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      exportToExcelXLS(
                        `lekas-rindu-pembukuan-pajak-${year}.xls`,
                        `Laporan Pembukuan & Pajak Tahunan ${year} — LEKAS RINDU`,
                        annualReport.headers,
                        annualReport.rows,
                        annualReport.numericCols
                      )
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744]"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel</span>
                  </button>
                  <button
                    onClick={() =>
                      exportToCSV(
                        `lekas-rindu-pembukuan-pajak-${year}.csv`,
                        annualReport.headers,
                        annualReport.rows
                      )
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#1B365D] text-[#1B365D] text-xs font-bold hover:bg-white"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div>
                  <p className="text-xs font-extrabold text-[#1E293B]">
                    2. Detail Invoice & Tagihan {year}
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Seluruh nomor dokumen, nominal, DP masuk, dan piutang client.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      const r = buildInvoicesReportRows(data, year);
                      exportToExcelXLS(
                        `lekas-rindu-invoice-${year}.xls`,
                        `Detail Invoice & Penawaran ${year} — LEKAS RINDU`,
                        r.headers,
                        r.rows,
                        r.numericCols
                      );
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744]"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel</span>
                  </button>
                  <button
                    onClick={() => {
                      const r = buildInvoicesReportRows(data, year);
                      exportToCSV(`lekas-rindu-invoice-${year}.csv`, r.headers, r.rows);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#1B365D] text-[#1B365D] text-xs font-bold hover:bg-white"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div>
                  <p className="text-xs font-extrabold text-[#1E293B]">
                    3. Rincian Pengeluaran & Kru {year}
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Semua biaya operasional studio, fee freelance, dan cetak vendor.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      const r = buildExpensesReportRows(data, year);
                      exportToExcelXLS(
                        `lekas-rindu-pengeluaran-${year}.xls`,
                        `Rincian Pengeluaran & Fee Kru ${year} — LEKAS RINDU`,
                        r.headers,
                        r.rows,
                        r.numericCols
                      );
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744]"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel</span>
                  </button>
                  <button
                    onClick={() => {
                      const r = buildExpensesReportRows(data, year);
                      exportToCSV(`lekas-rindu-pengeluaran-${year}.csv`, r.headers, r.rows);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#1B365D] text-[#1B365D] text-xs font-bold hover:bg-white"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Tabel Bulanan Jan - Des */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold uppercase text-[#64748B]">
                  <th className="py-3.5 px-4">Bulan</th>
                  <th className="py-3.5 px-3 text-center">Event</th>
                  <th className="py-3.5 px-4 text-right">Omzet</th>
                  <th className="py-3.5 px-4 text-right">Cash Masuk</th>
                  <th className="py-3.5 px-4 text-right">Total Beban</th>
                  <th className="py-3.5 px-4 text-right">Profit Bersih</th>
                  <th className="py-3.5 px-4 text-right">PPh 0,5%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {annualReport.rows.map((r, i) => {
                  const isTotal = i === annualReport.rows.length - 1;
                  const totalCost = Number(r[4]) + Number(r[5]) + Number(r[6]) + Number(r[7]);
                  return (
                    <tr
                      key={String(r[0])}
                      className={
                        isTotal ? 'bg-[#1B365D]/5 font-extrabold text-[#1B365D]' : 'hover:bg-[#F8FAFC]'
                      }
                    >
                      <td className="py-3 px-4 font-bold">{r[0]}</td>
                      <td className="py-3 px-3 text-center tabular-nums">{r[1]}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{formatRupiah(Number(r[2]))}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-emerald-700">
                        {formatRupiah(Number(r[3]))}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#B91C1C]">
                        {formatRupiah(totalCost)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold">
                        {formatRupiah(Number(r[8]))}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#B45309]">
                        {formatRupiah(Number(r[9]))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#64748B] uppercase">Sumber Terkuat ({year})</p>
                <Award className="w-4 h-4 text-[#1B365D]" />
              </div>
              <p className="text-lg font-extrabold text-[#1B365D] mt-2">
                {bestChannel && bestChannel.count > 0 ? bestChannel.source : 'Belum Ada Data'}
              </p>
              <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                {bestChannel ? `${bestChannel.count} booking • ${formatRupiah(bestChannel.omzet)}` : '-'}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#64748B] uppercase">Komisi Referral Belum Bayar</p>
                <Wallet className="w-4 h-4 text-[#B91C1C]" />
              </div>
              <p className="text-xl font-extrabold text-[#B91C1C] mt-2 tabular-nums">
                {formatRupiah(commissionStats.unpaid)}
              </p>
              <p className="text-xs text-[#64748B] mt-1">Hak WO / Pemberi Referral</p>
            </div>

            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#64748B] uppercase">Komisi Sudah Dibayar</p>
                <Users className="w-4 h-4 text-emerald-700" />
              </div>
              <p className="text-xl font-extrabold text-emerald-700 mt-2 tabular-nums">
                {formatRupiah(commissionStats.paid)}
              </p>
              <p className="text-xs text-[#64748B] mt-1">Total komisi tersalurkan</p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-sm font-extrabold text-[#1B365D] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  <span>Omzet Berdasarkan Sumber Client ({year})</span>
                </h3>
                <p className="text-xs text-[#64748B]">
                  Lihat saluran promosi mana yang paling menghasilkan untuk LEKAS RINDU
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleExportReferralReport('xls')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1B365D] text-white text-xs font-bold"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Export Excel
                </button>
                <button
                  onClick={() => handleExportReferralReport('csv')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1B365D] text-[#1B365D] text-xs font-bold"
                >
                  <FileText className="w-3.5 h-3.5" /> CSV
                </button>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sourceAnalytics}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="source" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (v >= 1000000 ? `${(v / 1000000).toFixed(0)}jt` : `${v}`)}
                  />
                  <Tooltip
                    formatter={(value: unknown) => [formatRupiah(Number(value) || 0), 'Total Omzet']}
                  />
                  <Bar dataKey="omzet" fill="#1B365D" radius={[6, 6, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tabel Pelacak Komisi Referral */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-x-auto">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0]">
              <h3 className="text-sm font-bold text-[#1E293B]">
                Daftar Referral & Komisi WO Rekanan ({year})
              </h3>
            </div>
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold uppercase text-[#64748B]">
                  <th className="py-3 px-4">Tanggal & Client</th>
                  <th className="py-3 px-4">Sumber & Nama Partner</th>
                  <th className="py-3 px-4 text-right">Komisi Referral</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {referralBookings.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-[#64748B]">
                      Belum ada data referral di tahun {year}. Pilih "WO Rekanan" atau "Referral Client" saat menambah Booking.
                    </td>
                  </tr>
                ) : (
                  referralBookings.map((b) => (
                    <tr key={b.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#1E293B]">{b.clientName}</p>
                        <p className="text-xs text-[#64748B]">{formatDateID(b.date)}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#334155] text-[11px] font-semibold">
                          {b.leadSource || 'Lainnya'}
                        </span>
                        <p className="text-xs font-semibold text-[#1B365D] mt-1">
                          {b.referralPartner || '-'}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-[#1B365D] tabular-nums">
                        {formatRupiah(Number(b.referralCommission) || 0)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            b.referralPaid
                              ? 'bg-[#D1FAE5] text-[#047857]'
                              : 'bg-[#FEE2E2] text-[#B91C1C]'
                          }`}
                        >
                          {b.referralPaid ? 'Sudah Dibayar' : 'Belum Dibayar'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => onToggleReferralPaid(b.id)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold ${
                            b.referralPaid
                              ? 'bg-slate-100 text-[#475569]'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{b.referralPaid ? 'Batalkan' : 'Tandai Dibayar'}</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};