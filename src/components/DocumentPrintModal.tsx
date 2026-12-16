import React, { useState } from 'react';
import { Printer, X, Camera } from 'lucide-react';
import type { BillingDoc, StudioSettings } from '../types';
import { calculateDocTotals, formatDateID, formatRupiah } from '../utils/formatters';

interface DocumentPrintModalProps {
  doc: BillingDoc | null;
  studio: StudioSettings;
  onClose: () => void;
}

export const DocumentPrintModal: React.FC<DocumentPrintModalProps> = ({
  doc,
  studio,
  onClose,
}) => {
  const [logoError, setLogoError] = useState(false);
  const [includeReceipts, setIncludeReceipts] = useState(false);

  if (!doc) return null;

  const { subtotal, discount, total, paid, remaining } = calculateDocTotals(doc);
  const paymentsWithReceipts = doc.payments.filter((p) => Boolean(p.receiptDataUrl));

  const stampLabel =
    doc.type === 'Quotation'
      ? doc.status === 'Disetujui'
        ? 'DISETUJUI'
        : 'PENAWARAN'
      : doc.status === 'Lunas'
      ? 'LUNAS'
      : doc.status === 'DP Masuk'
      ? 'DP MASUK'
      : 'UNPAID';

  const stampStyle =
    stampLabel === 'LUNAS' || stampLabel === 'DISETUJUI'
      ? 'border-emerald-600 text-emerald-600'
      : stampLabel === 'DP MASUK'
      ? 'border-amber-600 text-amber-600'
      : 'border-rose-600 text-rose-600';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto print:static print:bg-white print:p-0 print:overflow-visible">
      <div className="sticky top-0 z-20 bg-[#1B365D] text-white px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-md print:hidden">
        <div>
          <p className="text-sm font-bold">Pratinjau Dokumen A4 — {doc.docNumber}</p>
          <p className="text-xs text-slate-200">
            Invoice &amp; Surat Perjanjian Kerja Sama siap cetak / simpan PDF
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {paymentsWithReceipts.length > 0 && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold bg-white/10 px-3 py-2 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={includeReceipts}
                onChange={(e) => setIncludeReceipts(e.target.checked)}
                className="rounded"
              />
              <span>Lampirkan Bukti Resi ({paymentsWithReceipts.length})</span>
            </label>
          )}
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-[#1B365D] text-xs font-bold hover:bg-slate-100 shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / Simpan PDF</span>
          </button>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
            aria-label="Tutup pratinjau"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="print-paper-sheet max-w-[210mm] mx-auto my-8 bg-white shadow-2xl rounded-xl p-10 md:p-12 text-[#1E293B] relative print:my-0 print:shadow-none print:rounded-none print:p-0 print:max-w-none">
        <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pb-6 border-b-2 border-[#1B365D]">
          <div className="flex items-start gap-3.5">
            {!logoError ? (
              <img
                src="/logo.png"
                alt={studio.name || 'LEKAS RINDU'}
                onError={() => setLogoError(true)}
                className="w-12 h-12 rounded-xl object-contain bg-white border border-[#E2E8F0] p-1 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-[#1B365D] flex items-center justify-center text-white shrink-0">
                <Camera className="w-6 h-6" />
              </div>
            )}
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#1B365D]">
                {studio.name || 'LEKAS RINDU'}
              </h1>
              <p className="text-xs font-semibold text-[#64748B]">{studio.tagline}</p>
              <p className="text-xs text-[#475569] mt-1 max-w-sm leading-relaxed">
                {studio.address}
              </p>
              <p className="text-xs text-[#475569] mt-0.5">
                WA: {studio.whatsapp} • {studio.email} • {studio.instagram}
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <span className="inline-block px-3 py-1 rounded-md bg-[#1B365D] text-white text-xs font-bold uppercase tracking-wider">
              {doc.type === 'Quotation'
                ? 'QUOTATION / PENAWARAN'
                : doc.clientSignatureDataUrl
                ? 'INVOICE & PERJANJIAN KERJA SAMA'
                : 'OFFICIAL INVOICE'}
            </span>
            <p className="text-xl font-extrabold text-[#1B365D] mt-2 tabular-nums">
              {doc.docNumber}
            </p>
            <div className="text-xs text-[#475569] mt-1 space-y-0.5">
              <p>Tanggal Terbit: {formatDateID(doc.issueDate)}</p>
              <p>Jatuh Tempo: {formatDateID(doc.dueDate)}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-[#E2E8F0] items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Ditujukan Kepada (Pihak Kedua):
            </p>
            <h2 className="text-lg font-bold text-[#1E293B] mt-1">{doc.clientName}</h2>
            <p className="text-xs text-[#475569] mt-0.5">WhatsApp: {doc.clientWhatsapp || '-'}</p>
            <p className="text-xs text-[#475569] mt-0.5">
              Acara: <span className="font-semibold">{doc.eventCategory}</span> —{' '}
              {formatDateID(doc.eventDate)}
            </p>
          </div>

          <div className="flex sm:justify-end">
            <div
              className={`px-5 py-2 border-2 rounded-lg font-extrabold tracking-widest text-sm uppercase -rotate-3 ${stampStyle}`}
            >
              {stampLabel}
            </div>
          </div>
        </div>

        <div className="py-6">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-y border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <th className="py-3 px-3">No</th>
                <th className="py-3 px-3">Deskripsi Paket / Layanan</th>
                <th className="py-3 px-3 text-center">Qty</th>
                <th className="py-3 px-3 text-right">Harga Satuan</th>
                <th className="py-3 px-3 text-right">Jumlah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {doc.items.map((item, idx) => (
                <tr key={item.id}>
                  <td className="py-3 px-3 text-[#64748B] tabular-nums">{idx + 1}</td>
                  <td className="py-3 px-3 font-medium text-[#1E293B]">{item.description}</td>
                  <td className="py-3 px-3 text-center tabular-nums">{item.qty}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatRupiah(item.price)}</td>
                  <td className="py-3 px-3 text-right font-semibold tabular-nums">
                    {formatRupiah(item.qty * item.price)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-6 flex flex-col sm:flex-row justify-between gap-6">
            <div className="flex-1 space-y-3">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#1B365D]">
                  Informasi Rekening Pembayaran
                </p>
                <p className="text-sm font-bold text-[#1E293B] mt-1">{studio.bankName}</p>
                <p className="text-sm font-extrabold text-[#1B365D] tabular-nums">
                  {studio.bankAccountNumber}
                </p>
                <p className="text-xs text-[#475569]">a.n. {studio.bankAccountHolder}</p>
              </div>

              {doc.notes && (
                <div className="text-xs text-[#475569]">
                  <span className="font-bold text-[#334155]">Catatan: </span>
                  {doc.notes}
                </div>
              )}
            </div>

            <div className="w-full sm:w-72 space-y-2 text-sm">
              <div className="flex justify-between text-[#475569]">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium">{formatRupiah(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Diskon</span>
                  <span className="tabular-nums font-medium">-{formatRupiah(discount)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-[#E2E8F0] text-base font-extrabold text-[#1B365D]">
                <span>Total Tagihan</span>
                <span className="tabular-nums">{formatRupiah(total)}</span>
              </div>

              {doc.type === 'Invoice' && (
                <>
                  <div className="flex justify-between text-emerald-700 text-xs pt-1">
                    <span>Sudah Dibayar</span>
                    <span className="tabular-nums font-bold">{formatRupiah(paid)}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-extrabold text-[#1E293B]">
                    <span>Sisa Tagihan</span>
                    <span className="tabular-nums text-[#B91C1C]">{formatRupiah(remaining)}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {doc.type === 'Invoice' && doc.payments.length > 0 && (
          <div className="py-4 border-t border-[#E2E8F0]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
              Riwayat Pembayaran Diterima
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {doc.payments.map((p) => (
                <div
                  key={p.id}
                  className="flex justify-between items-center text-xs bg-[#F8FAFC] px-3 py-2 rounded-lg border border-[#E2E8F0]"
                >
                  <div>
                    <span className="font-bold text-[#1E293B]">{p.label}</span>
                    <span className="text-[#64748B] ml-2">
                      ({formatDateID(p.date)} • {p.method})
                    </span>
                    {p.receiptDataUrl && (
                      <span className="ml-1.5 text-[10px] font-bold text-emerald-700">
                        ✓ Resi
                      </span>
                    )}
                  </div>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {formatRupiah(p.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* S&K & Tanda Tangan 2 Pihak */}
        <div className="pt-6 border-t border-[#E2E8F0] space-y-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1B365D] mb-1.5">
              Syarat &amp; Ketentuan Kerja Sama (S&amp;K)
            </p>
            <p className="text-[11px] text-[#475569] whitespace-pre-line leading-relaxed">
              {studio.termsAndConditions}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-2">
            <div className="text-center">
              <p className="text-xs text-[#64748B] mb-1">Pihak Kedua (Client),</p>
              <div className="h-20 flex items-center justify-center">
                {doc.clientSignatureDataUrl ? (
                  <img
                    src={doc.clientSignatureDataUrl}
                    alt="Tanda Tangan Client"
                    className="max-h-20 object-contain mx-auto"
                  />
                ) : (
                  <span className="text-[10px] text-[#94A3B8] italic">
                    (Tanda tangan digital / persetujuan)
                  </span>
                )}
              </div>
              <p className="text-xs font-bold text-[#1E293B] border-t border-[#CBD5E1] pt-1.5">
                {doc.clientName}
              </p>
              {doc.signedAt && (
                <p className="text-[10px] text-[#64748B]">
                  Ditandatangani: {formatDateID(doc.signedAt)}
                </p>
              )}
            </div>

            <div className="text-center">
              <p className="text-xs text-[#64748B] mb-1">Pihak Pertama (Vendor),</p>
              <div className="h-20 flex items-center justify-center">
                {studio.signatureDataUrl ? (
                  <img
                    src={studio.signatureDataUrl}
                    alt="Tanda Tangan Studio"
                    className="max-h-20 object-contain mx-auto"
                  />
                ) : (
                  <div className="px-4 py-2 border border-dashed border-[#CBD5E1] rounded-lg text-[10px] font-bold text-[#1B365D] uppercase tracking-wider">
                    {studio.name} STAMP
                  </div>
                )}
              </div>
              <p className="text-xs font-bold text-[#1B365D] border-t border-[#CBD5E1] pt-1.5">
                {studio.name}
              </p>
            </div>
          </div>
        </div>

        {includeReceipts && paymentsWithReceipts.length > 0 && (
          <div className="mt-8 pt-6 border-t-2 border-dashed border-[#CBD5E1]">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#1B365D] mb-4">
              Lampiran Bukti Resi Transfer ({doc.docNumber})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {paymentsWithReceipts.map((p) => (
                <div
                  key={p.id}
                  className="border border-[#E2E8F0] rounded-xl p-3 bg-[#F8FAFC] break-inside-avoid"
                >
                  <p className="text-xs font-bold text-[#1B365D]">
                    {p.label} — {formatRupiah(p.amount)}
                  </p>
                  <p className="text-[11px] text-[#64748B] mb-2">
                    {formatDateID(p.date)} • {p.method}
                  </p>
                  <img
                    src={p.receiptDataUrl}
                    alt={`Resi ${p.label}`}
                    className="w-full max-h-64 object-contain rounded-lg bg-white border border-[#E2E8F0]"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
