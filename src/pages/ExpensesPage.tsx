import React, { useMemo, useState } from 'react';
import {
  Plus,
  CheckCircle2,
  Trash2,
  Edit2,
  UserPlus,
  Receipt,
  Link2,
  Check,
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
    accountInfo: '',
    standardRate: 1000000,
  });

  const [feeModal, setFeeModal] = useState(false);
  const [feeForm, setFeeForm] = useState<Omit<FreelanceFee, 'id'>>({
    freelancerId: '',
    freelancerName: '',
    role: '',
    bookingId: '',
    eventLabel: '',
    date: getTodayISO(),
    amount: 0,
    status: 'Belum Dibayar',
    notes: '',
  });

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
        accountInfo: f.accountInfo,
        standardRate: f.standardRate,
      });
    } else {
      setEditingCrew(null);
      setCrewForm({
        name: '',
        role: 'Second Photographer',
        whatsapp: '',
        accountInfo: '',
        standardRate: 1000000,
      });
    }
    setCrewModal(true);
  };

  const openNewFee = () => {
    const firstCrew = freelancers[0];
    const firstBkg = bookings[0];
    setFeeForm({
      freelancerId: firstCrew?.id || '',
      freelancerName: firstCrew?.name || '',
      role: firstCrew?.role || '',
      bookingId: firstBkg?.id || '',
      eventLabel: firstBkg ? `${firstBkg.category} ${firstBkg.clientName}` : '',
      date: firstBkg?.date || getTodayISO(),
      amount: firstCrew?.standardRate || 1000000,
      status: 'Belum Dibayar',
      notes: '',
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

  const handleCopyCrewPortal = async (crewId: string) => {
    const wsPart =
      workspaceId && workspaceId !== 'lekas-rindu-main'
        ? `&ws=${encodeURIComponent(workspaceId)}`
        : '';
    const url = `${window.location.origin}/?crew=${encodeURIComponent(crewId)}${wsPart}`;
    await navigator.clipboard.writeText(url);
    setCopiedCrewId(crewId);
    setTimeout(() => setCopiedCrewId(null), 2000);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1B365D]">
            Pengeluaran &amp; Fee Freelance
          </h2>
          <p className="text-xs text-[#64748B]">
            Terhubung langsung ke perhitungan Profit Bersih Studio &amp; Portal Jadwal Kru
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

          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-x-auto">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0]">
              <h3 className="text-sm font-bold text-[#1E293B]">
                Daftar Penugasan &amp; Pelunasan Fee Freelance
              </h3>
            </div>
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold uppercase text-[#64748B]">
                  <th className="py-3 px-4">Nama Kru</th>
                  <th className="py-3 px-4">Event / Tanggal</th>
                  <th className="py-3 px-4 text-right">Nominal Fee</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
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
                        <p className="font-medium text-[#334155]">{fee.eventLabel}</p>
                        <p className="text-xs text-[#64748B]">{formatDateID(fee.date)}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-[#1B365D] tabular-nums">
                        {formatRupiah(fee.amount)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${getStatusBadgeClass(
                            fee.status
                          )}`}
                        >
                          {fee.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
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
                              {fee.status === 'Belum Dibayar' ? 'Tandai Lunas' : 'Batalkan Lunas'}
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
              {freelancers.map((fr) => (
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
                  </div>
                  <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                    <p className="text-xs font-extrabold text-[#1B365D] tabular-nums">
                      Tarif Standar: {formatRupiah(fr.standardRate)}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopyCrewPortal(fr.id)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-white border border-[#1B365D]/30 text-[#1B365D] hover:bg-[#1B365D] hover:text-white text-[11px] font-bold transition-colors"
                    >
                      {copiedCrewId === fr.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Link Jadwal Kru Disalin!</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="w-3.5 h-3.5" />
                          <span>Salin Link Portal Jadwal Kru</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">{editingCrew ? 'Edit Data Kru' : 'Tambah Kru Freelance'}</h3>
              <button onClick={() => setCrewModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveFreelancer(
                  { id: editingCrew ? editingCrew.id : generateId('fr'), ...crewForm },
                  !editingCrew
                );
                setCrewModal(false);
              }}
              className="p-5 space-y-3"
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
                placeholder="No. Rekening / E-Wallet"
                value={crewForm.accountInfo}
                onChange={(e) => setCrewForm({ ...crewForm, accountInfo: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="Tarif Standar (Rp)"
                value={crewForm.standardRate}
                onChange={(e) => setCrewForm({ ...crewForm, standardRate: Number(e.target.value) || 0 })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
              />
              <button className="w-full py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold">
                Simpan Kru
              </button>
            </form>
          </div>
        </div>
      )}

      {feeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">Catat Fee Freelance Event</h3>
              <button onClick={() => setFeeModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveFee({ id: generateId('fee'), ...feeForm }, true);
                setFeeModal(false);
              }}
              className="p-5 space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Pilih Kru</label>
                <select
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
                      setFeeForm({
                        ...feeForm,
                        bookingId: b.id,
                        eventLabel: `${b.category} ${b.clientName}`,
                        date: b.date,
                      });
                    }
                  }}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                >
                  {bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.clientName} — {formatDateID(b.date)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Nominal Fee (Rp)</label>
                <input
                  type="number"
                  required
                  value={feeForm.amount}
                  onChange={(e) => setFeeForm({ ...feeForm, amount: Number(e.target.value) || 0 })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <button className="w-full py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold">
                Simpan Fee Freelance
              </button>
            </form>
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
