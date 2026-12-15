import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppData, ClientPaymentSubmission, ClientPortalSnapshot } from '../types';
import { buildPortalSnapshot } from './portalHelper';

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

  if (appData.bookings.length > 0) {
    const { data: existingPortals } = await client
      .from('client_portals')
      .select('id, snapshot')
      .eq('workspace_id', workspaceId);

    const pendingByBooking: Record<string, ClientPaymentSubmission[]> = {};
    (existingPortals || []).forEach((row) => {
      const snap = row.snapshot as ClientPortalSnapshot | undefined;
      if (snap?.pendingConfirmations && snap.pendingConfirmations.length > 0) {
        pendingByBooking[row.id] = snap.pendingConfirmations;
      }
    });

    const portalRows = appData.bookings.map((b) => {
      const snap = buildPortalSnapshot(b, appData.billingDocs, appData.studioSettings);
      if (pendingByBooking[b.id]) {
        snap.pendingConfirmations = pendingByBooking[b.id];
      }
      return {
        id: b.id,
        workspace_id: workspaceId,
        snapshot: snap,
        updated_at: new Date().toISOString(),
      };
    });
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
