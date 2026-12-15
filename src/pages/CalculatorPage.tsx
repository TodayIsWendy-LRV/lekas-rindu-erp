import React, { useEffect, useState } from 'react';
import {
  Calculator,
  Copy,
  Check,
  FilePlus,
  Plus,
  Trash2,
  Delete,
  RotateCcw,
} from 'lucide-react';
import type { Freelancer, LineItem, PackageItem } from '../types';
import { formatRupiah, generateId } from '../utils/formatters';

interface CalculatorPageProps {
  packages: PackageItem[];
  freelancers: Freelancer[];
  onCreateQuotationFromSim: (items: LineItem[], clientName: string, notes: string) => void;
}

export const CalculatorPage: React.FC<CalculatorPageProps> = ({
  packages,
  freelancers,
  onCreateQuotationFromSim,
}) => {
  const [subTab, setSubTab] = useState<'hpp' | 'termin' | 'quick'>('hpp');

  // === SUB-TAB 1: SIMULATOR HPP & PROFIT MARGIN ===
  const [simClientName, setSimClientName] = useState('Calon Client Custom');
  const [selectedPkgId, setSelectedPkgId] = useState(packages[0]?.id || '');
  const [baseSellingPrice, setBaseSellingPrice] = useState(packages[0]?.price || 6500000);
  const [overtimeHours, setOvertimeHours] = useState(0);
  const [overtimeRate, setOvertimeRate] = useState(500000);
  const [gearRentalCost, setGearRentalCost] = useState(500000);
  const [printAlbumCost, setPrintAlbumCost] = useState(650000);
  const [transportCost, setTransportCost] = useState(350000);
  const [simCrews, setSimCrews] = useState<{ id: string; role: string; fee: number }[]>([
    { id: 'sc-1', role: 'Second Photographer', fee: 1200000 },
    { id: 'sc-2', role: 'Editor', fee: 800000 },
  ]);

  const totalOvertimeSell = overtimeHours * overtimeRate;
  const totalCrewHPP = simCrews.reduce((s, c) => s + (Number(c.fee) || 0), 0);
  const totalHPP =
    (Number(gearRentalCost) || 0) +
    (Number(printAlbumCost) || 0) +
    (Number(transportCost) || 0) +
    totalCrewHPP;
  const totalSellingPrice = (Number(baseSellingPrice) || 0) + totalOvertimeSell;
  const recommendedPrice = Math.round(totalHPP / 0.55);
  const estNetProfit = totalSellingPrice - totalHPP;
  const marginPct = totalSellingPrice > 0 ? (estNetProfit / totalSellingPrice) * 100 : 0;

  const marginBadge =
    marginPct < 25
      ? { bg: 'bg-[#FEE2E2] text-[#B91C1C]', label: 'Margin Tipis (<25%)' }
      : marginPct <= 40
      ? { bg: 'bg-[#FEF3C7] text-[#B45309]', label: 'Margin Cukup (25-40%)' }
      : { bg: 'bg-[#D1FAE5] text-[#047857]', label: 'Margin Sehat (>40%)' };

  const handleSendToQuotation = () => {
    const pkg = packages.find((p) => p.id === selectedPkgId);
    const items: LineItem[] = [
      {
        id: generateId('it'),
        description: pkg ? `${pkg.name} (Custom Simulasi)` : 'Paket Foto Custom LEKAS RINDU',
        qty: 1,
        price: Number(baseSellingPrice) || 0,
      },
    ];
    if (overtimeHours > 0) {
      items.push({
        id: generateId('it'),
        description: `Overtime Liputan (${overtimeHours} Jam)`,
        qty: overtimeHours,
        price: overtimeRate,
      });
    }
    onCreateQuotationFromSim(
      items,
      simClientName || 'Calon Client',
      `Estimasi HPP internal: ${formatRupiah(totalHPP)} | Margin: ${marginPct.toFixed(1)}%`
    );
  };

  // === SUB-TAB 2: KALKULATOR DP, TERMIN & PAJAK ===
  const [termTotal, setTermTotal] = useState(16500000);
  const [discountMode, setDiscountMode] = useState<'rp' | 'pct'>('rp');
  const [discountVal, setDiscountVal] = useState(500000);
  const [dpPct, setDpPct] = useState(50);
  const [t2Pct, setT2Pct] = useState(25);
  const [t3Pct, setT3Pct] = useState(25);
  const [usePPN, setUsePPN] = useState(false);
  const [usePPh23, setUsePPh23] = useState(false);
  const [copiedTermin, setCopiedTermin] = useState(false);

  const discountRupiah =
    discountMode === 'rp' ? discountVal : Math.round((termTotal * discountVal) / 100);
  const afterDiscount = Math.max(0, termTotal - discountRupiah);
  const ppnAmount = usePPN ? Math.round(afterDiscount * 0.11) : 0;
  const pphAmount = usePPh23 ? Math.round(afterDiscount * 0.02) : 0;
  const grandTotalTermin = afterDiscount + ppnAmount - pphAmount;
  const dpNominal = Math.round((grandTotalTermin * dpPct) / 100);
  const t2Nominal = Math.round((grandTotalTermin * t2Pct) / 100);
  const t3Nominal = Math.max(0, grandTotalTermin - dpNominal - t2Nominal);

  const handleCopyTermin = async () => {
    const text = `*Rincian Skema Pembayaran — LEKAS RINDU*\n• Harga Paket: ${formatRupiah(
      termTotal
    )}\n• Diskon: -${formatRupiah(discountRupiah)}${
      usePPN ? `\n• PPN 11%: +${formatRupiah(ppnAmount)}` : ''
    }${usePPh23 ? `\n• Potongan PPh 23 (2%): -${formatRupiah(pphAmount)}` : ''}\n• *Total Akhir: ${formatRupiah(
      grandTotalTermin
    )}*\n\n*Jadwal Termin:*\n1. DP (${dpPct}%): *${formatRupiah(
      dpNominal
    )}*\n2. Termin 2 (${t2Pct}%): *${formatRupiah(
      t2Nominal
    )}*\n3. Pelunasan H-3 (${t3Pct}%): *${formatRupiah(t3Nominal)}*`;
    await navigator.clipboard.writeText(text);
    setCopiedTermin(true);
    setTimeout(() => setCopiedTermin(false), 2000);
  };

  // === SUB-TAB 3: KALKULATOR STANDAR NUMERIK + HISTORY ===
  const [calcExpr, setCalcExpr] = useState('0');
  const [calcHistory, setCalcHistory] = useState<{ expr: string; result: string }[]>([]);

  const handleCalcInput = (val: string) => {
    if (val === 'C') {
      setCalcExpr('0');
      return;
    }
    if (val === 'BACK') {
      setCalcExpr((prev) => (prev.length > 1 ? prev.slice(0, -1) : '0'));
      return;
    }
    if (val === '=') {
      try {
        const sanitized = calcExpr.replace(/×/g, '*').replace(/÷/g, '/').replace(/%/g, '/100');
        if (!/^[0-9+\-*/.() ]+$/.test(sanitized)) return;
        const raw = Function(`"use strict"; return (${sanitized})`)();
        if (typeof raw === 'number' && isFinite(raw)) {
          const resStr = String(Number(raw.toFixed(4)));
          setCalcHistory((h) => [{ expr: calcExpr, result: resStr }, ...h.slice(0, 14)]);
          setCalcExpr(resStr);
        }
      } catch {
        setCalcExpr('Error');
      }
      return;
    }
    setCalcExpr((prev) => (prev === '0' || prev === 'Error' ? val : prev + val));
  };

  useEffect(() => {
    if (subTab !== 'quick') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (/^[0-9+\-*/.%()]$/.test(e.key)) {
        e.preventDefault();
        handleCalcInput(e.key);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleCalcInput('=');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleCalcInput('BACK');
      } else if (e.key === 'Escape' || e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCalcInput('C');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [subTab, calcExpr]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1B365D]">
            Kalkulator Bisnis & Estimasi
          </h2>
          <p className="text-xs text-[#64748B]">
            Simulasi HPP margin, skema termin pajak, dan kalkulator hitung cepat harian
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-xl bg-white border border-[#E2E8F0] p-1">
          <button
            onClick={() => setSubTab('hpp')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
              subTab === 'hpp' ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
            }`}
          >
            1. Simulasi Paket & HPP
          </button>
          <button
            onClick={() => setSubTab('termin')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
              subTab === 'termin' ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
            }`}
          >
            2. Pembagian DP, Termin & Pajak
          </button>
          <button
            onClick={() => setSubTab('quick')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
              subTab === 'quick' ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
            }`}
          >
            3. Kalkulator Numerik
          </button>
        </div>
      </div>

      {subTab === 'hpp' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-[#1B365D]">Komponen Biaya & Penawaran</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Nama Calon Client</label>
                <input
                  value={simClientName}
                  onChange={(e) => setSimClientName(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Pilih Paket Dasar</label>
                <select
                  value={selectedPkgId}
                  onChange={(e) => {
                    const p = packages.find((pk) => pk.id === e.target.value);
                    setSelectedPkgId(e.target.value);
                    if (p) setBaseSellingPrice(p.price);
                  }}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                >
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatRupiah(p.price)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Harga Jual Paket (Rp)</label>
                <input
                  type="number"
                  value={baseSellingPrice}
                  onChange={(e) => setBaseSellingPrice(Number(e.target.value) || 0)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm font-bold tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Overtime (Jam)</label>
                  <input
                    type="number"
                    min={0}
                    value={overtimeHours}
                    onChange={(e) => setOvertimeHours(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Tarif/Jam</label>
                  <input
                    type="number"
                    value={overtimeRate}
                    onChange={(e) => setOvertimeRate(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E2E8F0]">
              <p className="text-xs font-bold text-[#1B365D] mb-2">Estimasi Modal / HPP Operasional</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#64748B] mb-1">Sewa Lensa / Drone</label>
                  <input
                    type="number"
                    value={gearRentalCost}
                    onChange={(e) => setGearRentalCost(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#64748B] mb-1">Cetak Album & Frame</label>
                  <input
                    type="number"
                    value={printAlbumCost}
                    onChange={(e) => setPrintAlbumCost(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#64748B] mb-1">Transport & Akomodasi</label>
                  <input
                    type="number"
                    value={transportCost}
                    onChange={(e) => setTransportCost(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#1B365D]">Komponen Fee Kru Freelance</p>
                <button
                  type="button"
                  onClick={() =>
                    setSimCrews((prev) => [
                      ...prev,
                      {
                        id: generateId('sc'),
                        role: freelancers[0]?.role || 'Asisten Lighting',
                        fee: freelancers[0]?.standardRate || 750000,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#1B365D] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Kru
                </button>
              </div>
              {simCrews.map((c, idx) => (
                <div key={c.id} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    value={c.role}
                    onChange={(e) => {
                      const next = [...simCrews];
                      next[idx] = { ...c, role: e.target.value };
                      setSimCrews(next);
                    }}
                    className="col-span-6 rounded-xl border border-[#E2E8F0] px-3 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    value={c.fee}
                    onChange={(e) => {
                      const next = [...simCrews];
                      next[idx] = { ...c, fee: Number(e.target.value) || 0 };
                      setSimCrews(next);
                    }}
                    className="col-span-5 rounded-xl border border-[#E2E8F0] px-3 py-1.5 text-xs text-right tabular-nums"
                  />
                  <button
                    onClick={() => setSimCrews(simCrews.filter((x) => x.id !== c.id))}
                    className="col-span-1 text-rose-600 flex justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-sm flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#1B365D]">Ringkasan Profit Event</h3>
                <span className={`px-3 py-1 rounded-full text-[11px] font-bold ${marginBadge.bg}`}>
                  {marginBadge.label}
                </span>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <span className="text-[#475569]">Total HPP / Modal Event</span>
                  <span className="font-extrabold text-[#B91C1C] tabular-nums">
                    {formatRupiah(totalHPP)}
                  </span>
                </div>
                <div className="flex justify-between p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <span className="text-[#475569]">Rekomendasi Harga (Margin 45%)</span>
                  <span className="font-bold text-[#1B365D] tabular-nums">
                    {formatRupiah(recommendedPrice)}
                  </span>
                </div>
                <div className="flex justify-between p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <span className="text-[#475569]">Total Harga Penawaran</span>
                  <span className="font-extrabold text-[#1E293B] tabular-nums">
                    {formatRupiah(totalSellingPrice)}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-[#1B365D] text-white">
                  <p className="text-xs text-slate-200">Estimasi Profit Bersih Studio</p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-2xl font-extrabold tabular-nums">
                      {formatRupiah(estNetProfit)}
                    </span>
                    <span className="text-sm font-bold tabular-nums">
                      {marginPct.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={handleSendToQuotation}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#1B365D] hover:bg-[#132744] text-white text-xs font-bold shadow-sm"
            >
              <FilePlus className="w-4 h-4" />
              <span>Jadikan Quotation Sekarang</span>
            </button>
          </div>
        </div>
      )}

      {subTab === 'termin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-[#1B365D]">Pengaturan Skema Pembayaran</h3>
            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">
                Total Nilai Paket (Rp)
              </label>
              <input
                type="number"
                value={termTotal}
                onChange={(e) => setTermTotal(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm font-bold tabular-nums"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-1">
                <label className="block text-xs font-bold text-[#334155] mb-1">Tipe Diskon</label>
                <select
                  value={discountMode}
                  onChange={(e) => setDiscountMode(e.target.value as 'rp' | 'pct')}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                >
                  <option value="rp">Nominal (Rp)</option>
                  <option value="pct">Persen (%)</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-bold text-[#334155] mb-1">Nilai Diskon</label>
                <input
                  type="number"
                  min={0}
                  value={discountVal}
                  onChange={(e) => setDiscountVal(Number(e.target.value) || 0)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">DP (%)</label>
                <input
                  type="number"
                  value={dpPct}
                  onChange={(e) => setDpPct(Number(e.target.value) || 0)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Termin 2 (%)</label>
                <input
                  type="number"
                  value={t2Pct}
                  onChange={(e) => setT2Pct(Number(e.target.value) || 0)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Pelunasan (%)</label>
                <input
                  type="number"
                  value={t3Pct}
                  onChange={(e) => setT3Pct(Number(e.target.value) || 0)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={usePPN}
                  onChange={(e) => setUsePPN(e.target.checked)}
                  className="rounded"
                />
                <span>Tambah PPN 11% (Klien Korporat)</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={usePPh23}
                  onChange={(e) => setUsePPh23(e.target.checked)}
                  className="rounded"
                />
                <span>Potong PPh 23 (2%)</span>
              </label>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-[#1B365D]">Hasil Rincian Termin Client</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Harga Awal</span>
                  <span className="font-semibold tabular-nums">{formatRupiah(termTotal)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Diskon</span>
                  <span className="font-semibold tabular-nums">-{formatRupiah(discountRupiah)}</span>
                </div>
                {usePPN && (
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">PPN 11%</span>
                    <span className="font-semibold tabular-nums">+{formatRupiah(ppnAmount)}</span>
                  </div>
                )}
                {usePPh23 && (
                  <div className="flex justify-between text-rose-700">
                    <span>Potongan PPh 23 (2%)</span>
                    <span className="font-semibold tabular-nums">-{formatRupiah(pphAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-[#E2E8F0] text-base font-extrabold text-[#1B365D]">
                  <span>Grand Total</span>
                  <span className="tabular-nums">{formatRupiah(grandTotalTermin)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3">
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <p className="text-[11px] font-bold text-[#64748B]">DP ({dpPct}%)</p>
                  <p className="text-sm font-extrabold text-[#1B365D] mt-0.5 tabular-nums">
                    {formatRupiah(dpNominal)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <p className="text-[11px] font-bold text-[#64748B]">Termin 2 ({t2Pct}%)</p>
                  <p className="text-sm font-extrabold text-[#1B365D] mt-0.5 tabular-nums">
                    {formatRupiah(t2Nominal)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <p className="text-[11px] font-bold text-[#64748B]">Pelunasan ({t3Pct}%)</p>
                  <p className="text-sm font-extrabold text-[#1B365D] mt-0.5 tabular-nums">
                    {formatRupiah(t3Nominal)}
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={handleCopyTermin}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#1B365D] hover:bg-[#132744] text-white text-xs font-bold"
            >
              {copiedTermin ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Tersalin ke Clipboard! Siap Paste ke WhatsApp</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Salin Rincian ke Clipboard</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {subTab === 'quick' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#64748B] flex items-center gap-1.5">
                <Calculator className="w-4 h-4" /> Support Keyboard (0-9, +, -, *, /, Enter, Esc)
              </span>
            </div>
            <div className="p-4 rounded-xl bg-[#1B365D] text-white text-right mb-4">
              <p className="text-xs text-slate-300 h-4">{calcHistory[0]?.expr || ''}</p>
              <p className="text-3xl font-extrabold tabular-nums truncate mt-1">{calcExpr}</p>
            </div>
            <div className="grid grid-cols-4 gap-2.5">
              {[
                'C', '(', ')', '÷',
                '7', '8', '9', '×',
                '4', '5', '6', '-',
                '1', '2', '3', '+',
                '0', '.', '%', '=',
              ].map((btn) => (
                <button
                  key={btn}
                  onClick={() => handleCalcInput(btn)}
                  className={`py-3.5 rounded-xl text-sm font-bold transition-all active:scale-95 ${
                    btn === '='
                      ? 'bg-[#1B365D] text-white hover:bg-[#132744]'
                      : btn === 'C'
                      ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                      : ['÷', '×', '-', '+'].includes(btn)
                      ? 'bg-slate-100 text-[#1B365D] hover:bg-slate-200'
                      : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#1E293B] hover:bg-slate-100'
                  }`}
                >
                  {btn}
                </button>
              ))}
              <button
                onClick={() => handleCalcInput('BACK')}
                className="col-span-4 py-2.5 rounded-xl bg-slate-100 text-[#334155] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-slate-200"
              >
                <Delete className="w-4 h-4" /> Hapus 1 Digit (Backspace)
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-sm flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-extrabold text-[#1B365D]">Riwayat Perhitungan</h3>
              {calcHistory.length > 0 && (
                <button
                  onClick={() => setCalcHistory([])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Bersihkan
                </button>
              )}
            </div>
            {calcHistory.length === 0 ? (
              <p className="text-xs text-[#64748B] py-12 text-center">
                Belum ada riwayat perhitungan. Tekan "=" atau Enter untuk menyimpan hasil.
              </p>
            ) : (
              <div className="space-y-2 overflow-y-auto max-h-80">
                {calcHistory.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCalcExpr(item.result)}
                    className="w-full p-3 rounded-xl border border-[#E2E8F0] hover:bg-[#F8FAFC] flex items-center justify-between text-left"
                  >
                    <span className="text-xs text-[#64748B] tabular-nums">{item.expr} =</span>
                    <span className="text-sm font-extrabold text-[#1B365D] tabular-nums">
                      {item.result}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};