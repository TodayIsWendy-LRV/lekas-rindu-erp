import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  CalendarDays,
  Clock,
  MapPin,
  Wallet,
  Briefcase,
  ExternalLink,
  ListChecks,
  Users,
  Wrench,
  CheckCircle2,
  MessageCircle,
  FileText,
  Eye,
  Download,
  CalendarPlus,
  Lock,
  ShieldCheck,
  KeyRound,
  AlertCircle,
  LogOut,
  X,
} from 'lucide-react';
import type { CrewPortalSnapshot, FreelanceFee, Freelancer } from '../types';
import {
  calculateFeeTotals,
  formatDateID,
  formatRupiah,
  getStatusBadgeClass,
  getTodayISO,
  normalizePhoneWA,
} from '../utils/formatters';
import { fetchCrewPortalData } from '../utils/supabaseSync';
import { buildGoogleCalendarTemplateUrl, downloadBookingsICS } from '../utils/calendarExport';
import { sha256Hex } from '../utils/cryptoHelper';
import { getSavedGoogleClientId, requestGoogleEmailIdentity } from '../utils/googleSync';
import { FreelanceSlipModal } from '../components/FreelanceSlipModal';
import { ThemeToggle } from '../components/ThemeToggle';

interface CrewPortalPageProps {
  freelancerId: string;
  workspaceId: string | null;
}

interface CrewAuthState {
  googleOk: boolean;
  pinOk: boolean;
  verifiedEmail?: string;
}

function getLatestReceipt(f: FreelanceFee): string | null {
  if (f.payments && f.payments.length > 0) {
    const withRec = [...f.payments].reverse().find((p) => Boolean(p.receiptDataUrl));
    if (withRec?.receiptDataUrl) return withRec.receiptDataUrl;
  }
  return f.receiptDataUrl || null;
}

