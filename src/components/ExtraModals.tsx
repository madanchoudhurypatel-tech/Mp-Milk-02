import { BarChart3, Calendar, Layers, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  addDaysToISO,
  formatDateDDMMYYYY,
  formatINRCompact,
  getCurrentMonthISO,
  getNowTime12,
  getTodayISO,
  round1,
  round2,
  safeNumber,
} from '../lib/formatters';
import {
  calculateRate,
  getLastSixMonthsStats,
} from '../lib/rateEngine';
import type { AnimalType, AppSettings, MilkEntry, ShiftType } from '../types';

export function CalendarViewModal({
  entries,
  settings,
  onClose,
}: {
  entries: MilkEntry[];
  settings: AppSettings;
  onClose: () => void;
}) {
  const hi = settings.lang === 'hi';
  const [monthISO, setMonthISO] = useState(getCurrentMonthISO());
  const [year, month] = monthISO.split('-').map((n) => parseInt(n, 10));
  const firstDay = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();

  const byDay = useMemo(() => {
    const map = new Map<number, { liter: number; total: number; holiday: boolean }>();
    entries
      .filter((e) => e.rawDate.startsWith(monthISO))
      .forEach((e) => {
        const d = parseInt(e.rawDate.split('-')[2], 10);
        const cur = map.get(d) ?? { liter: 0, total: 0, holiday: false };
        map.set(d, {
          liter: round1(cur.liter + safeNumber(e.liter)),
          total: round2(cur.total + safeNumber(e.total)),
          holiday: cur.holiday || Boolean(e.isHoliday),
        });
      });
    return map;
  }, [entries, monthISO]);

  const cells = Array.from({ length: firstDay + daysInMonth }, (_, i) =>
    i < firstDay ? null : i - firstDay + 1
  );

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up mp-card-gold w-full max-w-md rounded-3xl p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5" style={{ color: 'var(--mp-accent)' }} />
            <h3 className="text-base font-bold" style={{ color: 'var(--mp-gold)' }}>
              {hi ? 'कैलेंडर व्यू' : 'Calendar View'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-full border"
            style={{ borderColor: 'var(--mp-border)', color: 'var(--mp-text)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          type="month"
          value={monthISO}
          onChange={(e) => setMonthISO(e.target.value || getCurrentMonthISO())}
          className="mp-input mt-3 min-h-[40px] w-full rounded-xl px-3 font-mono text-xs tabular-nums"
        />

        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] font-bold" style={{ color: 'var(--mp-muted)' }}>
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        <div className="mt-1.5 grid grid-cols-7 gap-1">
          {cells.map((day, idx) => {
            if (day === null) return <div key={`empty-${idx}`} />;
            const stat = byDay.get(day);
            return (
              <div
                key={day}
                className="flex min-h-[46px] flex-col items-center justify-center rounded-lg border p-0.5 text-center"
                style={{
                  backgroundColor: stat
                    ? stat.liter > 0
                      ? 'var(--mp-accent-soft)'
                      : 'var(--mp-gold-soft)'
                    : 'var(--mp-input)',
                  borderColor: stat
                    ? stat.liter > 0
                      ? 'var(--mp-accent)'
                      : 'var(--mp-gold)'
                    : 'var(--mp-border)',
                }}
              >
                <span className="font-mono text-[11px] font-bold" style={{ color: 'var(--mp-text)' }}>
                  {day}
                </span>
                {stat && (
                  <span
                    className="font-mono text-[9px] font-bold tabular-nums"
                    style={{ color: stat.liter > 0 ? 'var(--mp-gold)' : '#f87171' }}
                  >
                    {stat.liter > 0 ? `${stat.liter.toFixed(0)}L` : 'Off'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function MonthlyGraphModal({
  entries,
  settings,
  onClose,
}: {
  entries: MilkEntry[];
  settings: AppSettings;
  onClose: () => void;
}) {
  const hi = settings.lang === 'hi';
  const months = useMemo(() => getLastSixMonthsStats(entries, settings.lang), [entries, settings.lang]);
  const maxVal = Math.max(...months.map((m) => m.total), 100);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up mp-card-gold w-full max-w-md rounded-3xl p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" style={{ color: 'var(--mp-gold)' }} />
            <h3 className="text-base font-bold" style={{ color: 'var(--mp-gold)' }}>
              {hi ? '6-महीने का मासिक ग्राफ' : '6-Month Income Graph'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-full border"
            style={{ borderColor: 'var(--mp-border)', color: 'var(--mp-text)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex h-52 items-end justify-between gap-2.5 border-b pb-2" style={{ borderColor: 'var(--mp-border)' }}>
          {months.map((m) => {
            const pct = m.total > 0 ? Math.max(6, Math.round((m.total / maxVal) * 100)) : 3;
            return (
              <div key={m.key} className="flex h-full flex-1 flex-col items-center justify-end">
                <span className="mb-1 font-mono text-[10px] font-bold tabular-nums" style={{ color: 'var(--mp-gold)' }}>
                  {formatINRCompact(m.total)}
                </span>
                <div
                  style={{ height: `${pct}%`, background: 'linear-gradient(180deg, #10b981 0%, #064e3b 100%)' }}
                  className="w-full max-w-[38px] rounded-t-md"
                />
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between gap-2.5">
          {months.map((m) => (
            <span key={m.key} className="flex-1 text-center text-xs" style={{ color: 'var(--mp-muted)' }}>
              {m.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BulkEntryModal({
  settings,
  onSaveBulk,
  onClose,
}: {
  settings: AppSettings;
  onSaveBulk: (items: MilkEntry[]) => void;
  onClose: () => void;
}) {
  const hi = settings.lang === 'hi';
  const [startDate, setStartDate] = useState(getTodayISO());
  const [days, setDays] = useState('5');
  const [shift, setShift] = useState<ShiftType>('Morning');
  const [animal, setAnimal] = useState<AnimalType>('Cow');
  const [literStr, setLiterStr] = useState('5.0');
  const [fatStr, setFatStr] = useState(animal === 'Cow' ? '4.5' : '6.5');
  const [snfStr, setSnfStr] = useState('8.5');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const count = Math.min(31, Math.max(1, parseInt(days, 10) || 1));
    const liter = round2(safeNumber(literStr, 0));
    const fat = round1(safeNumber(fatStr, 0));
    if (liter <= 0 || fat <= 0 || !startDate) return;

    const snf = snfStr.trim() && safeNumber(snfStr, 0) > 0 ? round1(safeNumber(snfStr)) : 'N/A';
    const rateRes = calculateRate(animal, fat, settings, snf);
    const items: MilkEntry[] = [];
    for (let i = 0; i < count; i++) {
      const rawDate = addDaysToISO(startDate, i);
      items.push({
        id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        rawDate,
        date: formatDateDDMMYYYY(rawDate),
        time: getNowTime12(),
        shift,
        animal,
        liter,
        fat,
        snf,
        rate: rateRes.rate,
        total: round2(liter * rateRes.rate),
        slabLabel: rateRes.slabLabel,
        createdAt: Date.now() + i,
      });
    }
    onSaveBulk(items);
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up mp-card-gold w-full max-w-md rounded-3xl p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5" style={{ color: 'var(--mp-gold)' }} />
            <h3 className="text-base font-bold" style={{ color: 'var(--mp-gold)' }}>
              {hi ? 'बल्क एंट्री (एक साथ कई दिन)' : 'Bulk Multi-Day Entry'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-full border"
            style={{ borderColor: 'var(--mp-border)', color: 'var(--mp-text)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px]" style={{ color: 'var(--mp-muted)' }}>{hi ? 'शुरू तारीख' : 'Start Date'}</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mp-input mt-1 min-h-[40px] w-full rounded-xl px-2 font-mono text-xs" />
          </div>
          <div>
            <label className="block text-[11px]" style={{ color: 'var(--mp-muted)' }}>{hi ? 'कितने दिन (1-31)' : 'Days (1-31)'}</label>
            <input type="number" min="1" max="31" value={days} onChange={(e) => setDays(e.target.value)} className="mp-input mt-1 min-h-[40px] w-full rounded-xl px-3 font-mono text-sm font-bold" />
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <select value={shift} onChange={(e) => setShift(e.target.value as ShiftType)} className="mp-input min-h-[40px] rounded-xl px-2.5 text-xs font-semibold">
            <option value="Morning">{hi ? 'सुबह (Morning)' : 'Morning'}</option>
            <option value="Evening">{hi ? 'शाम (Evening)' : 'Evening'}</option>
          </select>
          <select value={animal} onChange={(e) => setAnimal(e.target.value as AnimalType)} className="mp-input min-h-[40px] rounded-xl px-2.5 text-xs font-semibold">
            <option value="Cow">{hi ? 'गाय (Cow)' : 'Cow'}</option>
            <option value="Buffalo">{hi ? 'भैंस (Buffalo)' : 'Buffalo'}</option>
          </select>
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[11px]" style={{ color: 'var(--mp-muted)' }}>{hi ? 'लीटर' : 'Liter'}</label>
            <input type="number" step="0.1" min="0" value={literStr} onChange={(e) => setLiterStr(e.target.value)} className="mp-input mt-1 min-h-[40px] w-full rounded-xl px-2 font-mono text-xs font-bold" />
          </div>
          <div>
            <label className="block text-[11px]" style={{ color: 'var(--mp-muted)' }}>Fat %</label>
            <input type="number" step="0.1" min="0" value={fatStr} onChange={(e) => setFatStr(e.target.value)} className="mp-input mt-1 min-h-[40px] w-full rounded-xl px-2 font-mono text-xs font-bold" />
          </div>
          <div>
            <label className="block text-[11px]" style={{ color: 'var(--mp-muted)' }}>SNF %</label>
            <input type="number" step="0.1" min="0" value={snfStr} onChange={(e) => setSnfStr(e.target.value)} className="mp-input mt-1 min-h-[40px] w-full rounded-xl px-2 font-mono text-xs font-bold" />
          </div>
        </div>

        <button type="submit" className="mp-btn-gold mt-4 min-h-[46px] w-full rounded-2xl text-sm font-bold">
          {hi ? 'बल्क एंट्री सेव करें' : 'Save Bulk Entries'}
        </button>
      </form>
    </div>
  );
}

export function SimpleInfoModal({
  title,
  body,
  onClose,
}: {
  title: string;
  body: string;
  onClose: () => void;
}) {
  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div onClick={(e) => e.stopPropagation()} className="animate-sheet-up mp-card-gold w-full max-w-sm rounded-3xl p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold" style={{ color: 'var(--mp-gold)' }}>{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-full border"
            style={{ borderColor: 'var(--mp-border)', color: 'var(--mp-text)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-3 whitespace-pre-line text-xs leading-relaxed" style={{ color: 'var(--mp-text-soft)' }}>
          {body}
        </p>
        <button type="button" onClick={onClose} className="mp-btn-gold mt-4 min-h-[42px] w-full rounded-xl text-xs font-bold">
          OK
        </button>
      </div>
    </div>
  );
}

export function ConfirmClearModal({
  lang,
  onConfirm,
  onClose,
}: {
  lang: 'en' | 'hi';
  onConfirm: () => void;
  onClose: () => void;
}) {
  const hi = lang === 'hi';
  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div onClick={(e) => e.stopPropagation()} className="animate-sheet-up mp-card w-full max-w-sm rounded-3xl border border-red-500/45 p-5">
        <h3 className="text-base font-bold text-red-300">
          {hi ? 'क्या सारा लोकल डेटा मिटाएं?' : 'Delete all local records?'}
        </h3>
        <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--mp-muted)' }}>
          {hi
            ? 'इससे इस डिवाइस से सभी दूध एंट्री और सेटिंग्स स्थायी रूप से हट जाएंगी।'
            : 'This permanently deletes all milk entries and resets settings on this device.'}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border text-xs font-bold"
            style={{ borderColor: 'var(--mp-border-strong)', color: 'var(--mp-text)' }}
          >
            {hi ? 'रद्द करें' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="min-h-[42px] rounded-xl bg-red-600 text-xs font-bold text-white"
          >
            {hi ? 'हाँ, सब हटाएं' : 'Yes, Clear All'}
          </button>
        </div>
      </div>
    </div>
  );
}
