import { BarChart3, Bot, Home, PlusCircle, Settings } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AddEntryView } from './components/AddEntryView';
import { HomeView } from './components/HomeView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { SlipPreviewModal } from './components/SlipPreviewModal';
import { SmartAIView } from './components/SmartAIView';
import { WelcomeSetupView } from './components/WelcomeSetupView';
import { getCopy } from './lib/i18n';
import { speakWelcomeGreeting } from './lib/speech';
import {
  clearAllLocalStorage,
  hydrateFromIndexedDB,
  loadLocalEntriesSync,
  loadLocalSettingsSync,
  persistEntries,
  persistSettings,
} from './lib/storage';
import { DEFAULT_SETTINGS, type AppSettings, type MilkEntry, type TabId } from './types';

function MilkMarkIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden="true">
      <rect
        width="32"
        height="32"
        rx="8"
        fill="var(--mp-card)"
        stroke="var(--mp-border-strong)"
        strokeWidth="1.5"
      />
      <path
        d="M16 6.5C16 6.5 9.8 14 9.8 18.2C9.8 21.6 12.6 24.4 16 24.4C19.4 24.4 22.2 21.6 22.2 18.2C22.2 14 16 6.5 16 6.5Z"
        fill="var(--mp-accent)"
      />
      <circle cx="13.8" cy="18" r="1.4" fill="#fff" opacity="0.9" />
      <rect x="11.5" y="26" width="9" height="1.9" rx="0.95" fill="var(--mp-gold)" />
    </svg>
  );
}

const THEME_META_COLOR: Record<AppSettings['theme'], string> = {
  emerald: '#07120e',
  sapphire: '#060d1c',
  obsidian: '#0a0a0b',
};