export const CrewPortalPage: React.FC<CrewPortalPageProps> = ({
  freelancerId,
  workspaceId,
}) => {
  const ws = workspaceId || 'lekas-rindu-main';
  const authStorageKey = `lekas_rindu_crew_auth_${ws}_${freelancerId}`;

  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<CrewPortalSnapshot | null>(null);
  const [logoError, setLogoError] = useState(false);

  const [authState, setAuthState] = useState<CrewAuthState>(() => {
    try {
      const raw = sessionStorage.getItem(authStorageKey);
      return raw ? JSON.parse(raw) : { googleOk: false, pinOk: false };
    } catch {
      return { googleOk: false, pinOk: false };
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [verifyingGoogle, setVerifyingGoogle] = useState(false);

  const [slipFee, setSlipFee] = useState<FreelanceFee | null>(null);
  const [receiptModal, setReceiptModal] = useState<{
    fee: FreelanceFee;
    url: string;
  } | null>(null);

  useEffect(() => {
    fetchCrewPortalData(freelancerId, ws)
      .then((res) => {
        setSnapshot(res);
      })
      .finally(() => setLoading(false));
  }, [freelancerId, ws]);

  const todayISO = getTodayISO();

  const stats = useMemo(() => {
    const schedules = snapshot?.schedules || [];
    const fees = snapshot?.fees || [];
    const upcomingCount = schedules.filter((s) => s.date >= todayISO).length;
    let unpaidFee = 0;
    let paidFee = 0;
    fees.forEach((f) => {
      const { paid, remaining } = calculateFeeTotals(f);
      unpaidFee += remaining;
      paidFee += paid;
    });
    return { upcomingCount, unpaidFee, paidFee };
  }, [snapshot, todayISO]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-[#1B365D] text-white flex items-center justify-center mx-auto animate-pulse">
            <Camera className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#1B365D]">Memuat Portal Kru Freelance...</p>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 max-w-md text-center shadow-sm space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#1B365D] text-white flex items-center justify-center mx-auto">
            <Camera className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-extrabold text-[#1B365D]">Data Kru Tidak Ditemukan</h1>
          <p className="text-xs text-[#64748B]">
            Pastikan Supabase aktif dan link portal kru yang dikirim admin sudah benar.
          </p>
        </div>
      </div>
    );
  }

  const { studioSettings: studio, freelancer, schedules, fees, gears, security } = snapshot;
  const needsGoogle = Boolean(security.requireGoogleAuth && security.allowedEmailHash);
  const needsPin = Boolean(security.pinHash);
  const isUnlocked = (!needsGoogle || authState.googleOk) && (!needsPin || authState.pinOk);

  const saveAuth = (next: CrewAuthState) => {
    setAuthState(next);
    sessionStorage.setItem(authStorageKey, JSON.stringify(next));
  };

  const handlePinVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const hashed = await sha256Hex(pinInput);
    if (hashed === security.pinHash) {
      saveAuth({ ...authState, pinOk: true });
      setPinInput('');
    } else {
      setAuthError('PIN akses kru salah. Periksa kembali PIN dari Admin LEKAS RINDU.');
    }
  };

  const handleGoogleVerify = async () => {
    const clientId = security.googleClientId || getSavedGoogleClientId();
    if (!clientId) {
      setAuthError('Google Client ID belum terkonfigurasi.');
      return;
    }
    try {
      setAuthError(null);
      setVerifyingGoogle(true);
      const user = await requestGoogleEmailIdentity(clientId);
      const emailHash = await sha256Hex(user.email.trim().toLowerCase());
      if (emailHash === security.allowedEmailHash) {
        saveAuth({ ...authState, googleOk: true, verifiedEmail: user.email });
      } else {
        setAuthError(
          `Akses ditolak: Akun Google "${user.email}" tidak terdaftar untuk membuka portal milik ${freelancer.name}.`
        );
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Verifikasi akun Google gagal.');
    } finally {
      setVerifyingGoogle(false);
    }
  };

  const handleLockPortal = () => {
    sessionStorage.removeItem(authStorageKey);
    setAuthState({ googleOk: false, pinOk: false });
  };

  if (!isUnlocked) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl w-full max-w-md overflow-hidden">
          <div className="px-6 py-6 bg-[#1B365D] text-white text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6 text-white" />
            </div>
            <p className="text-[11px] font-semibold text-slate-200 uppercase tracking-wider">
              Portal Terkunci — {studio.name}
            </p>
            <h1 className="text-xl font-extrabold">{freelancer.name}</h1>
            <p className="text-xs text-slate-200">
              Hanya akun {freelancer.name} ({freelancer.role}) yang dapat membuka jadwal &amp; slip fee ini.
            </p>
          </div>

          <div className="p-6 space-y-5">
            {authError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            {needsGoogle && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#334155]">
                  1. Verifikasi Akun Google Terdaftar
                </p>
                {authState.googleOk ? (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Akun Google Terverifikasi ({authState.verifiedEmail})</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleGoogleVerify}
                    disabled={verifyingGoogle}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#1B365D] hover:bg-[#132744] text-white text-xs font-bold shadow-sm disabled:opacity-50"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {verifyingGoogle ? 'Memeriksa Akun...' : 'Masuk dengan Akun Google Saya'}
                    </span>
                  </button>
                )}
              </div>
            )}

            {needsPin && (
              <form onSubmit={handlePinVerify} className="space-y-3">
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#334155]">
                  <KeyRound className="w-4 h-4 text-[#1B365D]" />
                  <span>
                    {needsGoogle ? '2. Masukkan PIN Akses Kru' : 'Masukkan PIN Akses Kru'}
                  </span>
                </label>
                {authState.pinOk ? (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>PIN Terverifikasi</span>
                  </div>
                ) : (
                  <>
                    <input
                      type="password"
                      inputMode="numeric"
                      required
                      placeholder="••••••"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E8F0] px-4 py-3 text-center text-lg font-extrabold tracking-[0.4em] focus:outline-none focus:border-[#1B365D]"
                    />
                    <button
                      type="submit"
                      className="w-full py-3 rounded-xl bg-[#1B365D] hover:bg-[#132744] text-white text-xs font-bold shadow-sm"
                    >
                      Buka Portal Jadwal Saya
                    </button>
                  </>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const waStudio = normalizePhoneWA(studio.whatsapp);
  const fullFreelancerObj: Freelancer = {
    id: freelancer.id,
    name: freelancer.name,
    role: freelancer.role,
    accountInfo: freelancer.accountInfo,
    whatsapp: '',
    standardRate: 0,
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B]">
      <div className={`py-8 px-4 ${slipFee ? 'print:hidden' : ''}`}>
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex justify-end">
            <ThemeToggle />
          </div>

          <div className="rounded-2xl bg-[#1B365D] text-white p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {!logoError ? (
                  <img
                    src="/logo.png"
                    alt={studio.name}
                    onError={() => setLogoError(true)}
                    className="w-12 h-12 rounded-xl object-contain bg-white p-1 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center">
                    <Camera className="w-6 h-6 text-white" />
                  </div>
                )}
                <div>
                  <p className="text-xs font-semibold text-slate-200 uppercase tracking-wider">
                    Portal Jadwal Kru — {studio.name}
                  </p>
                  <h1 className="text-2xl font-extrabold tracking-tight">{freelancer.name}</h1>
                  <p className="text-xs text-slate-200 mt-0.5">
                    {freelancer.role} • Rekening: {freelancer.accountInfo || '-'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {waStudio && (
                  <a
                    href={`https://wa.me/${waStudio}?text=${encodeURIComponent(
                      `Halo Admin ${studio.name}, saya ${freelancer.name} (${freelancer.role}) ingin koordinasi jadwal liputan.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Koordinasi WA Studio</span>
                  </a>
                )}
                {(needsGoogle || needsPin) && (
                  <button
                    type="button"
                    onClick={handleLockPortal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Kunci</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#64748B] uppercase">Jadwal Mendatang</p>
                <Briefcase className="w-4 h-4 text-[#1B365D]" />
              </div>
              <p className="text-2xl font-extrabold text-[#1B365D] mt-2 tabular-nums">
                {stats.upcomingCount} Event
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#64748B] uppercase">Sisa Fee Belum Dibayar</p>
                <Wallet className="w-4 h-4 text-[#B45309]" />
              </div>
              <p className="text-2xl font-extrabold text-[#B45309] mt-2 tabular-nums">
                {formatRupiah(stats.unpaidFee)}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#64748B] uppercase">Fee Sudah Diterima</p>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-extrabold text-emerald-700 mt-2 tabular-nums">
                {formatRupiah(stats.paidFee)}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-[#1B365D] flex items-center gap-2">
                <CalendarDays className="w-4 h-4" />
                <span>Jadwal Penugasan Liputan ({schedules.length})</span>
              </h2>
              {schedules.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    downloadBookingsICS(
                      schedules,
                      studio.name,
                      `jadwal-${freelancer.name.toLowerCase().replace(/\s+/g, '-')}.ics`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#1B365D] text-[#1B365D] text-xs font-bold hover:bg-[#1B365D]/5"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Simpan Semua ke Kalender HP (.ics)</span>
                </button>
              )}
            </div>

            {schedules.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center text-xs text-[#64748B]">
                Belum ada jadwal event yang ditugaskan kepada Anda.
              </div>
            ) : (
              schedules.map((b) => {
                const assignedGears = gears.filter((g) => g.assignedBookingId === b.id);
                const isPast = b.date < todayISO;
                const gcalUrl = buildGoogleCalendarTemplateUrl(
                  b,
                  studio.name,
                  `Tugas Anda: ${freelancer.role}`
                );
                return (
                  <div
                    key={b.id}
                    className={`bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm space-y-4 ${
                      isPast ? 'opacity-80' : ''
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#1B365D] text-white text-[11px] font-bold">
                            {formatDateID(b.date)}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-[#334155] text-[11px] font-bold">
                            {b.category}
                          </span>
                          {isPast && (
                            <span className="text-[11px] font-semibold text-[#64748B]">
                              (Selesai)
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg font-extrabold text-[#1E293B] mt-1.5">
                          {b.clientName}
                        </h3>
                        <p className="text-xs text-[#64748B] flex flex-wrap items-center gap-3 mt-1">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3.5 h-3.5" /> {b.startTime}–{b.endTime} WIB
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" /> {b.location}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <a
                          href={gcalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold hover:bg-[#132744]"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>+ Google Calendar</span>
                        </a>
                        {b.moodboardLink && (
                          <a
                            href={b.moodboardLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#1B365D] text-[#1B365D] text-xs font-bold hover:bg-[#1B365D]/5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Moodboard</span>
                          </a>
                        )}
                      </div>
                    </div>

                    {b.notes && (
                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#334155]">
                        <span className="font-bold text-[#1B365D]">Catatan Teknis: </span>
                        {b.notes}
                      </div>
                    )}

                    {assignedGears.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-bold text-[#1B365D] flex items-center gap-1.5">
                          <Wrench className="w-3.5 h-3.5" />
                          <span>Gear Studio yang Dibawa:</span>
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {assignedGears.map((g) => (
                            <span
                              key={g.id}
                              className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#334155]"
                            >
                              {g.name} ({g.serialCode})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {b.rundownItems && b.rundownItems.length > 0 && (
                        <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                          <p className="text-xs font-extrabold text-[#1B365D] flex items-center gap-1.5">
                            <ListChecks className="w-3.5 h-3.5" />
                            <span>Rundown Hari-H</span>
                          </p>
                          <div className="space-y-1 text-xs">
                            {b.rundownItems.map((r) => (
                              <div key={r.id} className="flex gap-2">
                                <span className="font-bold text-[#1B365D] tabular-nums shrink-0">
                                  {r.time}
                                </span>
                                <span className="text-[#334155]">{r.activity}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {b.familyShotList && b.familyShotList.length > 0 && (
                        <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                          <p className="text-xs font-extrabold text-[#1B365D] flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5" />
                            <span>Daftar Foto Wajib (Shot List)</span>
                          </p>
                          <ul className="list-disc list-inside space-y-1 text-xs text-[#334155]">
                            {b.familyShotList.map((f) => (
                              <li key={f.id}>{f.groupName}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-x-auto">
            <div className="px-5 py-4 border-b border-[#E2E8F0]">
              <h2 className="text-sm font-extrabold text-[#1B365D]">
                Riwayat &amp; Status Transfer Fee Anda
              </h2>
            </div>
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold uppercase text-[#64748B]">
                  <th className="py-3 px-4">Event &amp; Tanggal</th>
                  <th className="py-3 px-4 text-right">Rincian Fee</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Tgl Transfer</th>
                  <th className="py-3 px-4 text-right">Slip &amp; Bukti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {fees.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#64748B]">
                      Belum ada catatan fee terdaftar.
                    </td>
                  </tr>
                ) : (
                  fees.map((f) => {
                    const { total, paid, remaining } = calculateFeeTotals(f);
                    const receiptUrl = getLatestReceipt(f);
                    return (
                      <tr key={f.id}>
                        <td className="py-3 px-4">
                          <p className="font-bold text-[#1E293B]">{f.eventLabel}</p>
                          <p className="text-[#64748B]">
                            {f.sessionType ? `${f.sessionType} • ` : ''}
                            {formatDateID(f.date)}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          <p className="font-extrabold text-[#1B365D]">{formatRupiah(total)}</p>
                          {paid > 0 && remaining > 0 && (
                            <p className="text-[11px] text-emerald-700 font-semibold">
                              DP: {formatRupiah(paid)} • Sisa: {formatRupiah(remaining)}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${getStatusBadgeClass(
                              f.status
                            )}`}
                          >
                            {f.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[#64748B]">
                          {f.paidDate ? formatDateID(f.paidDate) : '-'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {receiptUrl && (
                              <button
                                type="button"
                                onClick={() => setReceiptModal({ fee: f, url: receiptUrl })}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-bold hover:bg-emerald-100"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Bukti TF</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSlipFee(f)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1B365D]/10 text-[#1B365D] font-bold hover:bg-[#1B365D]/20"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Slip Fee</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <FreelanceSlipModal
        fee={slipFee}
        freelancer={fullFreelancerObj}
        studio={{
          ...studio,
          email: '',
          instagram: '',
          bankName: '',
          bankAccountNumber: '',
          bankAccountHolder: '',
          termsAndConditions: '',
        }}
        onClose={() => setSlipFee(null)}
      />

      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 bg-[#1B365D] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">
                  Bukti Transfer Fee — {receiptModal.fee.eventLabel}
                </h3>
                <p className="text-xs text-slate-200">
                  {formatRupiah(receiptModal.fee.amount)} •{' '}
                  {receiptModal.fee.paidDate ? formatDateID(receiptModal.fee.paidDate) : ''}
                </p>
              </div>
              <button
                onClick={() => setReceiptModal(null)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 bg-[#F8FAFC] flex justify-center">
              <img
                src={receiptModal.url}
                alt="Bukti Transfer Fee"
                className="max-h-[65vh] object-contain rounded-xl border border-[#E2E8F0] bg-white"
              />
            </div>
            <div className="px-5 py-3.5 border-t border-[#E2E8F0] flex justify-end gap-2 bg-white">
              <a
                href={receiptModal.url}
                download={`Bukti-Fee-${freelancer.name}.jpg`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </a>
              <button
                onClick={() => setReceiptModal(null)}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
