import type {
  AnimalType,
  AppSettings,
  BillingCycleSummary,
  MilkEntry,
  RateCalculationResult,
  ShiftType,
  UnusualAlertResult,
} from '../types';
import { addDaysToISO, round1, round2, safeNumber } from './formatters';

/**
 * Computes rate per liter safely according to active rateMode:
 * - 'auto': Cow = cowBase + Fat * cowMult | Buffalo = 3-slab fat formula
 * - 'fat_snf': Base + Fat multiplier + optional SNF bonus relative to standard 8.5%
 * - 'fixed': Fixed per-liter rate for Cow / Buffalo
 */
export function calculateRate(
  animal: AnimalType,
  fatInput: number,
  settings: AppSettings,
  snfInput?: number | 'N/A'
): RateCalculationResult {
  const fat = safeNumber(fatInput, 0);

  if (settings.rateMode === 'fixed') {
    const fixed =
      animal === 'Cow'
        ? Math.max(0, safeNumber(settings.cowFixedRate, 45))
        : Math.max(0, safeNumber(settings.bufFixedRate, 62));
    return {
      rate: round2(fixed),
      base: fixed,
      multiplier: 0,
      slabLabel: `Fixed Rate: ₹${fixed.toFixed(2)}/L`,
    };
  }

  if (fat <= 0) {
    return { rate: 0, base: 0, multiplier: 0, slabLabel: '' };
  }

  const snfNum =
    snfInput !== undefined && snfInput !== 'N/A' && Number.isFinite(safeNumber(snfInput, NaN))
      ? safeNumber(snfInput, 0)
      : 0;
  const snfBonus =
    settings.rateMode === 'fat_snf' && snfNum > 0
      ? round2((snfNum - 8.5) * 1.5)
      : 0;

  if (animal === 'Cow') {
    const base = Math.max(0, safeNumber(settings.cowBase, 22));
    const mult = Math.max(0, safeNumber(settings.cowMult, 4.7));
    const rawRate = Math.max(0, base + fat * mult + snfBonus);
    return {
      rate: round2(rawRate),
      base,
      multiplier: mult,
      slabLabel:
        snfBonus !== 0
          ? `₹${base.toFixed(2)} + Fat×${mult.toFixed(2)} ${snfBonus >= 0 ? '+' : ''}₹${snfBonus.toFixed(2)} SNF`
          : `₹${base.toFixed(2)} + (Fat × ${mult.toFixed(2)})`,
    };
  }

  const slabs = [...settings.buffaloSlabs];
  const s1Max = safeNumber(slabs[0].maxFat, 5.5);
  const s2Max = Math.max(s1Max + 0.1, safeNumber(slabs[1].maxFat, 7.5));

  let active = slabs[2];
  let slabRange = `>${s2Max.toFixed(1)}%`;
  if (fat <= s1Max) {
    active = slabs[0];
    slabRange = `≤${s1Max.toFixed(1)}%`;
  } else if (fat <= s2Max) {
    active = slabs[1];
    slabRange = `${(s1Max + 0.1).toFixed(1)}–${s2Max.toFixed(1)}%`;
  }

  const base = Math.max(0, safeNumber(active.base, 22));
  const mult = Math.max(0, safeNumber(active.multiplier, 6.5));
  const rawRate = Math.max(0, base + fat * mult + snfBonus);

  return {
    rate: round2(rawRate),
    base,
    multiplier: mult,
    slabLabel: `${active.label} (${slabRange}): ₹${base.toFixed(2)} + Fat×${mult.toFixed(2)}${
      snfBonus !== 0 ? ` ${snfBonus >= 0 ? '+' : ''}₹${snfBonus.toFixed(2)} SNF` : ''
    }`,
  };
}

export function findDuplicateEntry(
  entries: MilkEntry[],
  rawDate: string,
  shift: ShiftType,
  animal: AnimalType,
  excludeId?: string | null
): MilkEntry | undefined {
  return entries.find(
    (e) =>
      e.rawDate === rawDate &&
      e.shift === shift &&
      e.animal === animal &&
      (excludeId ? e.id !== excludeId : true)
  );
}

