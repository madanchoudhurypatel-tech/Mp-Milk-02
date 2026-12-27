import {
  AlertTriangle,
  Bot,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  FileText,
  MessageCircle,
  Pencil,
  ReceiptText,
  Save,
  SlidersHorizontal,
  Sun,
  Sunset,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  addDaysToISO,
  buildCycleWhatsAppSlip,
  buildEntryWhatsAppSlip,
  formatDateDDMMYYYY,
  formatINR,
  formatMonthLabel,
  formatSnf,
  getCurrentMonthISO,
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
  getDailyStreak,
  getTenDayDelta,
} from '../lib/rateEngine';
import type {
  AnimalType,
  AppSettings,
  BillingCycleSummary,
  MilkEntry,
  ShiftType,
} from '../types';

interface HomeViewProps {
  entries: MilkEntry[];
  settings: AppSettings;
  onSaveEntry: (
    entry: MilkEntry,
    isUpdate: boolean,
    updatedSettings?: AppSettings,
    slabNote?: string
  ) => void;
  onEditEntry: (entry: MilkEntry) => void;
  onPreviewSlip: (title: string, message: string) => void;
  onOpenPdf: (payload: {
    monthLabel: string;
    entries: MilkEntry[];
    totalLiter: number;
    totalAmount: number;
  }) => void;
  onOpenCalendar: () => void;
  onOpenHisab: () => void;
  onOpenAi: () => void;
  onOpenScan: () => void;
}

function getDefaultShift(): ShiftType {
  const hour = new Date().getHours();
  return hour < 14 ? 'Morning' : 'Evening';
}

