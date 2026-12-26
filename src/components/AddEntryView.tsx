import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  formatAnimalLabel,
  formatDateDDMMYYYY,
  formatINR,
  getNowTime12,
  getTodayISO,
  round1,
  round2,
  safeNumber,
} from '../lib/formatters';
import { getCopy } from '../lib/i18n';
import {
  calculateRate,
  checkUnusualEntry,
  findDuplicateEntry,
  getSevenDayAverage,
} from '../lib/rateEngine';
import type { AnimalType, AppSettings, MilkEntry, ShiftType } from '../types';

interface AddEntryViewProps {
  entries: MilkEntry[];
  settings: AppSettings;
  editingEntry: MilkEntry | null;
  onSaveEntry: (entry: MilkEntry, isUpdate: boolean) => void;
  onEditExisting: (entry: MilkEntry) => void;
  onCancelEdit: () => void;
}

export function AddEntryView({
  entries,
  settings,
  editingEntry,
  onSaveEntry,
  onEditExisting,
  onCancelEdit,
}: AddEntryViewProps) {
  const t = getCopy(settings.lang);

  const defaultShift: ShiftType = new Date().getHours() >= 14 ? 'Evening' : 'Morning';

  const [rawDate, setRawDate] = useState(editingEntry?.rawDate ?? getTodayISO());
  const [shift, setShift] = useState<ShiftType>(editingEntry?.shift ?? defaultShift);
  const [animal, setAnimal] = useState<AnimalType>(editingEntry?.animal ?? 'Cow');
  const [literStr, setLiterStr] = useState(editingEntry ? String(editingEntry.liter) : '');
  const [fatStr, setFatStr] = useState(editingEntry ? String(editingEntry.fat) : '');
  const [snfStr, setSnfStr] = useState(
    editingEntry && editingEntry.snf !== 'N/A' ? String(editingEntry.snf) : ''
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ackUnusual, setAckUnusual] = useState(false);
  const [liveTime, setLiveTime] = useState(editingEntry?.time ?? getNowTime12());

  useEffect(() => {
    if (editingEntry) {
      setRawDate(editingEntry.rawDate);
      setShift(editingEntry.shift);
      setAnimal(editingEntry.animal);
      setLiterStr(String(editingEntry.liter));
      setFatStr(String(editingEntry.fat));
      setSnfStr(editingEntry.snf === 'N/A' ? '' : String(editingEntry.snf));
      setLiveTime(editingEntry.time);
      setErrorMsg(null);
      setAckUnusual(false);
    }
  }, [editingEntry]);

  useEffect(() => {
    if (editingEntry) return;
    const timer = window.setInterval(() => setLiveTime(getNowTime12()), 30000);
    return () => window.clearInterval(timer);
  }, [editingEntry]);

  const literVal = safeNumber(literStr, 0);
  const fatVal = safeNumber(fatStr, 0);

  const rateCalc = useMemo(
    () => calculateRate(animal, fatVal, settings),
    [animal, fatVal, settings]
  );

  const previewTotal = useMemo(() => {
    if (literVal <= 0 || rateCalc.rate <= 0) return 0;
    return round2(literVal * rateCalc.rate);
  }, [literVal, rateCalc.rate]);

  const duplicateEntry = useMemo(
    () => findDuplicateEntry(entries, rawDate, shift, animal, editingEntry?.id),
    [entries, rawDate, shift, animal, editingEntry]
  );

  const avg7d = useMemo(
    () => getSevenDayAverage(entries, animal, rawDate),
    [entries, animal, rawDate]
  );

  const unusualAlert = useMemo(
    () => checkUnusualEntry(entries, animal, rawDate, literVal, fatVal, editingEntry?.id),
    [entries, animal, rawDate, literVal, fatVal, editingEntry]
  );

  useEffect(() => {
    setAckUnusual(false);
  }, [rawDate, shift, animal, literStr, fatStr]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedLiter = parseFloat(literStr);
    const parsedFat = parseFloat(fatStr);

    if (
      !rawDate ||
      !Number.isFinite(parsedLiter) ||
      parsedLiter <= 0 ||
      !Number.isFinite(parsedFat) ||
      parsedFat <= 0
    ) {
      setErrorMsg(t.invalidInputAlert);
      return;
    }

    let parsedSnf: number | 'N/A' = 'N/A';
    if (snfStr.trim() !== '') {
      const s = parseFloat(snfStr);
      if (!Number.isFinite(s) || s < 0) {
        setErrorMsg(t.negativeSnfAlert);
        return;
      }
      parsedSnf = s === 0 ? 'N/A' : round1(s);
    }

    if (duplicateEntry) return;

    if (unusualAlert.isUnusual && !ackUnusual) {
      setAckUnusual(true);
      return;
    }

    const finalRate = calculateRate(animal, parsedFat, settings);
    const total = round2(parsedLiter * finalRate.rate);

    const entry: MilkEntry = {
      id: editingEntry?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      rawDate,
      date: formatDateDDMMYYYY(rawDate),
      time: editingEntry?.time ?? getNowTime12(),
      shift,
      animal,
      liter: round2(parsedLiter),
      fat: round1(parsedFat),
      snf: parsedSnf,
      rate: finalRate.rate,
      total,
      slabLabel: finalRate.slabLabel,
      createdAt: editingEntry?.createdAt ?? Date.now(),
    };

    onSaveEntry(entry, Boolean(editingEntry));

    if (!editingEntry) {
      setLiterStr('');
      setFatStr('');
      setSnfStr('');
      setAckUnusual(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="mp-card rounded-2xl p-5 lg:col-span-7"
      >
        <div
          className="flex items-center justify-between gap-3 border-b pb-3.5"
          style={{ borderColor: 'var(--mp-border)' }}
        >
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--mp-text)' }}>
              {editingEntry ? t.editEntryTitle : t.newEntryTitle}
            </h2>
            <p className="mt-0.5 font-mono text-xs tabular-nums" style={{ color: 'var(--mp-muted)' }}>
              {formatDateDDMMYYYY(rawDate)} · {t.entryTimeAuto}: {liveTime}
            </p>
          </div>
          {editingEntry && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="flex min-h-[38px] items-center gap-1 rounded-xl border px-3 text-xs font-medium whitespace-nowrap"
              style={{
                backgroundColor: 'var(--mp-card-raised)',
                borderColor: 'var(--mp-border-strong)',
                color: 'var(--mp-text)',
              }}
            >
              <X className="h-3.5 w-3.5" />
              <span>{t.cancel}</span>
            </button>
          )}
        </div>

        {/* Date & Shift */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="entryDate"
              className="block text-xs font-semibold"
              style={{ color: 'var(--mp-text-soft)' }}
            >
              {t.entryDate}
            </label>
            <input
              id="entryDate"
              type="date"
              value={rawDate}
              onChange={(e) => setRawDate(e.target.value)}
              className="mp-input mt-1.5 min-h-[48px] w-full rounded-xl px-3.5 font-mono text-sm tabular-nums"
            />
          </div>

          <div>
            <span
              className="block text-xs font-semibold"
              style={{ color: 'var(--mp-text-soft)' }}
            >
              {t.shift}
            </span>
            <div
              className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl border p-1"
              style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
            >
              {(['Morning', 'Evening'] as const).map((s) => {
                const active = shift === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setShift(s)}
                    className="min-h-[38px] rounded-lg px-2 text-xs font-bold transition-colors whitespace-nowrap"
                    style={
                      active
                        ? { backgroundColor: 'var(--mp-accent)', color: 'var(--mp-accent-ink)' }
                        : { color: 'var(--mp-muted)' }
                    }
                  >
                    {s === 'Morning' ? t.morning.split(' ')[0] : t.evening.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Animal Toggle */}
        <div className="mt-4">
          <span
            className="block text-xs font-semibold"
            style={{ color: 'var(--mp-text-soft)' }}
          >
            {t.animalType}
          </span>
          <div className="mt-1.5 grid grid-cols-2 gap-2.5">
            {(['Cow', 'Buffalo'] as const).map((a) => {
              const active = animal === a;
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAnimal(a)}
                  className="flex min-h-[48px] items-center justify-center rounded-xl border px-4 text-sm font-bold transition-colors whitespace-nowrap"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--mp-accent-soft)',
                          borderColor: 'var(--mp-accent)',
                          color: 'var(--mp-accent)',
                        }
                      : {
                          backgroundColor: 'var(--mp-input)',
                          borderColor: 'var(--mp-border)',
                          color: 'var(--mp-muted)',
                        }
                  }
                >
                  {a === 'Cow' ? t.cowLabel : t.buffaloLabel}
                </button>
              );
            })}
          </div>
        </div>

        {duplicateEntry && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-500/40 bg-red-950/35 p-3.5 text-sm text-red-100"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-red-300">{t.duplicateAlertTitle}</div>
                <p className="mt-0.5 text-xs text-red-200/90">
                  {t.duplicateAlertDesc} ({duplicateEntry.liter.toFixed(2)} L · Fat{' '}
                  {duplicateEntry.fat.toFixed(1)}% · {formatINR(duplicateEntry.total)})
                </p>
                <button
                  type="button"
                  onClick={() => onEditExisting(duplicateEntry)}
                  className="mt-2.5 min-h-[36px] rounded-lg border border-red-400/40 bg-red-900/40 px-3 text-xs font-semibold text-red-100"
                >
                  {t.viewExisting}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Liter & Fat */}
        <div className="mt-4 grid grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="entryLiter"
              className="block text-xs font-semibold"
              style={{ color: 'var(--mp-text-soft)' }}
            >
              {t.liter}
            </label>
            <input
              id="entryLiter"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              placeholder="10.50"
              value={literStr}
              onChange={(e) => {
                setLiterStr(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              className="mp-input mt-1.5 min-h-[48px] w-full rounded-xl px-3.5 font-mono text-base font-semibold tabular-nums"
            />
          </div>

          <div>
            <label
              htmlFor="entryFat"
              className="block text-xs font-semibold"
              style={{ color: 'var(--mp-text-soft)' }}
            >
              {t.fat}
            </label>
            <input
              id="entryFat"
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0"
              placeholder={animal === 'Cow' ? '4.5' : '6.8'}
              value={fatStr}
              onChange={(e) => {
                setFatStr(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              className="mp-input mt-1.5 min-h-[48px] w-full rounded-xl px-3.5 font-mono text-base font-semibold tabular-nums"
            />
          </div>
        </div>

        {/* Optional SNF */}
        <div className="mt-4">
          <label
            htmlFor="entrySnf"
            className="block text-xs font-semibold"
            style={{ color: 'var(--mp-text-soft)' }}
          >
            {t.snf}
          </label>
          <input
            id="entrySnf"
            type="number"
            inputMode="decimal"
            step="0.1"
            min="0"
            placeholder={t.snfPlaceholder}
            value={snfStr}
            onChange={(e) => {
              setSnfStr(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            className="mp-input mt-1.5 min-h-[46px] w-full rounded-xl px-3.5 font-mono text-sm tabular-nums"
          />
        </div>

        {avg7d.count >= 2 && (
          <div
            className="mt-3 flex items-center gap-1.5 text-xs tabular-nums"
            style={{ color: 'var(--mp-muted)' }}
          >
            <Info className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--mp-accent)' }} />
            <span>
              {t.sevenDayAvgHint} ({formatAnimalLabel(animal, settings.lang)}):{' '}
              <strong className="font-mono" style={{ color: 'var(--mp-text)' }}>
                {avg7d.avgLiter.toFixed(2)} L
              </strong>{' '}
              ·{' '}
              <strong className="font-mono" style={{ color: 'var(--mp-text)' }}>
                Fat {avg7d.avgFat.toFixed(1)}%
              </strong>
            </span>
          </div>
        )}

        {/* Inline Live Summary strip matching Screen 3 */}
        <div
          className="mt-4 rounded-xl border p-3.5 lg:hidden"
          style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
        >
          <div className="flex items-center justify-between text-xs">
            <span style={{ color: 'var(--mp-muted)' }}>{t.ratePerLiter}</span>
            <span className="font-mono font-semibold tabular-nums" style={{ color: 'var(--mp-text)' }}>
              {formatINR(rateCalc.rate)}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-sm font-semibold" style={{ color: 'var(--mp-text-soft)' }}>
              {t.totalAmount}
            </span>
            <span
              className="font-mono text-xl font-bold tabular-nums"
              style={{ color: 'var(--mp-gold)' }}
            >
              {formatINR(previewTotal)}
            </span>
          </div>
        </div>

        {unusualAlert.isUnusual && !duplicateEntry && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-amber-500/40 bg-amber-950/30 p-3.5 text-sm text-amber-100"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-amber-300">{t.unusualAlertTitle}</div>
                <p className="mt-0.5 text-xs text-amber-100/90">{t.unusualAlertDesc}</p>
                <ul className="mt-2 space-y-1 font-mono text-xs text-amber-200 tabular-nums">
                  {unusualAlert.reasons.map((r) => (
                    <li key={r.field}>
                      {r.field === 'liter' ? t.liter : t.fat}: {r.current}
                      {r.field === 'liter' ? ' L' : '%'} vs 7d avg {r.avg}
                      {r.field === 'liter' ? ' L' : '%'} ({r.pctDiff > 0 ? '+' : ''}
                      {r.pctDiff}%)
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-500/40 bg-red-950/35 px-3.5 py-2.5 text-xs font-medium text-red-200"
          >
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={Boolean(duplicateEntry)}
          className="mp-btn-accent mt-5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <CheckCircle2 className="h-5 w-5" />
          <span>
            {editingEntry
              ? t.updateEntry
              : unusualAlert.isUnusual && ackUnusual
              ? t.saveAnyway
              : t.saveEntry}
          </span>
        </button>
      </form>

      {/* Desktop Live Calculation Panel */}
      <aside className="mp-card rounded-2xl p-5 lg:col-span-5">
        <h3 className="text-sm font-bold" style={{ color: 'var(--mp-text)' }}>
          {t.formulaApplied}
        </h3>
        <p className="mt-1 font-mono text-xs" style={{ color: 'var(--mp-muted)' }}>
          {rateCalc.slabLabel ||
            (animal === 'Cow'
              ? `₹${settings.cowBase.toFixed(2)} + (Fat × ${settings.cowMult.toFixed(2)})`
              : t.buffaloRateTitle)}
        </p>

        <div className="mt-5 space-y-3 border-t pt-4" style={{ borderColor: 'var(--mp-border)' }}>
          <div className="flex items-center justify-between text-sm">
            <span style={{ color: 'var(--mp-muted)' }}>{t.ratePerLiter}</span>
            <span
              className="font-mono text-lg font-bold tabular-nums"
              style={{ color: 'var(--mp-accent)' }}
            >
              {formatINR(rateCalc.rate)}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span style={{ color: 'var(--mp-muted)' }}>{t.liter}</span>
            <span
              className="font-mono text-base font-medium tabular-nums"
              style={{ color: 'var(--mp-text)' }}
            >
              {literVal > 0 ? `${round2(literVal).toFixed(2)} L` : '0.00 L'}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span style={{ color: 'var(--mp-muted)' }}>{t.fat} / SNF</span>
            <span className="font-mono text-sm tabular-nums" style={{ color: 'var(--mp-text)' }}>
              {fatVal > 0 ? `${round1(fatVal).toFixed(1)}%` : '0.0%'} /{' '}
              {snfStr.trim() && safeNumber(snfStr, 0) > 0
                ? `${round1(safeNumber(snfStr)).toFixed(1)}%`
                : 'N/A'}
            </span>
          </div>

          <div
            className="flex items-baseline justify-between border-t pt-4"
            style={{ borderColor: 'var(--mp-border)' }}
          >
            <span className="text-sm font-bold" style={{ color: 'var(--mp-text)' }}>
              {t.totalAmount}
            </span>
            <span
              className="font-mono text-3xl font-bold tracking-tight tabular-nums"
              style={{ color: 'var(--mp-gold)' }}
            >
              {formatINR(previewTotal)}
            </span>
          </div>
        </div>

        {animal === 'Buffalo' && (
          <div className="mt-5 border-t pt-4" style={{ borderColor: 'var(--mp-border)' }}>
            <div className="text-xs font-semibold" style={{ color: 'var(--mp-muted)' }}>
              Buffalo 3-Slab Table
            </div>
            <div className="mt-2 divide-y font-mono text-xs tabular-nums" style={{ borderColor: 'var(--mp-border)' }}>
              {settings.buffaloSlabs.map((slab, idx) => {
                const prevMax =
                  idx === 0 ? 0 : safeNumber(settings.buffaloSlabs[idx - 1].maxFat, 0);
                const range =
                  slab.maxFat !== null
                    ? idx === 0
                      ? `≤ ${slab.maxFat.toFixed(1)}%`
                      : `${(prevMax + 0.1).toFixed(1)}–${slab.maxFat.toFixed(1)}%`
                    : `> ${prevMax.toFixed(1)}%`;
                const isActive = rateCalc.slabLabel.startsWith(slab.label);
                return (
                  <div
                    key={slab.id}
                    className="flex items-center justify-between py-2"
                    style={{
                      color: isActive ? 'var(--mp-accent)' : 'var(--mp-muted)',
                      fontWeight: isActive ? 700 : 400,
                      borderColor: 'var(--mp-border)',
                    }}
                  >
                    <span>
                      {slab.label} ({range})
                    </span>
                    <span>
                      ₹{slab.base.toFixed(2)} + Fat×{slab.multiplier.toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
