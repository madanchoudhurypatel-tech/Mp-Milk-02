import {
  Bell,
  Calculator,
  ClipboardList,
  Home,
  IndianRupee,
  Menu,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccountView } from './components/AccountView';
import { CalculatorView } from './components/CalculatorView';
import { EntryModal } from './components/EntryModal';
import {
  BulkEntryModal,
  CalendarViewModal,
  ConfirmClearModal,
  MonthlyGraphModal,
  SimpleInfoModal,
} from './components/ExtraModals';
import { HisabView } from './components/HisabView';
import { HomeView } from './components/HomeView';
import { MediaScanModal } from './components/MediaScanModal';
import { MenuDrawer } from './components/MenuDrawer';
import { OfflineIndicator } from './components/OfflineIndicator';
import { RateWindowModal } from './components/RateWindowModal';
import { ReminderModal } from './components/ReminderModal';
import { SlipPreviewModal } from './components/SlipPreviewModal';
import { SmartAIView } from './components/SmartAIView';
import { BrandCircleLogo, SplashScreen } from './components/SplashScreen';
import { getTodayISO } from './lib/formatters';
import { speakWelcomeGreeting } from './lib/speech';
import {
  clearAllLocalStorage,
  hydrateFromIndexedDB,
  loadLocalEntriesSync,
  loadLocalSettingsSync,
  persistEntries,
  persistSettings,
} from './lib/storage';
import {
  DEFAULT_SETTINGS,
  type AnimalType,
  type AppSettings,
  type MilkEntry,
  type ShiftType,
  type TabId,
  type ThemeId,
} from './types';

const THEME_META_COLOR: Record<ThemeId, string> = {
  emerald: '#05110d',
  sapphire: '#050c1a',
  obsidian: '#09090a',
};

interface EntryPrefill {
  rawDate?: string;
  shift?: ShiftType;
  animal: AnimalType;
  liter: number;
  fat: number;
  snf: string;
  rate?: number;
}

