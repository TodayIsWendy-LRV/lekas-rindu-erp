import type { BillingDoc, Booking, ClientPortalSnapshot, StudioSettings } from '../types';
import { calculateDocTotals } from './formatters';

export function buildPortalSnapshot(
  booking: Booking,
  docs: BillingDoc[],
  studio: StudioSettings
): ClientPortalSnapshot {
  const linkedDoc =
    docs.find((d) => d.bookingId === booking.id && d.type === 'Invoice') ||
    docs.find((d) => d.bookingId === booking.id) ||
    docs.find(
      (d) =>
        d.clientName.toLowerCase() === booking.clientName.toLowerCase() &&
        d.eventDate === booking.date
    );

  const totals = linkedDoc
    ? calculateDocTotals(linkedDoc)
    : { total: 0, paid: 0, remaining: 0 };

  return {
    studioName: studio.name || 'LEKAS RINDU',
    studioTagline: studio.tagline,
    studioWhatsapp: studio.whatsapp,
    studioAddress: studio.address,
    bankName: studio.bankName,
    bankAccountNumber: studio.bankAccountNumber,
    bankAccountHolder: studio.bankAccountHolder,
    termsAndConditions: studio.termsAndConditions,
    clientName: booking.clientName,
    category: booking.category,
    date: booking.date,
    startTime: booking.startTime,
    endTime: booking.endTime,
    location: booking.location,
    packageName: booking.packageName,
    editingStage: booking.editingStage,
    gdriveLink: booking.gdriveLink,
    docNumber: linkedDoc?.docNumber,
    totalAmount: totals.total,
    paidAmount: totals.paid,
    remainingAmount: totals.remaining,
    paymentStatus: linkedDoc?.status,
    payments: linkedDoc?.payments || [],
    moodboardLink: booking.moodboardLink,
    rundownItems: booking.rundownItems || [],
    familyShotList: booking.familyShotList || [],
    clientSignatureDataUrl: booking.clientSignatureDataUrl || linkedDoc?.clientSignatureDataUrl,
    signedAt: booking.signedAt || linkedDoc?.signedAt,
  };
}

export function encodePortalSnapshot(snapshot: ClientPortalSnapshot): string {
  const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodePortalSnapshot(encoded: string): ClientPortalSnapshot | null {
  try {
    const padded =
      encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

export function generateClientPortalUrl(
  booking: Booking,
  docs: BillingDoc[],
  studio: StudioSettings,
  workspaceId?: string
): string {
  const origin = window.location.origin;
  const hasVercelSupabase = Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
  );

  if (hasVercelSupabase) {
    const wsPart =
      workspaceId && workspaceId !== 'lekas-rindu-main'
        ? `&ws=${encodeURIComponent(workspaceId)}`
        : '';
    return `${origin}/?portal=${encodeURIComponent(booking.id)}${wsPart}`;
  }

  const snapshot = buildPortalSnapshot(booking, docs, studio);
  const encoded = encodePortalSnapshot(snapshot);
  return `${origin}/?p=${encoded}`;
}
