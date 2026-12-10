import type { AppData } from '../types';
import { BULAN_INDONESIA, calculateDocTotals, formatDateID } from './formatters';

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeCSV(val: string | number): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportToCSV(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const lines = [
    headers.map(escapeCSV).join(','),
    ...rows.map((r) => r.map(escapeCSV).join(',')),
  ];
  const csvContent = '\uFEFF' + lines.join('\r\n');
  downloadBlob(csvContent, filename, 'text/csv;charset=utf-8;');
}

function escapeHTML(val: string | number): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function exportToExcelXLS(
  filename: string,
  title: string,
  headers: string[],
  rows: (string | number)[][],
  numericColIndices: number[] = []
) {
  const headerHTML = headers
    .map(
      (h) =>
        `<th style="background:#1B365D;color:#FFFFFF;font-weight:bold;padding:8px 10px;border:1px solid #CBD5E1;">${escapeHTML(
          h
        )}</th>`
    )
    .join('');

  const bodyHTML = rows
    .map(
      (r) =>
        `<tr>${r
          .map((cell, idx) => {
            const isNum = numericColIndices.includes(idx) && typeof cell === 'number';
            const style = isNum
              ? 'padding:6px 10px;border:1px solid #E2E8F0;text-align:right;mso-number-format:"\\#\\,\\#\\#0";'
              : 'padding:6px 10px;border:1px solid #E2E8F0;';
            return `<td style="${style}">${escapeHTML(cell)}</td>`;
          })
          .join('')}</tr>`
    )
    .join('');

  const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="UTF-8" /></head>
<body>
  <h3 style="font-family:Arial,sans-serif;color:#1B365D;">${escapeHTML(title)}</h3>
  <table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:12px;">
    <thead><tr>${headerHTML}</tr></thead>
    <tbody>${bodyHTML}</tbody>
  </table>
</body>
</html>`;

  downloadBlob(html, filename, 'application/vnd.ms-excel;charset=utf-8;');
}

export function buildAnnualTaxReportRows(data: AppData, year: string) {
  const headers = [
    'Bulan',
    'Jumlah Booking',
    'Total Omzet (Rp)',
    'Dana Masuk / Cashflow (Rp)',
    'Pengeluaran Ops (Rp)',
    'Fee Kru Freelance (Rp)',
    'Biaya Cetak Vendor (Rp)',
    'Komisi Referral (Rp)',
    'Profit Bersih (Rp)',
    'Estimasi PPh Final UMKM 0.5% (Rp)',
  ];

  const rows: (string | number)[][] = BULAN_INDONESIA.map((bulan, idx) => {
    const mPrefix = `${year}-${String(idx + 1).padStart(2, '0')}`;

    const bookingsCount = data.bookings.filter((b) => b.date.startsWith(mPrefix)).length;

    const omzet = data.billingDocs
      .filter(
        (d) =>
          (d.type === 'Invoice' || d.status === 'Disetujui') &&
          d.status !== 'Draft' &&
          (d.eventDate || d.issueDate).startsWith(mPrefix)
      )
      .reduce((s, d) => s + calculateDocTotals(d).total, 0);

    const cashIn = data.billingDocs
      .filter((d) => d.type === 'Invoice' && d.status !== 'Draft')
      .reduce((s, d) => {
        const payInMonth = d.payments
          .filter((p) => p.date.startsWith(mPrefix))
          .reduce((ps, p) => ps + p.amount, 0);
        return s + payInMonth;
      }, 0);

    const ops = data.expenses
      .filter((e) => e.date.startsWith(mPrefix))
      .reduce((s, e) => s + e.amount, 0);

    const fees = data.freelanceFees
      .filter((f) => f.date.startsWith(mPrefix))
      .reduce((s, f) => s + f.amount, 0);

    const prints = data.printOrders
      .filter((p) => p.orderDate.startsWith(mPrefix))
      .reduce((s, p) => s + p.cost, 0);

    const referrals = data.bookings
      .filter((b) => b.date.startsWith(mPrefix))
      .reduce((s, b) => s + (Number(b.referralCommission) || 0), 0);

    const profit = omzet - (ops + fees + prints + referrals);
    const pphFinal = Math.round(omzet * 0.005);

    return [bulan, bookingsCount, omzet, cashIn, ops, fees, prints, referrals, profit, pphFinal];
  });

  const totals = rows.reduce<(string | number)[]>(
    (acc, r) => [
      `TOTAL ${year}`,
      Number(acc[1]) + Number(r[1]),
      Number(acc[2]) + Number(r[2]),
      Number(acc[3]) + Number(r[3]),
      Number(acc[4]) + Number(r[4]),
      Number(acc[5]) + Number(r[5]),
      Number(acc[6]) + Number(r[6]),
      Number(acc[7]) + Number(r[7]),
      Number(acc[8]) + Number(r[8]),
      Number(acc[9]) + Number(r[9]),
    ],
    [`TOTAL ${year}`, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  );

  return {
    headers,
    rows: [...rows, totals],
    numericCols: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  };
}

export function buildInvoicesReportRows(data: AppData, year: string) {
  const headers = [
    'No. Dokumen',
    'Tipe',
    'Nama Client',
    'Kategori',
    'Tanggal Acara',
    'Tanggal Terbit',
    'Status',
    'Total Tagihan (Rp)',
    'Sudah Dibayar (Rp)',
    'Sisa Tagihan (Rp)',
  ];

  const filtered = data.billingDocs
    .filter((d) => (d.eventDate || d.issueDate).startsWith(year))
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate));

  const rows: (string | number)[][] = filtered.map((d) => {
    const { total, paid, remaining } = calculateDocTotals(d);
    return [
      d.docNumber,
      d.type,
      d.clientName,
      d.eventCategory,
      formatDateID(d.eventDate),
      formatDateID(d.issueDate),
      d.status,
      total,
      paid,
      remaining,
    ];
  });

  return { headers, rows, numericCols: [7, 8, 9] };
}

export function buildExpensesReportRows(data: AppData, year: string) {
  const headers = ['Tanggal', 'Jenis Biaya', 'Kategori / Peran', 'Keterangan', 'Status', 'Nominal (Rp)'];

  const rows: (string | number)[][] = [];

  data.expenses
    .filter((e) => e.date.startsWith(year))
    .forEach((e) => {
      rows.push([formatDateID(e.date), 'Operasional', e.category, e.title, 'Tercatat', e.amount]);
    });

  data.freelanceFees
    .filter((f) => f.date.startsWith(year))
    .forEach((f) => {
      rows.push([
        formatDateID(f.date),
        'Fee Kru Freelance',
        f.role,
        `${f.freelancerName} — ${f.eventLabel}`,
        f.status,
        f.amount,
      ]);
    });

  data.printOrders
    .filter((p) => p.orderDate.startsWith(year))
    .forEach((p) => {
      rows.push([
        formatDateID(p.orderDate),
        'Cetak Vendor',
        p.vendorName,
        `${p.clientName} — ${p.itemDescription}`,
        p.status,
        p.cost,
      ]);
    });

  rows.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  return { headers, rows, numericCols: [5] };
}