export default function App() {
  const [entries, setEntries] = useState<MilkEntry[]>(() => loadLocalEntriesSync());
  const [settings, setSettings] = useState<AppSettings>(() => loadLocalSettingsSync());
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('home');

  // Drawers & Modals
  const [showMenu, setShowMenu] = useState(false);
  const [showRateModal, setShowRateModal] = useState(false);
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const [scanInitialFile, setScanInitialFile] = useState<File | null>(null);
  const [showAiModal, setShowAiModal] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showGraphModal, setShowGraphModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);
  const [infoModal, setInfoModal] = useState<{ title: string; body: string } | null>(null);
  const [slipModal, setSlipModal] = useState<{ title: string; message: string } | null>(null);

  // Entry Modal
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState<MilkEntry | null>(null);
  const [entryPrefill, setEntryPrefill] = useState<EntryPrefill | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const greetedRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const hi = settings.lang === 'hi';

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Splash timer
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const ms = prefersReduced ? 220 : 1050;
    const timer = window.setTimeout(() => setShowSplash(false), ms);
    return () => window.clearTimeout(timer);
  }, []);

  // Hydrate from IndexedDB on launch
  useEffect(() => {
    let active = true;
    hydrateFromIndexedDB().then((hydrated) => {
      if (!active) return;
      setEntries(hydrated.entries);
      setSettings(hydrated.settings);
    });
    return () => {
      active = false;
    };
  }, []);

  // Apply theme & meta color
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_META_COLOR[settings.theme]);
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.lang = settings.lang === 'hi' ? 'hi' : 'en';
  }, [settings.lang]);

  // Welcome speech greeting after splash & first user gesture
  useEffect(() => {
    if (showSplash || !settings.voiceGreetingEnabled || greetedRef.current) return;
    const handleFirstGesture = () => {
      if (greetedRef.current) return;
      greetedRef.current = true;
      speakWelcomeGreeting(settings.farmer, settings.lang);
      window.removeEventListener('pointerdown', handleFirstGesture);
    };
    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    return () => window.removeEventListener('pointerdown', handleFirstGesture);
  }, [showSplash, settings.voiceGreetingEnabled, settings.farmer, settings.lang]);

  const sortEntries = (list: MilkEntry[]) =>
    [...list].sort((a, b) =>
      a.rawDate === b.rawDate ? b.createdAt - a.createdAt : a.rawDate < b.rawDate ? 1 : -1
    );

  const handleSaveSettings = useCallback(
    (next: AppSettings, toastMsg?: string) => {
      setSettings(next);
      void persistSettings(next);
      if (toastMsg) showToast(toastMsg);
    },
    [showToast]
  );

  const handleToggleLang = useCallback(() => {
    setSettings((prev) => {
      const next: AppSettings = { ...prev, lang: prev.lang === 'hi' ? 'en' : 'hi' };
      void persistSettings(next);
      return next;
    });
  }, []);

  const handleSelectTheme = useCallback(
    (theme: ThemeId) => {
      setSettings((prev) => {
        const next: AppSettings = { ...prev, theme };
        void persistSettings(next);
        return next;
      });
    },
    []
  );

  const handleOpenNewEntry = useCallback((prefill?: EntryPrefill) => {
    setEditingEntry(null);
    setEntryPrefill(prefill ?? null);
    setShowEntryModal(true);
  }, []);

  const handleEditEntry = useCallback((entry: MilkEntry) => {
    setEntryPrefill(null);
    setEditingEntry(entry);
    setShowEntryModal(true);
  }, []);

  const handleSaveEntry = useCallback(
    (
      entry: MilkEntry,
      isUpdate: boolean,
      updatedSettings?: AppSettings,
      slabNote?: string
    ) => {
      setEntries((prev) => {
        const next = sortEntries(
          isUpdate ? prev.map((e) => (e.id === entry.id ? entry : e)) : [entry, ...prev]
        );
        void persistEntries(next);
        return next;
      });

      if (updatedSettings) {
        setSettings(updatedSettings);
        void persistSettings(updatedSettings);
      }

      setShowEntryModal(false);
      setEditingEntry(null);
      setEntryPrefill(null);

      const baseMsg = isUpdate
        ? hi
          ? 'एंट्री अपडेट हो गई!'
          : 'Entry updated!'
        : hi
        ? 'दूध एंट्री सेव हो गई!'
        : 'Milk entry saved!';
      showToast(slabNote ? `${baseMsg} · ${slabNote}` : baseMsg);
    },
    [hi, showToast]
  );

  const handleOpenScan = useCallback((file?: File) => {
    setScanInitialFile(file ?? null);
    setShowEntryModal(false);
    setShowAiModal(false);
    setShowScanModal(true);
  }, []);

  const handleSaveScanned = useCallback(
    (
      toSave: MilkEntry[],
      replaceIds: string[],
      updatedSettings?: AppSettings,
      summaryNote?: string
    ) => {
      setEntries((prev) => {
        const dropSet = new Set(replaceIds);
        const kept = prev.filter((e) => !dropSet.has(e.id));
        const next = sortEntries([...toSave, ...kept]);
        void persistEntries(next);
        return next;
      });
      if (updatedSettings) {
        setSettings(updatedSettings);
        void persistSettings(updatedSettings);
      }
      setShowScanModal(false);
      setScanInitialFile(null);
      setActiveTab('hisab');
      const msg = hi
        ? `${toSave.length} AI स्कैन एंट्री सेव हो गईं!`
        : `Saved ${toSave.length} AI-scanned entries!`;
      showToast(summaryNote ? `${msg} · ${summaryNote}` : msg);
    },
    [hi, showToast]
  );

  const handleSaveBulk = useCallback(
    (newItems: MilkEntry[]) => {
      setEntries((prev) => {
        const existingKeys = new Set(prev.map((e) => `${e.rawDate}|${e.shift}|${e.animal}`));
        const unique = newItems.filter(
          (e) => !existingKeys.has(`${e.rawDate}|${e.shift}|${e.animal}`)
        );
        const next = sortEntries([...unique, ...prev]);
        void persistEntries(next);
        showToast(
          hi
            ? `${unique.length} बल्क एंट्री सेव हो गईं!`
            : `Saved ${unique.length} bulk entries!`
        );
        return next;
      });
    },
    [hi, showToast]
  );

  const handleDeleteEntry = useCallback(
    (id: string) => {
      setEntries((prev) => {
        const next = prev.filter((e) => e.id !== id);
        void persistEntries(next);
        return next;
      });
      showToast(hi ? 'एंट्री हटा दी गई।' : 'Entry deleted.');
    },
    [hi, showToast]
  );

  const handleToggleVerify = useCallback((id: string) => {
    setEntries((prev) => {
      const next = prev.map((e) => (e.id === id ? { ...e, verified: !e.verified } : e));
      void persistEntries(next);
      return next;
    });
  }, []);

  const handleExportBackup = useCallback(() => {
    try {
      const payload = {
        app: 'MP Milk',
        developer: 'MP Choudhary',
        exportedAt: new Date().toISOString(),
        settings,
        entries,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mp-milk-backup-${getTodayISO()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(hi ? 'JSON बैकअप डाउनलोड हुआ!' : 'JSON backup downloaded!');
    } catch {
      showToast(hi ? 'बैकअप डाउनलोड नहीं हो पाया।' : 'Backup download failed.');
    }
  }, [entries, hi, settings, showToast]);

  const handleClearAllData = useCallback(() => {
    void clearAllLocalStorage();
    setEntries([]);
    setSettings({ ...DEFAULT_SETTINGS, hasCompletedSetup: true });
    setEditingEntry(null);
    setActiveTab('home');
    showToast(hi ? 'सारा लोकल डेटा हटा दिया गया।' : 'All local data cleared.');
  }, [hi, showToast]);

  const navItems: Array<{ id: TabId; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'hisab', label: hi ? 'दूध हिसाब' : 'Ledger', icon: ClipboardList },
    { id: 'calc', label: 'Cal.', icon: Calculator },
    { id: 'account', label: hi ? 'मेरा अकाउंट' : 'Account', icon: User },
  ];

  const openAppInfo = () => {
    setInfoModal({
      title: hi ? 'MP Milk — ऐप जानकारी' : 'MP Milk — App Info',
      body: hi
        ? 'ऐप नाम: MP Milk\nडेवलपर: MP Choudhary\nस्टोरेज: 100% लोकल (IndexedDB + localStorage)\n\nआपका सारा दूध हिसाब सिर्फ इसी डिवाइस में सुरक्षित रहता है। कोई बाहरी सर्वर या इंटरनेट की जरूरत नहीं है।'
        : 'App: MP Milk\nDeveloper: MP Choudhary\nStorage: 100% Local (IndexedDB + localStorage)\n\nAll your dairy records stay strictly on this device with zero external servers or internet required.',
    });
  };

  const openHelpInfo = () => {
    setInfoModal({
      title: hi ? 'सहायता और नियम (Help)' : 'Help & Guide',
      body: hi
        ? '• गाय रेट नियम: ₹22.00 + (Fat × 4.70) — बदलाव योग्य\n• भैंस रेट नियम: 3-स्लैब भाव (Rate Window से बदलें)\n• Auto-Slab: नई एंट्री में आज का असली भाव (₹/L) डालने पर स्लैब अपने-आप अपडेट हो जाता है। Rate Window में एक क्लिक में "Auto-Slab सेट करें" बटन भी है।\n• डुप्लीकेट रोक: एक ही दिन, शिफ्ट और पशु की दो एंट्री अपने-आप रुक जाती हैं।\n• छुट्टी (Holiday): दूध नहीं गया हो तो Holiday चुनें (₹0.00).\n• Smart AI: बिना इंटरनेट "आज का दूध", "10 दिन का बिल", "औसत फैट" पूछें।'
        : '• Cow Rate: ₹22.00 + (Fat × 4.70) — editable\n• Buffalo Rate: 3-slab formula (editable in Rate Window)\n• Auto-Slab: Enter today’s actual rate (₹/L) inside Add Entry to auto-update your matching slab, or tap Auto-Calibrate inside Rate Window.\n• Duplicate Guard: Blocks duplicate same-day, same-shift, same-animal entries.\n• Holiday: Mark zero-milk days cleanly with ₹0.00.\n• Smart AI: Ask "today milk", "10-day bill", or "avg fat" completely offline.',
    });
  };

  if (showSplash) {
    return <SplashScreen lang={settings.lang} />;
  }

  return (
    <div className="min-h-dvh" style={{ color: 'var(--mp-text)' }}>
      {/* Sticky Header matching reference video */}
      <header
        className="no-print sticky top-0 z-30 border-b backdrop-blur-md"
        style={{ backgroundColor: 'var(--mp-header)', borderColor: 'var(--mp-border)' }}
      >
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-3.5 sm:px-5">
          {/* Brand Left */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex min-w-0 items-center gap-2.5 text-left focus:outline-none"
          >
            <BrandCircleLogo size={38} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="truncate text-base font-extrabold tracking-tight"
                  style={{ color: 'var(--mp-gold)' }}
                >
                  MP Milk
                </span>
                <span
                  className="shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-bold tracking-wide"
                  style={{
                    backgroundColor: 'var(--mp-accent-soft)',
                    borderColor: 'var(--mp-accent)',
                    color: 'var(--mp-accent)',
                  }}
                >
                  Official
                </span>
              </div>
              <div className="truncate text-[11px]" style={{ color: 'var(--mp-muted)' }}>
                {settings.farmer} · {settings.dairyName}
              </div>
            </div>
          </button>

          {/* Desktop 4-tab Nav */}
          <nav aria-label="Primary" className="hidden items-center gap-5 lg:flex">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className="relative py-2 text-sm font-semibold whitespace-nowrap transition-colors"
                  style={{ color: active ? 'var(--mp-gold)' : 'var(--mp-muted)' }}
                >
                  {item.label}
                  {active && (
                    <span
                      className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--mp-gold)' }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right 3 Action Buttons: Bell, ₹, Gold ☰ */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowReminderModal(true)}
              aria-label="Reminders"
              className="flex h-9 w-9 items-center justify-center rounded-xl border transition-colors hover:brightness-110"
              style={{
                backgroundColor: 'var(--mp-card)',
                borderColor: 'var(--mp-border)',
                color: 'var(--mp-gold)',
              }}
            >
              <Bell className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowRateModal(true)}
              aria-label="Rate Window"
              className="flex h-9 w-9 items-center justify-center rounded-xl border transition-colors hover:brightness-110"
              style={{
                backgroundColor: 'var(--mp-card)',
                borderColor: 'var(--mp-border)',
                color: 'var(--mp-accent)',
              }}
            >
              <IndianRupee className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowMenu(true)}
              aria-label="Open Menu"
              className="mp-btn-gold flex h-9 w-9 items-center justify-center rounded-xl shadow-md transition-transform active:scale-95"
            >
              <Menu className="h-5 w-5" strokeWidth={2.4} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-3.5 pt-4 pb-24 sm:px-5 lg:pt-6 lg:pb-10">
        {activeTab === 'home' && (
          <HomeView
            entries={entries}
            settings={settings}
            onAddNew={() => handleOpenNewEntry()}
            onOpenHisab={() => setActiveTab('hisab')}
            onOpenAi={() => setShowAiModal(true)}
            onOpenScan={() => handleOpenScan()}
          />
        )}

        {activeTab === 'hisab' && (
          <HisabView
            entries={entries}
            settings={settings}
            onAddNew={() => handleOpenNewEntry()}
            onEditEntry={handleEditEntry}
            onDeleteEntry={handleDeleteEntry}
            onToggleVerify={handleToggleVerify}
            onPreviewSlip={(title, message) => setSlipModal({ title, message })}
            onOpenCalendar={() => setShowCalendarModal(true)}
            onOpenGraph={() => setShowGraphModal(true)}
            onOpenBulk={() => setShowBulkModal(true)}
          />
        )}

        {activeTab === 'calc' && (
          <CalculatorView
            settings={settings}
            onSendToEntry={(data) => handleOpenNewEntry(data)}
          />
        )}

        {activeTab === 'account' && (
          <AccountView
            entries={entries}
            settings={settings}
            onSaveSettings={(next) =>
              handleSaveSettings(next, hi ? 'सेटिंग्स सेव हो गईं!' : 'Settings saved!')
            }
            onOpenAi={() => setShowAiModal(true)}
            onOpenRateModal={() => setShowRateModal(true)}
            onOpenClearData={() => setShowClearModal(true)}
            onExportBackup={handleExportBackup}
            onSpeakGreeting={() => {
              greetedRef.current = true;
              speakWelcomeGreeting(settings.farmer, settings.lang);
            }}
          />
        )}
      </main>

      {/* Exact 4-Tab Mobile Bottom Navigation */}
      <nav
        aria-label="Bottom Navigation"
        className="no-print pb-safe fixed right-0 bottom-0 left-0 z-30 border-t backdrop-blur-md lg:hidden"
        style={{ backgroundColor: 'var(--mp-header)', borderColor: 'var(--mp-border)' }}
      >
        <div className="grid h-16 grid-cols-4 items-center gap-1 px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors"
                style={{
                  backgroundColor: active ? 'var(--mp-nav-active-bg)' : 'transparent',
                  color: active ? 'var(--mp-gold)' : 'var(--mp-muted)',
                }}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="max-w-full truncate text-[11px] font-semibold">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed top-20 left-1/2 z-[60] max-w-[92vw] -translate-x-1/2 truncate rounded-xl border px-4 py-2.5 text-xs font-bold shadow-xl"
          style={{
            backgroundColor: 'var(--mp-card-raised)',
            borderColor: 'var(--mp-gold)',
            color: 'var(--mp-gold)',
          }}
        >
          {toast}
        </div>
      )}

      {/* Right Slide-Out Menu Drawer */}
      {showMenu && (
        <MenuDrawer
          settings={settings}
          onClose={() => setShowMenu(false)}
          onOpenProfile={() => setActiveTab('account')}
          onOpenRateModal={() => setShowRateModal(true)}
          onOpenReminderModal={() => setShowReminderModal(true)}
          onOpenScanModal={() => handleOpenScan()}
          onOpenAiModal={() => setShowAiModal(true)}
          onOpenCalendarModal={() => setShowCalendarModal(true)}
          onOpenGraphModal={() => setShowGraphModal(true)}
          onOpenBulkEntry={() => setShowBulkModal(true)}
          onOpenReportsTab={() => setActiveTab('hisab')}
          onExportBackup={handleExportBackup}
          onToggleLang={handleToggleLang}
          onSelectTheme={handleSelectTheme}
          onOpenInfo={openAppInfo}
          onOpenHelp={openHelpInfo}
          onOpenClearData={() => setShowClearModal(true)}
        />
      )}

      {/* Entry Add / Edit Modal (with Holiday + Auto-Slab) */}
      {showEntryModal && (
        <EntryModal
          entries={entries}
          settings={settings}
          editingEntry={editingEntry}
          prefill={entryPrefill}
          onSaveEntry={handleSaveEntry}
          onEditExisting={handleEditEntry}
          onOpenScan={() => handleOpenScan()}
          onClose={() => {
            setShowEntryModal(false);
            setEditingEntry(null);
            setEntryPrefill(null);
          }}
        />
      )}

      {/* AI Media Scan Modal (Photo / PDF / Video) */}
      {showScanModal && (
        <MediaScanModal
          entries={entries}
          settings={settings}
          initialFile={scanInitialFile}
          onSaveScanned={handleSaveScanned}
          onSendSingleToForm={(prefill) => {
            setShowScanModal(false);
            setScanInitialFile(null);
            handleOpenNewEntry(prefill);
          }}
          onClose={() => {
            setShowScanModal(false);
            setScanInitialFile(null);
          }}
        />
      )}

      {/* Rate Window Modal (with Auto-Slab button) */}
      {showRateModal && (
        <RateWindowModal
          entries={entries}
          settings={settings}
          onSave={handleSaveSettings}
          onClose={() => setShowRateModal(false)}
        />
      )}

      {/* Reminder Modal */}
      {showReminderModal && (
        <ReminderModal
          settings={settings}
          onSave={(next) =>
            handleSaveSettings(next, hi ? 'रिमाइंडर सेव हो गए!' : 'Reminders saved!')
          }
          onClose={() => setShowReminderModal(false)}
        />
      )}

      {/* Smart Offline AI Overlay Modal */}
      {showAiModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Offline Smart AI"
          onClick={() => setShowAiModal(false)}
        >
          <div
            className="animate-sheet-up h-[88dvh] w-full max-w-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <SmartAIView
              entries={entries}
              settings={settings}
              onAttachMedia={(file) => handleOpenScan(file)}
              onClose={() => setShowAiModal(false)}
            />
          </div>
        </div>
      )}

      {/* Calendar View Modal */}
      {showCalendarModal && (
        <CalendarViewModal
          entries={entries}
          settings={settings}
          onClose={() => setShowCalendarModal(false)}
        />
      )}

      {/* Monthly Graph Modal */}
      {showGraphModal && (
        <MonthlyGraphModal
          entries={entries}
          settings={settings}
          onClose={() => setShowGraphModal(false)}
        />
      )}

      {/* Bulk Entry Modal */}
      {showBulkModal && (
        <BulkEntryModal
          settings={settings}
          onSaveBulk={handleSaveBulk}
          onClose={() => setShowBulkModal(false)}
        />
      )}

      {/* Info / Help Modal */}
      {infoModal && (
        <SimpleInfoModal
          title={infoModal.title}
          body={infoModal.body}
          onClose={() => setInfoModal(null)}
        />
      )}

      {/* Confirm Clear All Modal */}
      {showClearModal && (
        <ConfirmClearModal
          lang={settings.lang}
          onConfirm={handleClearAllData}
          onClose={() => setShowClearModal(false)}
        />
      )}

      {/* WhatsApp Slip Preview Modal */}
      {slipModal && (
        <SlipPreviewModal
          title={slipModal.title}
          message={slipModal.message}
          lang={settings.lang}
          onClose={() => setSlipModal(null)}
          onNewSlip={() => handleOpenNewEntry()}
        />
      )}

      <OfflineIndicator lang={settings.lang} />
    </div>
  );
}
