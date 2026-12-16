import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AppData,
  BillingDoc,
  BlockedDateItem,
  Booking,
  Client,
  ClientPaymentSubmission,
  ClientPortalSnapshot,
  CrewPortalSnapshot,
  EventCategory,
  Freelancer,
  LeadSource,
  PackageItem,
  StudioSettings,
} from '../types';
import { DEFAULT_APP_DATA } from '../data/mockData';
import {
  calculateDocTotals,
  formatDateID,
  formatRupiah,
  generateId,
  generateNextDocNumber,
  getTodayISO,
} from './formatters';
import { buildPortalSnapshot } from './portalHelper';
import { escapeHtml, sendTelegramNotification } from './telegramNotify';
import { sha256Hex } from './cryptoHelper';
import { getSavedGoogleClientId } from './googleSync';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  workspaceId: string;
  adminName: string;
}

export type TeamSyncStatus = 'disconnected' | 'connecting' | 'live' | 'error';

export const SUPABASE_SETUP_SQL = `-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor -> Run
create table if not exists studio_workspaces (
  id text primary key,
  data jsonb not null,
  updated_by text,
  updated_at timestamptz default now()
);

create table if not exists client_portals (
  id text primary key,
  workspace_id text not null,
  snapshot jsonb not null,
  updated_at timestamptz default now()
);

alter table studio_workspaces enable row level security;
alter table client_portals enable row level security;

drop policy if exists "Studio access" on studio_workspaces;
create policy "Studio access" on studio_workspaces
  for all using (true) with check (true);

drop policy if exists "Portal public read" on client_portals;
create policy "Portal public read" on client_portals
  for select using (true);

drop policy if exists "Portal studio write" on client_portals;
create policy "Portal studio write" on client_portals
  for all using (true) with check (true);

alter publication supabase_realtime add table studio_workspaces;`;

export function getSavedSupabaseConfig(): SupabaseConfig {
  const envUrl = import.meta.env.VITE_SUPABASE_URL;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return {
    url: (envUrl && String(envUrl).trim()) || localStorage.getItem('lekas_rindu_sb_url') || '',
    anonKey:
      (envKey && String(envKey).trim()) || localStorage.getItem('lekas_rindu_sb_key') || '',
    workspaceId: localStorage.getItem('lekas_rindu_sb_workspace') || 'lekas-rindu-main',
    adminName: localStorage.getItem('lekas_rindu_sb_admin') || 'Owner LEKAS RINDU',
  };
}

export function saveSupabaseConfig(cfg: SupabaseConfig) {
  localStorage.setItem('lekas_rindu_sb_url', cfg.url.trim());
  localStorage.setItem('lekas_rindu_sb_key', cfg.anonKey.trim());
  localStorage.setItem('lekas_rindu_sb_workspace', cfg.workspaceId.trim() || 'lekas-rindu-main');
  localStorage.setItem('lekas_rindu_sb_admin', cfg.adminName.trim() || 'Admin');
}

export function isSupabaseConfigured(): boolean {
  const cfg = getSavedSupabaseConfig();
  return Boolean(cfg.url && cfg.anonKey);
}

export function createSupabaseClientSafe(url: string, anonKey: string): SupabaseClient {
  return createClient(url.trim(), anonKey.trim(), {
    realtime: { params: { eventsPerSecond: 5 } },
  });
}

export async function fetchWorkspaceData(
  client: SupabaseClient,
  workspaceId: string
): Promise<{ data: AppData; updatedBy?: string; updatedAt?: string } | null> {
  const { data, error } = await client
    .from('studio_workspaces')
    .select('data, updated_by, updated_at')
    .eq('id', workspaceId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    data: data.data as AppData,
    updatedBy: data.updated_by || undefined,
    updatedAt: data.updated_at || undefined,
  };
}

