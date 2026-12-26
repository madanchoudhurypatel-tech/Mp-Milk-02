import { AlertTriangle, Camera, CheckCircle2, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  formatDateDDMMYYYY,
  formatINR,
  getNowTime12,
  getTodayISO,
  round1,
  round2,
  safeNumber,
} from '../lib/formatters';
import {
  applyAutoSlabFromEntry,
  calculateRate,
  checkUnusualEntry,
  findDuplicateEntry,
} from '../lib/rateEngine';
import type { AnimalType, AppSettings, MilkEntry, ShiftType } from '../types';

interface EntryModalProps {
  entries: MilkEntry[];
  settings: AppSettings;
  editingEntry: MilkEntry | null;
  prefill?: {
    rawDate?: string;
    shift?: ShiftType;
    animal: AnimalType;
    liter: number;
    fat: number;
    snf: string;
    rate?: number;
  } | null;
  onSaveEntry: (entry: MilkEntry, isUpdate: boolean, updatedSettings?: AppSettings, slabNote?: string) => void;
  onEditExisting: (entry: MilkEntry) => void;
  onOpenScan?: () => void;
  onClose: () => void;
}

export function EntryModal({
  entries,
  settings,
  editingEntry,
  prefill,
  onSaveEntry,
  onEditExisting,
  onOpenScan,
  onClose,
}: EntryModalProps) {
  const hi = settings.lang === 'hi';
  const defaultShift: ShiftType = new Date().getHours() >= 14 ? 'Evening' : 'Morning';

  const [rawDate, setRawDate] = useState(editingEntry?.rawDate ?? prefill?.rawDate ?? getTodayISO());
  const [shift, setShift] = useState<ShiftType>(editingEntry?.shift ?? prefill?.shift ?? defaultShift);
  const [animal, setAnimal] = useState<AnimalType>(
    editingEntry?.animal ?? prefill?.animal ?? 'Cow'
  );
  const [isHoliday, setIsHoliday] = useState(Boolean(editingEntry?.isHoliday));
  const [literStr, setLiterStr] = useState(
    editingEntry ? String(editingEntry.liter) : prefill ? String(prefill.liter) : ''
  );
  const [fatStr, setFatStr] = useState(
    editingEntry ? String(editingEntry.fat) : prefill ? String(prefill.fat) : ''
  );
  const [snfStr, setSnfStr] = useState(
    editingEntry
      ? editingEntry.snf === 'N/A'
        ? ''
        : String(editingEntry.snf)
      : prefill?.snf ?? ''
  );
  const [actualRateStr, setActualRateStr] = useState(
    editingEntry && !editingEntry.isHoliday
      ? String(editingEntry.rate)
      : prefill?.rate && prefill.rate > 0
      ? String(prefill.rate)
      : ''
  );
  const [autoUpdateSlab, setAutoUpdateSlab] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ackUnusual, setAckUnusual] = useState(false);

  const literVal = safeNumber(literStr, 0);
  const fatVal = safeNumber(fatStr, 0);
  const snfVal = snfStr.trim() ? safeNumber(snfStr, 0) : 'N/A';

  const calc = useMemo(
    () => calculateRate(animal, fatVal, settings, snfVal),
    [animal, fatVal, settings, snfVal]
  );

  const hasCustomRate = actualRateStr.trim() !== '' && safeNumber(actualRateStr, 0) > 0;
  const effectiveRate = hasCustomRate ? round2(safeNumber(actualRateStr, 0)) : calc.rate;
  const effectiveTotal = isHoliday ? 0 : round2(literVal * effectiveRate);

  const rateChanged =
    hasCustomRate && calc.rate > 0 && Math.abs(effectiveRate - calc.rate) >= 0.05;

  const duplicate = useMemo(
    () =>
      isHoliday
        ? undefined
        : findDuplicateEntry(entries, rawDate, shift, animal, editingEntry?.id),
    [entries, rawDate, shift, animal, editingEntry, isHoliday]
  );

  const unusual = useMemo(
    () =>
      isHoliday
        ? { isUnusual: false, reasons: [], sampleCount: 0 }
        : checkUnusualEntry(entries, animal, rawDate, literVal, fatVal, editingEntry?.id),
    [entries, animal, rawDate, literVal, fatVal, editingEntry, isHoliday]
  );

  useEffect(() => {
    setAckUnusual(false);
  }, [rawDate, shift, animal, literStr, fatStr]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!rawDate) {
      setErrorMsg(hi ? 'कृपया सही तारीख चुनें।' : 'Please select a valid date.');
      return;
    }

    if (isHoliday) {
      const holidayEntry: MilkEntry = {
        id: editingEntry?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        rawDate,
        date: formatDateDDMMYYYY(rawDate),
        time: editingEntry?.time ?? getNowTime12(),
        shift,
        animal,
        liter: 0,
        fat: 0,
        snf: 'N/A',
        rate: 0,
        total: 0,
        isHoliday: true,
        createdAt: editingEntry?.createdAt ?? Date.now(),
      };
      onSaveEntry(holidayEntry, Boolean(editingEntry));
      return;
    }

    const pLiter = parseFloat(literStr);
    const pFat = parseFloat(fatStr);
    if (!Number.isFinite(pLiter) || pLiter <= 0 || !Number.isFinite(pFat) || pFat <= 0) {
      setErrorMsg(
        hi
          ? 'कृपया लीटर (> 0) और Fat % (> 0) सही भरें।'
          : 'Please enter valid positive Liter (> 0) and Fat % (> 0).'
      );
      return;
    }

    let pSnf: number | 'N/A' = 'N/A';
    if (snfStr.trim() !== '') {
      const s = parseFloat(snfStr);
      if (!Number.isFinite(s) || s < 0) {
        setErrorMsg(hi ? 'SNF ऋणात्मक नहीं हो सकता।' : 'SNF cannot be negative.');
        return;
      }
      pSnf = s === 0 ? 'N/A' : round1(s);
    }

    if (duplicate) return;

    if (unusual.isUnusual && !ackUnusual) {
      setAckUnusual(true);
      return;
    }

    let nextSettings: AppSettings | undefined;
    let slabNote: string | undefined;

    if (rateChanged && autoUpdateSlab && settings.rateMode !== 'fixed') {
      const calibrated = applyAutoSlabFromEntry(animal, pFat, effectiveRate, settings);
      nextSettings = calibrated.nextSettings;
      slabNote = hi
        ? `Auto-Slab अपडेट: ${calibrated.label}`
        : `Auto-Slab updated: ${calibrated.label}`;
    }

    const entry: MilkEntry = {
      id: editingEntry?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      rawDate,
      date: formatDateDDMMYYYY(rawDate),
      time: editingEntry?.time ?? getNowTime12(),
      shift,
      animal,
      liter: round2(pLiter),
      fat: round1(pFat),
      snf: pSnf,
      rate: effectiveRate,
      total: round2(pLiter * effectiveRate),
      slabLabel: slabNote ?? calc.slabLabel,
      verified: editingEntry?.verified ?? false,
      isHoliday: false,
      createdAt: editingEntry?.createdAt ?? Date.now(),
    };

    onSaveEntry(entry, Boolean(editingEntry), nextSettings, slabNote);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingEntry ? 'Edit Entry' : 'Add Milk Entry'}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up mp-card-gold max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--mp-border)' }}>
          <div>
            <h3 className="text-base font-bold" style={{ color: 'var(--mp-gold)' }}>
              {editingEntry
                ? hi ? 'दूध एंट्री बदलें' : 'Edit Milk Entry'
                : hi ? '+ नई दूध एंट्री जोड़ें' : '+ Add Milk Entry'}
            </h3>
            <p className="font-mono text-[11px]" style={{ color: 'var(--mp-muted)' }}>
              {formatDateDDMMYYYY(rawDate)} · {editingEntry?.time ?? getNowTime12()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border"
            style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)', color: 'var(--mp-text)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!editingEntry && onOpenScan && (
          <button
            type="button"
            onClick={onOpenScan}
            className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border text-xs font-bold transition-colors hover:brightness-110"
            style={{
              backgroundColor: 'var(--mp-accent-soft)',
              borderColor: 'var(--mp-accent)',
              color: 'var(--mp-accent)',
            }}
          >
            <Camera className="h-4 w-4" />
            <span>
              {hi
                ? 'फोटो / PDF / वीडियो से ऑटो-एंट्री (AI Scan)'
                : 'Auto-Fill from Photo / PDF / Video (AI Scan)'}
            </span>
          </button>
        )}

        {/* Date & Shift */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold" style={{ color: 'var(--mp-text-soft)' }}>
              {hi ? 'तारीख' : 'Date'}
            </label>
            <input
              type="date"
              value={rawDate}
              onChange={(e) => setRawDate(e.target.value)}
              className="mp-input mt-1 min-h-[42px] w-full rounded-xl px-2.5 font-mono text-xs tabular-nums"
            />
          </div>
          <div>
            <span className="block text-[11px] font-semibold" style={{ color: 'var(--mp-text-soft)' }}>
              {hi ? 'शिफ्ट' : 'Shift'}
            </span>
            <div className="mt-1 grid grid-cols-2 gap-1 rounded-xl border p-0.5" style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}>
              {(['Morning', 'Evening'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setShift(s)}
                  className="min-h-[36px] rounded-lg text-xs font-bold"
                  style={
                    shift === s
                      ? { backgroundColor: 'var(--mp-accent)', color: 'var(--mp-accent-ink)' }
                      : { color: 'var(--mp-muted)' }
                  }
                >
                  {s === 'Morning' ? (hi ? 'सुबह' : 'AM') : (hi ? 'शाम' : 'PM')}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Holiday Toggle (छुट्टी - दूध नहीं गया) */}
        <label
          className="mt-3 flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5"
          style={{ backgroundColor: 'var(--mp-input)', borderColor: isHoliday ? 'var(--mp-gold)' : 'var(--mp-border)' }}
        >
          <span className="text-xs font-semibold" style={{ color: isHoliday ? 'var(--mp-gold)' : 'var(--mp-text-soft)' }}>
            {hi ? 'छुट्टी (दूध नहीं गया - ₹0.00)' : 'Holiday (No Milk Delivered - ₹0.00)'}
          </span>
          <input
            type="checkbox"
            checked={isHoliday}
            onChange={(e) => setIsHoliday(e.target.checked)}
            className="h-4 w-4 accent-[#f5c842]"
          />
        </label>

        {!isHoliday && (
          <>
            {/* Animal */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(['Cow', 'Buffalo'] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAnimal(a)}
                  className="min-h-[42px] rounded-xl border text-xs font-bold"
                  style={
                    animal === a
                      ? { background: 'var(--mp-gold-grad)', color: 'var(--mp-gold-ink)', borderColor: 'transparent' }
                      : { backgroundColor: 'var(--mp-input)', color: 'var(--mp-muted)', borderColor: 'var(--mp-border)' }
                  }
                >
                  {a === 'Cow' ? (hi ? 'गाय (Cow)' : 'Cow') : (hi ? 'भैंस (Buffalo)' : 'Buffalo')}
                </button>
              ))}
            </div>

            {duplicate && (
              <div role="alert" className="mt-3 rounded-xl border border-red-500/40 bg-red-950/35 p-3 text-xs text-red-100">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
                  <div>
                    <div className="font-bold text-red-300">
                      {hi ? 'डुप्लीकेट एंट्री रोकी गई!' : 'Duplicate Entry Blocked!'}
                    </div>
                    <p className="mt-0.5 text-red-200/90">
                      {hi
                        ? 'इस तारीख, शिफ्ट और पशु की एंट्री पहले से है।'
                        : 'An entry for this date, shift, and animal already exists.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => onEditExisting(duplicate)}
                      className="mt-2 rounded-lg border border-red-400/40 bg-red-900/50 px-2.5 py-1 font-bold text-red-100"
                    >
                      {hi ? 'पुरानी एंट्री बदलें' : 'Edit Existing'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Liter / Fat / SNF */}
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-medium" style={{ color: 'var(--mp-muted)' }}>
                  {hi ? 'लीटर' : 'Liter'}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="10.5"
                  value={literStr}
                  onChange={(e) => setLiterStr(e.target.value)}
                  className="mp-input mt-1 min-h-[44px] w-full rounded-xl px-2.5 font-mono text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium" style={{ color: 'var(--mp-muted)' }}>
                  Fat %
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0"
                  placeholder={animal === 'Cow' ? '4.5' : '6.8'}
                  value={fatStr}
                  onChange={(e) => setFatStr(e.target.value)}
                  className="mp-input mt-1 min-h-[44px] w-full rounded-xl px-2.5 font-mono text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium" style={{ color: 'var(--mp-muted)' }}>
                  SNF %
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0"
                  placeholder="N/A"
                  value={snfStr}
                  onChange={(e) => setSnfStr(e.target.value)}
                  className="mp-input mt-1 min-h-[44px] w-full rounded-xl px-2.5 font-mono text-sm font-bold tabular-nums"
                />
              </div>
            </div>

            {/* Optional Actual Rate Paid → Auto-Slab Calibration */}
            <div
              className="mt-3 rounded-xl border p-3"
              style={{ backgroundColor: 'var(--mp-input)', borderColor: rateChanged ? 'var(--mp-gold)' : 'var(--mp-border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-semibold" style={{ color: 'var(--mp-text-soft)' }}>
                  {hi ? 'आज का असली भाव (₹/L) — वैकल्पिक' : "Today's Actual Rate (₹/L) — Optional"}
                </label>
                <span className="font-mono text-[11px]" style={{ color: 'var(--mp-accent)' }}>
                  Auto: ₹{calc.rate.toFixed(2)}
                </span>
              </div>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder={calc.rate > 0 ? calc.rate.toFixed(2) : 'Auto-calculated'}
                value={actualRateStr}
                onChange={(e) => setActualRateStr(e.target.value)}
                className="mp-input mt-1.5 min-h-[40px] w-full rounded-lg px-3 font-mono text-sm font-bold tabular-nums"
              />
              {rateChanged && settings.rateMode !== 'fixed' && (
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px]" style={{ color: 'var(--mp-gold)' }}>
                  <input
                    type="checkbox"
                    checked={autoUpdateSlab}
                    onChange={(e) => setAutoUpdateSlab(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#f5c842]"
                  />
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {hi
                      ? 'इस भाव के अनुसार स्लैब अपने-आप अपडेट करें (Auto-Slab)'
                      : 'Auto-update Fat slab from this actual rate'}
                  </span>
                </label>
              )}
            </div>

            {unusual.isUnusual && !duplicate && (
              <div role="alert" className="mt-3 rounded-xl border border-amber-500/40 bg-amber-950/35 p-3 text-xs text-amber-100">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                  <div>
                    <div className="font-bold text-amber-300">
                      {hi ? 'असामान्य एंट्री अलर्ट' : 'Unusual Entry Alert'}
                    </div>
                    <ul className="mt-1 space-y-0.5 font-mono text-[11px] text-amber-200 tabular-nums">
                      {unusual.reasons.map((r) => (
                        <li key={r.field}>
                          {r.field}: {r.current} vs 7d avg {r.avg} ({r.pctDiff > 0 ? '+' : ''}
                          {r.pctDiff}%)
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Live Total Bar */}
            <div
              className="mt-3 flex items-center justify-between rounded-xl border px-3.5 py-2.5"
              style={{ backgroundColor: 'var(--mp-card-raised)', borderColor: 'var(--mp-border)' }}
            >
              <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--mp-accent)' }}>
                {hi ? 'भाव:' : 'Rate:'} ₹{effectiveRate.toFixed(2)}/L
              </span>
              <span className="font-mono text-lg font-bold tabular-nums" style={{ color: 'var(--mp-gold)' }}>
                {formatINR(effectiveTotal)}
              </span>
            </div>
          </>
        )}

        {errorMsg && (
          <div role="alert" className="mt-3 rounded-xl border border-red-500/40 bg-red-950/35 px-3 py-2 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={Boolean(duplicate)}
          className="mp-btn-gold mt-4 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold disabled:opacity-40"
        >
          <CheckCircle2 className="h-5 w-5" />
          <span>
            {editingEntry
              ? hi ? 'एंट्री अपडेट करें' : 'Update Entry'
              : unusual.isUnusual && ackUnusual
              ? hi ? 'फिर भी सेव करें' : 'Save Anyway'
              : hi ? 'एंट्री सेव करें' : 'Save Entry'}
          </span>
        </button>
      </form>
    </div>
  );
}
