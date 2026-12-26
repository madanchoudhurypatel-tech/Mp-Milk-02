import { Bot, Camera, Flame, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatINR,
  getTodayISO,
  round1,
  round2,
  safeNumber,
} from '../lib/formatters';
import { getDailyStreak, getTenDayDelta } from '../lib/rateEngine';
import type { AnimalType, AppSettings, MilkEntry } from '../types';

interface HomeViewProps {
  entries: MilkEntry[];
  settings: AppSettings;
  onAddNew: () => void;
  onOpenHisab: () => void;
  onOpenAi: () => void;
  onOpenScan: () => void;
}

function computeStats(items: MilkEntry[]) {
  const active = items.filter((e) => !e.isHoliday && e.liter > 0);
  const liter = round1(active.reduce((s, e) => s + safeNumber(e.liter), 0));
  const amount = round2(active.reduce((s, e) => s + safeNumber(e.total), 0));
  const avgFat = active.length
    ? round1(active.reduce((s, e) => s + safeNumber(e.fat), 0) / active.length)
    : 0;
  const snfItems = active.filter((e) => e.snf !== 'N/A' && Number.isFinite(e.snf));
  const avgSnf = snfItems.length
    ? round1(snfItems.reduce((s, e) => s + safeNumber(e.snf), 0) / snfItems.length)
    : 0;
  const avgRate = liter > 0 ? round2(amount / liter) : 0;
  const cowLiter = round1(
    active.filter((e) => e.animal === 'Cow').reduce((s, e) => s + safeNumber(e.liter), 0)
  );
  const bufLiter = round1(
    active.filter((e) => e.animal === 'Buffalo').reduce((s, e) => s + safeNumber(e.liter), 0)
  );
  return { count: items.length, liter, amount, avgFat, avgSnf, avgRate, cowLiter, bufLiter };
}

