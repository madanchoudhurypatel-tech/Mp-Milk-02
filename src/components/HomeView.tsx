import {
  Check,
  Copy,
  FileText,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  User,
  Volume2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildEntryWhatsAppSlip,
  formatAnimalLabel,
  formatINR,
  formatSnf,
  getCurrentMonthISO,
  getTodayISO,
  getWhatsAppShareUrl,
  round1,
  round2,
  safeNumber,
} from '../lib/formatters';
import { getCopy } from '../lib/i18n';
import { getSevenDayAverage } from '../lib/rateEngine';
import type { AnimalType, AppSettings, MilkEntry } from '../types';

interface HomeViewProps {
  entries: MilkEntry[];
  settings: AppSettings;
  onAddNew: () => void;
  onEditEntry: (entry: MilkEntry) => void;
  onDeleteEntry: (id: string) => void;
  onPreviewSlip: (title: string, message: string) => void;
  onSpeakGreeting: () => void;
}

export function HomeView({
  entries,
  settings,
  onAddNew,
  onEditEntry,
  onDeleteEntry,
  onPreviewSlip,
  onSpeakGreeting,
}: HomeViewProps) {
  const t = getCopy(settings.lang);
  const [filter, setFilter] = useState<'all' | AnimalType>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const todayISO = getTodayISO();
  const monthISO = getCurrentMonthISO();

  const filteredEntries = useMemo(
    () => (filter === 'all' ? entries : entries.filter((e) => e.animal === filter)),
    [entries, filter]
  );

  const counts = useMemo(
    () => ({
      all: entries.length,
      Cow: entries.filter((e) => e.animal === 'Cow').length,
      Buffalo: entries.filter((e) => e.animal === 'Buffalo').length,
    }),
    [entries]
  );

  const stats = useMemo(() => {
    const todayItems = filteredEntries.filter((e) => e.rawDate === todayISO);
    const monthItems = filteredEntries.filter((e) => e.rawDate.startsWith(monthISO));

    let avgFat7 = 0;
    if (filter === 'all') {
      const cow7 = getSevenDayAverage(entries, 'Cow', todayISO);
      const buf7 = getSevenDayAverage(entries, 'Buffalo', todayISO);
      const combinedCount = cow7.count + buf7.count;
      avgFat7 =
        combinedCount > 0
          ? round1((cow7.avgFat * cow7.count + buf7.avgFat * buf7.count) / combinedCount)
          : 0;
    } else {
      avgFat7 = getSevenDayAverage(entries, filter, todayISO).avgFat;
    }

    return {
      todayLiter: round2(todayItems.reduce((s, e) => s + safeNumber(e.liter), 0)),
      todayAmount: round2(todayItems.reduce((s, e) => s + safeNumber(e.total), 0)),
      monthLiter: round2(monthItems.reduce((s, e) => s + safeNumber(e.liter), 0)),
      monthAmount: round2(monthItems.reduce((s, e) => s + safeNumber(e.total), 0)),
      avgFat7,
      todayCount: todayItems.length,
    };
  }, [entries, filteredEntries, filter, todayISO, monthISO]);

  const activeFilterLabel =
    filter === 'all'
      ? `${t.cowFilter} · ${t.buffaloFilter}`
      : filter === 'Cow'
      ? t.cowLabel
      : t.buffaloLabel;

  const handleCopy = async (entry: MilkEntry) => {
    const msg = buildEntryWhatsAppSlip(entry, settings);
    try {
      await navigator.clipboard.writeText(msg);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = msg;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(entry.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 1800);
  };

  return (
    <div className="space-y-4">
      {/* Farmer Card — Screen 2 blueprint */}
      <section className="mp-card flex items-center justify-between gap-3 rounded-2xl p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
            style={{
              backgroundColor: 'var(--mp-accent-soft)',
              borderColor: 'var(--mp-border-strong)',
              color: 'var(--mp-accent)',
            }}
          >
            <User className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium" style={{ color: 'var(--mp-muted)' }}>
              {t.farmerLabel}
            </div>
            <h2
              className="truncate text-lg font-bold tracking-tight sm:text-xl"
              style={{ color: 'var(--mp-text)' }}
            >
              {settings.farmer}
            </h2>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {settings.voiceGreetingEnabled && (
            <button
              type="button"
              onClick={onSpeakGreeting}
              aria-label={t.testVoice}
              title={t.testVoice}
              className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border transition-colors"
              style={{
                backgroundColor: 'var(--mp-card-raised)',
                borderColor: 'var(--mp-border)',
                color: 'var(--mp-accent)',
              }}
            >
              <Volume2 className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onAddNew}
            className="mp-btn-accent hidden min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-bold transition-transform active:scale-[0.98] whitespace-nowrap sm:flex"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>{t.navAdd}</span>
          </button>
        </div>
      </section>

      {/* Prominent Animal Filter Toggle — All / Cow / Buffalo */}
      <section aria-label="Filter entries by animal">
        <div
          className="grid grid-cols-3 gap-1.5 rounded-2xl border p-1.5"
          style={{ backgroundColor: 'var(--mp-card)', borderColor: 'var(--mp-border)' }}
          role="tablist"
          aria-label="Filter by Cow or Buffalo"
        >
          {(['all', 'Cow', 'Buffalo'] as const).map((key) => {
            const active = filter === key;
            const label =
              key === 'all' ? t.allFilter : key === 'Cow' ? t.cowFilter : t.buffaloFilter;
            const count = counts[key];
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(key)}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold transition-all active:scale-[0.98] whitespace-nowrap"
                style={
                  active
                    ? {
                        backgroundColor: key === 'Buffalo' ? 'var(--mp-gold)' : 'var(--mp-accent)',
                        color: key === 'Buffalo' ? 'var(--mp-gold-ink)' : 'var(--mp-accent-ink)',
                      }
                    : { color: 'var(--mp-muted)' }
                }
              >
                <span>{label}</span>
                <span className="font-mono text-xs font-semibold tabular-nums opacity-85">
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Primary KPI Grid — dynamically reflects All / Cow / Buffalo filter */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="mp-card rounded-2xl p-4">
          <div className="text-xs font-medium" style={{ color: 'var(--mp-muted)' }}>
            {t.todayMilk}
          </div>
          <div
            className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums sm:text-3xl"
            style={{ color: 'var(--mp-accent)' }}
          >
            {stats.todayLiter.toFixed(2)} <span className="text-sm font-medium">L</span>
          </div>
          <div className="mt-1 text-xs tabular-nums" style={{ color: 'var(--mp-muted)' }}>
            {stats.todayCount} {t.entriesCount}
          </div>
        </div>

        <div className="mp-card rounded-2xl p-4">
          <div className="text-xs font-medium" style={{ color: 'var(--mp-muted)' }}>
            {t.todayIncome}
          </div>
          <div
            className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums sm:text-3xl"
            style={{ color: 'var(--mp-gold)' }}
          >
            {formatINR(stats.todayAmount)}
          </div>
          <div className="mt-1 font-mono text-xs tabular-nums" style={{ color: 'var(--mp-muted)' }}>
            {todayISO.split('-').reverse().join('-')}
          </div>
        </div>

        <div className="mp-card rounded-2xl p-4">
          <div className="text-xs font-medium" style={{ color: 'var(--mp-muted)' }}>
            {t.thisMonth}
          </div>
          <div
            className="mt-2 font-mono text-xl font-bold tracking-tight tabular-nums sm:text-2xl"
            style={{ color: 'var(--mp-text)' }}
          >
            {formatINR(stats.monthAmount)}
          </div>
          <div className="mt-1 font-mono text-xs tabular-nums" style={{ color: 'var(--mp-accent)' }}>
            {stats.monthLiter.toFixed(2)} L
          </div>
        </div>

        <div className="mp-card rounded-2xl p-4">
          <div className="text-xs font-medium" style={{ color: 'var(--mp-muted)' }}>
            {t.avgFat7d}
          </div>
          <div
            className="mt-2 font-mono text-xl font-bold tracking-tight tabular-nums sm:text-2xl"
            style={{ color: 'var(--mp-text)' }}
          >
            {stats.avgFat7.toFixed(1)} <span className="text-sm font-medium">%</span>
          </div>
          <div className="mt-1 truncate text-xs" style={{ color: 'var(--mp-muted)' }}>
            {activeFilterLabel}
          </div>
        </div>
      </section>

      {/* Recent Entries Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
          <div>
            <h3 className="text-base font-bold" style={{ color: 'var(--mp-text)' }}>
              {t.recentEntries}
            </h3>
            <p className="text-xs tabular-nums" style={{ color: 'var(--mp-muted)' }}>
              {activeFilterLabel} · {filteredEntries.length} {t.entriesCount} · {t.developerBy}
            </p>
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="mp-card flex flex-col items-center justify-center rounded-2xl py-12 px-5 text-center">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl"
              style={{ backgroundColor: 'var(--mp-accent-soft)', color: 'var(--mp-accent)' }}
            >
              <Plus className="h-6 w-6" />
            </div>
            <h4 className="mt-4 text-base font-semibold" style={{ color: 'var(--mp-text)' }}>
              {t.noEntriesTitle}
            </h4>
            <p className="mt-1 max-w-xs text-sm" style={{ color: 'var(--mp-muted)' }}>
              {t.noEntriesDesc}
            </p>
            <button
              type="button"
              onClick={onAddNew}
              className="mp-btn-accent mt-5 flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>{t.addFirstEntry}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {filteredEntries.map((entry) => {
              const slipMsg = buildEntryWhatsAppSlip(entry, settings);
              const isDeleting = confirmDeleteId === entry.id;
              return (
                <article key={entry.id} className="mp-card rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold">
                        <span className="font-mono tabular-nums" style={{ color: 'var(--mp-text)' }}>
                          {entry.date}
                        </span>
                        <span style={{ color: 'var(--mp-muted)' }}>·</span>
                        <span style={{ color: 'var(--mp-text-soft)' }}>
                          {entry.shift === 'Morning' ? t.morning.split(' ')[0] : t.evening.split(' ')[0]}
                        </span>
                        <span style={{ color: 'var(--mp-muted)' }}>·</span>
                        <span style={{ color: 'var(--mp-accent)' }}>
                          {formatAnimalLabel(entry.animal, settings.lang)}
                        </span>
                      </div>
                      <div
                        className="mt-1 font-mono text-xs tabular-nums"
                        style={{ color: 'var(--mp-muted)' }}
                      >
                        {entry.liter.toFixed(2)} L · Fat {entry.fat.toFixed(1)}% · SNF{' '}
                        {formatSnf(entry.snf)} · ₹{entry.rate.toFixed(2)}/L
                      </div>
                      <div
                        className="mt-2 font-mono text-lg font-bold tabular-nums"
                        style={{ color: 'var(--mp-gold)' }}
                      >
                        {formatINR(entry.total)}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditEntry(entry)}
                        aria-label={t.edit}
                        className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl transition-colors"
                        style={{ color: 'var(--mp-muted)' }}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(entry.id)}
                        aria-label={t.delete}
                        className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-red-300/80 transition-colors hover:bg-red-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isDeleting ? (
                    <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-red-500/35 bg-red-950/35 px-3 py-2">
                      <span className="text-xs font-medium text-red-200">{t.confirmDelete}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[34px] rounded-lg border border-red-400/30 px-3 text-xs font-medium text-red-100"
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteEntry(entry.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[34px] rounded-lg bg-red-600 px-3 text-xs font-semibold text-white"
                        >
                          {t.delete}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex items-center gap-2">
                      <a
                        href={getWhatsAppShareUrl(slipMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#25d366]/40 bg-[#25d366]/18 px-3 text-xs font-bold text-[#4ade80] transition-colors hover:bg-[#25d366]/28 whitespace-nowrap"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>{t.shareWhatsApp} {t.previewSlip}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => onPreviewSlip(t.slipPreviewTitle, slipMsg)}
                        aria-label={t.previewSlip}
                        className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl border px-3 text-xs font-medium whitespace-nowrap"
                        style={{
                          backgroundColor: 'var(--mp-card-raised)',
                          borderColor: 'var(--mp-border)',
                          color: 'var(--mp-text-soft)',
                        }}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>{t.previewSlip}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(entry)}
                        aria-label={t.copySlip}
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border"
                        style={{
                          backgroundColor: 'var(--mp-card-raised)',
                          borderColor: 'var(--mp-border)',
                          color: copiedId === entry.id ? 'var(--mp-accent)' : 'var(--mp-muted)',
                        }}
                      >
                        {copiedId === entry.id ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
