import { MessageCircle, Printer } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildCycleWhatsAppSlip,
  formatAnimalLabel,
  formatINR,
  formatINRCompact,
  formatMonthLabel,
  formatSnf,
  getCurrentMonthISO,
  getWhatsAppShareUrl,
  round1,
  round2,
  safeNumber,
} from '../lib/formatters';
import { getCopy } from '../lib/i18n';
import { buildBillingCycles, getLastSixMonthsStats } from '../lib/rateEngine';
import type { AppSettings, MilkEntry } from '../types';
import { PdfPreviewModal } from './PdfPreviewModal';

interface ReportsViewProps {
  entries: MilkEntry[];
  settings: AppSettings;
  onPreviewSlip: (title: string, message: string) => void;
}

export function ReportsView({ entries, settings, onPreviewSlip }: ReportsViewProps) {
  const t = getCopy(settings.lang);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());
  const [graphMode, setGraphMode] = useState<'total' | 'split'>('total');
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  const monthLabel = useMemo(
    () => formatMonthLabel(selectedMonth, settings.lang),
    [selectedMonth, settings.lang]
  );

  const monthEntries = useMemo(
    () =>
      entries
        .filter((e) => e.rawDate && e.rawDate.startsWith(selectedMonth))
        .sort((a, b) =>
          a.rawDate === b.rawDate
            ? a.shift.localeCompare(b.shift)
            : a.rawDate.localeCompare(b.rawDate)
        ),
    [entries, selectedMonth]
  );

  const cycles = useMemo(
    () => buildBillingCycles(entries, selectedMonth),
    [entries, selectedMonth]
  );

  const monthSummary = useMemo(() => {
    const totalLiter = round2(monthEntries.reduce((s, e) => s + safeNumber(e.liter), 0));
    const totalAmount = round2(monthEntries.reduce((s, e) => s + safeNumber(e.total), 0));
    const avgFat = monthEntries.length
      ? round1(monthEntries.reduce((s, e) => s + safeNumber(e.fat), 0) / monthEntries.length)
      : 0;
    const avgRate = totalLiter > 0 ? round2(totalAmount / totalLiter) : 0;
    const cowList = monthEntries.filter((e) => e.animal === 'Cow');
    const bufList = monthEntries.filter((e) => e.animal === 'Buffalo');
    return {
      count: monthEntries.length,
      totalLiter,
      totalAmount,
      avgFat,
      avgRate,
      cowLiter: round2(cowList.reduce((s, e) => s + safeNumber(e.liter), 0)),
      cowAmount: round2(cowList.reduce((s, e) => s + safeNumber(e.total), 0)),
      bufLiter: round2(bufList.reduce((s, e) => s + safeNumber(e.liter), 0)),
      bufAmount: round2(bufList.reduce((s, e) => s + safeNumber(e.total), 0)),
    };
  }, [monthEntries]);

  const sixMonths = useMemo(
    () => getLastSixMonthsStats(entries, settings.lang),
    [entries, settings.lang]
  );

  const maxBar = useMemo(() => Math.max(...sixMonths.map((m) => m.total), 100), [sixMonths]);

  return (
    <div className="space-y-4">
      {/* Screen Header & Month Selector */}
      <div className="no-print mp-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 sm:p-5">
        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--mp-text)' }}>
            {t.reportsTitle}
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--mp-muted)' }}>
            {settings.farmer} · {monthLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value || getCurrentMonthISO())}
            aria-label={t.selectMonth}
            className="mp-input min-h-[44px] rounded-xl px-3 font-mono text-sm tabular-nums"
          />
          <button
            type="button"
            onClick={() => setShowPdfPreview(true)}
            className="mp-btn-gold flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-transform active:scale-[0.98] whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>{t.printPdf}</span>
          </button>
        </div>
      </div>

      {/* Print-Only A4 Report Header */}
      <div className="print-only mb-4 border-b-2 border-slate-800 pb-3">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">MP Milk — Dairy Report</h1>
            <p className="mt-1 text-sm text-slate-700">
              Farmer (Kisan): <strong>{settings.farmer}</strong> · Period:{' '}
              <strong>{monthLabel}</strong>
            </p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <div>Generated offline via MP Milk</div>
            <div>{new Date().toLocaleDateString('en-IN')}</div>
          </div>
        </div>
      </div>

      {/* 10-Day Cycle & 6-Month Graph Split */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 3 Stacked 10-Day Cycle Cards (Screen 4) */}
        <section className="space-y-3 lg:col-span-6">
          <h3 className="px-1 text-base font-bold" style={{ color: 'var(--mp-text)' }}>
            {t.cycleTitle}
          </h3>
          {cycles.map((cycle) => {
            const cycleMsg = buildCycleWhatsAppSlip(cycle, monthLabel, settings);
            return (
              <div key={cycle.key} className="print-surface mp-card rounded-2xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div
                      className="font-mono text-sm font-bold tabular-nums"
                      style={{ color: 'var(--mp-text)' }}
                    >
                      {cycle.label}{' '}
                      <span className="font-sans font-medium" style={{ color: 'var(--mp-muted)' }}>
                        · {cycle.daysCount} {t.daysUnit}
                      </span>
                    </div>
                    <div
                      className="mt-1 font-mono text-xs tabular-nums"
                      style={{ color: 'var(--mp-muted)' }}
                    >
                      {cycle.totalLiter.toFixed(2)} L · {t.avgFat}: {cycle.avgFat.toFixed(1)}%
                    </div>
                    <div
                      className="mt-1.5 font-mono text-lg font-bold tabular-nums"
                      style={{ color: 'var(--mp-gold)' }}
                    >
                      {formatINR(cycle.totalAmount)}
                    </div>
                  </div>

                  {cycle.entries.length > 0 && (
                    <div className="no-print flex shrink-0 flex-col items-end gap-1.5">
                      <a
                        href={getWhatsAppShareUrl(cycleMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#25d366]/40 bg-[#25d366]/18 px-3 text-xs font-semibold text-[#4ade80] whitespace-nowrap"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>{t.shareWhatsApp}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => onPreviewSlip(`Cycle ${cycle.label}`, cycleMsg)}
                        className="text-[11px] font-medium hover:underline"
                        style={{ color: 'var(--mp-muted)' }}
                      >
                        {t.previewSlip}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* 6-Month Comparison Graph (Screen 4) */}
        <section className="no-print mp-card flex flex-col rounded-2xl p-5 lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold" style={{ color: 'var(--mp-text)' }}>
                {t.graphTitle}
              </h3>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--mp-muted)' }}>
                {t.graphSub}
              </p>
            </div>
            <div
              className="flex items-center gap-1 rounded-xl border p-1"
              style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
            >
              <button
                type="button"
                onClick={() => setGraphMode('total')}
                className="min-h-[32px] rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap"
                style={
                  graphMode === 'total'
                    ? { backgroundColor: 'var(--mp-card-raised)', color: 'var(--mp-accent)' }
                    : { color: 'var(--mp-muted)' }
                }
              >
                {t.graphTotal}
              </button>
              <button
                type="button"
                onClick={() => setGraphMode('split')}
                className="min-h-[32px] rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap"
                style={
                  graphMode === 'split'
                    ? { backgroundColor: 'var(--mp-card-raised)', color: 'var(--mp-accent)' }
                    : { color: 'var(--mp-muted)' }
                }
              >
                {t.graphSplit}
              </button>
            </div>
          </div>

          <div
            className="mt-6 flex h-52 flex-1 items-end justify-between gap-2.5 border-b pb-2 sm:gap-4"
            style={{ borderColor: 'var(--mp-border)' }}
          >
            {sixMonths.map((m) => {
              const totalHeightPct = Math.max(4, Math.round((m.total / maxBar) * 100));
              const cowPct = Math.round((m.cowTotal / maxBar) * 100);
              const bufPct = Math.round((m.buffaloTotal / maxBar) * 100);
              const isCurrent = m.key === selectedMonth;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setSelectedMonth(m.key)}
                  title={`${m.label}: ${formatINR(m.total)} (${m.liter.toFixed(1)} L)`}
                  className="group flex h-full flex-1 flex-col items-center justify-end focus:outline-none"
                >
                  <span
                    className="mb-1.5 font-mono text-[10px] font-semibold tabular-nums"
                    style={{ color: 'var(--mp-gold)' }}
                  >
                    {m.total > 0 ? formatINRCompact(m.total) : '₹0'}
                  </span>
                  {graphMode === 'total' ? (
                    <div
                      style={{
                        height: `${m.total > 0 ? totalHeightPct : 3}%`,
                        backgroundColor: 'var(--mp-accent)',
                        opacity: isCurrent ? 1 : 0.65,
                      }}
                      className="w-full max-w-[38px] rounded-t-md transition-all duration-300 group-hover:opacity-100"
                    />
                  ) : (
                    <div className="flex h-full w-full max-w-[38px] items-end justify-center gap-1">
                      <div
                        style={{
                          height: `${m.cowTotal > 0 ? Math.max(4, cowPct) : 2}%`,
                          backgroundColor: 'var(--mp-accent)',
                        }}
                        className="w-1/2 rounded-t-sm transition-all duration-300"
                      />
                      <div
                        style={{
                          height: `${m.buffaloTotal > 0 ? Math.max(4, bufPct) : 2}%`,
                          backgroundColor: 'var(--mp-gold)',
                        }}
                        className="w-1/2 rounded-t-sm transition-all duration-300"
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex justify-between gap-2.5 sm:gap-4">
            {sixMonths.map((m) => (
              <span
                key={m.key}
                className="flex-1 text-center text-xs"
                style={{
                  color: m.key === selectedMonth ? 'var(--mp-accent)' : 'var(--mp-muted)',
                  fontWeight: m.key === selectedMonth ? 700 : 400,
                }}
              >
                {m.label}
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowPdfPreview(true)}
            className="mp-btn-gold mt-5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold"
          >
            <Printer className="h-4 w-4" />
            <span>{t.printPdf}</span>
          </button>
        </section>
      </div>

      {/* Monthly Summary Totals */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="print-surface mp-card rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--mp-muted)' }}>{t.totalLiter}</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums" style={{ color: 'var(--mp-accent)' }}>
            {monthSummary.totalLiter.toFixed(2)} L
          </div>
        </div>
        <div className="print-surface mp-card rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--mp-muted)' }}>{t.totalBill}</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums" style={{ color: 'var(--mp-gold)' }}>
            {formatINR(monthSummary.totalAmount)}
          </div>
        </div>
        <div className="print-surface mp-card rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--mp-muted)' }}>{t.cowShare}</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
            {monthSummary.cowLiter.toFixed(2)} L
          </div>
          <div className="font-mono text-xs tabular-nums" style={{ color: 'var(--mp-muted)' }}>
            {formatINR(monthSummary.cowAmount)}
          </div>
        </div>
        <div className="print-surface mp-card rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--mp-muted)' }}>{t.buffaloShare}</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
            {monthSummary.bufLiter.toFixed(2)} L
          </div>
          <div className="font-mono text-xs tabular-nums" style={{ color: 'var(--mp-muted)' }}>
            {formatINR(monthSummary.bufAmount)}
          </div>
        </div>
      </section>

      {/* Monthly Ledger Table (Screen + Print) */}
      <section className="print-surface mp-card rounded-2xl p-4 sm:p-5">
        <h3 className="text-base font-bold" style={{ color: 'var(--mp-text)' }}>
          {t.monthLedger}
        </h3>
        {monthEntries.length === 0 ? (
          <p className="mt-3 text-sm" style={{ color: 'var(--mp-muted)' }}>
            {t.noMonthEntries}
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="print-table w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--mp-border)', color: 'var(--mp-muted)' }}>
                  <th className="py-2.5 pr-3 font-medium">Date</th>
                  <th className="py-2.5 pr-3 font-medium">Shift</th>
                  <th className="py-2.5 pr-3 font-medium">Animal</th>
                  <th className="py-2.5 pr-3 text-right font-medium">Liter</th>
                  <th className="py-2.5 pr-3 text-right font-medium">Fat %</th>
                  <th className="py-2.5 pr-3 text-right font-medium">SNF</th>
                  <th className="py-2.5 pr-3 text-right font-medium">Rate</th>
                  <th className="py-2.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y font-mono tabular-nums" style={{ borderColor: 'var(--mp-border)' }}>
                {monthEntries.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2.5 pr-3" style={{ color: 'var(--mp-text)' }}>{e.date}</td>
                    <td className="py-2.5 pr-3 font-sans" style={{ color: 'var(--mp-muted)' }}>{e.shift}</td>
                    <td className="py-2.5 pr-3 font-sans" style={{ color: 'var(--mp-text-soft)' }}>
                      {formatAnimalLabel(e.animal, settings.lang)}
                    </td>
                    <td className="py-2.5 pr-3 text-right" style={{ color: 'var(--mp-accent)' }}>
                      {e.liter.toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-3 text-right" style={{ color: 'var(--mp-text)' }}>
                      {e.fat.toFixed(1)}
                    </td>
                    <td className="py-2.5 pr-3 text-right" style={{ color: 'var(--mp-muted)' }}>
                      {formatSnf(e.snf)}
                    </td>
                    <td className="py-2.5 pr-3 text-right" style={{ color: 'var(--mp-text)' }}>
                      ₹{e.rate.toFixed(2)}
                    </td>
                    <td className="py-2.5 text-right font-bold" style={{ color: 'var(--mp-gold)' }}>
                      {formatINR(e.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 font-mono font-bold tabular-nums" style={{ borderColor: 'var(--mp-border-strong)' }}>
                  <td colSpan={3} className="py-3 pr-3 font-sans" style={{ color: 'var(--mp-text)' }}>
                    Total ({monthSummary.count})
                  </td>
                  <td className="py-3 pr-3 text-right" style={{ color: 'var(--mp-accent)' }}>
                    {monthSummary.totalLiter.toFixed(2)} L
                  </td>
                  <td className="py-3 pr-3 text-right" style={{ color: 'var(--mp-text)' }}>
                    {monthSummary.avgFat.toFixed(1)}%
                  </td>
                  <td className="py-3 pr-3 text-right" style={{ color: 'var(--mp-muted)' }}>—</td>
                  <td className="py-3 pr-3 text-right" style={{ color: 'var(--mp-text)' }}>
                    ₹{monthSummary.avgRate.toFixed(2)}
                  </td>
                  <td className="py-3 text-right" style={{ color: 'var(--mp-gold)' }}>
                    {formatINR(monthSummary.totalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <div className="print-only mt-8 flex items-end justify-between border-t border-slate-300 pt-4 text-xs text-slate-600">
        <div>
          <div>
            <strong>MP Milk</strong> — Developer: MP Choudhary
          </div>
          <div>100% Local Offline Dairy Accounting Ledger</div>
        </div>
        <div className="text-right">
          <div className="mb-6">Farmer / Dairy Signature</div>
          <div className="w-44 border-b border-slate-500" />
        </div>
      </div>

      {showPdfPreview && (
        <PdfPreviewModal
          monthLabel={monthLabel}
          entries={monthEntries}
          totalLiter={monthSummary.totalLiter}
          totalAmount={monthSummary.totalAmount}
          settings={settings}
          onClose={() => setShowPdfPreview(false)}
          onPrint={() => window.print()}
        />
      )}
    </div>
  );
}
