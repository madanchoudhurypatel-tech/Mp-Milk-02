export type Language = 'en' | 'hi';

export type ThemeId = 'emerald' | 'sapphire' | 'obsidian';

export type ShiftType = 'Morning' | 'Evening';

export type AnimalType = 'Cow' | 'Buffalo';

export type TabId = 'home' | 'add' | 'reports' | 'ai' | 'settings';

export interface MilkEntry {
  id: string;
  rawDate: string; // YYYY-MM-DD
  date: string; // DD-MM-YYYY
  time: string; // hh:mm AM/PM
  shift: ShiftType;
  animal: AnimalType;
  liter: number;
  fat: number;
  snf: number | 'N/A';
  rate: number;
  total: number;
  slabLabel?: string;
  createdAt: number;
}

export interface BuffaloSlab {
  id: 1 | 2 | 3;
  label: string;
  maxFat: number | null; // null means open-ended (above previous slab)
  base: number;
  multiplier: number;
}

export type OfflineModelStatus = 'not_downloaded' | 'downloading' | 'ready';

export interface AppSettings {
  farmer: string;
  lang: Language;
  theme: ThemeId;
  hasCompletedSetup: boolean;
  cowBase: number;
  cowMult: number;
  buffaloSlabs: [BuffaloSlab, BuffaloSlab, BuffaloSlab];
  voiceGreetingEnabled: boolean;
  offlineModelStatus: OfflineModelStatus;
  offlineModelProgress: number;
  localLlmEnabled: boolean;
  localLlmEndpoint: string;
  localLlmModel: string;
}

export interface RateCalculationResult {
  rate: number;
  base: number;
  multiplier: number;
  slabLabel: string;
}

export interface UnusualAlertResult {
  isUnusual: boolean;
  reasons: Array<{
    field: 'liter' | 'fat';
    avg: number;
    current: number;
    pctDiff: number;
  }>;
  sampleCount: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'offline_rules' | 'local_llm';
  timestamp: string;
}

export interface BillingCycleSummary {
  key: string;
  label: string;
  rangeLabel: string;
  daysCount: number;
  entries: MilkEntry[];
  totalLiter: number;
  totalAmount: number;
  avgFat: number;
  avgRate: number;
  cowLiter: number;
  cowAmount: number;
  buffaloLiter: number;
  buffaloAmount: number;
}

export const DEFAULT_BUFFALO_SLABS: [BuffaloSlab, BuffaloSlab, BuffaloSlab] = [
  { id: 1, label: 'Slab 1', maxFat: 5.5, base: 22.0, multiplier: 6.0 },
  { id: 2, label: 'Slab 2', maxFat: 7.5, base: 22.0, multiplier: 6.5 },
  { id: 3, label: 'Slab 3', maxFat: null, base: 22.0, multiplier: 7.2 },
];

export const DEFAULT_SETTINGS: AppSettings = {
  farmer: 'Madan Patel',
  lang: 'en',
  theme: 'emerald',
  hasCompletedSetup: false,
  cowBase: 22.0,
  cowMult: 4.7,
  buffaloSlabs: DEFAULT_BUFFALO_SLABS,
  voiceGreetingEnabled: true,
  offlineModelStatus: 'not_downloaded',
  offlineModelProgress: 0,
  localLlmEnabled: false,
  localLlmEndpoint: 'http://127.0.0.1:8080/v1/chat/completions',
  localLlmModel: 'local-model',
};
