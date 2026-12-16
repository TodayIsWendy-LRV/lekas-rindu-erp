import type { BillingDoc, DocStatus, EditingStage, FreelanceFee } from '../types';

export const BULAN_INDONESIA = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const BULAN_SINGKAT = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MEI',
  'JUN',
  'JUL',
  'AGU',
  'SEP',
  'OKT',
  'NOV',
  'DES',
];

export const HARI_INDONESIA = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export function formatRupiah(amount: number): string {
  const safe = Math.round(Number(amount) || 0);
  const abs = Math.abs(safe).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return safe < 0 ? `-Rp ${abs}` : `Rp ${abs}`;
}

export function formatDateID(dateStr?: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const [year, month, day] = parts;
  return `${day} ${BULAN_INDONESIA[month - 1] || ''} ${year}`;
}

export function formatDateWithDayID(date: Date): string {
  const dayName = HARI_INDONESIA[date.getDay()];
  const day = date.getDate();
  const month = BULAN_INDONESIA[date.getMonth()];
  const year = date.getFullYear();
  return `${dayName}, ${day} ${month} ${year}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizePhoneWA(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (digits.startsWith('8')) return '62' + digits;
  return digits;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function calculateDocTotals(doc: BillingDoc) {
  const subtotal = (doc.items || []).reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.price) || 0),
    0
  );
  const discount = Number(doc.discount) || 0;
  const total = Math.max(0, subtotal - discount);
  const paid = (doc.payments || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const remaining = Math.max(0, total - paid);
  return { subtotal, discount, total, paid, remaining };
}

export function calculateFeeTotals(fee: FreelanceFee) {
  const total = Number(fee.amount) || 0;
  if (fee.payments && fee.payments.length > 0) {
    const paid = fee.payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const remaining = Math.max(0, total - paid);
    return { total, paid, remaining };
  }
  const paid = fee.status === 'Sudah Transfer' ? total : 0;
  const remaining = Math.max(0, total - paid);
  return { total, paid, remaining };
}

export function getStatusBadgeClass(status: DocStatus | EditingStage | string): string {
  switch (status) {
    case 'Draft':
    case 'Menunggu Pemotretan':
    case 'Belum Diproses':
      return 'bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]';
    case 'DP Masuk':
    case 'Proses Editing':
    case 'Backup & Seleksi Foto':
    case 'Revisi Client':
    case 'Proses Cetak':
    case 'Dipakai Event':
      return 'bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]';
    case 'Lunas':
    case 'Selesai':
    case 'Selesai & Link G-Drive Terkirim':
    case 'Disetujui':
    case 'Sudah Transfer':
    case 'Tersedia di Studio':
    case 'Selesai/Ready':
    case 'Diserahkan ke Client':
      return 'bg-[#D1FAE5] text-[#047857] border border-[#A7F3D0]';
    case 'Jatuh Tempo':
    case 'Belum Dibayar':
    case 'Sedang Servis':
      return 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA]';
    default:
      return 'bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]';
  }
}

export function generateNextDocNumber(docs: BillingDoc[], type: 'Quotation' | 'Invoice'): string {
  const prefix = type === 'Quotation' ? 'QUO-LR26' : 'INV-LR26';
  const existing = docs
    .filter((d) => d.docNumber.startsWith(prefix))
    .map((d) => parseInt(d.docNumber.replace(prefix, ''), 10))
    .filter((n) => !isNaN(n));
  const next = existing.length > 0 ? Math.max(...existing) + 1 : 1;
  return `${prefix}${String(next).padStart(2, '0')}`;
}
