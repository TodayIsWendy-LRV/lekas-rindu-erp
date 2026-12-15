import React, { useState } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Clock,
  Image,
  Users,
  Printer,
  Link2,
  Check,
  X,
} from 'lucide-react';
import type { EventCategory, PackageItem } from '../types';
import { formatRupiah, generateId } from '../utils/formatters';

interface PackagesPageProps {
  packages: PackageItem[];
  workspaceId?: string;
  onSavePackage: (pkg: PackageItem, isNew: boolean) => void;
  onDeletePackage: (id: string) => void;
}

export const PackagesPage: React.FC<PackagesPageProps> = ({
  packages,
  workspaceId,
  onSavePackage,
  onDeletePackage,
}) => {
  const [filterType, setFilterType] = useState<'Semua' | 'Paket Utama' | 'Add-On'>('Semua');
  const [copiedPkgId, setCopiedPkgId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PackageItem | null>(null);
  const [form, setForm] = useState<Omit<PackageItem, 'id'>>({
    name: '',
    type: 'Paket Utama',
    category: 'Wedding',
    price: 0,
    workHours: 5,
    editedPhotos: '100 Foto Edit',
    printDeliverables: 'Link Google Drive',
    crewCount: 2,
    description: '',
  });

  const openModal = (pkg?: PackageItem) => {
    if (pkg) {
      setEditing(pkg);
      setForm({
        name: pkg.name,
        type: pkg.type,
        category: pkg.category,
        price: pkg.price,
        workHours: pkg.workHours,
        editedPhotos: pkg.editedPhotos,
        printDeliverables: pkg.printDeliverables,
        crewCount: pkg.crewCount,
        description: pkg.description,
      });
    } else {
      setEditing(null);
      setForm({
        name: '',
        type: 'Paket Utama',
        category: 'Wedding',
        price: 5000000,
        workHours: 6,
        editedPhotos: '150 Foto Edit',
        printDeliverables: '1 Album Kolase + USB',
        crewCount: 2,
        description: '',
      });
    }
    setModalOpen(true);
  };

  const handleCopyOrderLink = async (pkgId: string) => {
    const wsPart =
      workspaceId && workspaceId !== 'lekas-rindu-main'
        ? `&ws=${encodeURIComponent(workspaceId)}`
        : '';
    const url = `${window.location.origin}/?order=new&pkg=${encodeURIComponent(pkgId)}${wsPart}`;
    await navigator.clipboard.writeText(url);
    setCopiedPkgId(pkgId);
    setTimeout(() => setCopiedPkgId(null), 2000);
  };

  const visiblePackages = packages.filter(
    (p) => filterType === 'Semua' || p.type === filterType
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1B365D]">
            Katalog Paket &amp; Add-On
          </h2>
          <p className="text-xs text-[#64748B]">
            Master daftar harga yang otomatis mengisi dropdown Booking, Quotation, Kalkulator &amp; Form Order Client
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-white border border-[#E2E8F0] p-1">
            {(['Semua', 'Paket Utama', 'Add-On'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  filterType === t ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <button
            onClick={() => openModal()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Paket</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visiblePackages.map((pkg) => (
          <div
            key={pkg.id}
            className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    pkg.type === 'Paket Utama'
                      ? 'bg-[#1B365D]/10 text-[#1B365D]'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {pkg.type} • {pkg.category}
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => openModal(pkg)}
                    className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Hapus ${pkg.name}?`)) onDeletePackage(pkg.id);
                    }}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <h3 className="text-base font-extrabold text-[#1E293B] mt-2">{pkg.name}</h3>
              <p className="text-xl font-extrabold text-[#1B365D] mt-1 tabular-nums">
                {formatRupiah(pkg.price)}
              </p>
              <p className="text-xs text-[#64748B] mt-2 leading-relaxed">{pkg.description}</p>
            </div>

            <div className="space-y-3">
              <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-2 gap-2 text-[11px] text-[#334155]">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>{pkg.workHours > 0 ? `${pkg.workHours} Jam Kerja` : 'Full Event'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>{pkg.crewCount} Kru</span>
                </div>
                <div className="flex items-center gap-1.5 col-span-2">
                  <Image className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                  <span className="truncate">{pkg.editedPhotos}</span>
                </div>
                <div className="flex items-center gap-1.5 col-span-2">
                  <Printer className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                  <span className="truncate">{pkg.printDeliverables}</span>
                </div>
              </div>

              {pkg.type === 'Paket Utama' && (
                <button
                  onClick={() => handleCopyOrderLink(pkg.id)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-[#1B365D]/30 bg-[#F8FAFC] hover:bg-[#1B365D] hover:text-white text-[#1B365D] text-xs font-bold transition-colors"
                >
                  {copiedPkgId === pkg.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Link Order Paket Disalin!</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Salin Link Order Paket Ini</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">
                {editing ? 'Edit Paket / Add-On' : 'Tambah Paket / Add-On Baru'}
              </h3>
              <button onClick={() => setModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSavePackage(
                  { id: editing ? editing.id : generateId('pkg'), ...form },
                  !editing
                );
                setModalOpen(false);
              }}
              className="p-5 space-y-3"
            >
              <input
                required
                placeholder="Nama Paket atau Add-On"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value as PackageItem['type'] })}
                  className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                >
                  <option value="Paket Utama">Paket Utama</option>
                  <option value="Add-On">Add-On</option>
                </select>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value as EventCategory | 'Semua' })
                  }
                  className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                >
                  {['Wedding', 'Prewedding', 'Engagement', 'Wisuda', 'Commercial', 'Family', 'Semua'].map(
                    (c) => <option key={c} value={c}>{c}</option>
                  )}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-[#64748B] mb-1">Harga (Rp)</label>
                  <input
                    type="number"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#64748B] mb-1">Jam Kerja</label>
                  <input
                    type="number"
                    value={form.workHours}
                    onChange={(e) => setForm({ ...form, workHours: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#64748B] mb-1">Jumlah Kru</label>
                  <input
                    type="number"
                    value={form.crewCount}
                    onChange={(e) => setForm({ ...form, crewCount: Number(e.target.value) || 1 })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
              <input
                placeholder="Jumlah Foto Edit (mis: 150 Foto Edit Tone)"
                value={form.editedPhotos}
                onChange={(e) => setForm({ ...form, editedPhotos: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <input
                placeholder="Cetak & Deliverables (mis: 1 Album + USB Box)"
                value={form.printDeliverables}
                onChange={(e) => setForm({ ...form, printDeliverables: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Deskripsi fasilitas lengkap..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm"
              />
              <button className="w-full py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold">
                Simpan ke Katalog
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
