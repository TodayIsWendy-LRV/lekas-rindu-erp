import React, { useEffect, useState } from 'react';
import { MessageCircle, Copy, Check, Send, X } from 'lucide-react';
import type { StudioSettings, WhatsAppPayload } from '../types';
import { formatDateID, formatRupiah, normalizePhoneWA } from '../utils/formatters';

interface WhatsAppModalProps {
  payload: WhatsAppPayload | null;
  studio: StudioSettings;
  onClose: () => void;
}

type TemplateKey = 'penawaran' | 'dp_masuk' | 'pelunasan_h3' | 'pengingat_h1' | 'kirim_gdrive';

const TEMPLATES: { key: TemplateKey; label: string }[] = [
  { key: 'penawaran', label: 'Kirim Penawaran' },
  { key: 'dp_masuk', label: 'Konfirmasi DP Masuk' },
  { key: 'pelunasan_h3', label: 'Pengingat Pelunasan H-3' },
  { key: 'pengingat_h1', label: 'Pengingat Jadwal H-1' },
  { key: 'kirim_gdrive', label: 'Pengiriman Link Hasil Foto' },
];

export const WhatsAppModal: React.FC<WhatsAppModalProps> = ({ payload, studio, onClose }) => {
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateKey>('penawaran');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const buildTemplateText = (key: TemplateKey, p: WhatsAppPayload): string => {
    const nama = p.clientName || 'Kak';
    const tanggal = p.eventDate ? formatDateID(p.eventDate) : '[Tanggal Acara]';
    const kategori = p.eventCategory || 'Pemotretan';
    const lokasi = p.location || '[Lokasi Acara]';
    const jam = p.eventTime || '[Jam Acara]';
    const total = p.totalAmount ? formatRupiah(p.totalAmount) : 'Rp ...';
    const dp = p.paidAmount ? formatRupiah(p.paidAmount) : 'Rp ...';
    const sisa =
      p.remainingAmount !== undefined ? formatRupiah(p.remainingAmount) : 'Rp ...';
    const noDok = p.docNumber || 'Dokumen';
    const gdrive = p.gdriveLink || '[Link Google Drive]';
    const rek = `${studio.bankName} ${studio.bankAccountNumber} a.n. ${studio.bankAccountHolder}`;

    switch (key) {
      case 'penawaran':
        return `Halo Kak ${nama},\n\nTerima kasih sudah menghubungi *${studio.name}*. Berikut kami kirimkan rincian penawaran (${noDok}) untuk sesi *${kategori}* pada tanggal *${tanggal}*:\n\n• Total Estimasi: *${total}*\n• Rekening Pembayaran: ${rek}\n\nApabila ada pertanyaan atau penyesuaian paket, silakan kabari kami ya Kak. Terima kasih!`;
      case 'dp_masuk':
        return `Halo Kak ${nama},\n\nPembayaran DP untuk *${noDok}* (${kategori} - ${tanggal}) sebesar *${dp}* sudah kami terima dengan baik.\n\n• Sisa Tagihan: *${sisa}*\n\nJadwal Kakak sudah resmi kami kunci di kalender *${studio.name}*. Sampai jumpa di hari bahagia nanti!`;
      case 'pelunasan_h3':
        return `Halo Kak ${nama},\n\nTidak terasa acara *${kategori}* tinggal beberapa hari lagi (${tanggal}). Kami ingin mengingatkan untuk pelunasan *${noDok}* maksimal pada H-3:\n\n• Sisa Tagihan: *${sisa}*\n• Transfer ke: ${rek}\n\nMohon kirimkan bukti transfer setelah melakukan pembayaran ya Kak. Terima kasih! — *${studio.name}*`;
      case 'pengingat_h1':
        return `Halo Kak ${nama},\n\nMengingatkan jadwal pemotretan *${kategori}* bersama tim *${studio.name}* besok:\n\n• Tanggal: *${tanggal}*\n• Waktu: *${jam}*\n• Lokasi: *${lokasi}*\n\nTim kami akan hadir lebih awal untuk persiapan peralatan. Mohon kabari jika ada update rundown atau lokasi ya Kak. Terima kasih!`;
      case 'kirim_gdrive':
        return `Halo Kak ${nama},\n\nKabar baik! Hasil foto/video untuk sesi *${kategori}* (${tanggal}) telah selesai di-edit oleh tim *${studio.name}*.\n\nSilakan akses dan unduh seluruh file melalui link Google Drive berikut:\n${gdrive}\n\n_Catatan: Mohon segera di-download & backup secara mandiri ya Kak, karena link penyimpanan aktif selama 3 bulan._ Terima kasih sudah mempercayakan momen berharga bersama kami!`;
    }
  };

  useEffect(() => {
    if (payload) {
      let initialKey: TemplateKey = 'penawaran';
      if (payload.gdriveLink) initialKey = 'kirim_gdrive';
      else if (payload.remainingAmount && payload.remainingAmount > 0 && payload.paidAmount)
        initialKey = 'pelunasan_h3';
      else if (payload.location && !payload.docNumber) initialKey = 'pengingat_h1';
      setSelectedTemplate(initialKey);
      setMessage(buildTemplateText(initialKey, payload));
    }
  }, [payload]);

  if (!payload) return null;

  const handleTemplateChange = (key: TemplateKey) => {
    setSelectedTemplate(key);
    setMessage(buildTemplateText(key, payload));
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const waNumber = normalizePhoneWA(payload.phone);
  const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm print:hidden">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-xl overflow-hidden">
        <div className="px-6 py-4 bg-[#1B365D] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <MessageCircle className="w-5 h-5" />
            <div>
              <h3 className="font-bold text-sm">Kirim Pesan WhatsApp Otomatis</h3>
              <p className="text-xs text-slate-200">
                Kepada: {payload.clientName} ({payload.phone || 'No. WA belum diisi'})
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#334155] mb-2">
              Pilih Template Pesan Cepat
            </label>
            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.key}
                  onClick={() => handleTemplateChange(t.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                    selectedTemplate === t.key
                      ? 'bg-[#1B365D] text-white border-[#1B365D]'
                      : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:border-[#1B365D]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1.5">
              Preview & Edit Isi Pesan
            </label>
            <textarea
              rows={9}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/30 focus:border-[#1B365D]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#334155] hover:bg-slate-50"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Tersalin!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Salin Teks</span>
                </>
              )}
            </button>
            <a
              href={waNumber ? waUrl : '#'}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (!waNumber) {
                  e.preventDefault();
                  alert('Nomor WhatsApp client belum diisi.');
                }
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
            >
              <Send className="w-4 h-4" />
              <span>Buka WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};