export function checkUnusualEntry(
  entries: MilkEntry[],
  animal: AnimalType,
  rawDate: string,
  literInput: number,
  fatInput: number,
  excludeId?: string | null
): UnusualAlertResult {
  const liter = safeNumber(literInput, 0);
  const fat = safeNumber(fatInput, 0);
  if (liter <= 0 || fat <= 0 || !rawDate) {
    return { isUnusual: false, reasons: [], sampleCount: 0 };
  }

  const cutoffISO = addDaysToISO(rawDate, -7);
  const recentSameAnimal = entries.filter(
    (e) =>
      !e.isHoliday &&
      e.liter > 0 &&
      e.animal === animal &&
      e.rawDate >= cutoffISO &&
      e.rawDate <= rawDate &&
      (excludeId ? e.id !== excludeId : true)
  );

  if (recentSameAnimal.length < 2) {
    return { isUnusual: false, reasons: [], sampleCount: recentSameAnimal.length };
  }

  const avgLiter =
    recentSameAnimal.reduce((sum, e) => sum + safeNumber(e.liter), 0) /
    recentSameAnimal.length;
  const avgFat =
    recentSameAnimal.reduce((sum, e) => sum + safeNumber(e.fat), 0) /
    recentSameAnimal.length;

  const reasons: UnusualAlertResult['reasons'] = [];
  if (avgLiter > 0) {
    const literPct = ((liter - avgLiter) / avgLiter) * 100;
    if (Math.abs(literPct) >= 35 && Math.abs(liter - avgLiter) >= 1.5) {
      reasons.push({ field: 'liter', avg: round2(avgLiter), current: round2(liter), pctDiff: Math.round(literPct) });
    }
  }
  if (avgFat > 0) {
    const fatPct = ((fat - avgFat) / avgFat) * 100;
    if (Math.abs(fatPct) >= 20 || Math.abs(fat - avgFat) >= 1.2) {
      reasons.push({ field: 'fat', avg: round1(avgFat), current: round1(fat), pctDiff: Math.round(fatPct) });
    }
  }
  return { isUnusual: reasons.length > 0, reasons, sampleCount: recentSameAnimal.length };
}

export function buildBillingCycles(
  entries: MilkEntry[],
  monthISO: string
): BillingCycleSummary[] {
  const monthEntries = entries.filter((e) => e.rawDate && e.rawDate.startsWith(monthISO));
  const [yStr, mStr] = monthISO.split('-');
  const year = parseInt(yStr, 10) || new Date().getFullYear();
  const month = parseInt(mStr, 10) || new Date().getMonth() + 1;
  const lastDay = new Date(year, month, 0).getDate();

  const buckets: Array<{
    key: string;
    label: string;
    rangeLabel: string;
    daysCount: number;
    items: MilkEntry[];
  }> = [
    { key: '1-10', label: '01 – 10', rangeLabel: `01–10 ${mStr}/${yStr}`, daysCount: 10, items: [] },
    { key: '11-20', label: '11 – 20', rangeLabel: `11–20 ${mStr}/${yStr}`, daysCount: 10, items: [] },
    { key: '21-end', label: `21 – ${lastDay}`, rangeLabel: `21–${lastDay} ${mStr}/${yStr}`, daysCount: lastDay - 20, items: [] },
  ];

  monthEntries.forEach((e) => {
    const day = parseInt(e.rawDate.split('-')[2], 10);
    if (day <= 10) buckets[0].items.push(e);
    else if (day <= 20) buckets[1].items.push(e);
    else buckets[2].items.push(e);
  });

  return buckets.map((b) => {
    const activeItems = b.items.filter((e) => !e.isHoliday && e.liter > 0);
    const totalLiter = round2(activeItems.reduce((s, e) => s + safeNumber(e.liter), 0));
    const totalAmount = round2(activeItems.reduce((s, e) => s + safeNumber(e.total), 0));
    const avgFat = activeItems.length
      ? round1(activeItems.reduce((s, e) => s + safeNumber(e.fat), 0) / activeItems.length)
      : 0;
    const avgRate = totalLiter > 0 ? round2(totalAmount / totalLiter) : 0;
    const cowItems = activeItems.filter((e) => e.animal === 'Cow');
    const bufItems = activeItems.filter((e) => e.animal === 'Buffalo');

    return {
      key: b.key,
      label: b.label,
      rangeLabel: b.rangeLabel,
      daysCount: b.daysCount,
      entries: [...b.items].sort((a, z) => (a.rawDate < z.rawDate ? 1 : -1)),
      totalLiter,
      totalAmount,
      avgFat,
      avgRate,
      cowLiter: round2(cowItems.reduce((s, e) => s + safeNumber(e.liter), 0)),
      cowAmount: round2(cowItems.reduce((s, e) => s + safeNumber(e.total), 0)),
      buffaloLiter: round2(bufItems.reduce((s, e) => s + safeNumber(e.liter), 0)),
      buffaloAmount: round2(bufItems.reduce((s, e) => s + safeNumber(e.total), 0)),
    };
  });
}

