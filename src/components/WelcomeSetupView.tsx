import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { getCopy } from '../lib/i18n';
import type { AppSettings, Language } from '../types';

interface WelcomeSetupViewProps {
  settings: AppSettings;
  onToggleLang: () => void;
  onComplete: (farmerName: string) => void;
}

export function BrandEmblem() {
  return (
    <div className="relative flex h-32 w-32 items-center justify-center">
      <div
        className="absolute inset-2 rounded-full blur-2xl opacity-35"
        style={{ background: 'var(--mp-accent)' }}
        aria-hidden="true"
      />
      <svg viewBox="0 0 120 120" className="relative h-28 w-28" aria-hidden="true">
        {/* Milk Can (Emerald outline) */}
        <path
          d="M28 38 C28 35 30 33 33 33 L49 33 C52 33 54 35 54 38 L54 44 L59 51 L59 88 C59 91 56.5 93 53.5 93 L28.5 93 C25.5 93 23 91 23 88 L23 51 L28 44 Z"
          fill="none"
          stroke="var(--mp-accent)"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <rect x="29" y="25" width="24" height="8" rx="3" fill="none" stroke="var(--mp-accent)" strokeWidth="3" />
        <line x1="23" y1="53" x2="59" y2="53" stroke="var(--mp-accent)" strokeWidth="2.4" opacity="0.65" />
        <path
          d="M32 62 C32 62 36 59 41 62 C46 65 50 62 50 62 L50 84 L32 84 Z"
          fill="var(--mp-accent)"
          opacity="0.22"
        />
        {/* Golden Cow Silhouette */}
        <path
          d="M55 68 C58 63 66 61 78 61 C88 61 93 64 96 67 L99 63 L103 65 L100 71 C101 74 99 77 95 77 L93 77 L92 92 L86 92 L86 80 L71 80 L70 92 L64 92 L64 79 C59 78 55 75 55 68 Z"
          fill="none"
          stroke="var(--mp-gold)"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle cx="93.5" cy="69" r="1.6" fill="var(--mp-gold)" />
      </svg>
    </div>
  );
}

export function WelcomeSetupView({
  settings,
  onToggleLang,
  onComplete,
}: WelcomeSetupViewProps) {
  const t = getCopy(settings.lang);
  const [name, setName] = useState(settings.farmer || 'Madan Patel');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onComplete(name.trim() || 'Madan Patel');
  };

  const langLabel = (settings.lang as Language) === 'hi' ? 'EN' : 'हिंदी / EN';

  return (
    <div
      className="flex min-h-dvh flex-col justify-between px-5 py-6 sm:px-8"
      style={{ background: 'var(--mp-bg-grad)' }}
    >
      {/* Top Bar */}
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl border"
            style={{ backgroundColor: 'var(--mp-card)', borderColor: 'var(--mp-border)' }}
          >
            <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true">
              <path
                d="M16 5C16 5 8 14 8 19.5C8 23.9 11.6 27.5 16 27.5C20.4 27.5 24 23.9 24 19.5C24 14 16 5 16 5Z"
                fill="var(--mp-accent)"
              />
              <circle cx="13.5" cy="19" r="1.6" fill="#fff" opacity="0.85" />
            </svg>
          </div>
          <div>
            <div className="text-base font-bold leading-tight" style={{ color: 'var(--mp-text)' }}>
              {t.appName}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--mp-muted)' }}>
              {t.setupSubtitle}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleLang}
          className="min-h-[36px] rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap"
          style={{
            backgroundColor: 'var(--mp-card)',
            borderColor: 'var(--mp-border-strong)',
            color: 'var(--mp-gold)',
          }}
        >
          {langLabel}
        </button>
      </div>

      {/* Main Setup Card */}
      <form
        onSubmit={handleSubmit}
        className="mx-auto my-8 flex w-full max-w-md flex-col items-center"
      >
        <BrandEmblem />

        <div className="mt-6 w-full space-y-4">
          <div>
            <label
              htmlFor="setupFarmerName"
              className="block text-xs font-semibold"
              style={{ color: 'var(--mp-text-soft)' }}
            >
              {t.farmerLabel}
            </label>
            <input
              id="setupFarmerName"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Madan Patel"
              className="mp-input mt-1.5 min-h-[48px] w-full rounded-xl px-4 text-sm font-medium"
            />
          </div>

          <div className="mp-card rounded-2xl p-4">
            <div className="text-xs font-semibold" style={{ color: 'var(--mp-gold)' }}>
              {t.setupFormulaTitle}
            </div>
            <div className="mt-2.5 space-y-1.5 font-mono text-xs tabular-nums" style={{ color: 'var(--mp-text-soft)' }}>
              <div>
                {t.cowLabel}: ₹{settings.cowBase.toFixed(2)} + (Fat × {settings.cowMult.toFixed(2)})
              </div>
              <div>
                {t.buffaloLabel}: ₹{settings.buffaloSlabs[1].base.toFixed(2)} + (3-Slab Fat Rate)
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="mp-btn-accent flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl px-5 text-base font-bold transition-transform active:scale-[0.98]"
          >
            <span>{t.setupStartBtn}</span>
            <ArrowRight className="h-5 w-5" />
          </button>

          <p className="text-center text-xs" style={{ color: 'var(--mp-muted)' }}>
            {t.setupOfflineNote} · {t.developerBy}
          </p>
        </div>
      </form>

      <div className="h-2" />
    </div>
  );
}
