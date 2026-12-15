import React, { useRef, useState } from 'react';
import {
  X,
  Upload,
  Trash2,
  Save,
  Download,
  RotateCcw,
  FileUp,
  Lock,
  Send,
} from 'lucide-react';
import type { AppData, StudioSettings } from '../types';
import { sendTelegramNotification } from '../utils/telegramNotify';

interface StudioSettingsModalProps {
  mode: 'settings' | 'backup' | null;
  settings: StudioSettings;
  onSaveSettings: (updated: StudioSettings) => void;
  appData: AppData;
  onImportData: (data: AppData) => void;
  onResetData: () => void;
  onClearAllData: () => void;
  onClose: () => void;
}

export const StudioSettingsModal: React.FC<StudioSettingsModalProps> = ({
  mode,
  settings,
  onSaveSettings,
  appData,
  onImportData,
  onResetData,
  onClearAllData,
  onClose,
}) => {
  const [form, setForm] = useState<StudioSettings>(settings);
  const [testingTg, setTestingTg] = useState(false);
  const sigInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  if (!mode) return null;

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 600 * 1024) {
      alert('Ukuran gambar maksimal 600 KB agar penyimpanan localStorage tetap optimal.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, signatureDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(appData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lekas-rindu-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed.studioSettings || !Array.isArray(parsed.bookings)) {
          alert('Format file JSON backup tidak valid.');
          return;
        }
        onImportData(parsed);
        alert('Data backup berhasil dipulihkan!');
        onClose();
      } catch {
        alert('Gagal membaca file JSON.');
      }
    };
    reader.readAsText(file);
  };

  const handleTestTelegram = async () => {
    if (!form.telegramBotToken || !form.telegramChatId) {
      alert('Isi Bot Token dan Chat ID Telegram terlebih dahulu.');
      return;
    }
    setTestingTg(true);
    const ok = await sendTelegramNotification(
      form.telegramBotToken,
      form.telegramChatId,
      `✅ <b>Tes Notifikasi ${form.name || 'LEKAS RINDU'} Berhasil!</b>\nNotifikasi booking & resi transfer client siap dikirim ke Telegram ini.`
    );
    setTestingTg(false);
    alert(
      ok
        ? 'Berhasil! Cek aplikasi Telegram Anda sekarang.'
        : 'Gagal mengirim ke Telegram. Pastikan Bot Token, Chat ID benar, dan Anda sudah klik /start di bot tersebut.'
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm print:hidden">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-[#1B365D] text-white flex items-center justify-between">
          <h3 className="font-bold text-base">
            {mode === 'settings'
              ? 'Profil Studio, Keamanan Admin, Telegram & S&K'
              : 'Backup, Kosongkan & Reset Data Studio'}
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        {mode === 'settings' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSaveSettings(form);
              onClose();
            }}
            className="p-6 overflow-y-auto space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Nama Studio</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Tagline</label>
                <input
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">No. WhatsApp</label>
                <input
                  value={form.whatsapp}
                  onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Email &amp; Instagram
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder="Email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="@instagram"
                    value={form.instagram}
                    onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">Alamat Studio</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Nama Bank</label>
                <input
                  value={form.bankName}
                  onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Nomor Rekening
                </label>
                <input
                  value={form.bankAccountNumber}
                  onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Atas Nama</label>
                <input
                  value={form.bankAccountHolder}
                  onChange={(e) => setForm({ ...form, bankAccountHolder: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm bg-white"
                />
              </div>
            </div>

            {/* Keamanan Kunci Admin & Batas Jadwal */}
            <div className="p-4 rounded-xl bg-[#1B365D]/5 border border-[#1B365D]/20 space-y-3">
              <p className="text-xs font-extrabold text-[#1B365D] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>Kunci Keamanan Halaman Admin &amp; Batas Slot Harian</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#334155] mb-1">
                    PIN Admin (4–6 Digit)
                  </label>
                  <input
                    type="password"
                    placeholder="Kosongkan jika belum"
                    value={form.adminPin || ''}
                    onChange={(e) => setForm({ ...form, adminPin: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155] mb-1">
                    Email Google Admin (Pisah koma)
                  </label>
                  <input
                    placeholder="lekasrindu507@gmail.com"
                    value={form.adminWhitelistEmails || ''}
                    onChange={(e) => setForm({ ...form, adminWhitelistEmails: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155] mb-1">
                    Maksimal Event / Hari
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={form.maxBookingsPerDay || 2}
                    onChange={(e) =>
                      setForm({ ...form, maxBookingsPerDay: Number(e.target.value) || 2 })
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Notifikasi Telegram Instan */}
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#1B365D] flex items-center gap-1.5">
                  <Send className="w-3.5 h-3.5" />
                  <span>Notifikasi Instan ke Telegram Admin (Gratis)</span>
                </p>
                <button
                  type="button"
                  disabled={testingTg}
                  onClick={handleTestTelegram}
                  className="px-3 py-1 rounded-lg bg-[#1B365D] text-white text-[11px] font-bold hover:bg-[#132744]"
                >
                  {testingTg ? 'Mengirim...' : 'Tes Kirim Telegram'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#334155] mb-1">
                    Telegram Bot Token (@BotFather)
                  </label>
                  <input
                    placeholder="123456:ABC-DEF..."
                    value={form.telegramBotToken || ''}
                    onChange={(e) => setForm({ ...form, telegramBotToken: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155] mb-1">
                    Telegram Chat ID (@userinfobot)
                  </label>
                  <input
                    placeholder="Contoh: 987654321"
                    value={form.telegramChatId || ''}
                    onChange={(e) => setForm({ ...form, telegramChatId: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs tabular-nums"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[#64748B]">
                Cara buat 1 menit: Chat <strong>@BotFather</strong> di Telegram → ketik{' '}
                <code>/newbot</code> untuk dapat Token, klik link botmu lalu tekan <strong>Start</strong>,
                kemudian chat <strong>@userinfobot</strong> untuk dapat Chat ID angka kamu.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1.5">
                Tanda Tangan / Stempel Digital Invoice
              </label>
              <div className="flex items-center gap-4">
                <div className="w-36 h-20 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-center overflow-hidden p-2">
                  {form.signatureDataUrl ? (
                    <img
                      src={form.signatureDataUrl}
                      alt="Preview"
                      className="max-h-full object-contain"
                    />
                  ) : (
                    <span className="text-[11px] text-[#64748B]">Default Stamp</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={sigInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleSignatureUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => sigInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#334155] hover:bg-slate-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Gambar (PNG/JPG)</span>
                  </button>
                  {form.signatureDataUrl && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, signatureDataUrl: '' })}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">
                Syarat &amp; Ketentuan Default (Tercetak di Quotation &amp; Invoice PDF)
              </label>
              <textarea
                rows={5}
                value={form.termsAndConditions}
                onChange={(e) => setForm({ ...form, termsAndConditions: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] p-3 text-xs leading-relaxed"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#334155]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744]"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Pengaturan</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 space-y-4 overflow-y-auto">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-[#1E293B]">Export Backup Data (JSON)</h4>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Unduh seluruh data booking, invoice, client, dan keuangan studio sebagai arsip aman.
                </p>
              </div>
              <button
                onClick={handleExportJSON}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold shrink-0 hover:bg-[#132744]"
              >
                <Download className="w-4 h-4" />
                <span>Download JSON</span>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-[#1E293B]">Import / Pulihkan Data (JSON)</h4>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Pulihkan seluruh data dari file backup `.json` yang sebelumnya Anda unduh.
                </p>
              </div>
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJSON}
                className="hidden"
              />
              <button
                onClick={() => jsonInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#1B365D] text-[#1B365D] text-xs font-bold shrink-0 hover:bg-[#1B365D]/5"
              >
                <FileUp className="w-4 h-4" />
                <span>Pilih File JSON</span>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-amber-900">
                  Mulai Baru dari Nol (Kosongkan Data)
                </h4>
                <p className="text-xs text-amber-800 mt-0.5">
                  Menghapus semua data contoh (Booking, Invoice, Client, Pengeluaran, Kru, Gear &amp;
                  Paket) agar siap dipakai untuk catatan asli. Profil Studio tetap aman.
                </p>
              </div>
              <button
                onClick={() => {
                  if (
                    window.confirm(
                      'Yakin ingin mengosongkan semua data transaksi & memulai catatan baru dari nol?'
                    )
                  ) {
                    onClearAllData();
                    onClose();
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-bold shrink-0 hover:bg-amber-700"
              >
                <Trash2 className="w-4 h-4" />
                <span>Kosongkan Data</span>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-rose-800">Reset ke Data Contoh Awal</h4>
                <p className="text-xs text-rose-700 mt-0.5">
                  Mengembalikan data simulasi contoh tahun 2026 untuk keperluan demo/testing.
                </p>
              </div>
              <button
                onClick={() => {
                  if (
                    window.confirm(
                      'Yakin ingin mereset ke data contoh awal? Data saat ini akan terganti.'
                    )
                  ) {
                    onResetData();
                    onClose();
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold shrink-0 hover:bg-rose-700"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset Data Contoh</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
