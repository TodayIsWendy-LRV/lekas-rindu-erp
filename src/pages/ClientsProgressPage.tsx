import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  MessageCircle,
  Copy,
  Check,
  Edit2,
  Trash2,
  ExternalLink,
  Eye,
  X,
} from 'lucide-react';
import type {
  BillingDoc,
  Booking,
  Client,
  EditingStage,
  WhatsAppPayload,
} from '../types';
import {
  calculateDocTotals,
  formatDateID,
  formatRupiah,
  generateId,
  getStatusBadgeClass,
  getTodayISO,
} from '../utils/formatters';

interface ClientsProgressPageProps {
  clients: Client[];
  bookings: Booking[];
  billingDocs: BillingDoc[];
  onSaveClient: (client: Client, isNew: boolean) => void;
  onDeleteClient: (id: string) => void;
  onUpdateBookingProgress: (bookingId: string, stage: EditingStage, gdriveLink: string) => void;
  onOpenWA: (payload: WhatsAppPayload) => void;
}

const STAGES: EditingStage[] = [
  'Menunggu Pemotretan',
  'Backup & Seleksi Foto',
  'Proses Editing',
  'Revisi Client',
  'Selesai & Link G-Drive Terkirim',
];

export const ClientsProgressPage: React.FC<ClientsProgressPageProps> = ({
  clients,
  bookings,
  billingDocs,
  onSaveClient,
  onDeleteClient,
  onUpdateBookingProgress,
  onOpenWA,
}) => {
  const [subTab, setSubTab] = useState<'pipeline' | 'crm'>('pipeline');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [clientModal, setClientModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [detailClient, setDetailClient] = useState<Client | null>(null);
  const [clientForm, setClientForm] = useState<Omit<Client, 'id' | 'createdAt'>>({
    name: '',
    whatsapp: '',
    instagram: '',
    address: '',
    notes: '',
  });

  const openClientModal = (c?: Client) => {
    if (c) {
      setEditingClient(c);
      setClientForm({
        name: c.name,
        whatsapp: c.whatsapp,
        instagram: c.instagram,
        address: c.address,
        notes: c.notes,
      });
    } else {
      setEditingClient(null);
      setClientForm({ name: '', whatsapp: '', instagram: '', address: '', notes: '' });
    }
    setClientModal(true);
  };

  const clientStats = useMemo(() => {
    const map: Record<string, { count: number; totalValue: number }> = {};
    billingDocs
      .filter((d) => d.type === 'Invoice' && d.status !== 'Draft')
      .forEach((doc) => {
        const key = doc.clientId || doc.clientName;
        if (!map[key]) map[key] = { count: 0, totalValue: 0 };
        map[key].count += 1;
        map[key].totalValue += calculateDocTotals(doc).total;
      });
    return map;
  }, [billingDocs]);

  const filteredBookings = bookings
    .filter(
      (b) =>
        !search ||
        b.clientName.toLowerCase().includes(search.toLowerCase()) ||
        b.category.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  const filteredClients = clients.filter(
    (c) =>
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.instagram.toLowerCase().includes(search.toLowerCase()) ||
      c.whatsapp.includes(search)
  );

  const handleCopyLink = async (id: string, link: string) => {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1B365D]">
            Data Client & Progres Pasca-Produksi
          </h2>
          <p className="text-xs text-[#64748B]">
            Pantau pipeline editing file foto/video hingga pengiriman link Google Drive
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-white border border-[#E2E8F0] p-1">
            <button
              onClick={() => setSubTab('pipeline')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                subTab === 'pipeline' ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
              }`}
            >
              Progres File Editing
            </button>
            <button
              onClick={() => setSubTab('crm')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                subTab === 'crm' ? 'bg-[#1B365D] text-white' : 'text-[#64748B]'
              }`}
            >
              Database Client CRM
            </button>
          </div>
          {subTab === 'crm' && (
            <button
              onClick={() => openClientModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Client</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            placeholder="Cari nama client, kategori, atau Instagram..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] text-xs"
          />
        </div>
      </div>

      {subTab === 'pipeline' ? (
        <div className="space-y-3">
          {filteredBookings.map((b) => {
            const stageIdx = Math.max(0, STAGES.indexOf(b.editingStage));
            const progressPct = Math.round(((stageIdx + 1) / STAGES.length) * 100);

            return (
              <div
                key={b.id}
                className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-[#1E293B]">{b.clientName}</h3>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#334155] text-[11px] font-bold">
                        {b.category}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${getStatusBadgeClass(
                          b.editingStage
                        )}`}
                      >
                        {b.editingStage}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] mt-1">
                      Tanggal Pemotretan: {formatDateID(b.date)} • {b.packageName}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={b.editingStage}
                      onChange={(e) =>
                        onUpdateBookingProgress(b.id, e.target.value as EditingStage, b.gdriveLink)
                      }
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#1B365D]"
                    >
                      {STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={() =>
                        onOpenWA({
                          clientName: b.clientName,
                          phone: b.whatsapp,
                          eventCategory: b.category,
                          eventDate: b.date,
                          gdriveLink: b.gdriveLink || 'https://drive.google.com/...',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Kirim WA</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1B365D] transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="hidden sm:grid grid-cols-5 gap-1 text-[10px] font-semibold text-[#64748B]">
                    {STAGES.map((st, idx) => (
                      <span
                        key={st}
                        className={idx <= stageIdx ? 'text-[#1B365D] font-bold' : ''}
                      >
                        {idx + 1}. {st}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    placeholder="Tempel link Google Drive hasil foto/video di sini..."
                    value={b.gdriveLink}
                    onChange={(e) =>
                      onUpdateBookingProgress(b.id, b.editingStage, e.target.value)
                    }
                    className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={!b.gdriveLink}
                      onClick={() => handleCopyLink(b.id, b.gdriveLink)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#334155] hover:bg-slate-50 disabled:opacity-40"
                    >
                      {copiedId === b.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Disalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin Link</span>
                        </>
                      )}
                    </button>
                    {b.gdriveLink && (
                      <a
                        href={b.gdriveLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#1B365D] hover:bg-slate-50"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Buka</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold uppercase text-[#64748B]">
                <th className="py-3.5 px-4">Nama Client</th>
                <th className="py-3.5 px-4">Kontak & Instagram</th>
                <th className="py-3.5 px-4">Alamat</th>
                <th className="py-3.5 px-4 text-right">Total Nilai Transaksi</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {filteredClients.map((c) => {
                const stat = clientStats[c.id] || clientStats[c.name] || { count: 0, totalValue: 0 };
                return (
                  <tr key={c.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1E293B]">{c.name}</p>
                      {c.notes && (
                        <p className="text-xs text-[#64748B] truncate max-w-xs">{c.notes}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <p className="font-semibold text-[#334155] tabular-nums">{c.whatsapp}</p>
                      <p className="text-[#1B365D] font-medium">{c.instagram || '-'}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#475569]">{c.address || '-'}</td>
                    <td className="py-3.5 px-4 text-right tabular-nums">
                      <p className="font-bold text-[#1B365D]">{formatRupiah(stat.totalValue)}</p>
                      <p className="text-[11px] text-[#64748B]">{stat.count} transaksi invoice</p>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex gap-1.5">
                        <button
                          onClick={() => setDetailClient(c)}
                          className="p-2 rounded-lg bg-slate-100 text-[#1B365D] hover:bg-slate-200"
                          title="Lihat Riwayat"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() =>
                            onOpenWA({
                              clientName: c.name,
                              phone: c.whatsapp,
                            })
                          }
                          className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          title="Chat WA"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openClientModal(c)}
                          className="p-2 rounded-lg bg-slate-100 text-[#334155] hover:bg-slate-200"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Hapus data client ${c.name}?`)) {
                              onDeleteClient(c.id);
                            }
                          }}
                          className="p-2 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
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

      {clientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">
                {editingClient ? 'Edit Data Client' : 'Tambah Client Baru'}
              </h3>
              <button onClick={() => setClientModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveClient(
                  {
                    id: editingClient ? editingClient.id : generateId('cli'),
                    createdAt: editingClient ? editingClient.createdAt : getTodayISO(),
                    ...clientForm,
                  },
                  !editingClient
                );
                setClientModal(false);
              }}
              className="p-5 space-y-3"
            >
              <input
                required
                placeholder="Nama Client / Pasangan"
                value={clientForm.name}
                onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="No. WhatsApp"
                value={clientForm.whatsapp}
                onChange={(e) => setClientForm({ ...clientForm, whatsapp: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <input
                placeholder="Username Instagram (mis: @nama)"
                value={clientForm.instagram}
                onChange={(e) => setClientForm({ ...clientForm, instagram: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <input
                placeholder="Alamat Domisili"
                value={clientForm.address}
                onChange={(e) => setClientForm({ ...clientForm, address: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Catatan preferensi atau histori..."
                value={clientForm.notes}
                onChange={(e) => setClientForm({ ...clientForm, notes: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm"
              />
              <button className="w-full py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold">
                Simpan Data Client
              </button>
            </form>
          </div>
        </div>
      )}

      {detailClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex justify-between items-center">
              <div>
                <h3 className="font-bold text-sm">{detailClient.name}</h3>
                <p className="text-xs text-slate-200">
                  {detailClient.whatsapp} • {detailClient.instagram}
                </p>
              </div>
              <button onClick={() => setDetailClient(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div>
                <h4 className="text-xs font-bold uppercase text-[#64748B] mb-2">
                  Riwayat Invoice & Penawaran
                </h4>
                <div className="space-y-2">
                  {billingDocs
                    .filter(
                      (d) =>
                        d.clientId === detailClient.id || d.clientName === detailClient.name
                    )
                    .map((d) => {
                      const { total } = calculateDocTotals(d);
                      return (
                        <div
                          key={d.id}
                          className="p-3 rounded-xl border border-[#E2E8F0] flex justify-between items-center text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#1B365D]">
                              {d.docNumber} ({d.eventCategory})
                            </p>
                            <p className="text-[#64748B]">{formatDateID(d.eventDate)}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold tabular-nums">{formatRupiah(total)}</p>
                            <span
                              className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeClass(
                                d.status
                              )}`}
                            >
                              {d.status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};