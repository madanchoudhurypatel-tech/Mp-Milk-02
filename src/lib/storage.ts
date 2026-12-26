import {
  DEFAULT_BUFFALO_SLABS,
  DEFAULT_SETTINGS,
  type AppSettings,
  type MilkEntry,
} from '../types';
import { formatDateDDMMYYYY, round1, round2, safeNumber } from './formatters';

const DB_NAME = 'mp_milk_local_db';
const DB_VERSION = 1;
const STORE_ENTRIES = 'entries';
const STORE_META = 'meta';

const LS_ENTRIES_KEY = 'mp_milk_entries_v2';
const LS_SETTINGS_KEY = 'mp_milk_settings_v2';
const LEGACY_ENTRIES_KEY = 'mp_milk_entries';
const LEGACY_SETTINGS_KEY = 'mp_milk_settings';

function openDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
          db.createObjectStore(STORE_ENTRIES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function normalizeEntry(raw: Partial<MilkEntry> & Record<string, unknown>): MilkEntry | null {
  const rawDate = typeof raw.rawDate === 'string' ? raw.rawDate : '';
  const isHoliday = Boolean(raw.isHoliday);
  const liter = Math.max(0, safeNumber(raw.liter, 0));
  const fat = Math.max(0, safeNumber(raw.fat, 0));
  if (!rawDate || (!isHoliday && (liter <= 0 || fat <= 0))) return null;

  const animalStr = String(raw.animal ?? 'Cow');
  const animal = animalStr.toLowerCase().includes('buff') || animalStr.toLowerCase().includes('bhains')
    ? 'Buffalo'
    : 'Cow';
  const shiftStr = String(raw.shift ?? 'Morning');
  const shift = shiftStr.toLowerCase().includes('even') || shiftStr.toLowerCase().includes('shaam')
    ? 'Evening'
    : 'Morning';

  const snfRaw: unknown = raw.snf;
  const snfParsed =
    snfRaw === 'N/A' || snfRaw === '' || snfRaw === null || snfRaw === undefined
      ? 'N/A'
      : (() => {
          const n = safeNumber(snfRaw, NaN);
          return Number.isFinite(n) && n > 0 ? round1(n) : 'N/A';
        })();

  const rate = round2(Math.max(0, safeNumber(raw.rate, 0)));
  const total = round2(Math.max(0, safeNumber(raw.total, rate * liter)));

  return {
    id: String(raw.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    rawDate,
    date: typeof raw.date === 'string' && raw.date ? raw.date : formatDateDDMMYYYY(rawDate),
    time: typeof raw.time === 'string' && raw.time ? raw.time : '07:00 AM',
    shift,
    animal,
    liter: round2(liter),
    fat: round1(fat),
    snf: snfParsed,
    rate,
    total,
    slabLabel: typeof raw.slabLabel === 'string' ? raw.slabLabel : undefined,
    verified: Boolean(raw.verified),
    isHoliday: Boolean(raw.isHoliday),
    createdAt: safeNumber(raw.createdAt, Date.now()),
  };
}

function normalizeSettings(raw: Partial<AppSettings> & Record<string, unknown>): AppSettings {
  const farmer =
    typeof raw.farmer === 'string' && raw.farmer.trim()
      ? raw.farmer.trim()
      : DEFAULT_SETTINGS.farmer;
  const dairyName =
    typeof raw.dairyName === 'string' && raw.dairyName.trim()
      ? raw.dairyName.trim()
      : DEFAULT_SETTINGS.dairyName;
  const farmerPhoto = typeof raw.farmerPhoto === 'string' ? raw.farmerPhoto : '';
  const lang = raw.lang === 'en' ? 'en' : 'hi';
  const rateMode =
    raw.rateMode === 'fat_snf' || raw.rateMode === 'fixed' ? raw.rateMode : 'auto';
  const cowBase = Math.max(0, safeNumber(raw.cowBase, DEFAULT_SETTINGS.cowBase));
  const cowMult = Math.max(0, safeNumber(raw.cowMult, DEFAULT_SETTINGS.cowMult));
  const cowFixedRate = Math.max(0, safeNumber(raw.cowFixedRate, DEFAULT_SETTINGS.cowFixedRate));
  const bufFixedRate = Math.max(0, safeNumber(raw.bufFixedRate, DEFAULT_SETTINGS.bufFixedRate));

  let buffaloSlabs = DEFAULT_BUFFALO_SLABS;
  if (Array.isArray(raw.buffaloSlabs) && raw.buffaloSlabs.length === 3) {
    buffaloSlabs = [
      {
        id: 1,
        label: 'Slab 1',
        maxFat: Math.max(0.5, safeNumber(raw.buffaloSlabs[0].maxFat, 5.5)),
        base: Math.max(0, safeNumber(raw.buffaloSlabs[0].base, 22)),
        multiplier: Math.max(0, safeNumber(raw.buffaloSlabs[0].multiplier, 6.0)),
      },
      {
        id: 2,
        label: 'Slab 2',
        maxFat: Math.max(1.0, safeNumber(raw.buffaloSlabs[1].maxFat, 7.5)),
        base: Math.max(0, safeNumber(raw.buffaloSlabs[1].base, 22)),
        multiplier: Math.max(0, safeNumber(raw.buffaloSlabs[1].multiplier, 6.5)),
      },
      {
        id: 3,
        label: 'Slab 3',
        maxFat: null,
        base: Math.max(0, safeNumber(raw.buffaloSlabs[2].base, 22)),
        multiplier: Math.max(0, safeNumber(raw.buffaloSlabs[2].multiplier, 7.2)),
      },
    ];
  }

  const theme =
    raw.theme === 'sapphire' || raw.theme === 'obsidian' ? raw.theme : 'emerald';

  return {
    farmer,
    dairyName,
    farmerPhoto,
    lang,
    theme,
    hasCompletedSetup: Boolean(raw.hasCompletedSetup),
    rateMode,
    cowBase,
    cowMult,
    cowFixedRate,
    bufFixedRate,
    buffaloSlabs,
    voiceGreetingEnabled:
      typeof raw.voiceGreetingEnabled === 'boolean' ? raw.voiceGreetingEnabled : true,
    morningReminder:
      typeof raw.morningReminder === 'string' && raw.morningReminder ? raw.morningReminder : '07:00',
    eveningReminder:
      typeof raw.eveningReminder === 'string' && raw.eveningReminder ? raw.eveningReminder : '18:30',
    remindersEnabled:
      typeof raw.remindersEnabled === 'boolean' ? raw.remindersEnabled : true,
    offlineModelStatus:
      raw.offlineModelStatus === 'ready' ? 'ready' : 'not_downloaded',
    offlineModelProgress: raw.offlineModelStatus === 'ready' ? 100 : 0,
    localLlmEnabled: Boolean(raw.localLlmEnabled),
    localLlmEndpoint:
      typeof raw.localLlmEndpoint === 'string' && raw.localLlmEndpoint.trim()
        ? raw.localLlmEndpoint.trim()
        : DEFAULT_SETTINGS.localLlmEndpoint,
    localLlmModel:
      typeof raw.localLlmModel === 'string' && raw.localLlmModel.trim()
        ? raw.localLlmModel.trim()
        : DEFAULT_SETTINGS.localLlmModel,
  };
}

export function loadLocalEntriesSync(): MilkEntry[] {
  try {
    const raw =
      localStorage.getItem(LS_ENTRIES_KEY) ?? localStorage.getItem(LEGACY_ENTRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeEntry(item))
      .filter((x): x is MilkEntry => x !== null)
      .sort((a, b) =>
        a.rawDate === b.rawDate ? b.createdAt - a.createdAt : a.rawDate < b.rawDate ? 1 : -1
      );
  } catch {
    return [];
  }
}

export function loadLocalSettingsSync(): AppSettings {
  try {
    const raw =
      localStorage.getItem(LS_SETTINGS_KEY) ?? localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function hydrateFromIndexedDB(): Promise<{
  entries: MilkEntry[];
  settings: AppSettings;
}> {
  const lsEntries = loadLocalEntriesSync();
  const lsSettings = loadLocalSettingsSync();

  const db = await openDB();
  if (!db) {
    return { entries: lsEntries, settings: lsSettings };
  }

  try {
    const idbEntries = await new Promise<MilkEntry[]>((resolve) => {
      const tx = db.transaction(STORE_ENTRIES, 'readonly');
      const store = tx.objectStore(STORE_ENTRIES);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result)
          ? req.result
              .map((item) => normalizeEntry(item))
              .filter((x): x is MilkEntry => x !== null)
          : [];
        resolve(list);
      };
      req.onerror = () => resolve([]);
    });

    const idbSettings = await new Promise<AppSettings | null>((resolve) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const store = tx.objectStore(STORE_META);
      const req = store.get('settings');
      req.onsuccess = () => {
        if (req.result?.value) {
          resolve(normalizeSettings(req.result.value));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });

    const finalEntries = (idbEntries.length >= lsEntries.length ? idbEntries : lsEntries).sort(
      (a, b) =>
        a.rawDate === b.rawDate ? b.createdAt - a.createdAt : a.rawDate < b.rawDate ? 1 : -1
    );
    const finalSettings = idbSettings ?? lsSettings;

    // Keep both stores synchronized
    if (finalEntries.length > 0 && idbEntries.length === 0) {
      await persistEntries(finalEntries);
    }
    if (!idbSettings) {
      await persistSettings(finalSettings);
    }

    return { entries: finalEntries, settings: finalSettings };
  } catch {
    return { entries: lsEntries, settings: lsSettings };
  } finally {
    db.close();
  }
}

export async function persistEntries(entries: MilkEntry[]): Promise<void> {
  try {
    localStorage.setItem(LS_ENTRIES_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage quota errors
  }

  const db = await openDB();
  if (!db) return;
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_ENTRIES, 'readwrite');
      const store = tx.objectStore(STORE_ENTRIES);
      store.clear();
      entries.forEach((entry) => store.put(entry));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // fallback already saved in localStorage
  } finally {
    db.close();
  }
}

export async function persistSettings(settings: AppSettings): Promise<void> {
  try {
    localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }

  const db = await openDB();
  if (!db) return;
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      const store = tx.objectStore(STORE_META);
      store.put({ key: 'settings', value: settings });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // fallback already saved in localStorage
  } finally {
    db.close();
  }
}

export async function clearAllLocalStorage(): Promise<void> {
  try {
    localStorage.removeItem(LS_ENTRIES_KEY);
    localStorage.removeItem(LS_SETTINGS_KEY);
    localStorage.removeItem(LEGACY_ENTRIES_KEY);
    localStorage.removeItem(LEGACY_SETTINGS_KEY);
  } catch {
    // ignore
  }

  const db = await openDB();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction([STORE_ENTRIES, STORE_META], 'readwrite');
      tx.objectStore(STORE_ENTRIES).clear();
      tx.objectStore(STORE_META).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  } finally {
    db.close();
  }
}
