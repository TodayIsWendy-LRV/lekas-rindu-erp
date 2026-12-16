import type { AppData, Booking, Freelancer, StudioSettings } from '../types';
import { buildBookingCalendarDescription } from './calendarExport';

export interface GoogleUser {
  name: string;
  email: string;
  picture?: string;
}

export type SyncStatus = 'disconnected' | 'syncing' | 'synced' | 'expired' | 'error';

export interface CloudSyncPayload {
  updatedAt: string;
  deviceLabel?: string;
  data: AppData;
}

interface TokenClientResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            prompt?: string;
            hint?: string;
            callback: (resp: TokenClientResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
          };
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

const SYNC_FILE_NAME = 'lekas-rindu-erp-sync.json';
const TOKEN_STORAGE_KEY = 'lekas_rindu_google_token';
const TOKEN_EXP_KEY = 'lekas_rindu_google_token_exp';
const SCOPES =
  'https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email';
const IDENTITY_ONLY_SCOPES =
  'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email';

async function extractGoogleError(res: Response, fallback: string): Promise<string> {
  try {
    const errJson = await res.json();
    const msg = errJson?.error?.message;
    if (msg) return `${fallback} (${res.status}: ${msg})`;
  } catch {
    // ignore parse error
  }
  return `${fallback} (HTTP ${res.status})`;
}

export function getSavedGoogleClientId(): string {
  const fromEnv = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  if (fromEnv && !String(fromEnv).includes('ISI_DENGAN')) return String(fromEnv).trim();
  return localStorage.getItem('lekas_rindu_google_client_id') || '';
}

export function saveGoogleClientId(clientId: string) {
  localStorage.setItem('lekas_rindu_google_client_id', clientId.trim());
}

export function saveGoogleToken(token: string, expiresInSeconds = 3500) {
  const safeMs = Math.max(60, expiresInSeconds - 120) * 1000;
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(TOKEN_EXP_KEY, String(Date.now() + safeMs));
}

export function getSavedGoogleToken(): string | null {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const exp = Number(localStorage.getItem(TOKEN_EXP_KEY) || '0');
  if (!token || !exp || Date.now() >= exp) return null;
  return token;
}

export function clearGoogleToken() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(TOKEN_EXP_KEY);
}

export function requestGoogleAccessToken(
  clientId: string,
  promptMode: '' | 'consent' | 'select_account' = 'select_account',
  loginHint?: string
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!window.google?.accounts?.oauth2) {
      reject(
        new Error(
          'Script Google Identity Services belum termuat. Pastikan koneksi internet aktif lalu refresh halaman.'
        )
      );
      return;
    }
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES,
      prompt: promptMode,
      hint: loginHint,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Login Google dibatalkan.'));
        } else {
          saveGoogleToken(resp.access_token, Number(resp.expires_in) || 3500);
          resolve(resp.access_token);
        }
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Popup login Google ditutup atau diblokir.'));
      },
    });
    tokenClient.requestAccessToken({ prompt: promptMode, hint: loginHint });
  });
}

export function requestGoogleEmailIdentity(clientId: string): Promise<GoogleUser> {
  return new Promise((resolve, reject) => {
    if (!window.google?.accounts?.oauth2) {
      reject(new Error('Script login Google belum termuat. Refresh halaman dan coba lagi.'));
      return;
    }
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: IDENTITY_ONLY_SCOPES,
      prompt: 'select_account',
      callback: async (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Login Google dibatalkan.'));
          return;
        }
        try {
          const user = await fetchGoogleUserInfo(resp.access_token);
          resolve(user);
        } catch (err) {
          reject(err);
        }
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Popup login Google diblokir.'));
      },
    });
    tokenClient.requestAccessToken({ prompt: 'select_account' });
  });
}

export async function fetchGoogleUserInfo(accessToken: string): Promise<GoogleUser> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(await extractGoogleError(res, 'Gagal mengambil profil akun Google'));
  }
  return res.json();
}

