import {
  Bot,
  Camera,
  Download,
  Link2,
  Palette,
  RefreshCw,
  User,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { testLocalLlmEndpoint } from '../lib/assistant';
import { formatINR, round1, round2, safeNumber } from '../lib/formatters';
import { getCopy } from '../lib/i18n';
import type { AppSettings, MilkEntry, ThemeId } from '../types';

interface AccountViewProps {
  entries: MilkEntry[];
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => void;
  onOpenAi: () => void;
  onOpenRateModal: () => void;
  onOpenClearData: () => void;
  onExportBackup: () => void;
  onSpeakGreeting: () => void;
}

export function AccountView({
  entries,
  settings,
  onSaveSettings,
  onOpenAi,
  onOpenRateModal,
  onOpenClearData,
  onExportBackup,
  onSpeakGreeting,
}: AccountViewProps) {
  const hi = settings.lang === 'hi';
  const t = getCopy(settings.lang);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const downloadTimerRef = useRef<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [farmer, setFarmer] = useState(settings.farmer);
  const [dairyName, setDairyName] = useState(settings.dairyName);
  const [modelStatus, setModelStatus] = useState(settings.offlineModelStatus);
  const [modelProgress, setModelProgress] = useState(settings.offlineModelProgress);
  const [llmEndpoint, setLlmEndpoint] = useState(settings.localLlmEndpoint);
  const [llmModel, setLlmModel] = useState(settings.localLlmModel);
  const [testingLlm, setTestingLlm] = useState(false);
  const [llmTestResult, setLlmTestResult] = useState<{ ok: boolean; detail: string } | null>(null);

  useEffect(() => {
    setModelStatus(settings.offlineModelStatus);
    setModelProgress(settings.offlineModelProgress);
    setLlmEndpoint(settings.localLlmEndpoint);
    setLlmModel(settings.localLlmModel);
  }, [settings]);

  useEffect(() => {
    return () => {
      if (downloadTimerRef.current) window.clearInterval(downloadTimerRef.current);
    };
  }, []);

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
      onSaveSettings({ ...settings, offlineModelStatus: 'not_downloaded', offlineModelProgress: 0 });
      return;
    }
    setModelStatus('downloading');
    setModelProgress(8);
    downloadTimerRef.current = window.setInterval(() => {
      setModelProgress((prev) => {
        const next = Math.min(100, prev + 15);
        if (next >= 100) {
          if (downloadTimerRef.current) window.clearInterval(downloadTimerRef.current);
          setModelStatus('ready');
          onSaveSettings({ ...settings, offlineModelStatus: 'ready', offlineModelProgress: 100 });
        }
        return next;
      });
    }, 240);
  };

  const handleTestEndpoint = async () => {
    setTestingLlm(true);
    setLlmTestResult(null);
    const res = await testLocalLlmEndpoint(llmEndpoint);
    setLlmTestResult(res);
    setTestingLlm(false);
  };

  const active = entries.filter((e) => !e.isHoliday && e.liter > 0);
  const totalLiter = round1(active.reduce((s, e) => s + safeNumber(e.liter), 0));
  const totalAmount = round2(active.reduce((s, e) => s + safeNumber(e.total), 0));

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSaveSettings({ ...settings, farmerPhoto: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...settings,
      farmer: farmer.trim() || 'Madan Patel',
      dairyName: dairyName.trim() || 'MP Dairy (Local)',
    });
    setEditing(false);
  };

  const rateModeLabel =
    settings.rateMode === 'fixed'
      ? hi ? 'फिक्स प्रति लीटर' : 'Fixed / Liter'
      : settings.rateMode === 'fat_snf'
      ? hi ? 'डेयरी ऑटो (Fat + SNF)' : 'Auto (Fat + SNF)'
      : hi ? 'डेयरी ऑटो (Fat Formula)' : 'Auto (Fat Formula)';

  const themes: Array<{ id: ThemeId; label: string; color: string }> = [
    { id: 'emerald', label: hi ? 'एमरल्ड गोल्ड' : 'Emerald Gold', color: '#10b981' },
    { id: 'sapphire', label: hi ? 'सफायर गोल्ड' : 'Sapphire Gold', color: '#38bdf8' },
    { id: 'obsidian', label: hi ? 'कार्बन ब्रॉन्ज' : 'Carbon Bronze', color: '#e0ad68' },
  ];

  return (
    <div className="mx-auto max-w-md space-y-4">
      <section className="mp-card-gold rounded-3xl p-5 text-center">
        {/* Profile Avatar */}
        <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
          {settings.farmerPhoto ? (
            <img
              src={settings.farmerPhoto}
              alt={settings.farmer}
              className="h-24 w-24 rounded-full border-2 object-cover"
              style={{ borderColor: 'var(--mp-gold)' }}
            />
          ) : (
            <div
              className="flex h-24 w-24 items-center justify-center rounded-full border-2"
              style={{
                backgroundColor: 'var(--mp-gold-soft)',
                borderColor: 'var(--mp-gold)',
                color: 'var(--mp-gold)',
              }}
            >
              <User className="h-12 w-12" />
            </div>
          )}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Upload Photo"
            className="mp-btn-gold absolute right-0 bottom-0 flex h-8 w-8 items-center justify-center rounded-full shadow-md"
          >
            <Camera className="h-4 w-4" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoUpload}
            className="hidden"
          />
        </div>

        <h2 className="mt-3 text-xl font-bold" style={{ color: 'var(--mp-text)' }}>
          {settings.farmer}
        </h2>
        <p className="text-xs font-medium" style={{ color: 'var(--mp-gold)' }}>
          {hi ? 'डेयरी:' : 'Dairy:'} {settings.dairyName}
        </p>

        {/* 3 Summary Stats */}
        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-b py-3" style={{ borderColor: 'var(--mp-border)' }}>
          <div>
            <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>{hi ? 'कुल प्रविष्टि' : 'Entries'}</div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
              {entries.length}
            </div>
          </div>
          <div>
            <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>{hi ? 'कुल लीटर' : 'Total Liter'}</div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums" style={{ color: 'var(--mp-accent)' }}>
              {totalLiter.toFixed(1)} L
            </div>
          </div>
          <div>
            <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>{hi ? 'कुल हिसाब' : 'Total Amt'}</div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums" style={{ color: 'var(--mp-gold)' }}>
              {formatINR(totalAmount)}
            </div>
          </div>
        </div>

        {/* Info Rows */}
        <div
          className="mt-4 space-y-2 rounded-2xl border p-3.5 text-left text-xs"
          style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
        >
          <div className="flex justify-between gap-2">
            <span style={{ color: 'var(--mp-muted)' }}>{hi ? 'ऐप पहचान (स्थायी):' : 'App Name:'}</span>
            <span className="font-bold" style={{ color: 'var(--mp-text)' }}>MP Milk</span>
          </div>
          <div className="flex justify-between gap-2">
            <span style={{ color: 'var(--mp-muted)' }}>{hi ? 'लोकल स्टोरेज स्थिति:' : 'Local Storage:'}</span>
            <span className="font-bold" style={{ color: 'var(--mp-accent)' }}>
              {hi ? 'स्थायी सुरक्षित (Auto-Saved)' : 'Auto-Saved Offline'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span style={{ color: 'var(--mp-muted)' }}>{hi ? 'डेयरी भाव मोड:' : 'Rate Mode:'}</span>
            <button
              type="button"
              onClick={onOpenRateModal}
              className="font-bold hover:underline"
              style={{ color: 'var(--mp-gold)' }}
            >
              {rateModeLabel}
            </button>
          </div>
        </div>

        {/* Edit Profile Inline Form */}
        {editing ? (
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-2.5 text-left">
            <input
              type="text"
              value={farmer}
              onChange={(e) => setFarmer(e.target.value)}
              placeholder={hi ? 'किसान का नाम' : 'Farmer Name'}
              className="mp-input min-h-[42px] w-full rounded-xl px-3 text-sm"
            />
            <input
              type="text"
              value={dairyName}
              onChange={(e) => setDairyName(e.target.value)}
              placeholder={hi ? 'डेयरी का नाम' : 'Dairy Name'}
              className="mp-input min-h-[42px] w-full rounded-xl px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[42px] rounded-xl border text-xs font-bold"
                style={{ borderColor: 'var(--mp-border-strong)', color: 'var(--mp-text)' }}
              >
                {hi ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="mp-btn-gold min-h-[42px] rounded-xl text-xs font-bold"
              >
                {hi ? 'सेव करें' : 'Save'}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border text-xs font-bold"
              style={{ backgroundColor: 'var(--mp-card-raised)', borderColor: 'var(--mp-border-strong)', color: 'var(--mp-text)' }}
            >
              <Camera className="h-4 w-4" style={{ color: 'var(--mp-gold)' }} />
              <span>{hi ? 'अपनी फोटो और नाम बदलें' : 'Change Photo & Name'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenAi}
              className="mp-btn-accent flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl text-xs font-bold"
            >
              <Bot className="h-4 w-4" />
              <span>{hi ? 'स्मार्ट Offline AI खोलें' : 'Open Offline Smart AI'}</span>
            </button>

            <button
              type="button"
              onClick={onExportBackup}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border text-xs font-semibold"
              style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)', color: 'var(--mp-text-soft)' }}
            >
              <Download className="h-4 w-4" style={{ color: 'var(--mp-accent)' }} />
              <span>{hi ? 'बैकअप डाउनलोड (JSON)' : 'Download Backup (JSON)'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenClearData}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-950/30 text-xs font-bold text-red-200 hover:bg-red-950/50"
            >
              <RefreshCw className="h-4 w-4" />
              <span>{hi ? 'सारा लोकल डेटा हटाएं' : 'Reset / Clear All Data'}</span>
            </button>
          </div>
        )}
      </section>

      {/* Theme Selector */}
      <section className="mp-card rounded-2xl p-4">
        <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--mp-gold)' }}>
          <Palette className="h-4 w-4" />
          <span>{hi ? 'प्रीमियम थीम विकल्प' : 'Theme Options'}</span>
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {themes.map((th) => {
            const active = settings.theme === th.id;
            return (
              <button
                key={th.id}
                type="button"
                onClick={() => onSaveSettings({ ...settings, theme: th.id })}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2 text-[11px] font-bold"
                style={{
                  backgroundColor: active ? 'var(--mp-gold-soft)' : 'var(--mp-input)',
                  borderColor: active ? 'var(--mp-gold)' : 'var(--mp-border)',
                  color: active ? 'var(--mp-gold)' : 'var(--mp-muted)',
                }}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: th.color }} />
                <span className="truncate">{th.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Welcome Voice Greeting */}
      <section className="mp-card rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold" style={{ color: 'var(--mp-text)' }}>
              {t.voiceTitle}
            </div>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--mp-muted)' }}>
              {t.voiceDesc}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.voiceGreetingEnabled}
            onClick={() =>
              onSaveSettings({ ...settings, voiceGreetingEnabled: !settings.voiceGreetingEnabled })
            }
            className="relative h-7 w-12 shrink-0 rounded-full border transition-colors"
            style={{
              backgroundColor: settings.voiceGreetingEnabled ? 'var(--mp-accent)' : 'var(--mp-input)',
              borderColor: settings.voiceGreetingEnabled ? 'var(--mp-accent)' : 'var(--mp-border-strong)',
            }}
          >
            <span
              className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                settings.voiceGreetingEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
        <button
          type="button"
          onClick={onSpeakGreeting}
          className="mt-3 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold"
          style={{
            backgroundColor: 'var(--mp-input)',
            borderColor: 'var(--mp-border)',
            color: 'var(--mp-accent)',
          }}
        >
          <Volume2 className="h-3.5 w-3.5" />
          <span>{t.testVoice}</span>
        </button>
      </section>

      {/* Optional Offline AI Model (~1.2 GB) & Local LLM Endpoint */}
      <section className="mp-card rounded-2xl p-4 space-y-3">
        <div>
          <div className="text-xs font-bold" style={{ color: 'var(--mp-gold)' }}>
            {t.optionalAiTitle}
          </div>
          <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--mp-muted)' }}>
            {t.optionalAiDesc}
          </p>
          <div className="mt-2 font-mono text-[11px]" style={{ color: 'var(--mp-text-soft)' }}>
            {modelStatus === 'ready'
              ? t.statusReady
              : modelStatus === 'downloading'
              ? `${t.statusDownloading} ${modelProgress}%`
              : t.statusLightweight}
          </div>
          {modelStatus === 'downloading' && (
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--mp-input)' }}>
              <div style={{ width: `${modelProgress}%`, backgroundColor: 'var(--mp-accent)' }} className="h-full transition-all" />
            </div>
          )}
          <button
            type="button"
            onClick={handleToggleOfflineModel}
            className={`mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold ${
              modelStatus === 'ready'
                ? 'border border-red-500/35 bg-red-950/30 text-red-200'
                : 'mp-btn-accent'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              {modelStatus === 'downloading'
                ? t.cancel
                : modelStatus === 'ready'
                ? t.removeModel
                : t.downloadModel}
            </span>
          </button>
        </div>

        <div className="border-t pt-3" style={{ borderColor: 'var(--mp-border)' }}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--mp-text)' }}>
              <Link2 className="h-3.5 w-3.5" style={{ color: 'var(--mp-accent)' }} />
              <span>{t.localLlmTitle}</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.localLlmEnabled}
              onClick={() =>
                onSaveSettings({
                  ...settings,
                  localLlmEnabled: !settings.localLlmEnabled,
                  localLlmEndpoint: llmEndpoint.trim() || 'http://127.0.0.1:8080/v1/chat/completions',
                  localLlmModel: llmModel.trim() || 'local-model',
                })
              }
              className="relative h-7 w-12 shrink-0 rounded-full border transition-colors"
              style={{
                backgroundColor: settings.localLlmEnabled ? 'var(--mp-accent)' : 'var(--mp-input)',
                borderColor: settings.localLlmEnabled ? 'var(--mp-accent)' : 'var(--mp-border-strong)',
              }}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                  settings.localLlmEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
          <input
            type="url"
            value={llmEndpoint}
            onChange={(e) => setLlmEndpoint(e.target.value)}
            onBlur={() =>
              onSaveSettings({
                ...settings,
                localLlmEndpoint: llmEndpoint.trim() || 'http://127.0.0.1:8080/v1/chat/completions',
              })
            }
            placeholder="http://127.0.0.1:8080/v1/chat/completions"
            className="mp-input mt-2 min-h-[38px] w-full rounded-xl px-3 font-mono text-[11px]"
          />
          <div className="mt-2 flex gap-2">
            <input
              type="text"
              value={llmModel}
              onChange={(e) => setLlmModel(e.target.value)}
              onBlur={() =>
                onSaveSettings({
                  ...settings,
                  localLlmModel: llmModel.trim() || 'local-model',
                })
              }
              placeholder={t.modelName}
              className="mp-input min-h-[38px] flex-1 rounded-xl px-3 font-mono text-[11px]"
            />
            <button
              type="button"
              onClick={handleTestEndpoint}
              disabled={testingLlm}
              className="min-h-[38px] shrink-0 rounded-xl border px-3 text-[11px] font-bold disabled:opacity-50 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--mp-input)',
                borderColor: 'var(--mp-border-strong)',
                color: 'var(--mp-text)',
              }}
            >
              {testingLlm ? '...' : t.testEndpoint}
            </button>
          </div>
          {llmTestResult && (
            <p
              className="mt-1.5 text-[11px]"
              style={{ color: llmTestResult.ok ? 'var(--mp-accent)' : 'var(--mp-gold)' }}
            >
              {llmTestResult.detail}
            </p>
          )}
        </div>
      </section>

      <p className="pb-2 text-center text-[11px]" style={{ color: 'var(--mp-muted)' }}>
        MP Milk · Developer: MP Choudhary · 100% Local Offline
      </p>
    </div>
  );
}
