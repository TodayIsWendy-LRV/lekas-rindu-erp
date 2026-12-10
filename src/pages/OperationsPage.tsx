import React, { useMemo, useState } from 'react';
import { Plus, AlertTriangle, Edit2, Trash2, Camera, Printer, X } from 'lucide-react';
import type { Booking, GearItem, GearStatus, PrintOrder, PrintStatus } from '../types';
import {
  formatDateID,
  formatRupiah,
  generateId,
  getStatusBadgeClass,
  getTodayISO,
} from '../utils/formatters';

interface OperationsPageProps {
  gears: GearItem[];
  printOrders: PrintOrder[];
  bookings: Booking[];
  onSaveGear: (gear: GearItem, isNew: boolean) => void;
  onDeleteGear: (id: string) => void;
  onSavePrintOrder: (order: PrintOrder, isNew: boolean) => void;
  onDeletePrintOrder: (id: string) => void;
}

export const OperationsPage: React.FC<OperationsPageProps> = ({
  gears,
  printOrders,
  bookings,
  onSaveGear,
  onDeleteGear,
  onSavePrintOrder,
  onDeletePrintOrder,
}) => {
  const [subTab, setSubTab] = useState<'gear' | 'print'>('gear');

  const [gearModal, setGearModal] = useState(false);
  const [editingGear, setEditingGear] = useState<GearItem | null>(null);
  const [gearForm, setGearForm] = useState<Omit<GearItem, 'id'>>({
    name: '',
    category: 'Kamera',
    serialCode: '',
    status: 'Tersedia di Studio',
    assignedBookingId: '',
    notes: '',
  });

  const [printModal, setPrintModal] = useState(false);
  const [editingPrint, setEditingPrint] = useState<PrintOrder | null>(null);
  const [printForm, setPrintForm] = useState<Omit<PrintOrder, 'id'>>({
    bookingId: '',
    clientName: '',
    vendorName: 'Colorama Print Lab Jakarta',
    itemDescription: '',
    cost: 0,
    status: 'Belum Diproses',
    orderDate: getTodayISO(),
    estimatedDoneDate: getTodayISO(),
    notes: '',
  });

  const openGearModal = (g?: GearItem) => {
    if (g) {
      setEditingGear(g);
      setGearForm({
        name: g.name,
        category: g.category,
        serialCode: g.serialCode,
        status: g.status,
        assignedBookingId: g.assignedBookingId || '',
        notes: g.notes,
      });
    } else {
      setEditingGear(null);
      setGearForm({
        name: '',
        category: 'Kamera',
        serialCode: '',
        status: 'Tersedia di Studio',
        assignedBookingId: '',
        notes: '',
      });
    }
    setGearModal(true);
  };

  const openPrintModal = (p?: PrintOrder) => {
    if (p) {
      setEditingPrint(p);
      setPrintForm({
        bookingId: p.bookingId,
        clientName: p.clientName,
        vendorName: p.vendorName,
        itemDescription: p.itemDescription,
        cost: p.cost,
        status: p.status,
        orderDate: p.orderDate,
        estimatedDoneDate: p.estimatedDoneDate,
        notes: p.notes,
      });
    } else {
      const firstBkg = bookings[0];
      setEditingPrint(null);
      setPrintForm({
        bookingId: firstBkg?.id || '',
        clientName: firstBkg?.clientName || '',
        vendorName: 'Colorama Print Lab Jakarta',
        itemDescription: '',
        cost: 0,
        status: 'Belum Diproses',
        orderDate: getTodayISO(),
        estimatedDoneDate: getTodayISO(),
        notes: '',
      });
    }
    setPrintModal(true);
  };

  const gearWarning = useMemo(() => {
    if (!gearForm.assignedBookingId) return null;
    const targetBkg = bookings.find((b) => b.id === gearForm.assignedBookingId);
    if (!targetBkg) return null;
    if (gearForm.status === 'Sedang Servis') {
      return 'Alat ini berstatus "Sedang Servis", pastikan sudah selesai servis sebelum hari acara.';
    }
    const otherOnSameDate = gears.filter((g) => {
      if (g.id === editingGear?.id || !g.assignedBookingId) return false;
      const b = bookings.find((bk) => bk.id === g.assignedBookingId);
      return b && b.date === targetBkg.date && g.serialCode === gearForm.serialCode;
    });
    if (otherOnSameDate.length > 0) {
      return `Bentrok alat terdeteksi pada tanggal ${formatDateID(targetBkg.date)}!`;
    }
    return null;
  }, [gearForm, bookings, gears, editingGear]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1B365D]">
            Inventaris Gear & Produksi Cetak
          </h2>
          <p className="text-xs text-[#64748B]">
            Cegah bentrok pemakaian kamera/lensa & lacak produksi album ke vendor cetak
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white border border-[#E2E8F0] p-1">
          <button
            onClick={() => setSubTab('gear')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold ${
              subTab === 'gear' ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Inventaris Gear Studio</span>
          </button>
          <button
            onClick={() => setSubTab('print')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold ${
              subTab === 'print' ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Vendor Cetak & Album</span>
          </button>
        </div>
      </div>

      {subTab === 'gear' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => openGearModal()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Gear Studio</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {gears.map((g) => {
              const assignedBkg = bookings.find((b) => b.id === g.assignedBookingId);
              return (
                <div
                  key={g.id}
                  className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                          {g.category} • {g.serialCode}
                        </span>
                        <h3 className="text-sm font-extrabold text-[#1E293B] mt-0.5">{g.name}</h3>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${getStatusBadgeClass(
                          g.status
                        )}`}
                      >
                        {g.status}
                      </span>
                    </div>

                    {assignedBkg && (
                      <div className="mt-3 p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
                        <p className="font-bold text-[#1B365D]">Ditugaskan ke:</p>
                        <p className="text-[#334155]">
                          {assignedBkg.clientName} ({formatDateID(assignedBkg.date)})
                        </p>
                      </div>
                    )}
                    {g.notes && <p className="text-xs text-[#64748B] mt-2">{g.notes}</p>}
                  </div>

                  <div className="flex justify-end gap-1.5 pt-2 border-t border-[#E2E8F0]">
                    <button
                      onClick={() => openGearModal(g)}
                      className="p-1.5 rounded-lg bg-slate-100 text-[#334155] hover:bg-slate-200"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Hapus gear ${g.name}?`)) onDeleteGear(g.id);
                      }}
                      className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-[#E2E8F0]">
            <p className="text-xs text-[#64748B]">
              Biaya cetak di bawah otomatis terhitung ke dalam total pengeluaran operasional studio.
            </p>
            <button
              onClick={() => openPrintModal()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Order Cetak Baru</span>
            </button>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold uppercase text-[#64748B]">
                  <th className="py-3.5 px-4">Project Client</th>
                  <th className="py-3.5 px-4">Vendor & Item Cetak</th>
                  <th className="py-3.5 px-4">Estimasi Selesai</th>
                  <th className="py-3.5 px-4 text-right">Biaya Cetak</th>
                  <th className="py-3.5 px-4">Status Produksi</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {printOrders.map((po) => (
                  <tr key={po.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-4 font-bold text-[#1E293B]">{po.clientName}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#1B365D] text-xs">{po.vendorName}</p>
                      <p className="text-xs text-[#475569]">{po.itemDescription}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#475569]">
                      {formatDateID(po.estimatedDoneDate)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-[#B91C1C] tabular-nums">
                      {formatRupiah(po.cost)}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={po.status}
                        onChange={(e) =>
                          onSavePrintOrder({ ...po, status: e.target.value as PrintStatus }, false)
                        }
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full cursor-pointer ${getStatusBadgeClass(
                          po.status
                        )}`}
                      >
                        <option value="Belum Diproses">Belum Diproses</option>
                        <option value="Proses Cetak">Proses Cetak</option>
                        <option value="Selesai/Ready">Selesai/Ready</option>
                        <option value="Diserahkan ke Client">Diserahkan ke Client</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex gap-1.5">
                        <button
                          onClick={() => openPrintModal(po)}
                          className="p-1.5 rounded-lg bg-slate-100 text-[#334155]"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onDeletePrintOrder(po.id)}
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

      {gearModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">{editingGear ? 'Edit Gear Studio' : 'Tambah Gear'}</h3>
              <button onClick={() => setGearModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveGear(
                  { id: editingGear ? editingGear.id : generateId('gear'), ...gearForm },
                  !editingGear
                );
                setGearModal(false);
              }}
              className="p-5 space-y-3"
            >
              {gearWarning && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{gearWarning}</span>
                </div>
              )}
              <input
                required
                placeholder="Nama Alat (mis: Sony A7 IV)"
                value={gearForm.name}
                onChange={(e) => setGearForm({ ...gearForm, name: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={gearForm.category}
                  onChange={(e) =>
                    setGearForm({ ...gearForm, category: e.target.value as GearItem['category'] })
                  }
                  className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                >
                  <option value="Kamera">Kamera</option>
                  <option value="Lensa">Lensa</option>
                  <option value="Lighting">Lighting</option>
                  <option value="Drone">Drone</option>
                  <option value="Audio & Memori">Audio & Memori</option>
                </select>
                <input
                  placeholder="Kode / Serial"
                  value={gearForm.serialCode}
                  onChange={(e) => setGearForm({ ...gearForm, serialCode: e.target.value })}
                  className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
              <select
                value={gearForm.status}
                onChange={(e) => setGearForm({ ...gearForm, status: e.target.value as GearStatus })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              >
                <option value="Tersedia di Studio">Tersedia di Studio</option>
                <option value="Dipakai Event">Dipakai Event</option>
                <option value="Sedang Servis">Sedang Servis</option>
              </select>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Tugaskan ke Jadwal Pemotretan (Opsional)
                </label>
                <select
                  value={gearForm.assignedBookingId || ''}
                  onChange={(e) =>
                    setGearForm({
                      ...gearForm,
                      assignedBookingId: e.target.value,
                      status: e.target.value ? 'Dipakai Event' : 'Tersedia di Studio',
                    })
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                >
                  <option value="">-- Tidak Ditugaskan --</option>
                  {bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.clientName} ({formatDateID(b.date)})
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                placeholder="Catatan kondisi alat..."
                value={gearForm.notes}
                onChange={(e) => setGearForm({ ...gearForm, notes: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm"
              />
              <button className="w-full py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold">
                Simpan Inventaris
              </button>
            </form>
          </div>
        </div>
      )}

      {printModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">
                {editingPrint ? 'Edit Order Cetak' : 'Tambah Order Cetak Vendor'}
              </h3>
              <button onClick={() => setPrintModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSavePrintOrder(
                  { id: editingPrint ? editingPrint.id : generateId('prt'), ...printForm },
                  !editingPrint
                );
                setPrintModal(false);
              }}
              className="p-5 space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Pilih Project</label>
                <select
                  value={printForm.bookingId}
                  onChange={(e) => {
                    const b = bookings.find((bk) => bk.id === e.target.value);
                    setPrintForm({
                      ...printForm,
                      bookingId: e.target.value,
                      clientName: b?.clientName || printForm.clientName,
                    });
                  }}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                >
                  {bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.clientName} ({formatDateID(b.date)})
                    </option>
                  ))}
                </select>
              </div>
              <input
                required
                placeholder="Nama Vendor Cetak"
                value={printForm.vendorName}
                onChange={(e) => setPrintForm({ ...printForm, vendorName: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Item Cetak (mis: 2 Album + 2 Kanvas 40x60)"
                value={printForm.itemDescription}
                onChange={(e) => setPrintForm({ ...printForm, itemDescription: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-[#64748B] mb-1">Biaya Cetak (Rp)</label>
                  <input
                    type="number"
                    required
                    value={printForm.cost}
                    onChange={(e) => setPrintForm({ ...printForm, cost: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#64748B] mb-1">Estimasi Selesai</label>
                  <input
                    type="date"
                    value={printForm.estimatedDoneDate}
                    onChange={(e) =>
                      setPrintForm({ ...printForm, estimatedDoneDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button className="w-full py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold">
                Simpan Order Cetak
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};