export function getLastSixMonthsStats(entries: MilkEntry[], lang: 'en' | 'hi') {
  const now = new Date();
  const months: Array<{
    key: string;
    label: string;
    total: number;
    cowTotal: number;
    buffaloTotal: number;
    liter: number;
  }> = [];

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', { month: 'short' });
    const list = entries.filter((e) => e.rawDate && e.rawDate.startsWith(key) && !e.isHoliday);
    const cowTotal = round2(list.filter((e) => e.animal === 'Cow').reduce((s, e) => s + safeNumber(e.total), 0));
    const buffaloTotal = round2(list.filter((e) => e.animal === 'Buffalo').reduce((s, e) => s + safeNumber(e.total), 0));
    const liter = round2(list.reduce((s, e) => s + safeNumber(e.liter), 0));
    months.push({ key, label, total: round2(cowTotal + buffaloTotal), cowTotal, buffaloTotal, liter });
  }
  return months;
}

export function getSevenDayAverage(
  entries: MilkEntry[],
  animal: AnimalType,
  referenceDateISO: string
): { avgLiter: number; avgFat: number; count: number } {
  const cutoff = addDaysToISO(referenceDateISO, -7);
  const matching = entries.filter(
    (e) => !e.isHoliday && e.liter > 0 && e.animal === animal && e.rawDate >= cutoff && e.rawDate <= referenceDateISO
  );
  if (!matching.length) return { avgLiter: 0, avgFat: 0, count: 0 };
  return {
    avgLiter: round2(matching.reduce((s, e) => s + safeNumber(e.liter), 0) / matching.length),
    avgFat: round1(matching.reduce((s, e) => s + safeNumber(e.fat), 0) / matching.length),
    count: matching.length,
  };
}

export function getDailyStreak(entries: MilkEntry[], todayISO: string): number {
  const uniqueDates = new Set(entries.filter((e) => !e.isHoliday && e.liter > 0).map((e) => e.rawDate));
  if (uniqueDates.size === 0) return 0;

  let streak = 0;
  let cursor = uniqueDates.has(todayISO) ? todayISO : addDaysToISO(todayISO, -1);
  while (uniqueDates.has(cursor)) {
    streak += 1;
    cursor = addDaysToISO(cursor, -1);
    if (streak > 3650) break;
  }
  return streak;
}

export function getTenDayDelta(entries: MilkEntry[], todayISO: string): number {
  const startCurrent = addDaysToISO(todayISO, -9);
  const endPrev = addDaysToISO(todayISO, -10);
  const startPrev = addDaysToISO(todayISO, -19);

  const curL = entries
    .filter((e) => !e.isHoliday && e.rawDate >= startCurrent && e.rawDate <= todayISO)
    .reduce((s, e) => s + safeNumber(e.liter), 0);
  const prevL = entries
    .filter((e) => !e.isHoliday && e.rawDate >= startPrev && e.rawDate <= endPrev)
    .reduce((s, e) => s + safeNumber(e.liter), 0);

  return round1(curL - prevL);
}

/**
 * Given a real daily rate paid by the dairy (₹/L) and Fat %, calculates the exact
 * fat multiplier for the animal's base rate so future entries auto-match.
 */
export function computeMultiplierForActualRate(
  actualRate: number,
  fat: number,
  base: number
): number {
  const safeRate = safeNumber(actualRate, 0);
  const safeFat = safeNumber(fat, 0);
  const safeBase = Math.max(0, safeNumber(base, 22));
  if (safeRate <= 0 || safeFat <= 0) return 0;
  return Math.max(0.5, round2((safeRate - safeBase) / safeFat));
}

/**
 * Scans an array of saved MilkEntries and auto-tunes Cow multiplier & Buffalo 3-slab
 * multipliers based on the actual recorded per-liter rates in each fat slab.
 */
