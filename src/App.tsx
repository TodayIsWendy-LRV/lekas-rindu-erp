import { useEffect, useRef, useState } from 'react';
import { Menu, Camera, Cloud, Radio } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AppData,
  BillingDoc,
  Booking,
  Client,
  DocStatus,
  EditingStage,
  Expense,
  FreelanceFee,
  Freelancer,
  GearItem,
  LineItem,
  MenuTab,
  PackageItem,
  PrintOrder,
  StudioSettings,
  WhatsAppPayload,
} from './types';
import { DEFAULT_APP_DATA } from './data/mockData';
import {
  generateId,
  generateNextDocNumber,
  getTodayISO,
} from './utils/formatters';
import {
  clearGoogleToken,
  downloadSyncDataFromDrive,
  fetchGoogleUserInfo,
  findSyncFileInDrive,
  getSavedGoogleClientId,
  getSavedGoogleToken,
  requestGoogleAccessToken,
  saveGoogleClientId,
  syncBookingToGoogleCalendar,
  uploadSyncDataToDrive,
} from './utils/googleSync';
import type { GoogleUser, SyncStatus } from './utils/googleSync';
import {
  createSupabaseClientSafe,
  fetchWorkspaceData,
  getSavedSupabaseConfig,
  pushWorkspaceData,
  saveSupabaseConfig,
  subscribeWorkspaceRealtime,
} from './utils/supabaseSync';
import type { SupabaseConfig, TeamSyncStatus } from './utils/supabaseSync';
import { Sidebar } from './components/Sidebar';
import { ThemeToggle } from './components/ThemeToggle';
import { WhatsAppModal } from './components/WhatsAppModal';
import { DocumentPrintModal } from './components/DocumentPrintModal';
import { FreelanceSlipModal } from './components/FreelanceSlipModal';
import { StudioSettingsModal } from './components/StudioSettingsModal';
import { GoogleSyncModal } from './components/GoogleSyncModal';
import { TeamSyncModal } from './components/TeamSyncModal';
import { AdminLockGate } from './components/AdminLockGate';
import { DashboardPage } from './pages/DashboardPage';
import { BookingPage } from './pages/BookingPage';
import { BillingPage } from './pages/BillingPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { ClientsProgressPage } from './pages/ClientsProgressPage';
import { OperationsPage } from './pages/OperationsPage';
import { PackagesPage } from './pages/PackagesPage';
import { CalculatorPage } from './pages/CalculatorPage';
import { ReportsAnalyticsPage } from './pages/ReportsAnalyticsPage';
import { ClientPortalPage } from './pages/ClientPortalPage';
import { PublicBookingPortalPage } from './pages/PublicBookingPortalPage';
import { CrewPortalPage } from './pages/CrewPortalPage';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const STORAGE_KEY = 'lekas_rindu_erp_v1';
const USER_STORAGE_KEY = 'lekas_rindu_google_user';
const ADMIN_UNLOCK_KEY = 'lekas_rindu_admin_unlocked';

function loadInitialData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APP_DATA;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_APP_DATA, ...parsed };
  } catch {
    return DEFAULT_APP_DATA;
  }
}

function loadSavedGoogleUser(): GoogleUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const urlParams = new URLSearchParams(window.location.search);
  const portalId = urlParams.get('portal');
  const portalWs = urlParams.get('ws');
  const encodedPortal = urlParams.get('p');
  const orderMode = urlParams.get('order');
  const preselectedPkg = urlParams.get('pkg');
  const crewId = urlParams.get('crew');

  if (orderMode) {
    return (
      <PublicBookingPortalPage
        workspaceId={portalWs}
        preselectedPackageId={preselectedPkg}
      />
    );
  }

  if (crewId) {
    return <CrewPortalPage freelancerId={crewId} workspaceId={portalWs} />;
  }

  if (portalId || encodedPortal) {
    return (
      <ClientPortalPage
        portalId={portalId}
        workspaceId={portalWs}
        encodedData={encodedPortal}
      />
    );
  }

  return <AdminWorkspace />;
}

