import type { AnimalType, AppSettings, BillingCycleSummary, MilkEntry, ShiftType } from '../types';

export function safeNumber(val: unknown, fallback = 0): number {
  const num = typeof val === 'number' ? val : parseFloat(String(val ?? ''));
  return Number.isFinite(num) ? num : fallback;
}

export function round2(val: number): number {
  const n = safeNumber(val, 0);
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function round1(val: number): number {
  const n = safeNumber(val, 0);
  return Math.round((n + Number.EPSILON) * 10) / 10;
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getCurrentMonthISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatDateDDMMYYYY(iso: string): string {
  if (!iso || !iso.includes('-')) return iso || '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const [y, m, d] = parts;
  return `${d}-${m}-${y}`;
}

export function getNowTime12(): string {
  try {
    return new Date()
      .toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
      .toUpperCase();
  } catch {
    const d = new Date();
    const h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = String(h % 12 || 12).padStart(2, '0');
    return `${h12}:${m} ${ampm}`;
  }
}

export function formatINR(amount: number): string {
  const safe = round2(amount);
  return `₹${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatINRCompact(amount: number): string {
  const safe = safeNumber(amount, 0);
  if (safe >= 100000) return `₹${(safe / 100000).toFixed(1)}L`;
  if (safe >= 1000) return `₹${(safe / 1000).toFixed(1)}k`;
  return `₹${Math.round(safe)}`;
}

export function formatAnimalLabel(animal: AnimalType, lang: 'en' | 'hi'): string {
  if (lang === 'hi') {
    return animal === 'Cow' ? 'गाय (Cow)' : 'भैंस (Buffalo)';
  }
  return animal === 'Cow' ? 'Gay (Cow)' : 'Bhains (Buffalo)';
}

export function formatShiftLabel(shift: ShiftType, lang: 'en' | 'hi'): string {
  if (lang === 'hi') {
    return shift === 'Morning' ? 'सुबह' : 'शाम';
  }
  return shift === 'Morning' ? 'Morning (Subah)' : 'Evening (Shaam)';
}

export function formatSnf(snf: number | 'N/A'): string {
  if (snf === 'N/A' || !Number.isFinite(snf)) return 'N/A';
  return `${round1(snf).toFixed(1)}%`;
}

export function buildEntryWhatsAppSlip(entry: MilkEntry, settings: AppSettings): string {
  const icon = entry.animal === 'Buffalo' ? '🐃' : '🐄';
  const pashuText = entry.animal === 'Buffalo' ? 'Bhains (Buffalo)' : 'Gay (Cow)';
  const snfText = entry.snf === 'N/A' ? 'N/A' : `${safeNumber(entry.snf).toFixed(1)}%`;
  return [
    `🥛 *MP Milk - Dairy Slip*`,
    `👤 Kisan: ${settings.farmer.trim() || 'Madan Patel'}`,
    `━━━━━━━━━━━━━━━━━━`,
    `📅 Date: ${entry.date}`,
    `⏰ Time: ${entry.time} (${entry.shift})`,
    `${icon} Pashu: ${pashuText}`,
    `⚖️ Liter: ${safeNumber(entry.liter).toFixed(2)} L`,
    `📊 Fat: ${safeNumber(entry.fat).toFixed(1)}% | SNF: ${snfText}`,
    `💵 Rate: ₹${safeNumber(entry.rate).toFixed(2)} / L`,
    `━━━━━━━━━━━━━━━━━━`,
    `💰 *Total Amount: ₹${safeNumber(entry.total).toFixed(2)}*`,
    `━━━━━━━━━━━━━━━━━━`,
    `_Sent via MP Milk App_`,
  ].join('\n');
}

export function buildCycleWhatsAppSlip(
  cycle: BillingCycleSummary,
  monthLabel: string,
  settings: AppSettings
): string {
  return [
    `🥛 *MP Milk - 10-Day Cycle Bill*`,
    `👤 Kisan: ${settings.farmer.trim() || 'Madan Patel'}`,
    `━━━━━━━━━━━━━━━━━━`,
    `📅 Period: ${cycle.rangeLabel} (${monthLabel})`,
    `🧾 Total Entries: ${cycle.entries.length}`,
    `⚖️ Total Liter: ${cycle.totalLiter.toFixed(2)} L`,
    `🐄 Cow: ${cycle.cowLiter.toFixed(2)} L | 🐃 Buffalo: ${cycle.buffaloLiter.toFixed(2)} L`,
    `📊 Avg Fat: ${cycle.avgFat.toFixed(1)}% | Avg Rate: ₹${cycle.avgRate.toFixed(2)}/L`,
    `━━━━━━━━━━━━━━━━━━`,
    `💰 *Total Bill: ₹${cycle.totalAmount.toFixed(2)}*`,
    `━━━━━━━━━━━━━━━━━━`,
    `_Sent via MP Milk App_`,
  ].join('\n');
}

export function getWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function formatMonthLabel(monthISO: string, lang: 'en' | 'hi'): string {
  if (!monthISO || !monthISO.includes('-')) return monthISO;
  const [y, m] = monthISO.split('-').map((n) => parseInt(n, 10));
  if (!y || !m) return monthISO;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function addDaysToISO(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const ry = dt.getFullYear();
  const rm = String(dt.getMonth() + 1).padStart(2, '0');
  const rd = String(dt.getDate()).padStart(2, '0');
  return `${ry}-${rm}-${rd}`;
}
