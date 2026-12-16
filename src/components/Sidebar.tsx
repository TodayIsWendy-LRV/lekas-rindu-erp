import React, { useState } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  FileText,
  Wallet,
  Users,
  Camera,
  Package,
  Calculator,
  BarChart3,
  Settings,
  DatabaseBackup,
  Cloud,
  Radio,
  Download,
  Lock,
  X,
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import type { MenuTab } from '../types';
import type { GoogleUser, SyncStatus } from '../utils/googleSync';
import type { TeamSyncStatus } from '../utils/supabaseSync';

interface SidebarProps {
  activeTab: MenuTab;
  onSelectTab: (tab: MenuTab) => void;
  studioName: string;
  onOpenSettings: () => void;
  onOpenBackup: () => void;
  onOpenSync: () => void;
  onOpenTeamSync: () => void;
  googleUser: GoogleUser | null;
  syncStatus: SyncStatus;
  teamSyncStatus: TeamSyncStatus;
  onlineAdminsCount: number;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  hasAdminLock: boolean;
  onLockAdmin: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const MENU_ITEMS: { id: MenuTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'booking', label: 'Booking & Kalender', icon: CalendarDays },
  { id: 'billing', label: 'Quotation & Invoice', icon: FileText },
  { id: 'expenses', label: 'Pengeluaran & Fee Kru', icon: Wallet },
  { id: 'clients', label: 'Client & Progres File', icon: Users },
  { id: 'operations', label: 'Inventaris Gear & Cetak', icon: Camera },
  { id: 'packages', label: 'Katalog Paket & Add-On', icon: Package },
  { id: 'calculator', label: 'Kalkulator Bisnis', icon: Calculator },
  { id: 'reports', label: 'Laporan, Pajak & Referral', icon: BarChart3 },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  studioName,
  onOpenSettings,
  onOpenBackup,
  onOpenSync,
  onOpenTeamSync,
  googleUser,
  syncStatus,
  teamSyncStatus,
  onlineAdminsCount,
  canInstallPwa,
  onInstallPwa,
  hasAdminLock,
  onLockAdmin,
  mobileOpen,
  onCloseMobile,
}) => {
  const [logoError, setLogoError] = useState(false);

  const syncDotClass =
    syncStatus === 'synced'
      ? 'bg-emerald-500'
      : syncStatus === 'syncing'
      ? 'bg-amber-500 animate-pulse'
      : syncStatus === 'expired' || syncStatus === 'error'
      ? 'bg-rose-500'
      : 'bg-slate-300';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E2E8F0] w-64 select-none">
      <div className="px-5 py-5 border-b border-[#E2E8F0] flex items-center justify-between">
        <div className="flex items-center gap-3">
          {!logoError ? (
            <img
              src="/logo.png"
              alt={studioName || 'LEKAS RINDU'}
              onError={() => setLogoError(true)}
              className="w-10 h-10 rounded-xl object-contain bg-white border border-[#E2E8F0] p-1 shadow-sm shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-[#1B365D] flex items-center justify-center text-white shadow-sm shrink-0">
              <Camera className="w-5 h-5" />
            </div>
          )}
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-[#1B365D] leading-tight">
              {studioName || 'LEKAS RINDU'}
            </h1>
            <p className="text-[11px] font-medium text-[#64748B]">Studio Management</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <ThemeToggle compact />
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
          Menu Utama
        </p>
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                active
                  ? 'bg-[#1B365D] text-white shadow-sm'
                  : 'text-[#334155] hover:bg-slate-100 hover:text-[#1B365D]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#64748B]'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#E2E8F0] space-y-1.5 bg-[#F8FAFC]">
        {canInstallPwa && (
          <button
            onClick={() => {
              onInstallPwa();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-[#1B365D] text-white hover:bg-[#132744] shadow-sm transition-all"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Install Aplikasi (PWA)</span>
          </button>
        )}

        <button
          onClick={() => {
            onOpenTeamSync();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-white border border-[#E2E8F0] text-[#1B365D] hover:border-[#1B365D] shadow-sm transition-all"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Radio
              className={`w-4 h-4 shrink-0 ${
                teamSyncStatus === 'live' ? 'text-emerald-600 animate-pulse' : 'text-[#64748B]'
              }`}
            />
            <span className="truncate">
              {teamSyncStatus === 'live'
                ? `Tim Live (${onlineAdminsCount})`
                : 'Multi-Admin Real-Time'}
            </span>
          </div>
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              teamSyncStatus === 'live'
                ? 'bg-emerald-500'
                : teamSyncStatus === 'error'
                ? 'bg-rose-500'
                : 'bg-slate-300'
            }`}
          />
        </button>

        <button
          onClick={() => {
            onOpenSync();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-white border border-[#E2E8F0] text-[#1B365D] hover:border-[#1B365D] shadow-sm transition-all"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Cloud className="w-4 h-4 shrink-0 text-[#1B365D]" />
            <span className="truncate">
              {googleUser ? googleUser.name : 'Sinkron Google Drive'}
            </span>
          </div>
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${syncDotClass}`} />
        </button>

        <button
          onClick={() => {
            if (hasAdminLock) {
              onLockAdmin();
            } else {
              onOpenSettings();
            }
            onCloseMobile();
          }}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-[#334155] hover:bg-white hover:shadow-sm border border-transparent hover:border-[#E2E8F0] transition-all"
        >
          <Lock className={`w-4 h-4 ${hasAdminLock ? 'text-emerald-600' : 'text-[#64748B]'}`} />
          <span>{hasAdminLock ? 'Kunci Layar Admin' : 'Aktifkan Kunci Admin'}</span>
        </button>

        <button
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-[#334155] hover:bg-white hover:shadow-sm border border-transparent hover:border-[#E2E8F0] transition-all"
        >
          <Settings className="w-4 h-4 text-[#64748B]" />
          <span>Profil Studio, Telegram &amp; S&amp;K</span>
        </button>
        <button
          onClick={() => {
            onOpenBackup();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-[#334155] hover:bg-white hover:shadow-sm border border-transparent hover:border-[#E2E8F0] transition-all"
        >
          <DatabaseBackup className="w-4 h-4 text-[#64748B]" />
          <span>Backup &amp; Reset Data</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64 print:hidden">
        {sidebarContent}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