export function HomeView({
  entries,
  settings,
  onSaveEntry,
  onEditEntry,
  onPreviewSlip,
  onOpenPdf,
  onOpenCalendar,
  onOpenHisab,
  onOpenAi,
  onOpenScan,
}: HomeViewProps) {
  const hi = settings.lang === 'hi';
  const todayISO = getTodayISO();

  // Entry Console state
  const [rawDate, setRawDate] = useState(todayISO);
  const [animal, setAnimal] = useState<AnimalType>('Cow');
  const [shift, setShift] = useState<ShiftType>(getDefaultShift);
  const [isHoliday, setIsHoliday] = useState(false);
  const [literStr, setLiterStr] = useState('');
  const [fatStr, setFatStr] = useState('');
  const [snfStr, setSnfStr] = useState('');
  const [showOverride, setShowOverride] = useState(false);
  const [actualRateStr, setActualRateStr] = useState('');
  const [autoSlabChecked, setAutoSlabChecked] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<MilkEntry | null>(null);

  // Recent log filter
  const [logFilter, setLogFilter] = useState<'all' | AnimalType>('all');

  const literVal = Math.max(0, safeNumber(literStr, 0));
  const fatVal = Math.max(0, safeNumber(fatStr, 0));
  const snfVal: number | 'N/A' = snfStr.trim() ? safeNumber(snfStr, 0) : 'N/A';

  const rateCalc = useMemo(
    () => calculateRate(animal, fatVal, settings, snfVal),
    [animal, fatVal, settings, snfVal]
  );

  const overrideVal = actualRateStr.trim() ? safeNumber(actualRateStr, 0) : 0;
  const effectiveRate = isHoliday
    ? 0
    : overrideVal > 0
    ? round2(overrideVal)
    : rateCalc.rate;
  const totalAmount = isHoliday ? 0 : round2(literVal * effectiveRate);

  const duplicate = useMemo(
    () => findDuplicateEntry(entries, rawDate, shift, animal, null),
    [entries, rawDate, shift, animal]
  );

  const unusual = useMemo(
    () =>
      isHoliday
        ? { isUnusual: false, reasons: [], sampleCount: 0 }
        : checkUnusualEntry(entries, animal, rawDate, literVal, fatVal, null),
    [entries, animal, rawDate, literVal, fatVal, isHoliday]
  );

  // 10-Day Rolling Summary (today - 9 days through today)
  const tenDayStart = useMemo(() => addDaysToISO(todayISO, -9), [todayISO]);
  const tenDayEntries = useMemo(
    () => entries.filter((e) => e.rawDate >= tenDayStart && e.rawDate <= todayISO),
    [entries, tenDayStart, todayISO]
  );

  const tenDaySummary = useMemo(() => {
    const active = tenDayEntries.filter((e) => !e.isHoliday && e.liter > 0);
    const totalLiter = round1(active.reduce((s, e) => s + safeNumber(e.liter), 0));
    const totalAmountVal = round2(active.reduce((s, e) => s + safeNumber(e.total), 0));
    const cowLiter = round1(
      active.filter((e) => e.animal === 'Cow').reduce((s, e) => s + safeNumber(e.liter), 0)
    );
    const bufLiter = round1(
      active.filter((e) => e.animal === 'Buffalo').reduce((s, e) => s + safeNumber(e.liter), 0)
    );
    const avgFat = active.length
      ? round1(active.reduce((s, e) => s + safeNumber(e.fat), 0) / active.length)
      : 0;
    const avgRate = totalLiter > 0 ? round2(totalAmountVal / totalLiter) : 0;
    const cowPct = totalLiter > 0 ? Math.min(100, Math.round((cowLiter / totalLiter) * 100)) : 50;
    const bufPct = totalLiter > 0 ? 100 - cowPct : 50;
    return {
      count: tenDayEntries.length,
      totalLiter,
      totalAmount: totalAmountVal,
      cowLiter,
      bufLiter,
      avgFat,
      avgRate,
      cowPct,
      bufPct,
    };
  }, [tenDayEntries]);

  const streak = useMemo(() => getDailyStreak(entries, todayISO), [entries, todayISO]);
  const delta10 = useMemo(() => getTenDayDelta(entries, todayISO), [entries, todayISO]);

  const recentEntries = useMemo(() => {
    const list = logFilter === 'all' ? entries : entries.filter((e) => e.animal === logFilter);
    return list.slice(0, 4);
  }, [entries, logFilter]);

  const formulaReadout = isHoliday
    ? hi
      ? 'छुट्टी — शून्य दूध प्रविष्टि'
      : 'Holiday — zero milk record'
    : overrideVal > 0
    ? `${hi ? 'असली भाव' : 'Actual Rate'}: ₹${effectiveRate.toFixed(2)}/L`
    : rateCalc.slabLabel
    ? rateCalc.slabLabel
    : animal === 'Cow'
    ? `Cow: ₹${settings.cowBase.toFixed(2)} + Fat × ${settings.cowMult.toFixed(2)}`
    : hi
    ? 'भैंस 3-स्लैब ऑटो रेट सक्रिय'
    : 'Buffalo 3-slab auto rate active';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (duplicate) {
      setFormError(
        hi
          ? `${formatDateDDMMYYYY(rawDate)} (${shift === 'Morning' ? 'सुबह' : 'शाम'} · ${
              animal === 'Cow' ? 'गाय' : 'भैंस'
            }) की एंट्री पहले से मौजूद है।`
          : `An entry for ${formatDateDDMMYYYY(rawDate)} (${shift} · ${animal}) already exists.`
      );
      return;
    }

    if (!isHoliday) {
      if (literVal <= 0) {
        setFormError(hi ? 'कृपया सही लीटर (Liter) दर्ज करें।' : 'Please enter a valid litre value.');
        return;
      }
      if (settings.rateMode !== 'fixed' && fatVal <= 0 && overrideVal <= 0) {
        setFormError(hi ? 'कृपया Fat % या असली भाव दर्ज करें।' : 'Please enter Fat % or actual rate.');
        return;
      }
    }

    const nowTime = getNowTime12();
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `mp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const entry: MilkEntry = {
      id,
      rawDate,
      date: formatDateDDMMYYYY(rawDate),
      time: nowTime,
      shift,
      animal,
      liter: isHoliday ? 0 : round2(literVal),
      fat: isHoliday ? 0 : round1(fatVal),
      snf: isHoliday || snfVal === 'N/A' ? 'N/A' : round1(snfVal),
      rate: isHoliday ? 0 : effectiveRate,
      total: isHoliday ? 0 : totalAmount,
      slabLabel: isHoliday
        ? 'Holiday'
        : overrideVal > 0
        ? `Manual ₹${effectiveRate.toFixed(2)}/L`
        : rateCalc.slabLabel,
      verified: false,
      isHoliday,
      createdAt: Date.now(),
    };

    let nextSettings: AppSettings | undefined;
    let slabNote: string | undefined;
    if (!isHoliday && overrideVal > 0 && fatVal > 0 && autoSlabChecked && settings.rateMode !== 'fixed') {
      const calibrated = applyAutoSlabFromEntry(animal, fatVal, overrideVal, settings);
      nextSettings = calibrated.nextSettings;
      slabNote = calibrated.label;
    }

    onSaveEntry(entry, false, nextSettings, slabNote);
    setLastSaved(entry);
    setLiterStr('');
    setFatStr('');
    setSnfStr('');
    setActualRateStr('');
    setIsHoliday(false);
    setShowOverride(false);
  };

  const handleShareWhatsApp = () => {
    if (lastSaved && !lastSaved.isHoliday) {
      onPreviewSlip(
        hi ? `MP Milk पर्ची — ${lastSaved.date}` : `MP Milk Slip — ${lastSaved.date}`,
        buildEntryWhatsAppSlip(lastSaved, settings)
      );
      return;
    }
    const rangeLabel = `${formatDateDDMMYYYY(tenDayStart)} – ${formatDateDDMMYYYY(todayISO)}`;
    const cycleObj: BillingCycleSummary = {
      key: 'rolling-10',
      label: 'Last 10 Days',
      rangeLabel,
      daysCount: 10,
      entries: tenDayEntries,
      totalLiter: tenDaySummary.totalLiter,
      totalAmount: tenDaySummary.totalAmount,
      avgFat: tenDaySummary.avgFat,
      avgRate: tenDaySummary.avgRate,
      cowLiter: tenDaySummary.cowLiter,
      cowAmount: round2(
        tenDayEntries
          .filter((e) => !e.isHoliday && e.animal === 'Cow')
          .reduce((s, e) => s + safeNumber(e.total), 0)
      ),
      buffaloLiter: tenDaySummary.bufLiter,
      buffaloAmount: round2(
        tenDayEntries
          .filter((e) => !e.isHoliday && e.animal === 'Buffalo')
          .reduce((s, e) => s + safeNumber(e.total), 0)
      ),
    };
    onPreviewSlip(
      hi ? '10 दिन का बिल पर्ची' : '10-Day Bill Slip',
      buildCycleWhatsAppSlip(cycleObj, formatMonthLabel(getCurrentMonthISO(), settings.lang), settings)
    );
  };

  const handleOpenTenDayPdf = () => {
    onOpenPdf({
      monthLabel: `${formatDateDDMMYYYY(tenDayStart)} – ${formatDateDDMMYYYY(todayISO)}`,
      entries: tenDayEntries,
      totalLiter: tenDaySummary.totalLiter,
      totalAmount: tenDaySummary.totalAmount,
    });
  };

  const isCow = animal === 'Cow';

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
      {/* =================================================================
          LEFT / TOP: MAIN DAIRY WEIGHING & FAT-TESTING CONSOLE
          ================================================================= */}
      <section
        aria-label={hi ? 'मुख्य दूध एंट्री कंसोल' : 'Main Entry Console'}
        className="hw-chassis-gold relative rounded-2xl p-4 sm:p-5 lg:col-span-7"
      >
        {/* Subtle Corner Machined Chassis Screws */}
        <span className="hw-screw pointer-events-none absolute top-2.5 left-2.5" aria-hidden="true" />
        <span className="hw-screw pointer-events-none absolute top-2.5 right-2.5" aria-hidden="true" />
        <span className="hw-screw pointer-events-none absolute bottom-2.5 left-2.5" aria-hidden="true" />
        <span className="hw-screw pointer-events-none absolute bottom-2.5 right-2.5" aria-hidden="true" />

        {/* Console Header Row — Unboxed Metadata + Holiday Toggle + AI Scan */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <h1
              className="text-base font-bold tracking-tight sm:text-lg"
              style={{ color: 'var(--mp-chrome)' }}
            >
              {hi ? 'दूध वजन व फैट कंसोल' : 'Dairy Entry Console'}
            </h1>
            <div
              className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px] tabular-nums"
              style={{ color: 'var(--mp-muted)' }}
            >
              <span>{formatDateDDMMYYYY(rawDate)}</span>
              <span aria-hidden="true">·</span>
              <span>{shift === 'Morning' ? (hi ? 'सुबह' : 'Morning') : hi ? 'शाम' : 'Evening'}</span>
              <span aria-hidden="true">·</span>
              <span>{isCow ? (hi ? 'गाय' : 'Cow') : hi ? 'भैंस' : 'Buffalo'}</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsHoliday((v) => !v);
                setFormError(null);
              }}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-bold whitespace-nowrap ${
                isHoliday ? 'hw-btn-gold' : 'hw-btn'
              }`}
              aria-pressed={isHoliday}
            >
              <span>{hi ? 'छुट्टी' : 'Holiday'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenScan}
              className="hw-btn flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-bold whitespace-nowrap"
              style={{ color: 'var(--mp-accent-hover)' }}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>{hi ? 'स्कैन' : 'Scan'}</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3.5">
          {/* Physical Sliding Switch Row: Cow vs Buffalo & Morning vs Evening */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Heavy Sliding Switch: Cow (गाय) vs Buffalo (भैंस) */}
            <div>
              <div
                className="mb-1.5 px-0.5 text-[11px] font-semibold"
                style={{ color: 'var(--mp-muted)' }}
              >
                {hi ? 'पशु चुनें' : 'Animal Type'}
              </div>
              <div
                role="radiogroup"
                aria-label={hi ? 'गाय या भैंस चुनें' : 'Select Cow or Buffalo'}
                className="hw-switch-track relative grid h-12 w-full grid-cols-2 rounded-xl p-1"
              >
                <span
                  aria-hidden="true"
                  className={`${
                    isCow ? 'hw-switch-thumb-emerald' : 'hw-switch-thumb-gold'
                  } pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg`}
                  style={{
                    transform: isCow ? 'translateX(0%)' : 'translateX(100%)',
                  }}
                />
                <button
                  type="button"
                  role="radio"
                  aria-checked={isCow}
                  onClick={() => {
                    setAnimal('Cow');
                    setFormError(null);
                  }}
                  className="relative z-10 flex items-center justify-center rounded-lg text-xs font-extrabold whitespace-nowrap transition-colors sm:text-[13px]"
                  style={{
                    color: isCow ? 'var(--mp-accent-ink)' : 'var(--mp-muted)',
                  }}
                >
                  {hi ? 'गाय (Cow)' : 'Cow (गाय)'}
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!isCow}
                  onClick={() => {
                    setAnimal('Buffalo');
                    setFormError(null);
                  }}
                  className="relative z-10 flex items-center justify-center rounded-lg text-xs font-extrabold whitespace-nowrap transition-colors sm:text-[13px]"
                  style={{
                    color: !isCow ? 'var(--mp-gold-ink)' : 'var(--mp-muted)',
                  }}
                >
                  {hi ? 'भैंस (Buffalo)' : 'Buffalo (भैंस)'}
                </button>
              </div>
            </div>

            {/* Heavy Sliding Switch: Morning vs Evening */}
            <div>
              <div
                className="mb-1.5 px-0.5 text-[11px] font-semibold"
                style={{ color: 'var(--mp-muted)' }}
              >
                {hi ? 'शिफ्ट चुनें' : 'Shift'}
              </div>
              <div
                role="radiogroup"
                aria-label={hi ? 'सुबह या शाम शिफ्ट' : 'Select Morning or Evening shift'}
                className="hw-switch-track relative grid h-12 w-full grid-cols-2 rounded-xl p-1"
              >
                <span
                  aria-hidden="true"
                  className="hw-switch-thumb pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg"
                  style={{
                    transform: shift === 'Morning' ? 'translateX(0%)' : 'translateX(100%)',
                  }}
                />
                <button
                  type="button"
                  role="radio"
                  aria-checked={shift === 'Morning'}
                  onClick={() => {
                    setShift('Morning');
                    setFormError(null);
                  }}
                  className="relative z-10 flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors sm:text-[13px]"
                  style={{
                    color: shift === 'Morning' ? 'var(--mp-gold-bright)' : 'var(--mp-muted)',
                  }}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>{hi ? 'सुबह' : 'Morning'}</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={shift === 'Evening'}
                  onClick={() => {
                    setShift('Evening');
                    setFormError(null);
                  }}
                  className="relative z-10 flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors sm:text-[13px]"
                  style={{
                    color: shift === 'Evening' ? 'var(--mp-accent-hover)' : 'var(--mp-muted)',
                  }}
                >
                  <Sunset className="h-3.5 w-3.5" />
                  <span>{hi ? 'शाम' : 'Evening'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Recessed Digital Readout Inputs: Litre, Fat %, SNF % */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {/* Litre Input Window */}
            <label className="block">
              <div className="mb-1 flex items-baseline justify-between px-0.5">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--mp-text-soft)' }}>
                  {hi ? 'लीटर' : 'Litre'}
                </span>
                <span className="font-mono text-[10px]" style={{ color: 'var(--mp-muted)' }}>
                  L
                </span>
              </div>
              <div className="hw-lcd-input flex min-h-[58px] items-center rounded-xl px-2.5">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  disabled={isHoliday}
                  placeholder="0.00"
                  value={isHoliday ? '' : literStr}
                  onChange={(e) => {
                    setLiterStr(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full bg-transparent text-right font-mono text-xl font-bold tracking-tight tabular-nums placeholder:text-[#44524c] focus:outline-none disabled:opacity-40 sm:text-2xl"
                  style={{ color: '#e6f0ec' }}
                />
              </div>
            </label>

            {/* Fat % Input Window */}
            <label className="block">
              <div className="mb-1 flex items-baseline justify-between px-0.5">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--mp-text-soft)' }}>
                  Fat
                </span>
                <span className="font-mono text-[10px]" style={{ color: 'var(--mp-muted)' }}>
                  %
                </span>
              </div>
              <div className="hw-lcd-input flex min-h-[58px] items-center rounded-xl px-2.5">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0"
                  max="15"
                  disabled={isHoliday}
                  placeholder="0.0"
                  value={isHoliday ? '' : fatStr}
                  onChange={(e) => {
                    setFatStr(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full bg-transparent text-right font-mono text-xl font-bold tracking-tight tabular-nums placeholder:text-[#44524c] focus:outline-none disabled:opacity-40 sm:text-2xl"
                  style={{ color: '#e6f0ec' }}
                />
              </div>
            </label>

            {/* SNF % Input Window (Optional) */}
            <label className="block">
              <div className="mb-1 flex items-baseline justify-between px-0.5">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--mp-text-soft)' }}>
                  SNF
                </span>
                <span className="font-mono text-[10px]" style={{ color: 'var(--mp-muted)' }}>
                  {hi ? 'वैक.' : 'opt.'}
                </span>
              </div>
              <div className="hw-lcd-input flex min-h-[58px] items-center rounded-xl px-2.5">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0"
                  max="15"
                  disabled={isHoliday}
                  placeholder="N/A"
                  value={isHoliday ? '' : snfStr}
                  onChange={(e) => setSnfStr(e.target.value)}
                  className="w-full bg-transparent text-right font-mono text-xl font-bold tracking-tight tabular-nums placeholder:text-[#44524c] focus:outline-none disabled:opacity-40 sm:text-2xl"
                  style={{ color: '#e6f0ec' }}
                />
              </div>
            </label>
          </div>

          {/* Slim Date & Optional Rate Override / Auto-Slab Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2">
              <span className="text-[11px] font-medium" style={{ color: 'var(--mp-muted)' }}>
                {hi ? 'तारीख' : 'Date'}
              </span>
              <input
                type="date"
                value={rawDate}
                onChange={(e) => {
                  setRawDate(e.target.value || todayISO);
                  setFormError(null);
                }}
                className="mp-input min-h-[38px] rounded-lg px-2.5 font-mono text-xs font-semibold tabular-nums"
              />
            </label>

            {!isHoliday && (
              <button
                type="button"
                onClick={() => setShowOverride((v) => !v)}
                className="hw-btn flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold whitespace-nowrap"
                style={{ color: showOverride || overrideVal > 0 ? 'var(--mp-gold-bright)' : 'var(--mp-text-soft)' }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{hi ? 'असली भाव / Auto-Slab' : 'Actual Rate / Slab'}</span>
              </button>
            )}
          </div>

          {!isHoliday && showOverride && (
            <div className="hw-well flex flex-col gap-2 rounded-xl p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold whitespace-nowrap" style={{ color: 'var(--mp-muted)' }}>
                  {hi ? 'आज का भाव (₹/L)' : 'Actual Rate (₹/L)'}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder={rateCalc.rate > 0 ? rateCalc.rate.toFixed(2) : '0.00'}
                  value={actualRateStr}
                  onChange={(e) => setActualRateStr(e.target.value)}
                  className="hw-lcd-input min-h-[38px] w-28 rounded-lg px-2.5 text-right font-mono text-sm font-bold tabular-nums focus:outline-none"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-[11px]" style={{ color: 'var(--mp-text-soft)' }}>
                <input
                  type="checkbox"
                  checked={autoSlabChecked}
                  onChange={(e) => setAutoSlabChecked(e.target.checked)}
                  className="h-4 w-4 accent-[#d9b25f]"
                />
                <span>{hi ? 'स्लैब ऑटो-अपडेट करें' : 'Auto-update rate slab'}</span>
              </label>
            </div>
          )}

          {/* Backlit Hardware LCD Readout Panel: Live Rate/L & Total Amount (₹) */}
          <div
            className={`${isCow ? 'hw-lcd-emerald' : 'hw-lcd-amber'} rounded-xl p-3.5 sm:p-4`}
            aria-live="polite"
          >
            <div className="flex items-end justify-between gap-3">
              {/* Rate / Litre */}
              <div className="min-w-0">
                <div
                  className="font-mono text-[10px] font-semibold tracking-wider uppercase"
                  style={{
                    color: isCow ? 'var(--mp-lcd-emerald-sub)' : 'var(--mp-lcd-amber-sub)',
                  }}
                >
                  {hi ? 'रेट / लीटर' : 'Rate / Litre'}
                </div>
                <div
                  className="mt-0.5 font-mono text-2xl font-bold tracking-tight tabular-nums sm:text-[28px]"
                  style={{
                    color: isCow ? 'var(--mp-lcd-emerald-ink)' : 'var(--mp-lcd-amber-ink)',
                  }}
                >
                  ₹{effectiveRate.toFixed(2)}
                </div>
              </div>

              {/* Divider Line */}
              <div
                className="h-10 w-px shrink-0 opacity-25"
                style={{
                  backgroundColor: isCow ? 'var(--mp-lcd-emerald-ink)' : 'var(--mp-lcd-amber-ink)',
                }}
                aria-hidden="true"
              />

              {/* Total Amount */}
              <div className="min-w-0 text-right">
                <div
                  className="font-mono text-[10px] font-semibold tracking-wider uppercase"
                  style={{
                    color: isCow ? 'var(--mp-lcd-emerald-sub)' : 'var(--mp-lcd-amber-sub)',
                  }}
                >
                  {hi ? 'कुल रकम (Total)' : 'Total Amount'}
                </div>
                <div
                  className="mt-0.5 truncate font-mono text-2xl font-bold tracking-tight tabular-nums sm:text-[32px]"
                  style={{
                    color: isCow ? 'var(--mp-lcd-emerald-ink)' : 'var(--mp-lcd-amber-ink)',
                  }}
                >
                  {formatINR(totalAmount)}
                </div>
              </div>
            </div>

            <div
              className="mt-2.5 border-t pt-2 font-mono text-[11px] tabular-nums"
              style={{
                borderColor: isCow
                  ? 'rgba(127, 193, 162, 0.2)'
                  : 'rgba(217, 178, 95, 0.22)',
                color: isCow ? 'var(--mp-lcd-emerald-sub)' : 'var(--mp-lcd-amber-sub)',
              }}
            >
              {formulaReadout}
            </div>
          </div>

          {/* Duplicate Entry Warning */}
          {duplicate && (
            <div className="hw-well flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#b45309]/60 px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-[#f6d58e]">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#d9a23b]" />
                <span className="truncate">
                  {hi
                    ? `${duplicate.date} (${duplicate.shift === 'Morning' ? 'सुबह' : 'शाम'} · ${
                        duplicate.animal === 'Cow' ? 'गाय' : 'भैंस'
                      }) पहले से सेव है (${duplicate.liter.toFixed(1)} L)`
                    : `Duplicate: ${duplicate.date} ${duplicate.shift} ${duplicate.animal} (${duplicate.liter.toFixed(1)} L)`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onEditEntry(duplicate)}
                className="hw-btn flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold whitespace-nowrap"
                style={{ color: 'var(--mp-gold-bright)' }}
              >
                <Pencil className="h-3 w-3" />
                <span>{hi ? 'बदलें' : 'Edit'}</span>
              </button>
            </div>
          )}

          {/* 7-Day Unusual Entry Alert */}
          {!duplicate && unusual.isUnusual && (
            <div className="hw-well flex items-start gap-2 rounded-xl border border-[#b45309]/50 px-3 py-2 text-[11px] text-[#f2d084]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d9a23b]" />
              <span>
                {hi ? 'ध्यान दें (7 दिन के औसत से अलग): ' : '7-day unusual reading: '}
                {unusual.reasons
                  .map((r) =>
                    r.field === 'liter'
                      ? `${hi ? 'लीटर' : 'Liter'} ${r.current}L (${hi ? 'औसत' : 'avg'} ${r.avg}L)`
                      : `Fat ${r.current}% (${hi ? 'औसत' : 'avg'} ${r.avg}%)`
                  )
                  .join(' · ')}
              </span>
            </div>
          )}

          {/* Inline Form Validation Message */}
          {formError && (
            <p className="px-1 text-xs font-semibold text-[#f3a6a6]" role="alert">
              {formError}
            </p>
          )}

          {/* Heavy 3D Raised "Save Entry" Button (80ms tactile press) */}
          <button
            type="submit"
            className="hw-btn-gold flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl px-6 text-base font-extrabold tracking-wide"
          >
            <Save className="h-5 w-5" strokeWidth={2.4} />
            <span>{hi ? 'एंट्री सेव करें' : 'Save Entry'}</span>
          </button>

          {/* Compact Post-Save Quick Slip Share Strip */}
          {lastSaved && (
            <div className="hw-well flex items-center justify-between gap-2 rounded-xl px-3 py-2">
              <div className="flex min-w-0 items-center gap-2 text-xs">
                <Check className="h-4 w-4 shrink-0" style={{ color: 'var(--mp-accent-hover)' }} />
                <span className="truncate font-mono tabular-nums" style={{ color: 'var(--mp-chrome)' }}>
                  {lastSaved.isHoliday
                    ? hi
                      ? `${lastSaved.date} छुट्टी सेव`
                      : `${lastSaved.date} Holiday saved`
                    : `${lastSaved.liter.toFixed(1)} L · ${formatINR(lastSaved.total)}`}
                </span>
              </div>
              {!lastSaved.isHoliday && (
                <button
                  type="button"
                  onClick={() =>
                    onPreviewSlip(
                      hi ? `MP Milk पर्ची — ${lastSaved.date}` : `MP Milk Slip — ${lastSaved.date}`,
                      buildEntryWhatsAppSlip(lastSaved, settings)
                    )
                  }
                  className="hw-btn-emerald flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold whitespace-nowrap"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>{hi ? 'पर्ची भेजें' : 'Share Slip'}</span>
                </button>
              )}
            </div>
          )}
        </form>
      </section>

      {/* =================================================================
          RIGHT / BOTTOM: 10-DAY SUMMARY GAUGE & ACTION BAR
          ================================================================= */}
      <div className="space-y-4 lg:col-span-5">
        {/* Recessed Metallic 10-Day Summary Gauge Card */}
        <section
          aria-label={hi ? '10 दिन का सारांश' : '10-Day Summary'}
          className="hw-chassis rounded-2xl p-4 sm:p-5"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold tracking-tight" style={{ color: 'var(--mp-chrome)' }}>
              {hi ? '10 दिन का मीटर' : '10-Day Summary'}
            </h2>
            <span className="font-mono text-[10px] tabular-nums" style={{ color: 'var(--mp-muted)' }}>
              {tenDayStart.slice(5)} → {todayISO.slice(5)}
            </span>
          </div>

          {/* Recessed Dual Numeric Gauge */}
          <div className="hw-well mt-3 grid grid-cols-2 gap-3 rounded-xl p-3.5">
            <div>
              <div className="text-[10px] font-semibold" style={{ color: 'var(--mp-muted)' }}>
                {hi ? 'कुल दूध (10 दिन)' : 'Total Litres'}
              </div>
              <div
                className="mt-0.5 font-mono text-2xl font-bold tracking-tight tabular-nums"
                style={{ color: 'var(--mp-chrome)' }}
              >
                {tenDaySummary.totalLiter.toFixed(1)}
                <span className="ml-1 text-xs font-semibold" style={{ color: 'var(--mp-muted)' }}>
                  L
                </span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-semibold" style={{ color: 'var(--mp-muted)' }}>
                {hi ? 'कुल कमाई (10 दिन)' : 'Total Earnings'}
              </div>
              <div
                className="mt-0.5 font-mono text-xl font-bold tracking-tight tabular-nums sm:text-2xl"
                style={{ color: 'var(--mp-gold-bright)' }}
              >
                {formatINR(tenDaySummary.totalAmount)}
              </div>
            </div>
          </div>

          {/* Recessed Physical Cow / Buffalo Split Gauge Bar */}
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
              <span style={{ color: 'var(--mp-accent-hover)' }}>
                {hi ? 'गाय' : 'Cow'} {tenDaySummary.cowLiter.toFixed(1)}L
              </span>
              <span style={{ color: 'var(--mp-gold)' }}>
                {hi ? 'भैंस' : 'Buffalo'} {tenDaySummary.bufLiter.toFixed(1)}L
              </span>
            </div>
            <div className="hw-gauge-track flex h-3 w-full overflow-hidden rounded-full p-0.5">
              <div
                className="h-full rounded-l-full transition-all duration-300"
                style={{
                  width: `${tenDaySummary.totalLiter > 0 ? tenDaySummary.cowPct : 0}%`,
                  backgroundImage: 'var(--mp-accent-grad)',
                }}
              />
              <div
                className="h-full rounded-r-full transition-all duration-300"
                style={{
                  width: `${tenDaySummary.totalLiter > 0 ? tenDaySummary.bufPct : 0}%`,
                  backgroundImage: 'var(--mp-gold-grad)',
                }}
              />
            </div>
          </div>

          {/* Unboxed Metadata Readout Row */}
          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t pt-2.5 font-mono text-[11px] tabular-nums"
            style={{ borderColor: 'var(--mp-border)', color: 'var(--mp-muted)' }}
          >
            <span>
              {tenDaySummary.count} {hi ? 'एंट्री' : 'entries'} · {hi ? 'औसत Fat' : 'Avg Fat'}{' '}
              {tenDaySummary.avgFat.toFixed(1)}%
            </span>
            <span>
              {hi ? 'स्ट्रीक' : 'Streak'} {streak}d ·{' '}
              <span style={{ color: delta10 >= 0 ? 'var(--mp-accent-hover)' : '#e6a0a0' }}>
                {delta10 >= 0 ? '+' : ''}
                {delta10.toFixed(1)}L
              </span>
            </span>
          </div>

          {/* Physical Raised Icon Action Bar: WhatsApp Slip, A4 PDF Report, History/Calendar */}
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="hw-btn-emerald flex min-h-[70px] flex-col items-center justify-center gap-1.5 rounded-xl px-2 text-center"
            >
              <MessageCircle className="h-5 w-5" strokeWidth={2.2} />
              <span className="text-[11px] leading-tight font-extrabold whitespace-nowrap">
                {hi ? 'WhatsApp' : 'WhatsApp'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleOpenTenDayPdf}
              className="hw-btn flex min-h-[70px] flex-col items-center justify-center gap-1.5 rounded-xl px-2 text-center"
              style={{ color: 'var(--mp-gold-bright)' }}
            >
              <FileText className="h-5 w-5" strokeWidth={2.2} />
              <span className="text-[11px] leading-tight font-bold whitespace-nowrap">
                {hi ? 'A4 PDF' : 'A4 PDF'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenCalendar}
              className="hw-btn flex min-h-[70px] flex-col items-center justify-center gap-1.5 rounded-xl px-2 text-center"
              style={{ color: 'var(--mp-chrome)' }}
            >
              <Calendar className="h-5 w-5" strokeWidth={2.2} />
              <span className="text-[11px] leading-tight font-bold whitespace-nowrap">
                {hi ? 'कैलेंडर' : 'Calendar'}
              </span>
            </button>
          </div>

          {/* Secondary Raised Tool Keys: Photo/PDF/Video AI Scan & Smart Offline AI */}
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenScan}
              className="hw-btn flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-[11px] font-bold whitespace-nowrap"
              style={{ color: 'var(--mp-accent-hover)' }}
            >
              <Camera className="h-4 w-4 shrink-0" />
              <span className="truncate">{hi ? 'फोटो/PDF स्कैन' : 'Photo/PDF Scan'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAi}
              className="hw-btn flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-[11px] font-bold whitespace-nowrap"
              style={{ color: 'var(--mp-gold)' }}
            >
              <Bot className="h-4 w-4 shrink-0" />
              <span className="truncate">{hi ? 'Offline AI' : 'Offline AI'}</span>
            </button>
          </div>
        </section>

        {/* Compact Recent Readings Hardware Log */}
        <section className="hw-chassis rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold" style={{ color: 'var(--mp-chrome)' }}>
              {hi ? 'हाल की एंट्री' : 'Recent Readings'}
            </h2>
            <button
              type="button"
              onClick={onOpenHisab}
              className="flex min-h-[34px] items-center gap-0.5 text-[11px] font-bold whitespace-nowrap"
              style={{ color: 'var(--mp-gold)' }}
            >
              <span>{hi ? 'पूरा हिसाब' : 'Full Ledger'}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Filter Tabs */}
          <div className="hw-switch-track mt-2.5 grid grid-cols-3 gap-1 rounded-lg p-1">
            {(['all', 'Cow', 'Buffalo'] as const).map((k) => {
              const active = logFilter === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setLogFilter(k)}
                  className={`min-h-[32px] rounded-md text-[11px] font-bold whitespace-nowrap transition-colors ${
                    active ? 'hw-btn' : ''
                  }`}
                  style={{ color: active ? 'var(--mp-gold-bright)' : 'var(--mp-muted)' }}
                >
                  {k === 'all' ? (hi ? 'सभी' : 'All') : k === 'Cow' ? (hi ? 'गाय' : 'Cow') : hi ? 'भैंस' : 'Buffalo'}
                </button>
              );
            })}
          </div>

          <div className="mt-3 space-y-2">
            {recentEntries.length === 0 ? (
              <div className="hw-well rounded-xl px-3 py-5 text-center text-xs" style={{ color: 'var(--mp-muted)' }}>
                {hi
                  ? 'अभी कोई एंट्री नहीं है। ऊपर से पहली एंट्री सेव करें।'
                  : 'No entries yet. Save your first reading from the console.'}
              </div>
            ) : (
              recentEntries.map((item) => (
                <div
                  key={item.id}
                  className="hw-well flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                      <span className="font-mono tabular-nums" style={{ color: 'var(--mp-chrome)' }}>
                        {item.date.slice(0, 5)}
                      </span>
                      <span style={{ color: 'var(--mp-muted)' }}>·</span>
                      <span
                        style={{
                          color: item.animal === 'Cow' ? 'var(--mp-accent-hover)' : 'var(--mp-gold)',
                        }}
                      >
                        {item.animal === 'Cow' ? (hi ? 'गाय' : 'Cow') : hi ? 'भैंस' : 'Buf'}
                      </span>
                      <span style={{ color: 'var(--mp-muted)' }}>·</span>
                      <span className="text-[11px]" style={{ color: 'var(--mp-muted)' }}>
                        {item.shift === 'Morning' ? (hi ? 'सुबह' : 'AM') : hi ? 'शाम' : 'PM'}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] tabular-nums" style={{ color: 'var(--mp-muted)' }}>
                      {item.isHoliday
                        ? hi
                          ? 'छुट्टी'
                          : 'Holiday'
                        : `${item.liter.toFixed(1)}L · Fat ${item.fat.toFixed(1)}% · SNF ${formatSnf(item.snf)}`}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className="font-mono text-xs font-bold tabular-nums"
                      style={{ color: 'var(--mp-gold-bright)' }}
                    >
                      {formatINR(item.total)}
                    </span>
                    {!item.isHoliday && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewSlip(
                            hi ? `MP Milk पर्ची — ${item.date}` : `MP Milk Slip — ${item.date}`,
                            buildEntryWhatsAppSlip(item, settings)
                          )
                        }
                        aria-label="Share Slip"
                        className="hw-btn flex h-8 w-8 items-center justify-center rounded-lg"
                        style={{ color: 'var(--mp-accent-hover)' }}
                      >
                        <ReceiptText className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