function AdminWorkspace() {
  const [data, setData] = useState<AppData>(loadInitialData);
  const [activeTab, setActiveTab] = useState<MenuTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileLogoError, setMobileLogoError] = useState(false);

  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(
    () => sessionStorage.getItem(ADMIN_UNLOCK_KEY) === '1'
  );

  const [waPayload, setWaPayload] = useState<WhatsAppPayload | null>(null);
  const [printDoc, setPrintDoc] = useState<BillingDoc | null>(null);
  const [printFee, setPrintFee] = useState<FreelanceFee | null>(null);
  const [settingsModalMode, setSettingsModalMode] = useState<'settings' | 'backup' | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [calendarSyncing, setCalendarSyncing] = useState(false);

  const [deferredPwaPrompt, setDeferredPwaPrompt] = useState<BeforeInstallPromptEvent | null>(
    null
  );

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPwaPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const handleInstallPwa = async () => {
    if (!deferredPwaPrompt) return;
    await deferredPwaPrompt.prompt();
    await deferredPwaPrompt.userChoice;
    setDeferredPwaPrompt(null);
  };

  const [googleClientId, setGoogleClientId] = useState<string>(getSavedGoogleClientId);
  const hasEnvClientId = Boolean(
    import.meta.env.VITE_GOOGLE_CLIENT_ID &&
      !String(import.meta.env.VITE_GOOGLE_CLIENT_ID).includes('ISI_DENGAN')
  );
  const [googleUser, setGoogleUser] = useState<GoogleUser | null>(loadSavedGoogleUser);
  const [accessToken, setAccessToken] = useState<string | null>(getSavedGoogleToken);
  const [driveFileId, setDriveFileId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => {
    if (!loadSavedGoogleUser()) return 'disconnected';
    return getSavedGoogleToken() ? 'synced' : 'expired';
  });
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(
    localStorage.getItem('lekas_rindu_last_sync_at')
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const skipNextAutoUpload = useRef(false);

  const [sbConfig, setSbConfig] = useState<SupabaseConfig>(getSavedSupabaseConfig);
  const [teamSyncStatus, setTeamSyncStatus] = useState<TeamSyncStatus>('disconnected');
  const [onlineAdmins, setOnlineAdmins] = useState<string[]>([]);
  const [lastUpdatedBy, setLastUpdatedBy] = useState<string | null>(null);
  const [teamSyncError, setTeamSyncError] = useState<string | null>(null);
  const sbClientRef = useRef<SupabaseClient | null>(null);
  const unsubTeamRef = useRef<(() => void) | null>(null);
  const skipNextTeamPush = useRef(false);

  const [triggerBookingModal, setTriggerBookingModal] = useState(false);
  const [triggerQuoModal, setTriggerQuoModal] = useState(false);
  const [triggerExpenseModal, setTriggerExpenseModal] = useState<'expense' | 'fee' | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.error('Gagal menyimpan ke localStorage:', err);
    }
  }, [data]);

  useEffect(() => {
    if (sbConfig.url && sbConfig.anonKey && teamSyncStatus === 'disconnected') {
      void connectSupabaseTeam(sbConfig, true);
    }
    return () => {
      unsubTeamRef.current?.();
    };
  }, []);

  const connectSupabaseTeam = async (cfg: SupabaseConfig, silentOnInit = false) => {
    try {
      setTeamSyncStatus('connecting');
      setTeamSyncError(null);
      saveSupabaseConfig(cfg);
      setSbConfig(cfg);

      unsubTeamRef.current?.();
      const client = createSupabaseClientSafe(cfg.url, cfg.anonKey);
      sbClientRef.current = client;

      const remote = await fetchWorkspaceData(client, cfg.workspaceId);
      if (remote?.data?.studioSettings) {
        if (silentOnInit) {
          skipNextTeamPush.current = true;
          setData({ ...DEFAULT_APP_DATA, ...remote.data });
          setLastUpdatedBy(remote.updatedBy || null);
        } else {
          const loadRemote = window.confirm(
            `Workspace "${cfg.workspaceId}" sudah memiliki data di Supabase (update terakhir oleh ${
              remote.updatedBy || 'Admin'
            }).\n\nKlik OK untuk MUAT data Tim dari Supabase.\nKlik Cancel untuk KIRIM data lokal ini ke Tim.`
          );
          if (loadRemote) {
            skipNextTeamPush.current = true;
            setData({ ...DEFAULT_APP_DATA, ...remote.data });
            setLastUpdatedBy(remote.updatedBy || null);
          } else {
            await pushWorkspaceData(client, cfg.workspaceId, data, cfg.adminName);
            setLastUpdatedBy(cfg.adminName);
          }
        }
      } else {
        await pushWorkspaceData(client, cfg.workspaceId, data, cfg.adminName);
        setLastUpdatedBy(cfg.adminName);
      }

      unsubTeamRef.current = subscribeWorkspaceRealtime(
        client,
        cfg.workspaceId,
        cfg.adminName,
        (remoteData, updatedBy) => {
          skipNextTeamPush.current = true;
          setData({ ...DEFAULT_APP_DATA, ...remoteData });
          setLastUpdatedBy(updatedBy);
        },
        (admins) => setOnlineAdmins(admins)
      );

      setTeamSyncStatus('live');
    } catch (err) {
      setTeamSyncStatus('error');
      setTeamSyncError(err instanceof Error ? err.message : 'Gagal terhubung ke Supabase.');
    }
  };

  const handlePullSupabase = async () => {
    if (!sbClientRef.current) return;
    try {
      const remote = await fetchWorkspaceData(sbClientRef.current, sbConfig.workspaceId);
      if (remote?.data?.studioSettings) {
        skipNextTeamPush.current = true;
        setData({ ...DEFAULT_APP_DATA, ...remote.data });
        setLastUpdatedBy(remote.updatedBy || null);
        alert('Data terbaru tim berhasil ditarik!');
      }
    } catch (err) {
      setTeamSyncError(err instanceof Error ? err.message : 'Gagal menarik data.');
    }
  };

  const handlePushSupabase = async () => {
    if (!sbClientRef.current) return;
    try {
      await pushWorkspaceData(sbClientRef.current, sbConfig.workspaceId, data, sbConfig.adminName);
      setLastUpdatedBy(sbConfig.adminName);
      alert('Data berhasil dikirim ke seluruh tim!');
    } catch (err) {
      setTeamSyncError(err instanceof Error ? err.message : 'Gagal mengirim data.');
    }
  };

  const handleDisconnectSupabase = () => {
    unsubTeamRef.current?.();
    unsubTeamRef.current = null;
    sbClientRef.current = null;
    setTeamSyncStatus('disconnected');
    setOnlineAdmins([]);
    localStorage.removeItem('lekas_rindu_sb_url');
    localStorage.removeItem('lekas_rindu_sb_key');
    setSbConfig((prev) => ({ ...prev, url: '', anonKey: '' }));
  };

  useEffect(() => {
    if (teamSyncStatus !== 'live' || !sbClientRef.current) return;
    if (skipNextTeamPush.current) {
      skipNextTeamPush.current = false;
      return;
    }

    const timer = setTimeout(() => {
      if (!sbClientRef.current) return;
      pushWorkspaceData(sbClientRef.current, sbConfig.workspaceId, data, sbConfig.adminName)
        .then(() => setLastUpdatedBy(sbConfig.adminName))
        .catch((err) => {
          setTeamSyncError(err instanceof Error ? err.message : 'Gagal sync otomatis ke tim.');
        });
    }, 1200);

    return () => clearTimeout(timer);
  }, [data, teamSyncStatus, sbConfig.workspaceId, sbConfig.adminName]);

  useEffect(() => {
    if (!accessToken || !googleUser) return;
    if (skipNextAutoUpload.current) {
      skipNextAutoUpload.current = false;
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSyncStatus('syncing');
        setSyncError(null);
        const nowStr = new Date().toISOString();
        const fileId = await uploadSyncDataToDrive(
          accessToken,
          { updatedAt: nowStr, data },
          driveFileId
        );
        setDriveFileId(fileId);
        const displayTime = new Date().toLocaleString('id-ID');
        setLastSyncedAt(displayTime);
        localStorage.setItem('lekas_rindu_last_sync_at', displayTime);
        setSyncStatus('synced');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal sinkronisasi';
        if (msg === 'TOKEN_EXPIRED') {
          clearGoogleToken();
          setAccessToken(null);
          setSyncStatus('expired');
        } else {
          setSyncStatus('error');
          setSyncError(msg);
        }
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [data, accessToken, googleUser, driveFileId]);

  const handleConnectGoogle = async () => {
    if (!googleClientId) {
      setSyncError('Masukkan Google OAuth Client ID terlebih dahulu.');
      return;
    }
    try {
      setSyncStatus('syncing');
      setSyncError(null);
      const token = await requestGoogleAccessToken(
        googleClientId,
        googleUser?.email ? '' : 'select_account',
        googleUser?.email
      );
      const user = await fetchGoogleUserInfo(token);
      setAccessToken(token);
      setGoogleUser(user);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));

      const existing = await findSyncFileInDrive(token);
      if (existing) {
        setDriveFileId(existing.id);
        const pullConfirm = window.confirm(
          `Ditemukan data tersimpan di Google Drive (${user.email}).\n\nKlik OK untuk MEMUAT data dari Google Drive ke perangkat ini.\nKlik Cancel untuk MENYIMPAN data perangkat ini ke Google Drive.`
        );
        if (pullConfirm) {
          const remote = await downloadSyncDataFromDrive(token, existing.id);
          if (remote?.data?.studioSettings) {
            skipNextAutoUpload.current = true;
            setData({ ...DEFAULT_APP_DATA, ...remote.data });
          }
        } else {
          await uploadSyncDataToDrive(
            token,
            { updatedAt: new Date().toISOString(), data },
            existing.id
          );
        }
      } else {
        const newId = await uploadSyncDataToDrive(
          token,
          { updatedAt: new Date().toISOString(), data },
          null
        );
        setDriveFileId(newId);
      }

      const displayTime = new Date().toLocaleString('id-ID');
      setLastSyncedAt(displayTime);
      localStorage.setItem('lekas_rindu_last_sync_at', displayTime);
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus(googleUser ? 'expired' : 'disconnected');
      setSyncError(err instanceof Error ? err.message : 'Gagal login dengan Google.');
    }
  };

  const handlePullFromDrive = async () => {
    try {
      setSyncStatus('syncing');
      setSyncError(null);
      const token =
        accessToken ||
        (await requestGoogleAccessToken(googleClientId, '', googleUser?.email));
      setAccessToken(token);
      const file = await findSyncFileInDrive(token);
      if (!file) {
        setSyncError('Belum ada file sinkronisasi di Google Drive akun ini.');
        setSyncStatus('synced');
        return;
      }
      setDriveFileId(file.id);
      const remote = await downloadSyncDataFromDrive(token, file.id);
      if (remote?.data?.studioSettings) {
        skipNextAutoUpload.current = true;
        setData({ ...DEFAULT_APP_DATA, ...remote.data });
        const displayTime = new Date().toLocaleString('id-ID');
        setLastSyncedAt(displayTime);
        localStorage.setItem('lekas_rindu_last_sync_at', displayTime);
        setSyncStatus('synced');
        alert('Data terbaru berhasil diambil dari Google Drive!');
      }
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Gagal mengambil data.');
    }
  };

  const handlePushToDrive = async () => {
    try {
      setSyncStatus('syncing');
      setSyncError(null);
      const token =
        accessToken ||
        (await requestGoogleAccessToken(googleClientId, '', googleUser?.email));
      setAccessToken(token);
      const file = driveFileId ? { id: driveFileId } : await findSyncFileInDrive(token);
      const id = await uploadSyncDataToDrive(
        token,
        { updatedAt: new Date().toISOString(), data },
        file?.id || null
      );
      setDriveFileId(id);
      const displayTime = new Date().toLocaleString('id-ID');
      setLastSyncedAt(displayTime);
      localStorage.setItem('lekas_rindu_last_sync_at', displayTime);
      setSyncStatus('synced');
      alert('Data berhasil disimpan ke Google Drive!');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Gagal menyimpan ke Drive.');
    }
  };

  const handleDisconnectGoogle = () => {
    if (accessToken && window.google?.accounts?.oauth2) {
      window.google.accounts.oauth2.revoke(accessToken);
    }
    clearGoogleToken();
    setAccessToken(null);
    setGoogleUser(null);
    setDriveFileId(null);
    setSyncStatus('disconnected');
    setSyncError(null);
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem('lekas_rindu_last_sync_at');
  };

  const ensureGoogleTokenForCalendar = async (forceConsent = false): Promise<string> => {
    if (!googleClientId) {
      throw new Error('Google Client ID belum terpasang. Buka Sinkron Google Drive terlebih dahulu.');
    }
    if (!forceConsent) {
      const saved = accessToken || getSavedGoogleToken();
      if (saved) return saved;
    }
    const token = await requestGoogleAccessToken(
      googleClientId,
      forceConsent ? 'consent' : googleUser?.email ? '' : 'select_account',
      googleUser?.email
    );
    setAccessToken(token);
    if (!googleUser) {
      const user = await fetchGoogleUserInfo(token);
      setGoogleUser(user);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    }
    setSyncStatus('synced');
    return token;
  };

  const handleSyncBookingCalendar = async (booking: Booking) => {
    try {
      setCalendarSyncing(true);
      let token = await ensureGoogleTokenForCalendar(false);
      let eventId: string;
      try {
        eventId = await syncBookingToGoogleCalendar(
          token,
          booking,
          data.studioSettings,
          data.freelancers
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (
          msg.includes('TOKEN_EXPIRED') ||
          msg.includes('insufficient') ||
          msg.includes('scope')
        ) {
          token = await ensureGoogleTokenForCalendar(true);
          eventId = await syncBookingToGoogleCalendar(
            token,
            booking,
            data.studioSettings,
            data.freelancers
          );
        } else {
          throw err;
        }
      }
      setData((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === booking.id ? { ...b, googleCalendarEventId: eventId } : b
        ),
      }));
      alert(`Jadwal "${booking.clientName}" berhasil disinkronkan ke Google Calendar!`);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal sinkronisasi ke Google Calendar.');
    } finally {
      setCalendarSyncing(false);
    }
  };

  const handleSyncAllCalendar = async () => {
    if (data.bookings.length === 0) {
      alert('Belum ada jadwal booking untuk disinkronkan.');
      return;
    }
    try {
      setCalendarSyncing(true);
      let token = await ensureGoogleTokenForCalendar(false);
      const updatedMap: Record<string, string> = {};
      for (const b of data.bookings) {
        try {
          updatedMap[b.id] = await syncBookingToGoogleCalendar(
            token,
            b,
            data.studioSettings,
            data.freelancers
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (
            msg.includes('TOKEN_EXPIRED') ||
            msg.includes('insufficient') ||
            msg.includes('scope')
          ) {
            token = await ensureGoogleTokenForCalendar(true);
            updatedMap[b.id] = await syncBookingToGoogleCalendar(
              token,
              b,
              data.studioSettings,
              data.freelancers
            );
          } else {
            throw err;
          }
        }
      }
      setData((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          updatedMap[b.id] ? { ...b, googleCalendarEventId: updatedMap[b.id] } : b
        ),
      }));
      alert(
        `Berhasil menyinkronkan ${Object.keys(updatedMap).length} jadwal ke Google Calendar!`
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal sinkronisasi ke Google Calendar.');
    } finally {
      setCalendarSyncing(false);
    }
  };

  const handleQuickAction = (
    action: 'new-booking' | 'new-quotation' | 'new-expense' | 'new-fee'
  ) => {
    if (action === 'new-booking') {
      setActiveTab('booking');
      setTriggerBookingModal(true);
    } else if (action === 'new-quotation') {
      setActiveTab('billing');
      setTriggerQuoModal(true);
    } else if (action === 'new-expense') {
      setActiveTab('expenses');
      setTriggerExpenseModal('expense');
    } else if (action === 'new-fee') {
      setActiveTab('expenses');
      setTriggerExpenseModal('fee');
    }
  };

  const handleSaveBooking = (booking: Booking, isNew: boolean) => {
    setData((prev) => {
      const bookings = isNew
        ? [...prev.bookings, booking]
        : prev.bookings.map((b) => (b.id === booking.id ? booking : b));

      let clients = prev.clients;
      const clientExists = prev.clients.some(
        (c) =>
          c.id === booking.clientId ||
          c.name.toLowerCase() === booking.clientName.toLowerCase()
      );
      if (!clientExists && booking.clientName) {
        clients = [
          ...prev.clients,
          {
            id: booking.clientId || generateId('cli'),
            name: booking.clientName,
            whatsapp: booking.whatsapp,
            instagram: '',
            address: booking.location,
            notes: `Auto-terdaftar dari Booking ${booking.category}`,
            leadSource: booking.leadSource || 'Instagram Organik',
            referralPartner: booking.referralPartner || '',
            createdAt: getTodayISO(),
          },
        ];
      }
      return { ...prev, bookings, clients };
    });
  };

  const handleDeleteBooking = (id: string) => {
    setData((prev) => ({
      ...prev,
      bookings: prev.bookings.filter((b) => b.id !== id),
    }));
  };

  const handleAttachCrewToBooking = (bookingId: string, freelancerId: string) => {
    setData((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => {
        if (b.id !== bookingId) return b;
        const current = b.crewIds || [];
        if (current.includes(freelancerId)) return b;
        return { ...b, crewIds: [...current, freelancerId] };
      }),
    }));
  };

  const handleToggleBlockedDate = (date: string, reason = 'Full Booked / Libur Tim') => {
    setData((prev) => {
      const current = prev.blockedDates || [];
      const exists = current.some((bd) => bd.date === date);
      return {
        ...prev,
        blockedDates: exists
          ? current.filter((bd) => bd.date !== date)
          : [...current, { date, reason }],
      };
    });
  };

  const handleToggleReferralPaid = (bookingId: string) => {
    setData((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId ? { ...b, referralPaid: !b.referralPaid } : b
      ),
    }));
  };

  const handleSaveDoc = (doc: BillingDoc, isNew: boolean) => {
    setData((prev) => ({
      ...prev,
      billingDocs: isNew
        ? [doc, ...prev.billingDocs]
        : prev.billingDocs.map((d) => (d.id === doc.id ? doc : d)),
    }));
  };

  const handleDeleteDoc = (id: string) => {
    setData((prev) => ({
      ...prev,
      billingDocs: prev.billingDocs.filter((d) => d.id !== id),
    }));
  };

  const handleUpdateDocStatus = (docId: string, status: DocStatus) => {
    setData((prev) => ({
      ...prev,
      billingDocs: prev.billingDocs.map((d) => (d.id === docId ? { ...d, status } : d)),
    }));
  };

  const handleConvertToInvoice = (quo: BillingDoc) => {
    setData((prev) => {
      const newInvNumber = generateNextDocNumber(prev.billingDocs, 'Invoice');
      const newInvId = generateId('doc');
      const newInvoice: BillingDoc = {
        ...quo,
        id: newInvId,
        docNumber: newInvNumber,
        type: 'Invoice',
        issueDate: getTodayISO(),
        status: 'Belum Dibayar',
        payments: [],
        convertedFromQuoId: quo.id,
        convertedToInvId: undefined,
      };
      const updatedDocs = prev.billingDocs.map((d) =>
        d.id === quo.id ? { ...d, status: 'Disetujui' as DocStatus, convertedToInvId: newInvId } : d
      );
      return { ...prev, billingDocs: [newInvoice, ...updatedDocs] };
    });
  };

  const handleCreateQuotationFromSim = (
    items: LineItem[],
    clientName: string,
    notes: string
  ) => {
    setData((prev) => {
      const docNumber = generateNextDocNumber(prev.billingDocs, 'Quotation');
      const newQuo: BillingDoc = {
        id: generateId('doc'),
        docNumber,
        type: 'Quotation',
        clientId: '',
        clientName,
        clientWhatsapp: '',
        eventCategory: 'Wedding',
        eventDate: getTodayISO(),
        issueDate: getTodayISO(),
        dueDate: getTodayISO(),
        items,
        discount: 0,
        status: 'Draft',
        payments: [],
        notes,
      };
      return { ...prev, billingDocs: [newQuo, ...prev.billingDocs] };
    });
    setActiveTab('billing');
    alert('Simulasi berhasil dibuat menjadi Quotation Draft! Silakan cek di menu Quotation & Invoice.');
  };

  const handleSaveFreelancer = (f: Freelancer, isNew: boolean) => {
    setData((prev) => ({
      ...prev,
      freelancers: isNew
        ? [...prev.freelancers, f]
        : prev.freelancers.map((x) => (x.id === f.id ? f : x)),
    }));
  };

  const handleDeleteFreelancer = (id: string) => {
    setData((prev) => ({
      ...prev,
      freelancers: prev.freelancers.filter((x) => x.id !== id),
    }));
  };

  const handleSaveFee = (fee: FreelanceFee, isNew: boolean) => {
    setData((prev) => ({
      ...prev,
      freelanceFees: isNew
        ? [fee, ...prev.freelanceFees]
        : prev.freelanceFees.map((x) => (x.id === fee.id ? fee : x)),
    }));
  };

  const handleDeleteFee = (id: string) => {
    setData((prev) => ({
      ...prev,
      freelanceFees: prev.freelanceFees.filter((x) => x.id !== id),
    }));
  };

  const handleSaveExpense = (exp: Expense, isNew: boolean) => {
    setData((prev) => ({
      ...prev,
      expenses: isNew
        ? [exp, ...prev.expenses]
        : prev.expenses.map((x) => (x.id === exp.id ? exp : x)),
    }));
  };

  const handleDeleteExpense = (id: string) => {
    setData((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((x) => x.id !== id),
    }));
  };

  const handleSaveClient = (client: Client, isNew: boolean) => {
    setData((prev) => ({
      ...prev,
      clients: isNew
        ? [client, ...prev.clients]
        : prev.clients.map((x) => (x.id === client.id ? client : x)),
    }));
  };

  const handleDeleteClient = (id: string) => {
    setData((prev) => ({
      ...prev,
      clients: prev.clients.filter((x) => x.id !== id),
    }));
  };

  const handleUpdateBookingProgress = (
    bookingId: string,
    stage: EditingStage,
    gdriveLink: string
  ) => {
    setData((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId ? { ...b, editingStage: stage, gdriveLink } : b
      ),
    }));
  };

  const handleSaveGear = (gear: GearItem, isNew: boolean) => {
    setData((prev) => ({
      ...prev,
      gears: isNew
        ? [...prev.gears, gear]
        : prev.gears.map((g) => (g.id === gear.id ? gear : g)),
    }));
  };

  const handleDeleteGear = (id: string) => {
    setData((prev) => ({
      ...prev,
      gears: prev.gears.filter((g) => g.id !== id),
    }));
  };

  const handleSavePrintOrder = (order: PrintOrder, isNew: boolean) => {
    setData((prev) => ({
      ...prev,
      printOrders: isNew
        ? [order, ...prev.printOrders]
        : prev.printOrders.map((p) => (p.id === order.id ? order : p)),
    }));
  };

  const handleDeletePrintOrder = (id: string) => {
    setData((prev) => ({
      ...prev,
      printOrders: prev.printOrders.filter((p) => p.id !== id),
    }));
  };

  const handleSavePackage = (pkg: PackageItem, isNew: boolean) => {
    setData((prev) => ({
      ...prev,
      packages: isNew
        ? [...prev.packages, pkg]
        : prev.packages.map((p) => (p.id === pkg.id ? pkg : p)),
    }));
  };

  const handleDeletePackage = (id: string) => {
    setData((prev) => ({
      ...prev,
      packages: prev.packages.filter((p) => p.id !== id),
    }));
  };

  const handleSaveSettings = (studioSettings: StudioSettings) => {
    if (studioSettings.adminPin?.trim() || studioSettings.adminWhitelistEmails?.trim()) {
      sessionStorage.setItem(ADMIN_UNLOCK_KEY, '1');
      setAdminUnlocked(true);
    }
    setData((prev) => ({ ...prev, studioSettings }));
  };

  const hasAdminLock = Boolean(
    data.studioSettings.adminPin?.trim() || data.studioSettings.adminWhitelistEmails?.trim()
  );

  const handleUnlockAdmin = () => {
    sessionStorage.setItem(ADMIN_UNLOCK_KEY, '1');
    setAdminUnlocked(true);
  };

  const handleLockAdmin = () => {
    sessionStorage.removeItem(ADMIN_UNLOCK_KEY);
    setAdminUnlocked(false);
  };

  const slipFreelancer = printFee
    ? data.freelancers.find((f) => f.id === printFee.freelancerId) || null
    : null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B]">
      <AdminLockGate
        studio={data.studioSettings}
        googleClientId={googleClientId}
        isUnlocked={adminUnlocked}
        onUnlock={handleUnlockAdmin}
      />

      <div className={printDoc || printFee ? 'print:hidden' : ''}>
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          studioName={data.studioSettings.name}
          onOpenSettings={() => setSettingsModalMode('settings')}
          onOpenBackup={() => setSettingsModalMode('backup')}
          onOpenSync={() => setSyncModalOpen(true)}
          onOpenTeamSync={() => setTeamModalOpen(true)}
          googleUser={googleUser}
          syncStatus={syncStatus}
          teamSyncStatus={teamSyncStatus}
          onlineAdminsCount={onlineAdmins.length}
          canInstallPwa={Boolean(deferredPwaPrompt)}
          onInstallPwa={handleInstallPwa}
          hasAdminLock={hasAdminLock}
          onLockAdmin={handleLockAdmin}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-[#E2E8F0] px-4 py-3 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2.5">
            {!mobileLogoError ? (
              <img
                src="/logo.png"
                alt={data.studioSettings.name}
                onError={() => setMobileLogoError(true)}
                className="w-8 h-8 rounded-lg object-contain bg-white border border-[#E2E8F0] p-0.5"
              />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-[#1B365D] flex items-center justify-center text-white">
                <Camera className="w-4 h-4" />
              </div>
            )}
            <span className="font-extrabold text-sm text-[#1B365D]">
              {data.studioSettings.name}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeToggle compact />
            <button
              onClick={() => setTeamModalOpen(true)}
              className={`p-2 rounded-lg border border-[#E2E8F0] ${
                teamSyncStatus === 'live' ? 'text-emerald-600' : 'text-[#64748B]'
              }`}
              aria-label="Tim Real-Time"
            >
              <Radio className="w-5 h-5" />
            </button>
            <button
              onClick={() => setSyncModalOpen(true)}
              className="p-2 rounded-lg border border-[#E2E8F0] text-[#1B365D]"
              aria-label="Sinkronisasi Google"
            >
              <Cloud className="w-5 h-5" />
            </button>
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 rounded-lg border border-[#E2E8F0] text-[#334155]"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        <main className="lg:pl-64">
          <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
            {activeTab === 'dashboard' && (
              <DashboardPage
                data={data}
                onNavigate={setActiveTab}
                onQuickAction={handleQuickAction}
                onUpdateDocStatus={handleUpdateDocStatus}
              />
            )}

            {activeTab === 'booking' && (
              <BookingPage
                bookings={data.bookings}
                billingDocs={data.billingDocs}
                studioSettings={data.studioSettings}
                blockedDates={data.blockedDates || []}
                workspaceId={sbConfig.workspaceId}
                packages={data.packages}
                freelancers={data.freelancers}
                clients={data.clients}
                onSaveBooking={handleSaveBooking}
                onDeleteBooking={handleDeleteBooking}
                onToggleBlockedDate={handleToggleBlockedDate}
                onSyncBookingCalendar={handleSyncBookingCalendar}
                onSyncAllCalendar={handleSyncAllCalendar}
                calendarSyncing={calendarSyncing}
                onOpenWA={setWaPayload}
                triggerNewModal={triggerBookingModal}
                onConsumeTrigger={() => setTriggerBookingModal(false)}
              />
            )}

            {activeTab === 'billing' && (
              <BillingPage
                docs={data.billingDocs}
                packages={data.packages}
                bookings={data.bookings}
                clients={data.clients}
                workspaceId={sbConfig.workspaceId}
                onSaveDoc={handleSaveDoc}
                onDeleteDoc={handleDeleteDoc}
                onConvertToInvoice={handleConvertToInvoice}
                onPreviewPrint={setPrintDoc}
                onOpenWA={setWaPayload}
                triggerNewQuo={triggerQuoModal}
                onConsumeTrigger={() => setTriggerQuoModal(false)}
              />
            )}

            {activeTab === 'expenses' && (
              <ExpensesPage
                freelancers={data.freelancers}
                freelanceFees={data.freelanceFees}
                expenses={data.expenses}
                bookings={data.bookings}
                workspaceId={sbConfig.workspaceId}
                onSaveFreelancer={handleSaveFreelancer}
                onDeleteFreelancer={handleDeleteFreelancer}
                onSaveFee={handleSaveFee}
                onDeleteFee={handleDeleteFee}
                onSaveExpense={handleSaveExpense}
                onDeleteExpense={handleDeleteExpense}
                onPreviewSlip={setPrintFee}
                onAttachCrewToBooking={handleAttachCrewToBooking}
                quickTrigger={triggerExpenseModal}
                onConsumeTrigger={() => setTriggerExpenseModal(null)}
              />
            )}

            {activeTab === 'clients' && (
              <ClientsProgressPage
                clients={data.clients}
                bookings={data.bookings}
                billingDocs={data.billingDocs}
                studioSettings={data.studioSettings}
                workspaceId={sbConfig.workspaceId}
                onSaveClient={handleSaveClient}
                onDeleteClient={handleDeleteClient}
                onUpdateBookingProgress={handleUpdateBookingProgress}
                onOpenWA={setWaPayload}
              />
            )}

            {activeTab === 'operations' && (
              <OperationsPage
                gears={data.gears}
                printOrders={data.printOrders}
                bookings={data.bookings}
                onSaveGear={handleSaveGear}
                onDeleteGear={handleDeleteGear}
                onSavePrintOrder={handleSavePrintOrder}
                onDeletePrintOrder={handleDeletePrintOrder}
              />
            )}

            {activeTab === 'packages' && (
              <PackagesPage
                packages={data.packages}
                workspaceId={sbConfig.workspaceId}
                onSavePackage={handleSavePackage}
                onDeletePackage={handleDeletePackage}
              />
            )}

            {activeTab === 'calculator' && (
              <CalculatorPage
                packages={data.packages}
                freelancers={data.freelancers}
                onCreateQuotationFromSim={handleCreateQuotationFromSim}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsAnalyticsPage
                data={data}
                onToggleReferralPaid={handleToggleReferralPaid}
              />
            )}
          </div>
        </main>
      </div>

      <WhatsAppModal
        payload={waPayload}
        studio={data.studioSettings}
        onClose={() => setWaPayload(null)}
      />

      <DocumentPrintModal
        doc={printDoc}
        studio={data.studioSettings}
        onClose={() => setPrintDoc(null)}
      />

      <FreelanceSlipModal
        fee={printFee}
        freelancer={slipFreelancer}
        studio={data.studioSettings}
        onClose={() => setPrintFee(null)}
      />

      <StudioSettingsModal
        mode={settingsModalMode}
        settings={data.studioSettings}
        onSaveSettings={handleSaveSettings}
        appData={data}
        onImportData={(imported) => setData(imported)}
        onResetData={() => {
          localStorage.removeItem(STORAGE_KEY);
          setData(DEFAULT_APP_DATA);
        }}
        onClearAllData={() => {
          setData((prev) => ({
            studioSettings: prev.studioSettings,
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
          }));
        }}
        onClose={() => setSettingsModalMode(null)}
      />

      <GoogleSyncModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        googleUser={googleUser}
        syncStatus={syncStatus}
        lastSyncedAt={lastSyncedAt}
        syncError={syncError}
        clientId={googleClientId}
        hasEnvClientId={hasEnvClientId}
        onSaveClientId={(id) => {
          saveGoogleClientId(id);
          setGoogleClientId(id.trim());
        }}
        onConnectGoogle={handleConnectGoogle}
        onPullFromDrive={handlePullFromDrive}
        onPushToDrive={handlePushToDrive}
        onDisconnect={handleDisconnectGoogle}
      />

      <TeamSyncModal
        open={teamModalOpen}
        onClose={() => setTeamModalOpen(false)}
        config={sbConfig}
        status={teamSyncStatus}
        onlineAdmins={onlineAdmins}
        lastUpdatedBy={lastUpdatedBy}
        errorMsg={teamSyncError}
        onConnect={(cfg) => connectSupabaseTeam(cfg, false)}
        onPull={handlePullSupabase}
        onPush={handlePushSupabase}
        onDisconnect={handleDisconnectSupabase}
      />
    </div>
  );
}