export function HomeView({
  entries,
  settings,
  onAddNew,
  onOpenHisab,
  onOpenAi,
  onOpenScan,
}: HomeViewProps) {
  const hi = settings.lang === 'hi';
  const [filter, setFilter] = useState<'all' | AnimalType>('all');
  const todayISO = getTodayISO();

  const counts = useMemo(
    () => ({
      all: entries.length,
      Cow: entries.filter((e) => e.animal === 'Cow').length,
      Buffalo: entries.filter((e) => e.animal === 'Buffalo').length,
    }),
    [entries]
  );

  const filtered = useMemo(
    () => (filter === 'all' ? entries : entries.filter((e) => e.animal === filter)),
    [entries, filter]
  );

  const todayStats = useMemo(
    () => computeStats(filtered.filter((e) => e.rawDate === todayISO)),
    [filtered, todayISO]
  );

  const totalStats = useMemo(() => computeStats(filtered), [filtered]);
  const streak = useMemo(() => getDailyStreak(filtered, todayISO), [filtered, todayISO]);
  const delta10 = useMemo(() => getTenDayDelta(filtered, todayISO), [filtered, todayISO]);

  const filterBadge =
    filter === 'all'
      ? hi ? 'गाय + भैंस' : 'Cow + Buffalo'
      : filter === 'Cow'
      ? hi ? 'गाय (Cow)' : 'Cow'
      : hi ? 'भैंस (Buffalo)' : 'Buffalo';

  return (
    <div className="space-y-4">
      {/* Animal Filter Toggle — All / Cow / Buffalo */}
      <div
        className="grid grid-cols-3 gap-1.5 rounded-2xl border p-1.5"
        style={{ backgroundColor: 'var(--mp-card)', borderColor: 'var(--mp-border)' }}
        role="tablist"
        aria-label="Filter by Cow or Buffalo"
      >
        {(['all', 'Cow', 'Buffalo'] as const).map((key) => {
          const active = filter === key;
          const label =
            key === 'all'
              ? hi ? 'सभी' : 'All'
              : key === 'Cow'
              ? hi ? 'गाय' : 'Cow'
              : hi ? 'भैंस' : 'Buffalo';
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(key)}
              className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
              style={
                active
                  ? {
                      background: key === 'Buffalo' ? 'var(--mp-gold-grad)' : 'var(--mp-accent)',
                      color: key === 'Buffalo' ? 'var(--mp-gold-ink)' : 'var(--mp-accent-ink)',
                    }
                  : { color: 'var(--mp-muted)' }
              }
            >
              <span>{label}</span>
              <span className="font-mono tabular-nums opacity-85">({counts[key]})</span>
            </button>
          );
        })}
      </div>

      {/* 2 Side-by-Side Hero Cards: Today Milk & Total Milk (Frame 00:01) */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Today Milk Card */}
        <button
          type="button"
          onClick={onOpenHisab}
          className="mp-card flex flex-col rounded-2xl p-4 text-left transition-transform active:scale-[0.99]"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-sm font-bold" style={{ color: 'var(--mp-text)' }}>
              {hi ? 'Today Milk' : 'Today Milk'}
            </span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap"
              style={{ backgroundColor: 'var(--mp-gold-soft)', color: 'var(--mp-gold)' }}
            >
              {filterBadge}
            </span>
          </div>

          <div className="mt-2.5 text-[11px]" style={{ color: 'var(--mp-muted)' }}>
            {hi ? 'आज का दूध (लीटर)' : "Today's Milk (Liter)"}
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
            {todayStats.liter.toFixed(1)} L
          </div>

          <div
            className="mt-3 grid w-full grid-cols-2 gap-2 rounded-xl border px-3 py-2"
            style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
          >
            <div>
              <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>Fat %</div>
              <div className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
                {todayStats.avgFat.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>SNF %</div>
              <div className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
                {todayStats.avgSnf > 0 ? `${todayStats.avgSnf.toFixed(1)}%` : 'N/A'}
              </div>
            </div>
          </div>

          <div className="mt-3 w-full space-y-1 font-mono text-xs tabular-nums">
            <div className="flex justify-between">
              <span style={{ color: 'var(--mp-muted)' }}>{hi ? 'गाय:' : 'Cow:'}</span>
              <span className="font-bold" style={{ color: 'var(--mp-text)' }}>{todayStats.cowLiter.toFixed(1)} L</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--mp-muted)' }}>{hi ? 'भैंस:' : 'Buffalo:'}</span>
              <span className="font-bold" style={{ color: 'var(--mp-text)' }}>{todayStats.bufLiter.toFixed(1)} L</span>
            </div>
          </div>

          <div
            className="mt-3 w-full border-t pt-2.5"
            style={{ borderColor: 'var(--mp-border)' }}
          >
            <div className="text-[11px]" style={{ color: 'var(--mp-muted)' }}>
              {hi ? 'आज की कुल रकम' : "Today's Amount"}
            </div>
            <div className="font-mono text-lg font-bold tabular-nums" style={{ color: 'var(--mp-gold)' }}>
              {formatINR(todayStats.amount)}
            </div>
          </div>
        </button>

        {/* Total Milk Card */}
        <button
          type="button"
          onClick={onOpenHisab}
          className="mp-card flex flex-col rounded-2xl p-4 text-left transition-transform active:scale-[0.99]"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-sm font-bold" style={{ color: 'var(--mp-text)' }}>
              {hi ? 'Total Milk' : 'Total Milk'}
            </span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap tabular-nums"
              style={{ backgroundColor: 'var(--mp-gold-soft)', color: 'var(--mp-gold)' }}
            >
              {totalStats.count} {hi ? 'प्रविष्टि' : 'entries'}
            </span>
          </div>

          <div className="mt-2.5 text-[11px]" style={{ color: 'var(--mp-muted)' }}>
            {hi ? 'कुल दूध (लीटर)' : 'Total Milk (Liter)'}
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
            {totalStats.liter.toFixed(1)} L
          </div>

          <div
            className="mt-3 grid w-full grid-cols-3 gap-1.5 rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
          >
            <div>
              <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>Fat %</div>
              <div className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
                {totalStats.avgFat.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>SNF %</div>
              <div className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
                {totalStats.avgSnf > 0 ? `${totalStats.avgSnf.toFixed(1)}%` : 'N/A'}
              </div>
            </div>
            <div>
              <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>Rate</div>
              <div className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
                ₹{totalStats.avgRate.toFixed(1)}
              </div>
            </div>
          </div>

          <div className="mt-3 w-full space-y-1 font-mono text-xs tabular-nums">
            <div className="flex justify-between">
              <span style={{ color: 'var(--mp-muted)' }}>{hi ? 'गाय:' : 'Cow:'}</span>
              <span className="font-bold" style={{ color: 'var(--mp-text)' }}>{totalStats.cowLiter.toFixed(1)} L</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--mp-muted)' }}>{hi ? 'भैंस:' : 'Buffalo:'}</span>
              <span className="font-bold" style={{ color: 'var(--mp-text)' }}>{totalStats.bufLiter.toFixed(1)} L</span>
            </div>
          </div>

          <div
            className="mt-3 w-full border-t pt-2.5"
            style={{ borderColor: 'var(--mp-border)' }}
          >
            <div className="text-[11px]" style={{ color: 'var(--mp-muted)' }}>
              {hi ? 'कुल कमाई (Total Amt)' : 'Total Earnings'}
            </div>
            <div className="font-mono text-lg font-bold tabular-nums" style={{ color: 'var(--mp-gold)' }}>
              {formatINR(totalStats.amount)}
            </div>
          </div>
        </button>
      </section>

      {/* Daily Streak & Last 10 Days Comparison Cards (Frame 00:01) */}
      <section className="grid grid-cols-2 gap-3">
        <div className="mp-card flex items-center gap-3 rounded-2xl p-3.5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--mp-gold-soft)', color: 'var(--mp-gold)' }}
          >
            <Flame className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11px] font-semibold" style={{ color: 'var(--mp-gold)' }}>
              {hi ? 'डेली स्ट्रीक (लगातार)' : 'Daily Streak'}
            </div>
            <div className="font-mono text-base font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
              {streak} {hi ? 'दिन' : 'days'}
            </div>
          </div>
        </div>

        <div className="mp-card flex items-center gap-3 rounded-2xl p-3.5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: delta10 >= 0 ? 'var(--mp-accent-soft)' : 'rgba(239,68,68,0.16)',
              color: delta10 >= 0 ? 'var(--mp-accent)' : '#f87171',
            }}
          >
            {delta10 >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11px] font-semibold" style={{ color: 'var(--mp-accent)' }}>
              {hi ? 'पिछले 10 दिन तुलना' : '10-Day Trend'}
            </div>
            <div
              className="font-mono text-base font-bold tabular-nums"
              style={{ color: delta10 >= 0 ? 'var(--mp-accent)' : '#f87171' }}
            >
              {delta10 >= 0 ? '+' : ''}
              {delta10.toFixed(1)} L
            </div>
          </div>
        </div>
      </section>

      {/* Big Primary Gold CTA Button: + Add + (दूध की एंट्री जोड़ें) */}
      <button
        type="button"
        onClick={onAddNew}
        className="mp-btn-gold flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl px-6 text-base font-bold shadow-lg transition-transform active:scale-[0.98]"
      >
        <Plus className="h-5 w-5" strokeWidth={2.8} />
        <span>
          {hi ? 'Add + (दूध की एंट्री जोड़ें)' : 'Add + (New Milk Entry)'}
        </span>
      </button>

      {/* AI Media Scan Entry Button (Photo / PDF / Video) */}
      <button
        type="button"
        onClick={onOpenScan}
        className="mp-card flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left transition-colors hover:brightness-110"
        style={{ borderColor: 'var(--mp-accent)' }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--mp-accent-soft)', color: 'var(--mp-accent)' }}
          >
            <Camera className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold" style={{ color: 'var(--mp-gold)' }}>
              {hi ? 'फोटो / PDF / वीडियो से एंट्री' : 'Scan Photo / PDF / Video'}
            </div>
            <div className="truncate text-xs" style={{ color: 'var(--mp-muted)' }}>
              {hi
                ? 'पर्ची, बिल PDF या रजिस्टर वीडियो से अपने-आप एंट्री बनाएं'
                : 'Auto-extract milk entries from slips, PDFs, or videos'}
            </div>
          </div>
        </div>
        <span
          className="shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold"
          style={{ backgroundColor: 'var(--mp-accent)', color: 'var(--mp-accent-ink)' }}
        >
          {hi ? 'स्कैन' : 'Scan'}
        </span>
      </button>

      {/* Quick Offline Smart AI Shortcut Card */}
      <button
        type="button"
        onClick={onOpenAi}
        className="mp-card flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left transition-colors hover:brightness-110"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--mp-accent-soft)', color: 'var(--mp-accent)' }}
          >
            <Bot className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold" style={{ color: 'var(--mp-text)' }}>
              {hi ? 'स्मार्ट Offline AI से पूछें' : 'Ask Offline Smart AI'}
            </div>
            <div className="truncate text-xs" style={{ color: 'var(--mp-muted)' }}>
              {hi
                ? '"आज का दूध", "10 दिन का बिल", "औसत फैट"...'
                : '"Today milk", "10-day bill", "avg fat"...'}
            </div>
          </div>
        </div>
        <span
          className="shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold"
          style={{ backgroundColor: 'var(--mp-gold-soft)', color: 'var(--mp-gold)' }}
        >
          {hi ? 'पूछें' : 'Ask'}
        </span>
      </button>
    </div>
  );
}