async function buildIsolatedCrewSnapshot(
  fr: Freelancer,
  appData: AppData
): Promise<CrewPortalSnapshot> {
  const schedules = (appData.bookings || [])
    .filter((b) => (b.crewIds || []).includes(fr.id))
    .map((b) => ({
      ...b,
      clientSignatureDataUrl: undefined,
      referralCommission: undefined,
      referralPaid: undefined,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const scheduleIds = new Set(schedules.map((s) => s.id));
  const fees = (appData.freelanceFees || [])
    .filter((fee) => fee.freelancerId === fr.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const gears = (appData.gears || []).filter(
    (g) => g.assignedBookingId && scheduleIds.has(g.assignedBookingId)
  );

  const pinHash = fr.portalPin ? await sha256Hex(fr.portalPin) : undefined;
  const emailNorm = (fr.email || '').trim().toLowerCase();
  const allowedEmailHash = emailNorm ? await sha256Hex(emailNorm) : undefined;
  const requireGoogleAuth = Boolean(fr.requireGoogleAuth && allowedEmailHash);

  const st = appData.studioSettings || DEFAULT_APP_DATA.studioSettings;

  return {
    studioSettings: {
      name: st.name,
      tagline: st.tagline,
      address: st.address,
      whatsapp: st.whatsapp,
      signatureDataUrl: st.signatureDataUrl,
    },
    freelancer: {
      id: fr.id,
      name: fr.name,
      role: fr.role,
      accountInfo: fr.accountInfo,
    },
    schedules,
    fees,
    gears,
    security: {
      requireGoogleAuth,
      allowedEmailHash,
      pinHash,
      googleClientId: getSavedGoogleClientId(),
    },
  };
}

export async function pushWorkspaceData(
  client: SupabaseClient,
  workspaceId: string,
  appData: AppData,
  adminName: string
): Promise<void> {
  const { error } = await client.from('studio_workspaces').upsert({
    id: workspaceId,
    data: appData,
    updated_by: adminName,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);

  const portalRows: {
    id: string;
    workspace_id: string;
    snapshot: ClientPortalSnapshot | CrewPortalSnapshot;
    updated_at: string;
  }[] = [];

  if (appData.bookings.length > 0) {
    const { data: existingPortals } = await client
      .from('client_portals')
      .select('id, snapshot')
      .eq('workspace_id', workspaceId);

    const pendingByBooking: Record<string, ClientPaymentSubmission[]> = {};
    (existingPortals || []).forEach((row) => {
      if (String(row.id).startsWith('crew-')) return;
      const snap = row.snapshot as ClientPortalSnapshot | undefined;
      if (snap?.pendingConfirmations && snap.pendingConfirmations.length > 0) {
        pendingByBooking[row.id] = snap.pendingConfirmations;
      }
    });

    appData.bookings.forEach((b) => {
      const snap = buildPortalSnapshot(b, appData.billingDocs, appData.studioSettings);
      if (pendingByBooking[b.id]) {
        snap.pendingConfirmations = pendingByBooking[b.id];
      }
      portalRows.push({
        id: b.id,
        workspace_id: workspaceId,
        snapshot: snap,
        updated_at: new Date().toISOString(),
      });
    });
  }

  for (const fr of appData.freelancers || []) {
    const crewSnap = await buildIsolatedCrewSnapshot(fr, appData);
    portalRows.push({
      id: `crew-${fr.id}`,
      workspace_id: workspaceId,
      snapshot: crewSnap,
      updated_at: new Date().toISOString(),
    });
  }

  if (portalRows.length > 0) {
    await client.from('client_portals').upsert(portalRows);
  }
}

export async function fetchLivePortalSnapshot(
  bookingId: string,
  workspaceId: string
): Promise<ClientPortalSnapshot | null> {
  const cfg = getSavedSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  const client = createSupabaseClientSafe(cfg.url, cfg.anonKey);
  const { data, error } = await client
    .from('client_portals')
    .select('snapshot')
    .eq('id', bookingId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();
  if (error || !data) return null;
  return data.snapshot as ClientPortalSnapshot;
}

export async function submitClientPortalPayment(
  bookingId: string,
  workspaceId: string,
  submission: ClientPaymentSubmission,
  fallbackSnapshot: ClientPortalSnapshot
): Promise<boolean> {
  const cfg = getSavedSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return false;
  const client = createSupabaseClientSafe(cfg.url, cfg.anonKey);

  const { data: existing } = await client
    .from('client_portals')
    .select('snapshot')
    .eq('id', bookingId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();

  const baseSnap: ClientPortalSnapshot =
    (existing?.snapshot as ClientPortalSnapshot) || fallbackSnapshot;
  const currentPending = baseSnap.pendingConfirmations || [];
  const updatedSnap: ClientPortalSnapshot = {
    ...baseSnap,
    pendingConfirmations: [submission, ...currentPending],
  };

  const { error } = await client.from('client_portals').upsert({
    id: bookingId,
    workspace_id: workspaceId,
    snapshot: updatedSnap,
    updated_at: new Date().toISOString(),
  });

  if (!error) {
    try {
      const ws = await fetchWorkspaceData(client, workspaceId);
      const st = ws?.data?.studioSettings;
      if (st?.telegramBotToken && st?.telegramChatId) {
        const msg =
          `💸 <b>Konfirmasi Pembayaran &amp; Resi Baru!</b>\n\n` +
          `• <b>Client:</b> ${escapeHtml(submission.clientName)}\n` +
          `${submission.docNumber ? `• <b>Invoice:</b> ${escapeHtml(submission.docNumber)}\n` : ''}` +
          `• <b>Jenis:</b> ${escapeHtml(submission.label)}\n` +
          `• <b>Nominal:</b> ${escapeHtml(formatRupiah(submission.amount))}\n` +
          `• <b>Metode:</b> ${escapeHtml(submission.method)}\n` +
          `• <b>Pengirim:</b> ${escapeHtml(submission.senderName)}\n` +
          `• <b>Bukti Resi:</b> ${submission.receiptDataUrl ? 'Sudah Di-upload di Portal' : '-'}\n\n` +
          `Silakan buka menu <b>Quotation &amp; Invoice</b> di aplikasi untuk verifikasi.`;
        await sendTelegramNotification(st.telegramBotToken, st.telegramChatId, msg);
      }
    } catch {
      // ignore telegram error
    }
  }

  return !error;
}

export async function fetchPendingPortalConfirmations(
  workspaceId: string
): Promise<ClientPaymentSubmission[]> {
  const cfg = getSavedSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return [];
  const client = createSupabaseClientSafe(cfg.url, cfg.anonKey);
  const { data, error } = await client
    .from('client_portals')
    .select('id, snapshot')
    .eq('workspace_id', workspaceId);

  if (error || !data) return [];
  const all: ClientPaymentSubmission[] = [];
  data.forEach((row) => {
    if (String(row.id).startsWith('crew-')) return;
    const snap = row.snapshot as ClientPortalSnapshot | undefined;
    if (snap?.pendingConfirmations && snap.pendingConfirmations.length > 0) {
      snap.pendingConfirmations.forEach((sub) => {
        all.push({ ...sub, bookingId: sub.bookingId || row.id });
      });
    }
  });
  return all.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export async function removePortalConfirmation(
  bookingId: string,
  workspaceId: string,
  submissionId: string
): Promise<void> {
  const cfg = getSavedSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return;
  const client = createSupabaseClientSafe(cfg.url, cfg.anonKey);
  const { data } = await client
    .from('client_portals')
    .select('snapshot')
    .eq('id', bookingId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();

  if (!data?.snapshot) return;
  const snap = data.snapshot as ClientPortalSnapshot;
  const filtered = (snap.pendingConfirmations || []).filter((s) => s.id !== submissionId);
  await client.from('client_portals').upsert({
    id: bookingId,
    workspace_id: workspaceId,
    snapshot: { ...snap, pendingConfirmations: filtered },
    updated_at: new Date().toISOString(),
  });
}

export interface BookedSlotInfo {
  date: string;
  category: EventCategory;
  startTime: string;
  endTime: string;
}

export async function fetchPublicStudioCatalog(workspaceId: string): Promise<{
  studioSettings: StudioSettings;
  packages: PackageItem[];
  bookedSlots: BookedSlotInfo[];
  blockedDates: BlockedDateItem[];
  maxBookingsPerDay: number;
  connected: boolean;
}> {
  const cfg = getSavedSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) {
    return {
      studioSettings: DEFAULT_APP_DATA.studioSettings,
      packages: DEFAULT_APP_DATA.packages,
      bookedSlots: [],
      blockedDates: [],
      maxBookingsPerDay: 2,
      connected: false,
    };
  }
  try {
    const client = createSupabaseClientSafe(cfg.url, cfg.anonKey);
    const ws = await fetchWorkspaceData(client, workspaceId);
    if (!ws?.data) {
      return {
        studioSettings: DEFAULT_APP_DATA.studioSettings,
        packages: DEFAULT_APP_DATA.packages,
        bookedSlots: [],
        blockedDates: [],
        maxBookingsPerDay: 2,
        connected: true,
      };
    }
    const st = ws.data.studioSettings || DEFAULT_APP_DATA.studioSettings;
    return {
      studioSettings: st,
      packages: ws.data.packages || [],
      bookedSlots: (ws.data.bookings || []).map((b) => ({
        date: b.date,
        category: b.category,
        startTime: b.startTime,
        endTime: b.endTime,
      })),
      blockedDates: ws.data.blockedDates || [],
      maxBookingsPerDay: st.maxBookingsPerDay || 2,
      connected: true,
    };
  } catch {
    return {
      studioSettings: DEFAULT_APP_DATA.studioSettings,
      packages: DEFAULT_APP_DATA.packages,
      bookedSlots: [],
      blockedDates: [],
      maxBookingsPerDay: 2,
      connected: false,
    };
  }
}

export interface PublicBookingOrderInput {
  workspaceId: string;
  clientName: string;
  whatsapp: string;
  instagram: string;
  address: string;
  leadSource: LeadSource;
  referralPartner: string;
  category: EventCategory;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  mainPackageId: string;
  mainPackageName: string;
  mainPackagePrice: number;
  addonItems: { id: string; name: string; price: number }[];
  notes: string;
  clientSignatureDataUrl?: string;
  dpSubmission?: {
    amount: number;
    method: string;
    senderName: string;
    date: string;
    receiptDataUrl: string;
    receiptFileName: string;
  };
}

export async function submitPublicBookingOrder(input: PublicBookingOrderInput): Promise<{
  booking: Booking;
  invoice: BillingDoc;
  studioSettings: StudioSettings;
  savedToDatabase: boolean;
}> {
  const cfg = getSavedSupabaseConfig();
  const client =
    cfg.url && cfg.anonKey ? createSupabaseClientSafe(cfg.url, cfg.anonKey) : null;

  let currentData: AppData = {
    ...DEFAULT_APP_DATA,
    clients: [],
    packages: [],
    bookings: [],
    billingDocs: [],
    freelancers: [],
    freelanceFees: [],
    expenses: [],
    gears: [],
    printOrders: [],
    blockedDates: [],
  };

  if (client) {
    const remote = await fetchWorkspaceData(client, input.workspaceId);
    if (remote?.data) {
      currentData = { ...DEFAULT_APP_DATA, ...remote.data };
    }
  }

  const today = getTodayISO();
  const existingClient = currentData.clients.find(
    (c) =>
      c.name.toLowerCase() === input.clientName.trim().toLowerCase() ||
      (input.whatsapp && c.whatsapp === input.whatsapp.trim())
  );

  const clientId = existingClient?.id || generateId('cli');
  const clientRecord: Client = existingClient
    ? {
        ...existingClient,
        whatsapp: input.whatsapp.trim() || existingClient.whatsapp,
        instagram: input.instagram.trim() || existingClient.instagram,
        address: input.address.trim() || existingClient.address,
      }
    : {
        id: clientId,
        name: input.clientName.trim(),
        whatsapp: input.whatsapp.trim(),
        instagram: input.instagram.trim(),
        address: input.address.trim(),
        notes: input.notes.trim() || 'Booking melalui Portal Online Client',
        leadSource: input.leadSource,
        referralPartner: input.referralPartner.trim(),
        createdAt: today,
      };

  const bookingId = generateId('bkg');
  const newBooking: Booking = {
    id: bookingId,
    clientId,
    clientName: input.clientName.trim(),
    whatsapp: input.whatsapp.trim(),
    category: input.category,
    date: input.date,
    startTime: input.startTime,
    endTime: input.endTime,
    location: input.location.trim(),
    packageId: input.mainPackageId,
    packageName: input.mainPackageName,
    notes: input.notes.trim(),
    crewIds: [],
    editingStage: 'Menunggu Pemotretan',
    gdriveLink: '',
    leadSource: input.leadSource,
    referralPartner: input.referralPartner.trim(),
    referralCommission: 0,
    referralPaid: false,
    clientSignatureDataUrl: input.clientSignatureDataUrl || undefined,
    signedAt: input.clientSignatureDataUrl ? today : undefined,
    createdAt: today,
  };

  const invoiceNumber = generateNextDocNumber(currentData.billingDocs, 'Invoice');
  const invoiceItems = [
    {
      id: generateId('it'),
      description: input.mainPackageName,
      qty: 1,
      price: input.mainPackagePrice,
    },
    ...input.addonItems.map((ad) => ({
      id: generateId('it'),
      description: ad.name,
      qty: 1,
      price: ad.price,
    })),
  ];

  const newInvoice: BillingDoc = {
    id: generateId('doc'),
    docNumber: invoiceNumber,
    type: 'Invoice',
    clientId,
    clientName: input.clientName.trim(),
    clientWhatsapp: input.whatsapp.trim(),
    bookingId,
    eventCategory: input.category,
    eventDate: input.date,
    issueDate: today,
    dueDate: input.date,
    items: invoiceItems,
    discount: 0,
    status: 'Belum Dibayar',
    payments: [],
    notes: 'Dibuat otomatis dari Portal Booking Client LEKAS RINDU.',
    clientSignatureDataUrl: input.clientSignatureDataUrl || undefined,
    signedAt: input.clientSignatureDataUrl ? today : undefined,
  };

  if (client) {
    const nextClients = existingClient
      ? currentData.clients.map((c) => (c.id === clientId ? clientRecord : c))
      : [clientRecord, ...currentData.clients];

    const updatedData: AppData = {
      ...currentData,
      clients: nextClients,
      bookings: [...currentData.bookings, newBooking],
      billingDocs: [newInvoice, ...currentData.billingDocs],
    };

    await pushWorkspaceData(
      client,
      input.workspaceId,
      updatedData,
      `Portal Booking (${input.clientName.trim()})`
    );

    if (input.dpSubmission && input.dpSubmission.receiptDataUrl) {
      const snap = buildPortalSnapshot(
        newBooking,
        updatedData.billingDocs,
        updatedData.studioSettings
      );
      const sub: ClientPaymentSubmission = {
        id: generateId('sub'),
        bookingId,
        clientName: newBooking.clientName,
        docNumber: newInvoice.docNumber,
        label: 'DP / Booking Fee (Portal Order)',
        amount: input.dpSubmission.amount,
        date: input.dpSubmission.date,
        method: input.dpSubmission.method,
        senderName: input.dpSubmission.senderName || newBooking.clientName,
        notes: 'Di-upload langsung saat mengisi form booking.',
        receiptDataUrl: input.dpSubmission.receiptDataUrl,
        receiptFileName: input.dpSubmission.receiptFileName,
        submittedAt: new Date().toISOString(),
      };
      await submitClientPortalPayment(bookingId, input.workspaceId, sub, snap);
    }

    try {
      const st = updatedData.studioSettings;
      if (st.telegramBotToken && st.telegramChatId) {
        const { total } = calculateDocTotals(newInvoice);
        const msg =
          `📸 <b>Booking Baru Masuk (${escapeHtml(st.name)})!</b>\n\n` +
          `• <b>Client:</b> ${escapeHtml(newBooking.clientName)} (${escapeHtml(newBooking.whatsapp)})\n` +
          `• <b>Acara:</b> ${escapeHtml(newBooking.category)} — ${escapeHtml(formatDateID(newBooking.date))}\n` +
          `• <b>Lokasi:</b> ${escapeHtml(newBooking.location)}\n` +
          `• <b>Paket:</b> ${escapeHtml(newBooking.packageName)}\n` +
          `• <b>Invoice:</b> ${escapeHtml(newInvoice.docNumber)} (${escapeHtml(formatRupiah(total))})\n` +
          `• <b>Tanda Tangan S&amp;K:</b> ${input.clientSignatureDataUrl ? 'Sudah Ditandatangani' : 'Disetujui'}\n` +
          `• <b>DP Resi:</b> ${input.dpSubmission?.receiptDataUrl ? 'Sudah Upload Resi DP' : 'Menunggu Pembayaran'}`;
        await sendTelegramNotification(st.telegramBotToken, st.telegramChatId, msg);
      }
    } catch {
      // ignore telegram error
    }

    return {
      booking: newBooking,
      invoice: newInvoice,
      studioSettings: updatedData.studioSettings,
      savedToDatabase: true,
    };
  }

  return {
    booking: newBooking,
    invoice: newInvoice,
    studioSettings: currentData.studioSettings,
    savedToDatabase: false,
  };
}

export async function fetchCrewPortalData(
  freelancerId: string,
  workspaceId: string
): Promise<CrewPortalSnapshot | null> {
  const cfg = getSavedSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  const client = createSupabaseClientSafe(cfg.url, cfg.anonKey);

  // Utamakan snapshot terisolasi per kru di client_portals
  const { data: portalRow } = await client
    .from('client_portals')
    .select('snapshot')
    .eq('id', `crew-${freelancerId}`)
    .eq('workspace_id', workspaceId)
    .maybeSingle();

  if (portalRow?.snapshot) {
    return portalRow.snapshot as CrewPortalSnapshot;
  }

  // Fallback jika admin baru mengupdate kode dan belum menyimpan ulang
  const ws = await fetchWorkspaceData(client, workspaceId);
  if (!ws?.data) return null;
  const fr = (ws.data.freelancers || []).find((f) => f.id === freelancerId);
  if (!fr) return null;
  return buildIsolatedCrewSnapshot(fr, ws.data);
}

export function subscribeWorkspaceRealtime(
  client: SupabaseClient,
  workspaceId: string,
  adminName: string,
  onRemoteData: (remote: AppData, updatedBy: string) => void,
  onOnlineAdminsChange: (admins: string[]) => void
): () => void {
  const channel = client
    .channel(`workspace-${workspaceId}`, {
      config: { presence: { key: `${adminName}-${Math.random().toString(36).slice(2, 6)}` } },
    })
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'studio_workspaces',
        filter: `id=eq.${workspaceId}`,
      },
      (payload) => {
        const record = payload.new as { data?: AppData; updated_by?: string } | undefined;
        if (record?.data) {
          onRemoteData(record.data, record.updated_by || 'Admin Lain');
        }
      }
    )
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<{ adminName?: string }>();
      const names = Object.values(state)
        .flat()
        .map((item) => item.adminName || 'Admin')
        .filter(Boolean);
      onOnlineAdminsChange(Array.from(new Set(names)));
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track({ adminName, joinedAt: new Date().toISOString() });
      }
    });

  return () => {
    client.removeChannel(channel);
  };
}
