import {
  BarChart3,
  Calendar,
  CheckCircle2,
  FileText,
  Layers,
  MessageCircle,
  Pencil,
  Plus,
  ReceiptText,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildEntryWhatsAppSlip,
  formatINR,
  formatSnf,
  getCurrentMonthISO,
  getWhatsAppShareUrl,
  round1,
  round2,
  safeNumber,
} from '../lib/formatters';
import type { AnimalType, AppSettings, MilkEntry } from '../types';
import { PdfPreviewModal } from './PdfPreviewModal';

interface HisabViewProps {
  entries: MilkEntry[];
  settings: AppSettings;
  onAddNew: () => void;
  onEditEntry: (entry: MilkEntry) => void;
  onDeleteEntry: (id: string) => void;
  onToggleVerify: (id: string) => void;
  onPreviewSlip: (title: string, message: string) => void;
  onOpenCalendar: () => void;
  onOpenGraph: () => void;
  onOpenBulk: () => void;
}

type CyclePreset = 'all' | '01-10' | '11-20' | '21-31' | '15-20';

function getMonthBounds(monthISO: string) {
  const [y, m] = monthISO.split('-').map((n) => parseInt(n, 10));
  const last = new Date(y, m, 0).getDate();
  return {
    y,
    m,
    last,
    start: `${monthISO}-01`,
    end: `${monthISO}-${String(last).padStart(2, '0')}`,
  };
}

