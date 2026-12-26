import {
  ArrowRight,
  BarChart3,
  Bell,
  Bot,
  Calendar,
  Camera,
  FileText,
  HelpCircle,
  IndianRupee,
  Info,
  Languages,
  Layers,
  Palette,
  RefreshCw,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import type { AppSettings, ThemeId } from '../types';
import { BrandCircleLogo } from './SplashScreen';

interface MenuDrawerProps {
  settings: AppSettings;
  onClose: () => void;
  onOpenProfile: () => void;
  onOpenRateModal: () => void;
  onOpenReminderModal: () => void;
  onOpenScanModal: () => void;
  onOpenAiModal: () => void;
  onOpenCalendarModal: () => void;
  onOpenGraphModal: () => void;
  onOpenBulkEntry: () => void;
  onOpenReportsTab: () => void;
  onExportBackup: () => void;
  onToggleLang: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  onOpenInfo: () => void;
  onOpenHelp: () => void;
  onOpenClearData: () => void;
}

export function MenuDrawer({
  settings,
  onClose,
  onOpenProfile,
  onOpenRateModal,
  onOpenReminderModal,
  onOpenScanModal,
  onOpenAiModal,
  onOpenCalendarModal,
  onOpenGraphModal,
  onOpenBulkEntry,
  onOpenReportsTab,
  onExportBackup,
  onToggleLang,
  onSelectTheme,
  onOpenInfo,
  onOpenHelp,
  onOpenClearData,
}: MenuDrawerProps) {
  const hi = settings.lang === 'hi';

  const items: Array<{
    key: string;
    label: string;
    icon: typeof User;
    onClick: () => void;
  }> = [
    { key: 'photo', label: hi ? '1. Photo & Name (फोटो और नाम)' : '1. Photo & Name', icon: User, onClick: onOpenProfile },
    { key: 'info', label: hi ? '2. App Info (ऐप जानकारी)' : '2. App Info', icon: Info, onClick: onOpenInfo },
    { key: 'rate', label: hi ? '3. Rate Setting (भाव सेटिंग)' : '3. Rate Setting', icon: IndianRupee, onClick: onOpenRateModal },
    { key: 'reminder', label: hi ? '4. Reminder Setting (रिमाइंडर)' : '4. Reminder Setting', icon: Bell, onClick: onOpenReminderModal },
    { key: 'scan', label: hi ? '5. AI स्कैन (फोटो / PDF / वीडियो)' : '5. AI Scan (Photo / PDF / Video)', icon: Camera, onClick: onOpenScanModal },
    { key: 'ai', label: hi ? '6. Smart Offline AI (सवाल पूछें)' : '6. Smart Offline AI', icon: Bot, onClick: onOpenAiModal },
    { key: 'backup', label: hi ? '7. Backup (JSON व PDF एक्सपोर्ट)' : '7. Backup (JSON / PDF)', icon: ShieldCheck, onClick: onExportBackup },
    { key: 'reports', label: hi ? '8. रिपोर्ट्स (PDF / WhatsApp)' : '8. Reports (PDF / WhatsApp)', icon: FileText, onClick: onOpenReportsTab },
    { key: 'calendar', label: hi ? '9. कैलेंडर व्यू' : '9. Calendar View', icon: Calendar, onClick: onOpenCalendarModal },
    { key: 'graph', label: hi ? '10. मासिक ग्राफ' : '10. Monthly Graph', icon: BarChart3, onClick: onOpenGraphModal },
    { key: 'bulk', label: hi ? '11. बल्क एंट्री' : '11. Bulk Entry', icon: Layers, onClick: onOpenBulkEntry },
    { key: 'help', label: hi ? '12. Help (सहायता और नियम)' : '12. Help & Guide', icon: HelpCircle, onClick: onOpenHelp },
  ];

  const themeSwatches: Array<{ id: ThemeId; name: string; color: string }> = [
    { id: 'emerald', name: 'Emerald', color: '#10b981' },
    { id: 'sapphire', name: 'Sapphire', color: '#38bdf8' },
    { id: 'obsidian', name: 'Bronze', color: '#e0ad68' },
  ];

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="MP Milk Menu"
      onClick={onClose}
    >
      <div
        className="animate-drawer-in flex h-full w-full max-w-[340px] flex-col border-l shadow-2xl"
        style={{ backgroundColor: 'var(--mp-header)', borderColor: 'var(--mp-border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div
          className="flex items-center justify-between gap-3 border-b px-4 py-4"
          style={{ borderColor: 'var(--mp-border)' }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <BrandCircleLogo size={42} />
            <div className="min-w-0">
              <div className="truncate text-base font-bold" style={{ color: 'var(--mp-gold)' }}>
                {hi ? 'MP Milk मेन्यू' : 'MP Milk Menu'}
              </div>
              <div className="truncate text-xs" style={{ color: 'var(--mp-muted)' }}>
                {settings.farmer} · {settings.dairyName}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full border"
            style={{
              backgroundColor: 'var(--mp-card)',
              borderColor: 'var(--mp-border-strong)',
              color: 'var(--mp-text)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Menu Items */}
        <div className="flex-1 space-y-2 overflow-y-auto px-3.5 py-3.5">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  onClose();
                  item.onClick();
                }}
                className="flex min-h-[46px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 text-left text-sm font-medium transition-colors hover:brightness-110"
                style={{
                  backgroundColor: 'var(--mp-card)',
                  borderColor: 'var(--mp-border)',
                  color: 'var(--mp-text)',
                }}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" style={{ color: 'var(--mp-gold)' }} />
                  <span className="truncate">{item.label}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" style={{ color: 'var(--mp-muted)' }} />
              </button>
            );
          })}

          {/* Compact Theme Switcher Strip */}
          <div
            className="mt-2 rounded-xl border p-3"
            style={{ backgroundColor: 'var(--mp-card)', borderColor: 'var(--mp-border)' }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--mp-gold)' }}>
              <Palette className="h-3.5 w-3.5" />
              <span>{hi ? 'थीम चुनें (Theme)' : 'Theme'}</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {themeSwatches.map((sw) => {
                const active = settings.theme === sw.id;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    onClick={() => onSelectTheme(sw.id)}
                    className="flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold"
                    style={{
                      backgroundColor: active ? 'var(--mp-gold-soft)' : 'var(--mp-input)',
                      borderColor: active ? 'var(--mp-gold)' : 'var(--mp-border)',
                      color: active ? 'var(--mp-gold)' : 'var(--mp-muted)',
                    }}
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: sw.color }} />
                    <span>{sw.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Language Toggle Row */}
          <button
            type="button"
            onClick={onToggleLang}
            className="flex min-h-[46px] w-full items-center justify-between rounded-xl border px-3.5 text-sm font-semibold"
            style={{
              backgroundColor: 'var(--mp-card-raised)',
              borderColor: 'var(--mp-gold-border)',
              color: 'var(--mp-gold)',
            }}
          >
            <span className="flex items-center gap-2.5">
              <Languages className="h-4 w-4" />
              <span>{hi ? 'भाषा: हिंदी ⇄ English' : 'Language: English ⇄ हिंदी'}</span>
            </span>
            <span
              className="rounded-md px-2 py-0.5 text-[11px] font-bold"
              style={{ backgroundColor: 'var(--mp-card)', color: 'var(--mp-text)' }}
            >
              {hi ? 'HI' : 'EN'}
            </span>
          </button>

          {/* Reset / Clear Local Data */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenClearData();
            }}
            className="flex min-h-[46px] w-full items-center justify-between rounded-xl border border-red-500/40 bg-red-950/30 px-3.5 text-sm font-semibold text-red-200 hover:bg-red-950/50"
          >
            <span className="flex items-center gap-2.5">
              <RefreshCw className="h-4 w-4 text-red-300" />
              <span>{hi ? 'सारा लोकल डेटा हटाएं' : 'Reset Local Data'}</span>
            </span>
          </button>
        </div>

        <div
          className="border-t px-4 py-3 text-center text-[11px]"
          style={{ borderColor: 'var(--mp-border)', color: 'var(--mp-muted)' }}
        >
          MP Milk · Developer: MP Choudhary
        </div>
      </div>
    </div>
  );
}
