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
  Sparkles,
  User,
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
  const [subTab, setSubTab] = useState<'umum' | 'khusus'>('umum');
  const [filterType, setFilterType] = useState<'Semua' | 'Paket Utama' | 'Add-On'>('Semua');
  const [copiedPkgId, setCopiedPkgId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PackageItem | null>(null);
  const [form, setForm] = useState<Omit<PackageItem, 'id'>>({
    name: '',
    type: 'Paket Utama',
    category: 'Wedding',
    price: 0,
    basePrice: 0,
    accommodationFee: 0,
    clientLabel: '',
    workHours: 5,
    editedPhotos: '100 Foto Edit',
    printDeliverables: 'Link Google Drive',
    crewCount: 2,
    description: '',
  });

  const openModal = (pkg?: PackageItem, forcedType?: PackageItem['type']) => {
    if (pkg) {
      setEditing(pkg);
      setForm({
        name: pkg.name,
        type: pkg.type,
        category: pkg.category,
        price: pkg.price,
        basePrice: pkg.basePrice ?? pkg.price,
        accommodationFee: pkg.accommodationFee ?? 0,
        clientLabel: pkg.clientLabel || '',
        workHours: pkg.workHours,
        editedPhotos: pkg.editedPhotos,
        printDeliverables: pkg.printDeliverables,
        crewCount: pkg.crewCount,
        description: pkg.description,
      });
    } else {
      const targetType = forcedType || (subTab === 'khusus' ? 'Paket Khusus' : 'Paket Utama');
      setEditing(null);
      setForm({
        name: '',
        type: targetType,
        category: 'Wedding',
        price: 5000000,
        basePrice: 5000000,
        accommodationFee: 0,
        clientLabel: '',
        workHours: 6,
        editedPhotos: '150 Foto Edit',
        printDeliverables: 'Link Google Drive',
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

  const umumPackages = packages.filter((p) => p.type !== 'Paket Khusus');
  const khususPackages = packages.filter((p) => p.type === 'Paket Khusus');

  const visiblePackages =
    subTab === 'khusus'
      ? khususPackages
      : umumPackages.filter((p) => filterType === 'Semua' || p.type === filterType);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1B365D]">
            Katalog Paket &amp; Add-On
          </h2>
          <p className="text-xs text-[#64748B]">
            Pisahkan daftar paket umum studio dan paket khusus hasil konsultasi client
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-white border border-[#E2E8F0] p-1">
            <button
              onClick={() => setSubTab('umum')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                subTab === 'umum' ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
              }`}
            >
              Paket Umum &amp; Add-On ({umumPackages.length})
            </button>
            <button
              onClick={() => setSubTab('khusus')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                subTab === 'khusus' ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Paket Khusus Konsultasi ({khususPackages.length})</span>
            </button>
          </div>

          <button
            onClick={() =>
              openModal(undefined, subTab === 'khusus' ? 'Paket Khusus' : 'Paket Utama')
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold shadow-sm hover:bg-[#132744]"
          >
            <Plus className="w-4 h-4" />
            <span>{subTab === 'khusus' ? 'Buat Paket Khusus Client' : 'Tambah Paket Umum'}</span>
          </button>
        </div>
      </div>

      {subTab === 'umum' ? (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-1">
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
          <p className="text-xs text-[#64748B]">
            Paket di tab ini akan tampil sebagai pilihan di Form Booking Umum.
          </p>
        </div>
      ) : (
        <div className="bg-[#1B365D]/5 rounded-xl border border-[#1B365D]/20 p-4 text-xs text-[#1B365D]">
          <p className="font-bold">
            Info Paket Khusus (Hasil Konsultasi):
          </p>
          <p className="text-[#334155] mt-0.5">
            Paket yang dibuat di sini <strong>tidak ditampilkan ke publik di link form umum</strong>.
            Klik tombol <strong>Salin Link Order Khusus Client</strong> pada kartu paket untuk
            mengirimkannya langsung ke client yang bersangkutan.
          </p>
        </div>
      )}

      {visiblePackages.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-10 text-center space-y-3">
          <p className="text-sm font-bold text-[#1E293B]">
            {subTab === 'khusus'
              ? 'Belum ada Paket Khusus hasil konsultasi.'
              : 'Belum ada Paket Umum terdaftar.'}
          </p>
          <p className="text-xs text-[#64748B]">
            Klik tombol di kanan atas untuk menambahkan paket baru.
          </p>
        </div>
      ) : (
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
                      pkg.type === 'Paket Khusus'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : pkg.type === 'Paket Utama'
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

                {pkg.type === 'Paket Khusus' && pkg.clientLabel && (
                  <p className="inline-flex items-center gap-1 mt-2 px-2 py-0.5 rounded-md bg-slate-100 text-[#1B365D] text-[11px] font-bold">
                    <User className="w-3 h-3" /> Client: {pkg.clientLabel}
                  </p>
                )}

                <h3 className="text-base font-extrabold text-[#1E293B] mt-2">{pkg.name}</h3>
                <p className="text-xl font-extrabold text-[#1B365D] mt-1 tabular-nums">
                  {formatRupiah(pkg.price)}
                </p>
                {pkg.type === 'Paket Khusus' && (pkg.accommodationFee || 0) > 0 && (
                  <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                    Dasar {formatRupiah(pkg.basePrice || 0)} + Akomodasi{' '}
                    {formatRupiah(pkg.accommodationFee || 0)}
                  </p>
                )}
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

                {(pkg.type === 'Paket Utama' || pkg.type === 'Paket Khusus') && (
                  <button
                    onClick={() => handleCopyOrderLink(pkg.id)}
                    className={`w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                      pkg.type === 'Paket Khusus'
                        ? 'bg-[#1B365D] text-white hover:bg-[#132744]'
                        : 'border border-[#1B365D]/30 bg-[#F8FAFC] hover:bg-[#1B365D] hover:text-white text-[#1B365D]'
                    }`}
                  >
                    {copiedPkgId === pkg.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Link Order Disalin!</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3.5 h-3.5" />
                        <span>
                          {pkg.type === 'Paket Khusus'
                            ? 'Salin Link Order Khusus Client'
                            : 'Salin Link Order Paket Ini'}
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">
                {editing
                  ? `Edit ${form.type}`
                  : form.type === 'Paket Khusus'
                  ? 'Buat Paket Khusus Hasil Konsultasi'
                  : 'Tambah Paket Umum / Add-On'}
              </h3>
              <button onClick={() => setModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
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
              className="p-5 overflow-y-auto space-y-3"
            >
              <input
                required
                placeholder={
                  form.type === 'Paket Khusus'
                    ? 'Nama Paket (mis: Wedding Akad Resepsi — Nanda & Arif)'
                    : 'Nama Paket atau Add-On'
                }
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={form.type}
                  onChange={(e) => {
                    const nextType = e.target.value as PackageItem['type'];
                    setForm({ ...form, type: nextType });
                  }}
                  className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                >
                  <option value="Paket Utama">Paket Utama (Umum)</option>
                  <option value="Add-On">Add-On (Tambahan)</option>
                  <option value="Paket Khusus">Paket Khusus (Konsultasi)</option>
                </select>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value as EventCategory | 'Semua' })
                  }
                  className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                >
                  {['Wedding', 'Prewedding', 'Engagement', 'Wisuda', 'Commercial', 'Family', 'Semua'].map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>

              {form.type === 'Paket Khusus' ? (
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[#334155] mb-1">
                      Untuk Client (Opsional)
                    </label>
                    <input
                      placeholder="Mis: Citra & Bayu (Luar Kota Balikpapan)"
                      value={form.clientLabel || ''}
                      onChange={(e) => setForm({ ...form, clientLabel: e.target.value })}
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-[#64748B] mb-1">
                        Harga Dasar Paket (Rp)
                      </label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={form.basePrice || 0}
                        onChange={(e) => {
                          const base = Number(e.target.value) || 0;
                          const accom = form.accommodationFee || 0;
                          setForm({ ...form, basePrice: base, price: base + accom });
                        }}
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#64748B] mb-1">
                        Tambahan Akomodasi / Transport (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={form.accommodationFee || 0}
                        onChange={(e) => {
                          const accom = Number(e.target.value) || 0;
                          const base = form.basePrice || 0;
                          setForm({ ...form, accommodationFee: accom, price: base + accom });
                        }}
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs font-extrabold text-[#1B365D]">
                    <span>Total Harga Final ke Client:</span>
                    <span className="text-sm tabular-nums">{formatRupiah(form.price)}</span>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-bold text-[#64748B] mb-1">
                    Harga (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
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
                placeholder="Deskripsi fasilitas lengkap (termasuk detail akomodasi bila ada)..."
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
