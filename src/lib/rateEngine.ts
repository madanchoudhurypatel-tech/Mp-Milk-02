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
 * Computes rate per liter safely.
 * - Cow: cowBase + (fat * cowMult) [Default: ₹22.00 + (Fat × 4.70)]
 * - Buffalo: 3-slab fat rate formula editable in Settings.
 */
export function calculateRate(
  animal: AnimalType,
  fatInput: number,
  settings: AppSettings
): RateCalculationResult {
  const fat = safeNumber(fatInput, 0);
  if (fat <= 0) {
    return { rate: 0, base: 0, multiplier: 0, slabLabel: '' };
  }

  if (animal === 'Cow') {
    const base = Math.max(0, safeNumber(settings.cowBase, 22));
    const mult = Math.max(0, safeNumber(settings.cowMult, 4.7));
    return {
      rate: round2(base + fat * mult),
      base,
      multiplier: mult,
      slabLabel: `₹${base.toFixed(2)} + (Fat × ${mult.toFixed(2)})`,
    };
  }

  // Buffalo 3-slab evaluation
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

  return {
    rate: round2(base + fat * mult),
    base,
    multiplier: mult,
    slabLabel: `${active.label} (${slabRange}): ₹${base.toFixed(2)} + (Fat × ${mult.toFixed(2)})`,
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

/**
 * Checks if entered Liter or Fat deviates heavily from the last 7 days' average
 * for the same animal.
 */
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
      e.animal === animal &&
      e.rawDate >= cutoffISO &&
      e.rawDate <= rawDate &&
      (excludeId ? e.id !== excludeId : true)
  );

  // Need at least 2 entries to establish a sensible baseline average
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
      reasons.push({
        field: 'liter',
        avg: round2(avgLiter),
        current: round2(liter),
        pctDiff: Math.round(literPct),
      });
    }
  }

  if (avgFat > 0) {
    const fatPct = ((fat - avgFat) / avgFat) * 100;
    if (Math.abs(fatPct) >= 20 || Math.abs(fat - avgFat) >= 1.2) {
      reasons.push({
        field: 'fat',
        avg: round1(avgFat),
        current: round1(fat),
        pctDiff: Math.round(fatPct),
      });
    }
  }

  return {
    isUnusual: reasons.length > 0,
    reasons,
    sampleCount: recentSameAnimal.length,
  };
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
    {
      key: '21-end',
      label: `21 – ${lastDay}`,
      rangeLabel: `21–${lastDay} ${mStr}/${yStr}`,
      daysCount: lastDay - 20,
      items: [],
    },
  ];

  monthEntries.forEach((e) => {
    const day = parseInt(e.rawDate.split('-')[2], 10);
    if (day <= 10) buckets[0].items.push(e);
    else if (day <= 20) buckets[1].items.push(e);
    else buckets[2].items.push(e);
  });

  return buckets.map((b) => {
    const totalLiter = round2(b.items.reduce((s, e) => s + safeNumber(e.liter), 0));
    const totalAmount = round2(b.items.reduce((s, e) => s + safeNumber(e.total), 0));
    const avgFat = b.items.length
      ? round1(b.items.reduce((s, e) => s + safeNumber(e.fat), 0) / b.items.length)
      : 0;
    const avgRate = totalLiter > 0 ? round2(totalAmount / totalLiter) : 0;
    const cowItems = b.items.filter((e) => e.animal === 'Cow');
    const bufItems = b.items.filter((e) => e.animal === 'Buffalo');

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
    const list = entries.filter((e) => e.rawDate && e.rawDate.startsWith(key));
    const cowTotal = round2(
      list.filter((e) => e.animal === 'Cow').reduce((s, e) => s + safeNumber(e.total), 0)
    );
    const buffaloTotal = round2(
      list.filter((e) => e.animal === 'Buffalo').reduce((s, e) => s + safeNumber(e.total), 0)
    );
    const liter = round2(list.reduce((s, e) => s + safeNumber(e.liter), 0));
    months.push({
      key,
      label,
      total: round2(cowTotal + buffaloTotal),
      cowTotal,
      buffaloTotal,
      liter,
    });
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
    (e) => e.animal === animal && e.rawDate >= cutoff && e.rawDate <= referenceDateISO
  );
  if (!matching.length) return { avgLiter: 0, avgFat: 0, count: 0 };
  const avgLiter = round2(
    matching.reduce((s, e) => s + safeNumber(e.liter), 0) / matching.length
  );
  const avgFat = round1(
    matching.reduce((s, e) => s + safeNumber(e.fat), 0) / matching.length
  );
  return { avgLiter, avgFat, count: matching.length };
}
