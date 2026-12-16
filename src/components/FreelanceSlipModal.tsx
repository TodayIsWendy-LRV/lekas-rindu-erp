import React, { useState } from 'react';
import { Printer, X, Camera } from 'lucide-react';
import type { FreelanceFee, Freelancer, StudioSettings } from '../types';
import { formatDateID, formatRupiah } from '../utils/formatters';

interface FreelanceSlipModalProps {
  fee: FreelanceFee | null;
  freelancer?: Freelancer | null;
  studio: StudioSettings;
  onClose: () => void;
}

export const FreelanceSlipModal: React.FC<FreelanceSlipModalProps> = ({
  fee,
  freelancer,
  studio,
  onClose,
}) => {
  const [logoError, setLogoError] = useState(false);

  if (!fee) return null;

  const slipCode =
    fee.slipNumber || `FEE-${fee.id.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;
  const isPaid = fee.status === 'Sudah Transfer';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto print:static print:bg-white print:p-0 print:overflow-visible">
      <div className="sticky top-0 z-20 bg-[#1B365D] text-white px-6 py-3 flex items-center justify-between shadow-md print:hidden">
        <div>
          <p className="text-sm font-bold">Slip Pembayaran / Invoice Freelance — {slipCode}</p>
          <p className="text-xs text-slate-200">
            Siap dicetak atau disimpan sebagai PDF untuk arsip kru &amp; studio
          </p>
        </div>
        <div className="flex items-center gap-3">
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
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="print-paper-sheet max-w-[190mm] mx-auto my-8 bg-white shadow-2xl rounded-xl p-8 sm:p-10 text-[#1E293B] print:my-0 print:shadow-none print:rounded-none print:p-0 print:max-w-none">
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pb-5 border-b-2 border-[#1B365D]">
          <div className="flex items-start gap-3">
            {!logoError ? (
              <img
                src="/logo.png"
                alt={studio.name || 'LEKAS RINDU'}
                onError={() => setLogoError(true)}
                className="w-11 h-11 rounded-xl object-contain bg-white border border-[#E2E8F0] p-1 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-[#1B365D] flex items-center justify-center text-white shrink-0">
                <Camera className="w-5 h-5" />
              </div>
            )}
            <div>
              <h1 className="text-xl font-extrabold text-[#1B365D]">
                {studio.name || 'LEKAS RINDU'}
              </h1>
              <p className="text-xs text-[#64748B]">{studio.tagline}</p>
              <p className="text-[11px] text-[#475569] mt-0.5">
                {studio.address} • WA: {studio.whatsapp}
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <span className="inline-block px-3 py-1 rounded-md bg-[#1B365D] text-white text-[11px] font-bold uppercase tracking-wider">
              SLIP FEE FREELANCE
            </span>
            <p className="text-lg font-extrabold text-[#1B365D] mt-1.5 tabular-nums">
              {slipCode}
            </p>
            <p className="text-xs text-[#475569]">Tanggal Acara: {formatDateID(fee.date)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-5 border-b border-[#E2E8F0] items-center">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase text-[#64748B]">Dibayarkan Kepada Kru:</p>
            <h2 className="text-lg font-extrabold text-[#1E293B]">{fee.freelancerName}</h2>
            <p className="text-xs font-semibold text-[#1B365D]">{fee.role}</p>
            {freelancer?.accountInfo && (
              <p className="text-xs text-[#475569]">Rekening / E-Wallet: {freelancer.accountInfo}</p>
            )}
            {freelancer?.whatsapp && (
              <p className="text-xs text-[#64748B]">WhatsApp: {freelancer.whatsapp}</p>
            )}
          </div>

          <div className="flex sm:justify-end">
            <div
              className={`px-4 py-1.5 border-2 rounded-lg font-extrabold tracking-widest text-xs uppercase -rotate-3 ${
                isPaid
                  ? 'border-emerald-600 text-emerald-600'
                  : 'border-rose-600 text-rose-600'
              }`}
            >
              {isPaid ? 'SUDAH TRANSFER' : 'BELUM DIBAYAR'}
            </div>
          </div>
        </div>

        <div className="py-5">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-y border-[#E2E8F0] text-[11px] font-bold uppercase text-[#475569]">
                <th className="py-2.5 px-3">Penugasan Event</th>
                <th className="py-2.5 px-3">Sesi / Tugas</th>
                <th className="py-2.5 px-3">Tanggal</th>
                <th className="py-2.5 px-3 text-right">Nominal Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              <tr>
                <td className="py-3.5 px-3 font-semibold text-[#1E293B]">{fee.eventLabel}</td>
                <td className="py-3.5 px-3 text-xs text-[#334155]">
                  {fee.sessionType || fee.role}
                </td>
                <td className="py-3.5 px-3 text-xs text-[#475569]">{formatDateID(fee.date)}</td>
                <td className="py-3.5 px-3 text-right font-extrabold text-[#1B365D] tabular-nums">
                  {formatRupiah(fee.amount)}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="mt-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-xs space-y-0.5">
              <p className="font-bold text-[#334155]">
                Status Pembayaran:{' '}
                <span className={isPaid ? 'text-emerald-700' : 'text-rose-700'}>{fee.status}</span>
              </p>
              {fee.paidDate && (
                <p className="text-[#64748B]">Tanggal Transfer: {formatDateID(fee.paidDate)}</p>
              )}
              {fee.notes && <p className="text-[#64748B]">Catatan: {fee.notes}</p>}
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[11px] font-bold uppercase text-[#64748B]">Total Diterima Kru</p>
              <p className="text-xl font-extrabold text-[#1B365D] tabular-nums">
                {formatRupiah(fee.amount)}
              </p>
            </div>
          </div>
        </div>

        {fee.receiptDataUrl && (
          <div className="py-4 border-t border-[#E2E8F0] break-inside-avoid">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1B365D] mb-2">
              Lampiran Bukti Pembayaran / Transfer
            </p>
            <img
              src={fee.receiptDataUrl}
              alt="Bukti Transfer Fee Kru"
              className="max-h-64 object-contain rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1"
            />
          </div>
        )}

        <div className="pt-5 border-t border-[#E2E8F0] flex justify-between items-end">
          <p className="text-[11px] text-[#64748B] max-w-sm">
            Dokumen ini merupakan bukti penugasan &amp; rincian pembayaran fee resmi dari{' '}
            <strong>{studio.name}</strong>.
          </p>
          <div className="text-center w-44">
            <p className="text-xs text-[#64748B] mb-1">Disetujui Oleh,</p>
            <div className="h-16 flex items-center justify-center">
              {studio.signatureDataUrl ? (
                <img
                  src={studio.signatureDataUrl}
                  alt="TTD Studio"
                  className="max-h-16 object-contain mx-auto"
                />
              ) : (
                <div className="px-3 py-1.5 border border-dashed border-[#CBD5E1] rounded-lg text-[10px] font-bold text-[#1B365D]">
                  {studio.name}
                </div>
              )}
            </div>
            <p className="text-xs font-bold text-[#1B365D] border-t border-[#CBD5E1] pt-1">
              {studio.name}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
