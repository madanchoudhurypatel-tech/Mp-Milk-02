import {
  Check,
  Download,
  HardDrive,
  Link2,
  Palette,
  RotateCcw,
  Smartphone,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { testLocalLlmEndpoint } from '../lib/assistant';
import { round2, safeNumber } from '../lib/formatters';
import { getCopy } from '../lib/i18n';
import type { AppSettings, BuffaloSlab, MilkEntry, ThemeId } from '../types';

interface SettingsViewProps {
  settings: AppSettings;
  entries: MilkEntry[];
  onSaveSettings: (next: AppSettings) => void;
  onClearAllData: () => void;
  onSpeakGreeting: () => void;
  onReopenSetup: () => void;
}

const THEME_OPTIONS: Array<{
  id: ThemeId;
  bgSwatch: string;
  accentSwatch: string;
  goldSwatch: string;
}> = [
  { id: 'emerald', bgSwatch: '#0e1e18', accentSwatch: '#10b981', goldSwatch: '#f5b942' },
  { id: 'sapphire', bgSwatch: '#0c172e', accentSwatch: '#3b82f6', goldSwatch: '#e5c378' },
  { id: 'obsidian', bgSwatch: '#151416', accentSwatch: '#a19788', goldSwatch: '#d19d57' },
];

export function SettingsView({
  settings,
  entries,
  onSaveSettings,
  onClearAllData,
  onSpeakGreeting,
  onReopenSetup,
}: SettingsViewProps) {
  const t = getCopy(settings.lang);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const [farmer, setFarmer] = useState(settings.farmer);
  const [cowBase, setCowBase] = useState(String(settings.cowBase));
  const [cowMult, setCowMult] = useState(String(settings.cowMult));
  const [slabs, setSlabs] = useState<[BuffaloSlab, BuffaloSlab, BuffaloSlab]>(
    settings.buffaloSlabs
  );
  const [voiceEnabled, setVoiceEnabled] = useState(settings.voiceGreetingEnabled);
  const [localLlmEnabled, setLocalLlmEnabled] = useState(settings.localLlmEnabled);
  const [localLlmEndpoint, setLocalLlmEndpoint] = useState(settings.localLlmEndpoint);
  const [localLlmModel, setLocalLlmModel] = useState(settings.localLlmModel);

  const [savedNotice, setSavedNotice] = useState(false);
  const [llmTestResult, setLlmTestResult] = useState<{ ok: boolean; detail: string } | null>(
    null
  );
  const [testingLlm, setTestingLlm] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const [modelProgress, setModelProgress] = useState(settings.offlineModelProgress);
  const [modelStatus, setModelStatus] = useState(settings.offlineModelStatus);
  const downloadTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setFarmer(settings.farmer);
    setCowBase(String(settings.cowBase));
    setCowMult(String(settings.cowMult));
    setSlabs(settings.buffaloSlabs);
    setVoiceEnabled(settings.voiceGreetingEnabled);
    setLocalLlmEnabled(settings.localLlmEnabled);
    setLocalLlmEndpoint(settings.localLlmEndpoint);
    setLocalLlmModel(settings.localLlmModel);
    setModelStatus(settings.offlineModelStatus);
    setModelProgress(settings.offlineModelProgress);
  }, [settings]);

  useEffect(() => {
    return () => {
      if (downloadTimerRef.current) window.clearInterval(downloadTimerRef.current);
    };
  }, []);

  const updateSlab = (idx: 0 | 1 | 2, patch: Partial<BuffaloSlab>) => {
    setSlabs((prev) => {
      const next: [BuffaloSlab, BuffaloSlab, BuffaloSlab] = [
        { ...prev[0] },
        { ...prev[1] },
        { ...prev[2] },
      ];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const s1Max = Math.max(1, round2(safeNumber(slabs[0].maxFat, 5.5)));
    const s2Max = Math.max(s1Max + 0.1, round2(safeNumber(slabs[1].maxFat, 7.5)));

    const normalizedSlabs: [BuffaloSlab, BuffaloSlab, BuffaloSlab] = [
      {
        id: 1,
        label: 'Slab 1',
        maxFat: s1Max,
        base: Math.max(0, round2(safeNumber(slabs[0].base, 22))),
        multiplier: Math.max(0, round2(safeNumber(slabs[0].multiplier, 6.0))),
      },
      {
        id: 2,
        label: 'Slab 2',
        maxFat: s2Max,
        base: Math.max(0, round2(safeNumber(slabs[1].base, 22))),
        multiplier: Math.max(0, round2(safeNumber(slabs[1].multiplier, 6.5))),
      },
      {
        id: 3,
        label: 'Slab 3',
        maxFat: null,
        base: Math.max(0, round2(safeNumber(slabs[2].base, 22))),
        multiplier: Math.max(0, round2(safeNumber(slabs[2].multiplier, 7.2))),
      },
    ];

    onSaveSettings({
      ...settings,
      farmer: farmer.trim() || 'Madan Patel',
      cowBase: Math.max(0, round2(safeNumber(cowBase, 22))),
      cowMult: Math.max(0, round2(safeNumber(cowMult, 4.7))),
      buffaloSlabs: normalizedSlabs,
      voiceGreetingEnabled: voiceEnabled,
      localLlmEnabled,
      localLlmEndpoint: localLlmEndpoint.trim() || 'http://127.0.0.1:8080/v1/chat/completions',
      localLlmModel: localLlmModel.trim() || 'local-model',
      offlineModelStatus: modelStatus === 'ready' ? 'ready' : 'not_downloaded',
      offlineModelProgress: modelStatus === 'ready' ? 100 : 0,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleSelectTheme = (theme: ThemeId) => {
    onSaveSettings({ ...settings, theme });
  };

  const handleToggleOfflineModel = () => {
    if (modelStatus === 'downloading') {
      if (downloadTimerRef.current) window.clearInterval(downloadTimerRef.current);
      setModelStatus('not_downloaded');
      setModelProgress(0);
      return;
    }

    if (modelStatus === 'ready') {
      setModelStatus('not_downloaded');
      setModelProgress(0);
      onSaveSettings({
        ...settings,
        offlineModelStatus: 'not_downloaded',
        offlineModelProgress: 0,
      });
      return;
    }

    setModelStatus('downloading');
    setModelProgress(4);
    downloadTimerRef.current = window.setInterval(() => {
      setModelProgress((prev) => {
        const next = Math.min(100, prev + 12);
        if (next >= 100) {
          if (downloadTimerRef.current) window.clearInterval(downloadTimerRef.current);
          setModelStatus('ready');
          onSaveSettings({
            ...settings,
            offlineModelStatus: 'ready',
            offlineModelProgress: 100,
          });
        }
        return next;
      });
    }, 260);
  };

  const handleTestEndpoint = async () => {
    setTestingLlm(true);
    setLlmTestResult(null);
    const res = await testLocalLlmEndpoint(localLlmEndpoint);
    setLlmTestResult(res);
    setTestingLlm(false);
  };

  const handleExportBackup = () => {
    const payload = JSON.stringify(
      {
        app: 'MP Milk',
        developer: 'MP Choudhary',
        exportedAt: new Date().toISOString(),
        settings,
        entries,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mp-milk-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* 3 Premium Theme Options Switcher (from Blueprint PDF) */}
      <section className="mp-card rounded-2xl p-5">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4" style={{ color: 'var(--mp-gold)' }} />
          <h2 className="text-base font-bold" style={{ color: 'var(--mp-text)' }}>
            {t.themeTitle}
          </h2>
        </div>
        <p className="mt-1 text-xs" style={{ color: 'var(--mp-muted)' }}>
          {t.themeDesc}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {THEME_OPTIONS.map((opt) => {
            const active = settings.theme === opt.id;
            const label =
              opt.id === 'emerald'
                ? t.themeEmerald
                : opt.id === 'sapphire'
                ? t.themeSapphire
                : t.themeObsidian;
            const sub =
              opt.id === 'emerald'
                ? t.themeEmeraldSub
                : opt.id === 'sapphire'
                ? t.themeSapphireSub
                : t.themeObsidianSub;

            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectTheme(opt.id)}
                className="flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all active:scale-[0.99]"
                style={{
                  backgroundColor: opt.bgSwatch,
                  borderColor: active ? 'var(--mp-gold)' : 'var(--mp-border)',
                  boxShadow: active ? '0 0 0 1px var(--mp-gold)' : 'none',
                }}
              >
                <div className="flex w-full items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-4 w-4 rounded-full border border-white/20"
                      style={{ backgroundColor: opt.accentSwatch }}
                    />
                    <span
                      className="h-4 w-4 rounded-full border border-white/20"
                      style={{ backgroundColor: opt.goldSwatch }}
                    />
                  </div>
                  {active && (
                    <span
                      className="flex h-5 w-5 items-center justify-center rounded-full"
                      style={{ backgroundColor: 'var(--mp-gold)', color: 'var(--mp-gold-ink)' }}
                    >
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  )}
                </div>
                <div className="mt-3 text-sm font-bold text-white">{label}</div>
                <div className="mt-0.5 text-[11px] text-white/70">{sub}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Farmer & Rate Formula Form (Screen 8) */}
      <form onSubmit={handleSave} className="mp-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold" style={{ color: 'var(--mp-text)' }}>
            {t.farmerAndRates}
          </h2>
          <button
            type="button"
            onClick={onReopenSetup}
            className="flex items-center gap-1 text-xs font-medium hover:underline"
            style={{ color: 'var(--mp-muted)' }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.reopenSetup}</span>
          </button>
        </div>

        <div className="mt-4">
          <label
            htmlFor="setFarmer"
            className="block text-xs font-semibold"
            style={{ color: 'var(--mp-text-soft)' }}
          >
            {t.farmerName}
          </label>
          <input
            id="setFarmer"
            type="text"
            value={farmer}
            onChange={(e) => setFarmer(e.target.value)}
            className="mp-input mt-1.5 min-h-[46px] w-full rounded-xl px-3.5 text-sm"
          />
        </div>

        <div className="mt-5 border-t pt-4" style={{ borderColor: 'var(--mp-border)' }}>
          <h3 className="text-sm font-bold" style={{ color: 'var(--mp-accent)' }}>
            {t.cowRateTitle}
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="cowBase"
                className="block text-xs font-medium"
                style={{ color: 'var(--mp-muted)' }}
              >
                {t.cowBase}
              </label>
              <input
                id="cowBase"
                type="number"
                step="0.1"
                min="0"
                value={cowBase}
                onChange={(e) => setCowBase(e.target.value)}
                className="mp-input mt-1.5 min-h-[44px] w-full rounded-xl px-3 font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="cowMult"
                className="block text-xs font-medium"
                style={{ color: 'var(--mp-muted)' }}
              >
                {t.cowMult}
              </label>
              <input
                id="cowMult"
                type="number"
                step="0.05"
                min="0"
                value={cowMult}
                onChange={(e) => setCowMult(e.target.value)}
                className="mp-input mt-1.5 min-h-[44px] w-full rounded-xl px-3 font-mono text-sm tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 border-t pt-4" style={{ borderColor: 'var(--mp-border)' }}>
          <h3 className="text-sm font-bold" style={{ color: 'var(--mp-gold)' }}>
            {t.buffaloRateTitle}
          </h3>
          <div className="mt-3 space-y-3">
            {slabs.map((slab, i) => {
              const idx = i as 0 | 1 | 2;
              return (
                <div
                  key={slab.id}
                  className="grid grid-cols-1 gap-3 border-b pb-3 last:border-b-0 last:pb-0 sm:grid-cols-4 sm:items-end"
                  style={{ borderColor: 'var(--mp-border)' }}
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--mp-text)' }}>
                    {slab.label}
                  </div>
                  <div>
                    <label className="block text-[11px]" style={{ color: 'var(--mp-muted)' }}>
                      {slab.maxFat !== null
                        ? t.slabMaxFat
                        : `${t.slabAbove} ${safeNumber(slabs[1].maxFat, 7.5)}%`}
                    </label>
                    {slab.maxFat !== null ? (
                      <input
                        type="number"
                        step="0.1"
                        min="0.5"
                        value={slab.maxFat}
                        onChange={(e) =>
                          updateSlab(idx, { maxFat: safeNumber(e.target.value, 5.5) })
                        }
                        className="mp-input mt-1 min-h-[42px] w-full rounded-xl px-3 font-mono text-sm tabular-nums"
                      />
                    ) : (
                      <div
                        className="mt-1 flex min-h-[42px] items-center rounded-xl border px-3 font-mono text-xs tabular-nums"
                        style={{
                          backgroundColor: 'var(--mp-input)',
                          borderColor: 'var(--mp-border)',
                          color: 'var(--mp-muted)',
                        }}
                      >
                        &gt; {safeNumber(slabs[1].maxFat, 7.5).toFixed(1)}%
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px]" style={{ color: 'var(--mp-muted)' }}>
                      {t.slabBase}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={slab.base}
                      onChange={(e) => updateSlab(idx, { base: safeNumber(e.target.value, 22) })}
                      className="mp-input mt-1 min-h-[42px] w-full rounded-xl px-3 font-mono text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px]" style={{ color: 'var(--mp-muted)' }}>
                      {t.slabMult}
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      value={slab.multiplier}
                      onChange={(e) =>
                        updateSlab(idx, { multiplier: safeNumber(e.target.value, 6.5) })
                      }
                      className="mp-input mt-1 min-h-[42px] w-full rounded-xl px-3 font-mono text-sm tabular-nums"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Welcome Voice Greeting */}
        <div
          className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4"
          style={{ borderColor: 'var(--mp-border)' }}
        >
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold" style={{ color: 'var(--mp-text)' }}>
              {t.voiceTitle}
            </h3>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--mp-muted)' }}>
              {t.voiceDesc}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSpeakGreeting}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap"
              style={{
                backgroundColor: 'var(--mp-card-raised)',
                borderColor: 'var(--mp-border-strong)',
                color: 'var(--mp-text)',
              }}
            >
              <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--mp-accent)' }} />
              <span>{t.testVoice}</span>
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={voiceEnabled}
              onClick={() => setVoiceEnabled((v) => !v)}
              className="relative h-8 w-14 rounded-full border transition-colors"
              style={{
                backgroundColor: voiceEnabled ? 'var(--mp-accent)' : 'var(--mp-input)',
                borderColor: voiceEnabled ? 'var(--mp-accent)' : 'var(--mp-border-strong)',
              }}
            >
              <span
                className={`block h-6 w-6 rounded-full bg-white transition-transform ${
                  voiceEnabled ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        <button
          type="submit"
          className="mp-btn-accent mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold"
        >
          {savedNotice ? <Check className="h-4 w-4" /> : null}
          <span>{savedNotice ? t.settingsSaved : t.saveSettings}</span>
        </button>
      </form>

      {/* Optional Offline AI Model & Local LLM Endpoint */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section
          className="mp-card rounded-2xl p-5"
          style={{ borderColor: 'var(--mp-border-strong)' }}
        >
          <h3 className="text-base font-bold" style={{ color: 'var(--mp-gold)' }}>
            {t.optionalAiTitle}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--mp-muted)' }}>
            {t.optionalAiDesc}
          </p>

          <div className="mt-4 text-xs font-medium" style={{ color: 'var(--mp-text-soft)' }}>
            {modelStatus === 'ready'
              ? t.statusReady
              : modelStatus === 'downloading'
              ? `${t.statusDownloading} ${modelProgress}%`
              : t.statusLightweight}
          </div>

          {modelStatus === 'downloading' && (
            <div
              className="mt-2 h-2 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--mp-input)' }}
            >
              <div
                style={{ width: `${modelProgress}%`, backgroundColor: 'var(--mp-accent)' }}
                className="h-full transition-all duration-200"
              />
            </div>
          )}

          <button
            type="button"
            onClick={handleToggleOfflineModel}
            className={`mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold transition-colors ${
              modelStatus === 'ready'
                ? 'border border-red-500/35 bg-red-950/30 text-red-200'
                : 'mp-btn-accent'
            }`}
          >
            <Download className="h-4 w-4" />
            <span>
              {modelStatus === 'downloading'
                ? t.cancel
                : modelStatus === 'ready'
                ? t.removeModel
                : t.downloadModel}
            </span>
          </button>
        </section>

        <section className="mp-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3
                className="flex items-center gap-2 text-base font-bold"
                style={{ color: 'var(--mp-text)' }}
              >
                <Link2 className="h-4 w-4" style={{ color: 'var(--mp-accent)' }} />
                <span>{t.localLlmTitle}</span>
              </h3>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--mp-muted)' }}>
                {t.localLlmDesc}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={localLlmEnabled}
              onClick={() => {
                const nextVal = !localLlmEnabled;
                setLocalLlmEnabled(nextVal);
                onSaveSettings({ ...settings, localLlmEnabled: nextVal });
              }}
              className="relative h-8 w-14 shrink-0 rounded-full border transition-colors"
              style={{
                backgroundColor: localLlmEnabled ? 'var(--mp-accent)' : 'var(--mp-input)',
                borderColor: localLlmEnabled ? 'var(--mp-accent)' : 'var(--mp-border-strong)',
              }}
            >
              <span
                className={`block h-6 w-6 rounded-full bg-white transition-transform ${
                  localLlmEnabled ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
            <div>
              <label className="block text-[11px]" style={{ color: 'var(--mp-muted)' }}>
                {t.endpointUrl}
              </label>
              <input
                type="url"
                value={localLlmEndpoint}
                onChange={(e) => setLocalLlmEndpoint(e.target.value)}
                placeholder="http://127.0.0.1:8080/v1/chat/completions"
                className="mp-input mt-1 min-h-[42px] w-full rounded-xl px-3 font-mono text-xs"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={localLlmModel}
                onChange={(e) => setLocalLlmModel(e.target.value)}
                placeholder={t.modelName}
                className="mp-input min-h-[42px] flex-1 rounded-xl px-3 font-mono text-xs"
              />
              <button
                type="button"
                onClick={handleTestEndpoint}
                disabled={testingLlm}
                className="min-h-[42px] shrink-0 rounded-xl border px-3.5 text-xs font-medium disabled:opacity-50 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--mp-card-raised)',
                  borderColor: 'var(--mp-border-strong)',
                  color: 'var(--mp-text)',
                }}
              >
                {testingLlm ? '...' : t.testEndpoint}
              </button>
            </div>
            {llmTestResult && (
              <p
                className="text-xs"
                style={{ color: llmTestResult.ok ? 'var(--mp-accent)' : 'var(--mp-gold)' }}
              >
                {llmTestResult.detail}
              </p>
            )}
          </div>
        </section>
      </div>

      {/* PWA Install Card */}
      {!isInstalled && (isInstallable || isIOS) && (
        <section className="mp-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
          <div className="flex items-start gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--mp-accent-soft)', color: 'var(--mp-accent)' }}
            >
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold" style={{ color: 'var(--mp-text)' }}>
                {t.installAppTitle}
              </h3>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--mp-muted)' }}>
                {t.installAppDesc}
              </p>
            </div>
          </div>
          {isInstallable ? (
            <button
              type="button"
              onClick={install}
              className="mp-btn-accent min-h-[44px] rounded-xl px-5 text-sm font-bold whitespace-nowrap"
            >
              {t.installBtn}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="mp-btn-accent min-h-[44px] rounded-xl px-4 text-sm font-bold whitespace-nowrap"
            >
              {t.installBtn} (iOS)
            </button>
          )}
        </section>
      )}

      {/* Local Data Safety Card (Screen 8) */}
      <section className="mp-card rounded-2xl p-5">
        <div className="flex items-start gap-3">
          <HardDrive className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--mp-accent)' }} />
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold" style={{ color: 'var(--mp-text)' }}>
              {t.storageTitle}
            </h3>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--mp-muted)' }}>
              {t.storageDesc}
            </p>
            <p
              className="mt-2 font-mono text-xs tabular-nums"
              style={{ color: 'var(--mp-text-soft)' }}
            >
              {entries.length} {t.entriesCount} stored locally
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: 'var(--mp-card-raised)',
              borderColor: 'var(--mp-border-strong)',
              color: 'var(--mp-text)',
            }}
          >
            <Download className="h-4 w-4" style={{ color: 'var(--mp-accent)' }} />
            <span>{t.exportJson}</span>
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-950/35 px-4 text-xs font-bold text-red-200 hover:bg-red-950/55 sm:flex-none whitespace-nowrap"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t.clearAllData}</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/45 px-3 py-2">
              <span className="text-xs font-medium text-red-200">{t.clearConfirmTitle}</span>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[34px] rounded-lg border border-red-400/30 px-3 text-xs font-medium text-red-100"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmClear(false);
                }}
                className="min-h-[34px] rounded-lg bg-red-600 px-3 text-xs font-bold text-white"
              >
                {t.confirmClear}
              </button>
            </div>
          )}
        </div>
      </section>

      <footer className="pb-2 text-center text-xs" style={{ color: 'var(--mp-muted)' }}>
        MP Milk · {t.developerBy} · {t.offlineNote}
      </footer>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="mp-card w-full max-w-sm rounded-2xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold" style={{ color: 'var(--mp-text)' }}>
                Install on iPhone / iPad
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg"
                style={{ color: 'var(--mp-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--mp-text-soft)' }}>
              1. Tap the <strong>Share</strong> button in Safari toolbar.<br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mp-btn-accent mt-4 min-h-[44px] w-full rounded-xl text-sm font-bold"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