export async function findSyncFileInDrive(
  accessToken: string
): Promise<{ id: string; modifiedTime?: string } | null> {
  const query = encodeURIComponent(`name='${SYNC_FILE_NAME}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (res.status === 401) throw new Error('TOKEN_EXPIRED');
  if (!res.ok) {
    throw new Error(await extractGoogleError(res, 'Gagal memeriksa file di Google Drive'));
  }
  const json = await res.json();
  return json.files && json.files.length > 0 ? json.files[0] : null;
}

export async function downloadSyncDataFromDrive(
  accessToken: string,
  fileId: string
): Promise<CloudSyncPayload> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) throw new Error('TOKEN_EXPIRED');
  if (!res.ok) {
    throw new Error(await extractGoogleError(res, 'Gagal mengunduh data dari Google Drive'));
  }
  return res.json();
}

export async function uploadSyncDataToDrive(
  accessToken: string,
  payload: CloudSyncPayload,
  existingFileId?: string | null
): Promise<string> {
  const jsonString = JSON.stringify(payload);

  if (existingFileId) {
    const res = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: jsonString,
      }
    );
    if (res.status === 401) throw new Error('TOKEN_EXPIRED');
    if (!res.ok) {
      throw new Error(await extractGoogleError(res, 'Gagal memperbarui data di Google Drive'));
    }
    const updated = await res.json();
    return updated.id || existingFileId;
  }

  const metadata = {
    name: SYNC_FILE_NAME,
    parents: ['appDataFolder'],
    mimeType: 'application/json',
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', new Blob([jsonString], { type: 'application/json' }));

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );
  if (res.status === 401) throw new Error('TOKEN_EXPIRED');
  if (!res.ok) {
    throw new Error(
      await extractGoogleError(res, 'Gagal membuat file sinkronisasi baru di Google Drive')
    );
  }
  const created = await res.json();
  return created.id;
}

export async function syncBookingToGoogleCalendar(
  accessToken: string,
  booking: Booking,
  studio: StudioSettings,
  freelancers: Freelancer[]
): Promise<string> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';
  const assignedCrew = (booking.crewIds || [])
    .map((id) => freelancers.find((f) => f.id === id))
    .filter((f): f is Freelancer => Boolean(f));

  const crewNamesText =
    assignedCrew.length > 0
      ? `Tim Kru: ${assignedCrew.map((c) => `${c.name} (${c.role})`).join(', ')}`
      : '';

  const attendees = assignedCrew
    .filter((c) => c.email && c.email.includes('@'))
    .map((c) => ({ email: c.email!.trim(), displayName: c.name }));

  const eventBody: Record<string, unknown> = {
    summary: `[${studio.name || 'LEKAS RINDU'}] ${booking.category} — ${booking.clientName}`,
    location: booking.location || '',
    description: buildBookingCalendarDescription(booking, crewNamesText),
    start: {
      dateTime: `${booking.date}T${booking.startTime || '08:00'}:00`,
      timeZone,
    },
    end: {
      dateTime: `${booking.date}T${booking.endTime || '17:00'}:00`,
      timeZone,
    },
  };

  if (attendees.length > 0) {
    eventBody.attendees = attendees;
  }

  const sendUpdates = attendees.length > 0 ? '?sendUpdates=all' : '';

  if (booking.googleCalendarEventId) {
    const patchRes = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
        booking.googleCalendarEventId
      )}${sendUpdates}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(eventBody),
      }
    );
    if (patchRes.status === 401) throw new Error('TOKEN_EXPIRED');
    if (patchRes.ok) {
      const updated = await patchRes.json();
      return updated.id || booking.googleCalendarEventId;
    }
    if (patchRes.status !== 404) {
      throw new Error(await extractGoogleError(patchRes, 'Gagal update acara Google Calendar'));
    }
  }

  const postRes = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events${sendUpdates}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventBody),
    }
  );
  if (postRes.status === 401) throw new Error('TOKEN_EXPIRED');
  if (!postRes.ok) {
    throw new Error(await extractGoogleError(postRes, 'Gagal mengirim ke Google Calendar'));
  }
  const created = await postRes.json();
  return created.id;
}