export default function App() {
  const [entries, setEntries] = useState<MilkEntry[]>(() => loadLocalEntriesSync());
  const [settings, setSettings] = useState<AppSettings>(() => loadLocalSettingsSync());
  const [showSetup, setShowSetup] = useState(
    () => !loadLocalSettingsSync().hasCompletedSetup && loadLocalEntriesSync().length === 0
  );
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [editingEntry, setEditingEntry] = useState<MilkEntry | null>(null);
  const [slipModal, setSlipModal] = useState<{ title: string; message: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const greetedRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const t = getCopy(settings.lang);

  useEffect(() => {
    let active = true;
    hydrateFromIndexedDB().then((hydrated) => {
      if (!active) return;
      setEntries(hydrated.entries);
      setSettings(hydrated.settings);
      if (hydrated.settings.hasCompletedSetup || hydrated.entries.length > 0) {
        setShowSetup(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Apply selected luxury dark-mode theme immediately
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_META_COLOR[settings.theme]);
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.lang = settings.lang === 'hi' ? 'hi' : 'en';
  }, [settings.lang]);

  useEffect(() => {
    if (showSetup || !settings.voiceGreetingEnabled || greetedRef.current) return;
    const handleFirstGesture = () => {
      if (greetedRef.current) return;
      greetedRef.current = true;
      speakWelcomeGreeting(settings.farmer, settings.lang);
      window.removeEventListener('pointerdown', handleFirstGesture);
    };
    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
    };
  }, [showSetup, settings.voiceGreetingEnabled, settings.farmer, settings.lang]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const handleToggleLang = useCallback(() => {
    setSettings((prev) => {
      const next: AppSettings = { ...prev, lang: prev.lang === 'hi' ? 'en' : 'hi' };
      void persistSettings(next);
      return next;
    });
  }, []);

  const handleCompleteSetup = useCallback(
    (farmerName: string) => {
      const next: AppSettings = {
        ...settings,
        farmer: farmerName,
        hasCompletedSetup: true,
      };
      setSettings(next);
      setShowSetup(false);
      void persistSettings(next);
      if (next.voiceGreetingEnabled) {
        greetedRef.current = true;
        speakWelcomeGreeting(next.farmer, next.lang);
      }
    },
    [settings]
  );

  const handleSaveEntry = useCallback(
    (entry: MilkEntry, isUpdate: boolean) => {
      setEntries((prev) => {
        const next = isUpdate
          ? prev.map((e) => (e.id === entry.id ? entry : e))
          : [entry, ...prev];
        next.sort((a, b) =>
          a.rawDate === b.rawDate ? b.createdAt - a.createdAt : a.rawDate < b.rawDate ? 1 : -1
        );
        void persistEntries(next);
        return next;
      });
      setEditingEntry(null);
      setActiveTab('home');
      showToast(isUpdate ? t.entryUpdatedToast : t.entrySavedToast);
    },
    [showToast, t.entrySavedToast, t.entryUpdatedToast]
  );

  const handleDeleteEntry = useCallback((id: string) => {
    setEntries((prev) => {
      const next = prev.filter((e) => e.id !== id);
      void persistEntries(next);
      return next;
    });
  }, []);

  const handleSaveSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    void persistSettings(next);
  }, []);

  const handleClearAllData = useCallback(() => {
    void clearAllLocalStorage();
    setEntries([]);
    setSettings({ ...DEFAULT_SETTINGS, hasCompletedSetup: true });
    setEditingEntry(null);
    setActiveTab('home');
    showToast(t.dataCleared);
  }, [showToast, t.dataCleared]);

  const handleEditEntry = useCallback((entry: MilkEntry) => {
    setEditingEntry(entry);
    setActiveTab('add');
  }, []);

  const handleNavigate = useCallback((tab: TabId) => {
    if (tab !== 'add') setEditingEntry(null);
    setActiveTab(tab);
  }, []);

  const handleSpeakGreeting = useCallback(() => {
    greetedRef.current = true;
    speakWelcomeGreeting(settings.farmer, settings.lang);
  }, [settings.farmer, settings.lang]);

  // Blueprint tab order: Home, Add Entry, Reports, Smart AI, Settings
  const navItems: Array<{ id: TabId; label: string; icon: typeof Home }> = [
    { id: 'home', label: t.navHome, icon: Home },
    { id: 'add', label: t.navAdd, icon: PlusCircle },
    { id: 'reports', label: t.navReports, icon: BarChart3 },
    { id: 'ai', label: t.navAi, icon: Bot },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  // Show Screen 1 (Welcome & Setup) on first launch or when reopened from Settings
  if (showSetup) {
    return (
      <WelcomeSetupView
        settings={settings}
        onToggleLang={handleToggleLang}
        onComplete={handleCompleteSetup}
      />
    );
  }

  return (
    <div className="min-h-dvh" style={{ color: 'var(--mp-text)' }}>
      {/* Top Bar */}
      <header
        className="no-print sticky top-0 z-30 border-b backdrop-blur-md"
        style={{ backgroundColor: 'var(--mp-header)', borderColor: 'var(--mp-border)' }}
      >
        <div className="mx-auto flex h-13 max-w-6xl items-center justify-between gap-8 px-4 lg:h-16 lg:px-6">
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex shrink-0 items-center gap-2.5 text-left whitespace-nowrap focus:outline-none"
          >
            <MilkMarkIcon />
            <span className="text-lg font-bold tracking-tight" style={{ color: 'var(--mp-text)' }}>
              {t.appName}
            </span>
          </button>

          <nav aria-label="Primary" className="hidden items-center gap-6 lg:flex">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className="relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                  style={{ color: active ? 'var(--mp-accent)' : 'var(--mp-muted)' }}
                >
                  {item.label}
                  {active && (
                    <span
                      className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--mp-accent)' }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={handleToggleLang}
              className="flex min-h-[36px] items-center justify-center rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--mp-card-raised)',
                borderColor: 'var(--mp-border-strong)',
                color: 'var(--mp-gold)',
              }}
            >
              {t.langSwitch}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 pt-4 pb-24 lg:px-6 lg:pt-6 lg:pb-10">
        {activeTab === 'home' && (
          <HomeView
            entries={entries}
            settings={settings}
            onAddNew={() => {
              setEditingEntry(null);
              setActiveTab('add');
            }}
            onEditEntry={handleEditEntry}
            onDeleteEntry={handleDeleteEntry}
            onPreviewSlip={(title, message) => setSlipModal({ title, message })}
            onSpeakGreeting={handleSpeakGreeting}
          />
        )}

        {activeTab === 'add' && (
          <AddEntryView
            entries={entries}
            settings={settings}
            editingEntry={editingEntry}
            onSaveEntry={handleSaveEntry}
            onEditExisting={handleEditEntry}
            onCancelEdit={() => {
              setEditingEntry(null);
              setActiveTab('home');
            }}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView
            entries={entries}
            settings={settings}
            onPreviewSlip={(title, message) => setSlipModal({ title, message })}
          />
        )}

        {activeTab === 'ai' && <SmartAIView entries={entries} settings={settings} />}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            entries={entries}
            onSaveSettings={handleSaveSettings}
            onClearAllData={handleClearAllData}
            onSpeakGreeting={handleSpeakGreeting}
            onReopenSetup={() => setShowSetup(true)}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation (Blueprint Order: Home, Add, Reports, AI, Settings) */}
      <nav
        aria-label="Bottom Navigation"
        className="no-print pb-safe fixed right-0 bottom-0 left-0 z-30 border-t backdrop-blur-md lg:hidden"
        style={{ backgroundColor: 'var(--mp-header)', borderColor: 'var(--mp-border)' }}
      >
        <div className="grid h-16 grid-cols-5 items-center gap-1 px-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors"
                style={{
                  backgroundColor: active ? 'var(--mp-nav-active-bg)' : 'transparent',
                  color: active ? 'var(--mp-accent)' : 'var(--mp-muted)',
                }}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="max-w-full truncate text-[10px] font-semibold tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-xl border px-4 py-2.5 text-xs font-bold shadow-lg whitespace-nowrap"
          style={{
            backgroundColor: 'var(--mp-card-raised)',
            borderColor: 'var(--mp-accent)',
            color: 'var(--mp-accent)',
          }}
        >
          {toast}
        </div>
      )}

      {slipModal && (
        <SlipPreviewModal
          title={slipModal.title}
          message={slipModal.message}
          lang={settings.lang}
          onClose={() => setSlipModal(null)}
          onNewSlip={() => {
            setEditingEntry(null);
            setActiveTab('add');
          }}
        />
      )}

      <OfflineIndicator lang={settings.lang} />
    </div>
  );
}