export function HisabView({
  entries,
  settings,
  onAddNew,
  onEditEntry,
  onDeleteEntry,
  onToggleVerify,
  onPreviewSlip,
  onOpenCalendar,
  onOpenGraph,
  onOpenBulk,
}: HisabViewProps) {
  const hi = settings.lang === 'hi';
  const curMonth = getCurrentMonthISO();
  const bounds = useMemo(() => getMonthBounds(curMonth), [curMonth]);

  const [cycle, setCycle] = useState<CyclePreset>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [animalFilter, setAnimalFilter] = useState<'all' | AnimalType>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  const applyCycle = (next: CyclePreset) => {
    setCycle(next);
    if (next === 'all') {
      setStartDate('');
      setEndDate('');
    } else if (next === '01-10') {
      setStartDate(`${curMonth}-01`);
      setEndDate(`${curMonth}-10`);
    } else if (next === '11-20') {
      setStartDate(`${curMonth}-11`);
      setEndDate(`${curMonth}-20`);
    } else if (next === '15-20') {
      setStartDate(`${curMonth}-15`);
      setEndDate(`${curMonth}-20`);
    } else {
      setStartDate(`${curMonth}-21`);
      setEndDate(bounds.end);
    }
  };

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      if (animalFilter !== 'all' && e.animal !== animalFilter) return false;
      if (startDate && e.rawDate < startDate) return false;
      if (endDate && e.rawDate > endDate) return false;
      return true;
    });
  }, [entries, animalFilter, startDate, endDate]);

  const summary = useMemo(() => {
    const active = filtered.filter((e) => !e.isHoliday && e.liter > 0);
    const totalLiter = round1(active.reduce((s, e) => s + safeNumber(e.liter), 0));
    const totalAmount = round2(active.reduce((s, e) => s + safeNumber(e.total), 0));
    const cowL = round1(active.filter((e) => e.animal === 'Cow').reduce((s, e) => s + safeNumber(e.liter), 0));
    const bufL = round1(active.filter((e) => e.animal === 'Buffalo').reduce((s, e) => s + safeNumber(e.liter), 0));
    const avgFat = active.length
      ? round1(active.reduce((s, e) => s + safeNumber(e.fat), 0) / active.length)
      : 0;
    const snfItems = active.filter((e) => e.snf !== 'N/A' && Number.isFinite(e.snf));
    const avgSnf = snfItems.length
      ? round1(snfItems.reduce((s, e) => s + safeNumber(e.snf), 0) / snfItems.length)
      : 0;
    return { totalLiter, totalAmount, cowL, bufL, avgFat, avgSnf };
  }, [filtered]);

  const rangeLabel = startDate || endDate
    ? `${startDate || 'Start'} to ${endDate || 'Today'}`
    : hi ? 'सभी रिकॉर्ड' : 'All Records';

  const whatsappReportMsg = [
    `🥛 *MP Milk - Dairy Report*`,
    `👤 Kisan: ${settings.farmer}`,
    `━━━━━━━━━━━━━━━━━━`,
    `📅 Period: ${rangeLabel}`,
    `🧾 Entries: ${filtered.length}`,
    `⚖️ Total Milk: ${summary.totalLiter.toFixed(1)} L`,
    `🐄 Cow: ${summary.cowL.toFixed(1)} L | 🐃 Buffalo: ${summary.bufL.toFixed(1)} L`,
    `📊 Avg Fat: ${summary.avgFat.toFixed(1)}% | SNF: ${summary.avgSnf > 0 ? `${summary.avgSnf.toFixed(1)}%` : 'N/A'}`,
    `━━━━━━━━━━━━━━━━━━`,
    `💰 *Total Bill: ${formatINR(summary.totalAmount)}*`,
    `━━━━━━━━━━━━━━━━━━`,
    `_Sent via MP Milk App_`,
  ].join('\n');

  return (
    <div className="space-y-4">
      {/* Top Filter & Summary Card (Frame 00:07) */}
      <section className="no-print mp-card rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold" style={{ color: 'var(--mp-gold)' }}>
            {hi ? 'दूध का Day View और हिसाब' : 'Milk Day View & Ledger'}
          </h2>
          <span
            className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums"
            style={{ backgroundColor: 'var(--mp-accent-soft)', color: 'var(--mp-accent)' }}
          >
            {filtered.length} {hi ? 'प्रविष्टियां' : 'entries'}
          </span>
        </div>

        {/* 10-Day Cycle Pills */}
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {([
            { id: 'all', label: `${hi ? 'सभी' : 'All'} (${entries.length})` },
            { id: '01-10', label: '01–10' },
            { id: '11-20', label: '11–20' },
            { id: '15-20', label: '15–20' },
            { id: '21-31', label: `21–${bounds.last}` },
          ] as const).map((item) => {
            const active = cycle === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => applyCycle(item.id)}
                className="min-h-[34px] shrink-0 rounded-full border px-3 text-xs font-bold transition-colors whitespace-nowrap"
                style={
                  active
                    ? { background: 'var(--mp-gold-grad)', color: 'var(--mp-gold-ink)', borderColor: 'transparent' }
                    : { backgroundColor: 'var(--mp-input)', color: 'var(--mp-muted)', borderColor: 'var(--mp-border)' }
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Date Range & Animal Select */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div>
            <label className="block text-[10px] font-medium" style={{ color: 'var(--mp-muted)' }}>
              {hi ? 'शुरू तारीख' : 'From Date'}
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setCycle('all');
                setStartDate(e.target.value);
              }}
              className="mp-input mt-1 min-h-[38px] w-full rounded-xl px-2 font-mono text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[10px] font-medium" style={{ color: 'var(--mp-muted)' }}>
              {hi ? 'अंतिम तारीख' : 'To Date'}
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setCycle('all');
                setEndDate(e.target.value);
              }}
              className="mp-input mt-1 min-h-[38px] w-full rounded-xl px-2 font-mono text-xs tabular-nums"
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="block text-[10px] font-medium" style={{ color: 'var(--mp-muted)' }}>
              {hi ? 'पशु प्रकार' : 'Animal'}
            </label>
            <select
              value={animalFilter}
              onChange={(e) => setAnimalFilter(e.target.value as 'all' | AnimalType)}
              className="mp-input mt-1 min-h-[38px] w-full rounded-xl px-2.5 text-xs font-semibold"
            >
              <option value="all">{hi ? 'गाय + भैंस' : 'Cow + Buffalo'}</option>
              <option value="Cow">{hi ? 'गाय (Cow)' : 'Cow'}</option>
              <option value="Buffalo">{hi ? 'भैंस (Buffalo)' : 'Buffalo'}</option>
            </select>
          </div>
        </div>

        {/* Summary Inset Bar */}
        <div
          className="mt-3 grid grid-cols-2 gap-2 rounded-xl border p-3 sm:grid-cols-4"
          style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
        >
          <div>
            <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>{hi ? 'कुल दूध' : 'Total Milk'}</div>
            <div className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
              {summary.totalLiter.toFixed(1)} L
            </div>
          </div>
          <div>
            <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>{hi ? 'गाय / भैंस' : 'Cow / Buf'}</div>
            <div className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
              {summary.cowL.toFixed(1)} / {summary.bufL.toFixed(1)}
            </div>
          </div>
          <div>
            <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>{hi ? 'औसत Fat/SNF' : 'Avg Fat/SNF'}</div>
            <div className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
              {summary.avgFat.toFixed(1)}% / {summary.avgSnf > 0 ? `${summary.avgSnf.toFixed(1)}%` : 'N/A'}
            </div>
          </div>
          <div>
            <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>{hi ? 'कुल रकम' : 'Total Amt'}</div>
            <div className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--mp-gold)' }}>
              {formatINR(summary.totalAmount)}
            </div>
          </div>
        </div>

        {/* PDF / WhatsApp / Add Row */}
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPdfPreview(true)}
            className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#e5f4ee] px-3 text-xs font-bold text-[#053322] transition-opacity hover:opacity-95 whitespace-nowrap"
          >
            <FileText className="h-4 w-4" />
            <span>{hi ? 'PDF रिपोर्ट' : 'PDF Report'}</span>
          </button>
          <a
            href={getWhatsAppShareUrl(whatsappReportMsg)}
            target="_blank"
            rel="noopener noreferrer"
            className="mp-btn-accent flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{hi ? 'WhatsApp रिपोर्ट' : 'WhatsApp'}</span>
          </a>
          <button
            type="button"
            onClick={onAddNew}
            aria-label="Add Entry"
            className="mp-btn-gold flex min-h-[42px] min-w-[44px] shrink-0 items-center justify-center rounded-xl"
          >
            <Plus className="h-5 w-5" strokeWidth={2.8} />
          </button>
        </div>

        {/* Quick View Shortcuts (Frame 00:07) */}
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onOpenCalendar}
            className="flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border px-2 text-[11px] font-semibold whitespace-nowrap"
            style={{ backgroundColor: 'var(--mp-card-raised)', borderColor: 'var(--mp-border)', color: 'var(--mp-accent)' }}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>{hi ? 'कैलेंडर व्यू' : 'Calendar'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenGraph}
            className="flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border px-2 text-[11px] font-semibold whitespace-nowrap"
            style={{ backgroundColor: 'var(--mp-card-raised)', borderColor: 'var(--mp-border)', color: 'var(--mp-gold)' }}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>{hi ? 'मासिक ग्राफ' : 'Graph'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenBulk}
            className="flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border px-2 text-[11px] font-semibold whitespace-nowrap"
            style={{ backgroundColor: 'var(--mp-card-raised)', borderColor: 'var(--mp-border)', color: 'var(--mp-text-soft)' }}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{hi ? 'बल्क एंट्री' : 'Bulk Entry'}</span>
          </button>
        </div>
      </section>

      {/* Entry Cards Feed (Frames 00:07–00:12) */}
      <section className="no-print space-y-3">
        {filtered.length === 0 ? (
          <div className="mp-card rounded-2xl p-8 text-center">
            <p className="text-sm font-medium" style={{ color: 'var(--mp-muted)' }}>
              {hi ? 'इस फिल्टर में कोई दूध एंट्री नहीं है।' : 'No entries found for this filter.'}
            </p>
            <button
              type="button"
              onClick={onAddNew}
              className="mp-btn-gold mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-5 text-xs font-bold"
            >
              <Plus className="h-4 w-4" />
              <span>{hi ? 'नई एंट्री जोड़ें' : 'Add Entry'}</span>
            </button>
          </div>
        ) : (
          filtered.map((entry) => {
            const slipMsg = buildEntryWhatsAppSlip(entry, settings);
            const isDeleting = confirmDeleteId === entry.id;

            if (entry.isHoliday) {
              return (
                <article
                  key={entry.id}
                  className="mp-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span className="font-mono tabular-nums" style={{ color: 'var(--mp-text)' }}>
                        {entry.rawDate}
                      </span>
                      <span style={{ color: 'var(--mp-muted)' }}>·</span>
                      <span style={{ color: 'var(--mp-muted)' }}>
                        {entry.shift === 'Morning' ? (hi ? 'सुबह' : 'Morning') : (hi ? 'शाम' : 'Evening')}
                      </span>
                      <span style={{ color: 'var(--mp-gold)' }}>
                        ({hi ? 'छुट्टी - दूध नहीं गया' : 'Holiday - No Milk'})
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-xs tabular-nums" style={{ color: 'var(--mp-muted)' }}>
                      0.0 L • ₹0.00
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEditEntry(entry)}
                      className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border"
                      style={{ borderColor: 'var(--mp-border)', color: 'var(--mp-gold)' }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-red-500/35 bg-red-950/30 text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            }

            return (
              <article
                key={entry.id}
                className="mp-card rounded-2xl p-3.5"
                style={{
                  borderColor: entry.verified ? 'var(--mp-accent)' : 'var(--mp-border)',
                }}
              >
                {/* Row 1: Date + Shift + Animal + Gold Total */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                    <span className="font-mono text-sm tabular-nums" style={{ color: 'var(--mp-text)' }}>
                      {entry.rawDate}
                    </span>
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: entry.shift === 'Morning' ? 'var(--mp-accent-soft)' : 'rgba(59,130,246,0.18)',
                        color: entry.shift === 'Morning' ? 'var(--mp-accent)' : '#93c5fd',
                      }}
                    >
                      {entry.shift === 'Morning' ? (hi ? 'सुबह' : 'Morning') : (hi ? 'शाम' : 'Evening')}
                    </span>
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-bold"
                      style={{ backgroundColor: 'var(--mp-gold-soft)', color: 'var(--mp-gold)' }}
                    >
                      {entry.animal === 'Cow' ? (hi ? 'गाय' : 'Cow') : (hi ? 'भैंस' : 'Buffalo')}
                    </span>
                  </div>
                  <div className="font-mono text-base font-bold tabular-nums" style={{ color: 'var(--mp-gold)' }}>
                    {formatINR(entry.total)}
                  </div>
                </div>

                {/* Row 2: 4-col Inset Metrics Bar */}
                <div
                  className="mt-2.5 grid grid-cols-4 gap-2 rounded-xl border px-3 py-2 text-center"
                  style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
                >
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>{hi ? 'लीटर' : 'Liter'}</div>
                    <div className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
                      {entry.liter.toFixed(1)} L
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>Fat</div>
                    <div className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
                      {entry.fat.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>SNF</div>
                    <div className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--mp-text)' }}>
                      {formatSnf(entry.snf)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>{hi ? 'भाव/L' : 'Rate/L'}</div>
                    <div className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--mp-accent)' }}>
                      ₹{entry.rate.toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Row 3: Verify / Slip / Edit / Delete */}
                {isDeleting ? (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-950/35 px-3 py-2">
                    <span className="text-xs text-red-200">{hi ? 'एंट्री हटाएं?' : 'Delete entry?'}</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-red-400/30 px-2.5 py-1 text-xs font-semibold text-red-100"
                      >
                        {hi ? 'नहीं' : 'No'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteEntry(entry.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white"
                      >
                        {hi ? 'हाँ' : 'Yes'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleVerify(entry.id)}
                      className="flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap"
                      style={
                        entry.verified
                          ? { backgroundColor: 'var(--mp-accent-soft)', borderColor: 'var(--mp-accent)', color: 'var(--mp-accent)' }
                          : { backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)', color: 'var(--mp-text-soft)' }
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{hi ? 'मिलान' : 'Verify'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onPreviewSlip(
                          hi ? `MP Milk पर्ची — ${entry.date}` : `MP Milk Slip — ${entry.date}`,
                          slipMsg
                        )
                      }
                      className="mp-btn-accent flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg px-3 text-xs font-bold whitespace-nowrap"
                    >
                      <ReceiptText className="h-3.5 w-3.5" />
                      <span>{hi ? 'पर्ची' : 'Slip'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditEntry(entry)}
                      aria-label="Edit"
                      className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border"
                      style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)', color: 'var(--mp-gold)' }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(entry.id)}
                      aria-label="Delete"
                      className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-red-500/35 bg-red-950/25 text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      {/* Print-Only A4 Table */}
      <div className="print-only">
        <h1 className="text-xl font-bold text-slate-900">MP Milk — Dairy Accounting Report</h1>
        <p className="mb-3 text-xs text-slate-700">
          Kisan: <strong>{settings.farmer}</strong> · Period: <strong>{rangeLabel}</strong> · Total: <strong>{summary.totalLiter.toFixed(1)} L</strong> · Amount: <strong>{formatINR(summary.totalAmount)}</strong>
        </p>
        <table className="print-table text-xs">
          <thead>
            <tr>
              <th>Date</th>
              <th>Shift</th>
              <th>Animal</th>
              <th>Liter</th>
              <th>Fat</th>
              <th>SNF</th>
              <th>Rate</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((e) => (
              <tr key={e.id}>
                <td>{e.date}</td>
                <td>{e.shift}</td>
                <td>{e.animal}</td>
                <td>{e.isHoliday ? 'Holiday' : e.liter.toFixed(2)}</td>
                <td>{e.isHoliday ? '-' : `${e.fat.toFixed(1)}%`}</td>
                <td>{e.isHoliday ? '-' : formatSnf(e.snf)}</td>
                <td>{e.isHoliday ? '-' : `₹${e.rate.toFixed(2)}`}</td>
                <td>{formatINR(e.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showPdfPreview && (
        <PdfPreviewModal
          monthLabel={rangeLabel}
          entries={filtered}
          totalLiter={summary.totalLiter}
          totalAmount={summary.totalAmount}
          settings={settings}
          onClose={() => setShowPdfPreview(false)}
          onPrint={() => window.print()}
        />
      )}
    </div>
  );
}
