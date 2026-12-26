import { getTodayISO } from './formatters';
import type { AnimalType, Language, ShiftType } from '../types';

export interface ScannedMilkEntry {
  rawDate: string;
  shift: ShiftType;
  animal: AnimalType;
  liter: number;
  fat: number;
  snf: number | 'N/A';
  rate: number;
  total: number;
  isHoliday: boolean;
  notes?: string;
}

export interface ScanMediaResponse {
  summary: string;
  entries: ScannedMilkEntry[];
}

export const MAX_SCAN_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  pdf: 'application/pdf',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  '3gp': 'video/3gpp',
  mkv: 'video/x-matroska',
};

export function resolveMediaMimeType(file: File): string {
  const raw = (file.type || '').trim().toLowerCase();
  if (raw) return raw === 'image/jpg' ? 'image/jpeg' : raw;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXT_TO_MIME[ext] ?? '';
}

export function getMediaKind(mimeType: string): 'image' | 'pdf' | 'video' | 'unsupported' {
  const mime = mimeType.toLowerCase();
  if (
    mime === 'image/jpeg' ||
    mime === 'image/png' ||
    mime === 'image/webp' ||
    mime === 'image/heic' ||
    mime === 'image/heif'
  ) {
    return 'image';
  }
  if (mime === 'application/pdf') return 'pdf';
  if (
    mime === 'video/mp4' ||
    mime === 'video/webm' ||
    mime === 'video/quicktime' ||
    mime === 'video/3gpp' ||
    mime === 'video/x-matroska'
  ) {
    return 'video';
  }
  return 'unsupported';
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Invalid file data'));
        return;
      }
      const idx = reader.result.indexOf('base64,');
      resolve(idx >= 0 ? reader.result.slice(idx + 7) : reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export async function scanMilkMediaFile(
  file: File,
  language: Language
): Promise<ScanMediaResponse> {
  const hi = language === 'hi';
  const mimeType = resolveMediaMimeType(file);
  const kind = getMediaKind(mimeType);

  if (kind === 'unsupported') {
    throw new Error(
      hi
        ? 'यह फ़ाइल समर्थित नहीं है। कृपया फोटो (JPG/PNG/WEBP), PDF या वीडियो (MP4/WEBM/MOV) चुनें।'
        : 'Unsupported file format. Please choose an image (JPG/PNG/WEBP), PDF, or video (MP4/WEBM/MOV).'
    );
  }

  if (file.size > MAX_SCAN_FILE_BYTES) {
    throw new Error(
      hi
        ? 'फ़ाइल 25 MB से बड़ी है। कृपया छोटा वीडियो या साफ फोटो/PDF चुनें।'
        : 'File is larger than 25 MB. Please select a shorter video or smaller photo/PDF.'
    );
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error(
      hi
        ? 'फोटो, PDF या वीडियो स्कैन के लिए इंटरनेट चालू होना ज़रूरी है।'
        : 'Internet connection is required to scan photos, PDFs, or videos with AI.'
    );
  }

  const base64 = await readFileAsBase64(file);

  const response = await fetch('/api/scan-entry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mimeType,
      data: base64,
      fileName: file.name,
      language,
      todayISO: getTodayISO(),
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    summary?: string;
    entries?: ScannedMilkEntry[];
    error?: string;
  };

  if (!response.ok) {
    throw new Error(
      payload.error ||
        (hi
          ? 'फ़ाइल स्कैन नहीं हो पाई। कृपया दोबारा कोशिश करें।'
          : 'Could not scan file. Please try again.')
    );
  }

  return {
    summary: payload.summary ?? '',
    entries: Array.isArray(payload.entries) ? payload.entries : [],
  };
}