export function autoCalibrateSlabsFromEntries(
  entries: MilkEntry[],
  settings: AppSettings
): { nextSettings: AppSettings; updatedLabels: string[] } {
  const updatedLabels: string[] = [];
  const nextSlabs: AppSettings['buffaloSlabs'] = [
    { ...settings.buffaloSlabs[0] },
    { ...settings.buffaloSlabs[1] },
    { ...settings.buffaloSlabs[2] },
  ];

  // Auto-calibrate Cow multiplier from last 15 valid cow entries
  const cowEntries = entries
    .filter((e) => !e.isHoliday && e.animal === 'Cow' && e.fat > 0 && e.rate > 0)
    .slice(0, 15);
  let nextCowMult = settings.cowMult;
  if (cowEntries.length > 0) {
    const avgMult =
      cowEntries.reduce(
        (s, e) => s + computeMultiplierForActualRate(e.rate, e.fat, settings.cowBase),
        0
      ) / cowEntries.length;
    if (Number.isFinite(avgMult) && avgMult > 0) {
      nextCowMult = round2(avgMult);
      updatedLabels.push(`Cow (×${nextCowMult.toFixed(2)})`);
    }
  }

  // Auto-calibrate Buffalo 3 slabs from matching fat ranges
  const s1Max = safeNumber(nextSlabs[0].maxFat, 5.5);
  const s2Max = Math.max(s1Max + 0.1, safeNumber(nextSlabs[1].maxFat, 7.5));
  const bufEntries = entries.filter(
    (e) => !e.isHoliday && e.animal === 'Buffalo' && e.fat > 0 && e.rate > 0
  );

  const slabBuckets: [MilkEntry[], MilkEntry[], MilkEntry[]] = [[], [], []];
  bufEntries.forEach((e) => {
    if (e.fat <= s1Max) slabBuckets[0].push(e);
    else if (e.fat <= s2Max) slabBuckets[1].push(e);
    else slabBuckets[2].push(e);
  });

  ([0, 1, 2] as const).forEach((idx) => {
    const list = slabBuckets[idx].slice(0, 15);
    if (list.length > 0) {
      const avgMult =
        list.reduce(
          (s, e) => s + computeMultiplierForActualRate(e.rate, e.fat, nextSlabs[idx].base),
          0
        ) / list.length;
      if (Number.isFinite(avgMult) && avgMult > 0) {
        nextSlabs[idx] = { ...nextSlabs[idx], multiplier: round2(avgMult) };
        updatedLabels.push(`${nextSlabs[idx].label} (×${round2(avgMult).toFixed(2)})`);
      }
    }
  });

  return {
    nextSettings: {
      ...settings,
      cowMult: nextCowMult,
      buffaloSlabs: nextSlabs,
    },
    updatedLabels,
  };
}

/**
 * Returns updated settings after learning today's actual rate paid for a single entry.
 */
export function applyAutoSlabFromEntry(
  animal: AnimalType,
  fat: number,
  actualRate: number,
  settings: AppSettings
): { nextSettings: AppSettings; label: string } {
  if (animal === 'Cow') {
    const newMult = computeMultiplierForActualRate(actualRate, fat, settings.cowBase);
    return {
      nextSettings: { ...settings, cowMult: newMult },
      label: `Cow: ₹${settings.cowBase.toFixed(2)} + Fat×${newMult.toFixed(2)}`,
    };
  }

  const nextSlabs: AppSettings['buffaloSlabs'] = [
    { ...settings.buffaloSlabs[0] },
    { ...settings.buffaloSlabs[1] },
    { ...settings.buffaloSlabs[2] },
  ];
  const s1Max = safeNumber(nextSlabs[0].maxFat, 5.5);
  const s2Max = Math.max(s1Max + 0.1, safeNumber(nextSlabs[1].maxFat, 7.5));
  const idx: 0 | 1 | 2 = fat <= s1Max ? 0 : fat <= s2Max ? 1 : 2;
  const newMult = computeMultiplierForActualRate(actualRate, fat, nextSlabs[idx].base);
  nextSlabs[idx] = { ...nextSlabs[idx], multiplier: newMult };

  return {
    nextSettings: { ...settings, buffaloSlabs: nextSlabs },
    label: `Buffalo ${nextSlabs[idx].label}: ₹${nextSlabs[idx].base.toFixed(2)} + Fat×${newMult.toFixed(2)}`,
  };
}

