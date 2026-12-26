import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatDateDDMMYYYY,
  formatINR,
  getNowTime12,
  round1,
  round2,
  safeNumber,
} from '../lib/formatters';
import {
  getMediaKind,
  resolveMediaMimeType,
  scanMilkMediaFile,
  type ScannedMilkEntry,
} from '../lib/mediaScanner';
import {
  applyAutoSlabFromEntry,
  calculateRate,
  findDuplicateEntry,
} from '../lib/rateEngine';
import type { AnimalType, AppSettings, MilkEntry, ShiftType } from '../types';

interface DraftEntry extends ScannedMilkEntry {
  draftId: string;
  selected: boolean;
  replaceDuplicate: boolean;
  useExtractedRate: boolean;
}

interface MediaScanModalProps {
  entries: MilkEntry[];
  settings: AppSettings;
  initialFile?: File | null;
  onSaveScanned: (
    toSave: MilkEntry[],
    replaceIds: string[],
    updatedSettings?: AppSettings,
    summaryNote?: string
  ) => void;
  onSendSingleToForm?: (prefill: {
    rawDate: string;
    shift: ShiftType;
    animal: AnimalType;
    liter: number;
    fat: number;
    snf: string;
    rate?: number;
  }) => void;
  onClose: () => void;
}

export function MediaScanModal({
  entries,
  settings,
  initialFile = null,
  onSaveScanned,
  onSendSingleToForm,
  onClose,
}: MediaScanModalProps) {
  const hi = settings.lang === 'hi';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(initialFile);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scanSummary, setScanSummary] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<DraftEntry[]>([]);
  const [autoUpdateSlab, setAutoUpdateSlab] = useState(true);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const mediaKind = useMemo(() => {
    if (!selectedFile) return 'unsupported';
    return getMediaKind(resolveMediaMimeType(selectedFile));
  }, [selectedFile]);

  const runScan = async (file: File) => {
    setScanning(true);
    setErrorMsg(null);
    setScanSummary(null);
    setDrafts([]);
    try {
      const result = await scanMilkMediaFile(file, settings.lang);
      setScanSummary(result.summary);
      if (result.entries.length === 0) {
        setErrorMsg(
          result.summary ||
            (hi
              ? 'इस फ़ाइल में कोई साफ दूध एंट्री नहीं मिली।'
              : 'No clear milk entries were detected in this file.')
        );
      } else {
        setDrafts(
          result.entries.map((item, idx) => ({
            ...item,
            draftId: `scan-${Date.now()}-${idx}`,
            selected: true,
            replaceDuplicate: false,
            useExtractedRate: item.rate > 0,
          }))
        );
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : hi
          ? 'स्कैन करने में दिक्कत आई।'
          : 'Scanning failed.'
      );
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    if (initialFile) {
      void runScan(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const handleFileChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSelectedFile(file);
    void runScan(file);
  };

  const updateDraft = (draftId: string, patch: Partial<DraftEntry>) => {
    setDrafts((prev) => prev.map((d) => (d.draftId === draftId ? { ...d, ...patch } : d)));
  };

  const selectedDrafts = drafts.filter((d) => d.selected);
  const hasActualRate = selectedDrafts.some((d) => !d.isHoliday && d.useExtractedRate && d.rate > 0);

  const handleSaveSelected = () => {
    if (selectedDrafts.length === 0) return;

    const nowTime = getNowTime12();
    const toSave: MilkEntry[] = [];
    const replaceIds: string[] = [];
    let nextSettings: AppSettings = { ...settings };
    let slabUpdatedCount = 0;

    selectedDrafts.forEach((d, idx) => {
      const dup = d.isHoliday
        ? undefined
        : findDuplicateEntry(entries, d.rawDate, d.shift, d.animal);

      if (dup && !d.replaceDuplicate) {
        return;
      }
      if (dup && d.replaceDuplicate) {
        replaceIds.push(dup.id);
      }

      if (d.isHoliday) {
        toSave.push({
          id: dup?.id ?? `${Date.now()}-scan-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          rawDate: d.rawDate,
          date: formatDateDDMMYYYY(d.rawDate),
          time: dup?.time ?? nowTime,
          shift: d.shift,
          animal: d.animal,
          liter: 0,
          fat: 0,
          snf: 'N/A',
          rate: 0,
          total: 0,
          isHoliday: true,
          verified: false,
          createdAt: dup?.createdAt ?? Date.now() + idx,
        });
        return;
      }

      const liter = Math.max(0, round2(safeNumber(d.liter, 0)));
      const fat = Math.max(0, round1(safeNumber(d.fat, 0)));
      if (liter <= 0) return;

      const snfVal = d.snf === 'N/A' ? 'N/A' : round1(Math.max(0, safeNumber(d.snf, 0)));
      const calc = calculateRate(d.animal, fat, nextSettings, snfVal);
      const effectiveRate =
        d.useExtractedRate && d.rate > 0 ? round2(safeNumber(d.rate, 0)) : calc.rate;

      if (
        autoUpdateSlab &&
        d.useExtractedRate &&
        d.rate > 0 &&
        fat > 0 &&
        nextSettings.rateMode !== 'fixed'
      ) {
        const res = applyAutoSlabFromEntry(d.animal, fat, effectiveRate, nextSettings);
        nextSettings = res.nextSettings;
        slabUpdatedCount += 1;
      }

      toSave.push({
        id: dup?.id ?? `${Date.now()}-scan-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        rawDate: d.rawDate,
        date: formatDateDDMMYYYY(d.rawDate),
        time: dup?.time ?? nowTime,
        shift: d.shift,
        animal: d.animal,
        liter,
        fat,
        snf: snfVal,
        rate: effectiveRate,
        total: round2(liter * effectiveRate),
        slabLabel: d.useExtractedRate && d.rate > 0 ? 'AI Scanned Rate' : calc.slabLabel,
        verified: false,
        isHoliday: false,
        createdAt: dup?.createdAt ?? Date.now() + idx,
      });
    });

    if (toSave.length === 0) {
      setErrorMsg(
        hi
          ? 'कोई नई एंट्री सेव नहीं हुई (डुप्लीकेट स्किप हुए या लीटर 0 था)।'
          : 'No entries saved (duplicates were skipped or liter was 0).'
      );
      return;
    }

    const slabNote =
      slabUpdatedCount > 0
        ? hi
          ? `Auto-Slab अपडेट (${slabUpdatedCount})`
          : `Auto-Slab updated (${slabUpdatedCount})`
        : undefined;

    onSaveScanned(
      toSave,
      replaceIds,
      slabUpdatedCount > 0 ? nextSettings : undefined,
      slabNote
    );
  };

  return (
    <div
      className="no-print fixed inset-0 z-[60] flex items-end justify-center bg-black/80 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="AI Media Entry Scanner"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up mp-card-gold flex max-h-[94dvh] w-full max-w-xl flex-col rounded-t-3xl sm:rounded-3xl"
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-2 border-b px-5 py-4"
          style={{ borderColor: 'var(--mp-border)' }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--mp-accent-soft)', color: 'var(--mp-accent)' }}
            >
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold" style={{ color: 'var(--mp-gold)' }}>
                {hi ? 'AI स्कैन: फोटो / PDF / वीडियो से एंट्री' : 'AI Scan: Photo / PDF / Video'}
              </h3>
              <p className="truncate text-[11px]" style={{ color: 'var(--mp-muted)' }}>
                {hi
                  ? 'पर्ची, बिल PDF या रजिस्टर वीडियो चुनें — एंट्री अपने-आप बनेगी'
                  : 'Select a slip photo, PDF report, or short video to extract entries'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-full border"
            style={{
              backgroundColor: 'var(--mp-input)',
              borderColor: 'var(--mp-border)',
              color: 'var(--mp-text)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Hidden File Inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf,video/*"
            onChange={handleFileChosen}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChosen}
            className="hidden"
          />

          {/* Picker Action Row */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={scanning}
              onClick={() => cameraInputRef.current?.click()}
              className="mp-btn-accent flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-3 text-xs font-bold disabled:opacity-50"
            >
              <Camera className="h-4 w-4" />
              <span>{hi ? 'कैमरा से फोटो खींचें' : 'Take Photo'}</span>
            </button>
            <button
              type="button"
              disabled={scanning}
              onClick={() => fileInputRef.current?.click()}
              className="mp-btn-gold flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-3 text-xs font-bold disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              <span>{hi ? 'फोटो / PDF / वीडियो चुनें' : 'Pick File / PDF / Video'}</span>
            </button>
          </div>

          {/* Supported Format Legend */}
          {!selectedFile && (
            <div
              className="grid grid-cols-3 gap-2 rounded-2xl border p-3 text-center text-[11px]"
              style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
            >
              <div className="flex flex-col items-center gap-1" style={{ color: 'var(--mp-accent)' }}>
                <ImageIcon className="h-5 w-5" />
                <span className="font-semibold">{hi ? 'फोटो / पर्ची' : 'Photo / Slip'}</span>
                <span className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>JPG, PNG, WEBP</span>
              </div>
              <div className="flex flex-col items-center gap-1" style={{ color: 'var(--mp-gold)' }}>
                <FileText className="h-5 w-5" />
                <span className="font-semibold">{hi ? 'PDF बिल / शीट' : 'PDF Report'}</span>
                <span className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>1 या कई पेज</span>
              </div>
              <div className="flex flex-col items-center gap-1" style={{ color: 'var(--mp-text-soft)' }}>
                <Film className="h-5 w-5" />
                <span className="font-semibold">{hi ? 'वीडियो' : 'Video'}</span>
                <span className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>MP4, WEBM, MOV</span>
              </div>
            </div>
          )}

          {/* Selected File Preview */}
          {selectedFile && previewUrl && (
            <div
              className="overflow-hidden rounded-2xl border"
              style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
            >
              {mediaKind === 'image' && (
                <img
                  src={previewUrl}
                  alt={selectedFile.name}
                  className="max-h-52 w-full object-contain bg-black/40"
                />
              )}
              {mediaKind === 'video' && (
                <video
                  src={previewUrl}
                  controls
                  muted
                  playsInline
                  className="max-h-52 w-full bg-black"
                />
              )}
              {mediaKind === 'pdf' && (
                <div className="flex items-center gap-3 p-4">
                  <FileText className="h-9 w-9 shrink-0" style={{ color: 'var(--mp-gold)' }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold" style={{ color: 'var(--mp-text)' }}>
                      {selectedFile.name}
                    </div>
                    <div className="font-mono text-[11px]" style={{ color: 'var(--mp-muted)' }}>
                      PDF · {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </div>
                  </div>
                </div>
              )}
              <div
                className="flex items-center justify-between gap-2 border-t px-3.5 py-2 text-[11px]"
                style={{ borderColor: 'var(--mp-border)' }}
              >
                <span className="truncate font-mono" style={{ color: 'var(--mp-muted)' }}>
                  {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                </span>
                {!scanning && (
                  <button
                    type="button"
                    onClick={() => void runScan(selectedFile)}
                    className="shrink-0 font-bold hover:underline"
                    style={{ color: 'var(--mp-gold)' }}
                  >
                    {hi ? 'दोबारा स्कैन करें' : 'Re-scan'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Scanning Progress */}
          {scanning && (
            <div
              className="flex flex-col items-center justify-center rounded-2xl border p-6 text-center"
              style={{ backgroundColor: 'var(--mp-card-raised)', borderColor: 'var(--mp-accent)' }}
            >
              <Loader2 className="h-8 w-8 animate-spin" style={{ color: 'var(--mp-accent)' }} />
              <div className="mt-3 text-sm font-bold" style={{ color: 'var(--mp-gold)' }}>
                {hi
                  ? 'AI आपकी फ़ाइल पढ़ रहा है...'
                  : 'AI is reading your file...'}
              </div>
              <p className="mt-1 text-xs" style={{ color: 'var(--mp-muted)' }}>
                {hi
                  ? 'तारीख, शिफ्ट, गाय/भैंस, लीटर, Fat, SNF और भाव निकाले जा रहे हैं।'
                  : 'Extracting date, shift, animal, liter, fat, SNF, and rate.'}
              </p>
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && !scanning && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-red-500/40 bg-red-950/35 p-3.5 text-xs text-red-100"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
              <div className="min-w-0 flex-1 leading-relaxed">{errorMsg}</div>
            </div>
          )}

          {/* Extracted Entries Review List */}
          {!scanning && drafts.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold" style={{ color: 'var(--mp-accent)' }}>
                    {hi
                      ? `${drafts.length} एंट्री मिलीं — जांच कर सेव करें`
                      : `${drafts.length} Entries Found — Review & Save`}
                  </div>
                  {scanSummary && (
                    <p className="text-[11px]" style={{ color: 'var(--mp-muted)' }}>
                      {scanSummary}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const allSelected = drafts.every((d) => d.selected);
                    setDrafts((prev) => prev.map((d) => ({ ...d, selected: !allSelected })));
                  }}
                  className="text-xs font-bold"
                  style={{ color: 'var(--mp-gold)' }}
                >
                  {drafts.every((d) => d.selected)
                    ? hi ? 'सभी हटाएं' : 'Deselect All'
                    : hi ? 'सभी चुनें' : 'Select All'}
                </button>
              </div>

              {drafts.map((d) => {
                const dup = d.isHoliday
                  ? undefined
                  : findDuplicateEntry(entries, d.rawDate, d.shift, d.animal);
                const snfVal = d.snf === 'N/A' ? 'N/A' : safeNumber(d.snf, 0);
                const calc = calculateRate(d.animal, d.fat, settings, snfVal);
                const effRate = d.useExtractedRate && d.rate > 0 ? d.rate : calc.rate;
                const effTotal = d.isHoliday ? 0 : round2(d.liter * effRate);

                return (
                  <div
                    key={d.draftId}
                    className="rounded-2xl border p-3.5 space-y-2.5"
                    style={{
                      backgroundColor: 'var(--mp-input)',
                      borderColor: !d.selected
                        ? 'var(--mp-border)'
                        : dup && !d.replaceDuplicate
                        ? 'rgba(245,158,11,0.55)'
                        : 'var(--mp-accent)',
                      opacity: d.selected ? 1 : 0.65,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
                        <input
                          type="checkbox"
                          checked={d.selected}
                          onChange={(e) => updateDraft(d.draftId, { selected: e.target.checked })}
                          className="h-4 w-4 accent-[#10b981]"
                        />
                        <span className="font-mono" style={{ color: 'var(--mp-text)' }}>
                          {formatDateDDMMYYYY(d.rawDate)}
                        </span>
                        <span
                          className="rounded-md px-1.5 py-0.5 text-[10px]"
                          style={{ backgroundColor: 'var(--mp-gold-soft)', color: 'var(--mp-gold)' }}
                        >
                          {d.isHoliday
                            ? hi ? 'छुट्टी' : 'Holiday'
                            : d.animal === 'Cow'
                            ? hi ? 'गाय' : 'Cow'
                            : hi ? 'भैंस' : 'Buffalo'}
                        </span>
                      </label>
                      <span className="font-mono text-sm font-bold tabular-nums" style={{ color: 'var(--mp-gold)' }}>
                        {formatINR(effTotal)}
                      </span>
                    </div>

                    {/* Editable Fields */}
                    <div className="grid grid-cols-3 gap-2 text-[11px]">
                      <div>
                        <span className="block" style={{ color: 'var(--mp-muted)' }}>{hi ? 'तारीख' : 'Date'}</span>
                        <input
                          type="date"
                          value={d.rawDate}
                          onChange={(e) => updateDraft(d.draftId, { rawDate: e.target.value })}
                          className="mp-input mt-0.5 min-h-[34px] w-full rounded-lg px-1.5 font-mono text-[11px]"
                        />
                      </div>
                      <div>
                        <span className="block" style={{ color: 'var(--mp-muted)' }}>{hi ? 'शिफ्ट' : 'Shift'}</span>
                        <select
                          value={d.shift}
                          onChange={(e) => updateDraft(d.draftId, { shift: e.target.value as ShiftType })}
                          className="mp-input mt-0.5 min-h-[34px] w-full rounded-lg px-1.5 text-[11px] font-semibold"
                        >
                          <option value="Morning">{hi ? 'सुबह' : 'Morning'}</option>
                          <option value="Evening">{hi ? 'शाम' : 'Evening'}</option>
                        </select>
                      </div>
                      <div>
                        <span className="block" style={{ color: 'var(--mp-muted)' }}>{hi ? 'पशु' : 'Animal'}</span>
                        <select
                          value={d.animal}
                          onChange={(e) => updateDraft(d.draftId, { animal: e.target.value as AnimalType })}
                          className="mp-input mt-0.5 min-h-[34px] w-full rounded-lg px-1.5 text-[11px] font-semibold"
                        >
                          <option value="Cow">{hi ? 'गाय' : 'Cow'}</option>
                          <option value="Buffalo">{hi ? 'भैंस' : 'Buffalo'}</option>
                        </select>
                      </div>
                    </div>

                    {!d.isHoliday && (
                      <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                        <div>
                          <span className="block" style={{ color: 'var(--mp-muted)' }}>{hi ? 'लीटर' : 'Liter'}</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={d.liter}
                            onChange={(e) => updateDraft(d.draftId, { liter: Math.max(0, safeNumber(e.target.value, 0)) })}
                            className="mp-input mt-0.5 min-h-[34px] w-full rounded-lg px-1.5 font-mono text-xs font-bold tabular-nums"
                          />
                        </div>
                        <div>
                          <span className="block" style={{ color: 'var(--mp-muted)' }}>Fat %</span>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            value={d.fat}
                            onChange={(e) => updateDraft(d.draftId, { fat: Math.max(0, safeNumber(e.target.value, 0)) })}
                            className="mp-input mt-0.5 min-h-[34px] w-full rounded-lg px-1.5 font-mono text-xs font-bold tabular-nums"
                          />
                        </div>
                        <div>
                          <span className="block" style={{ color: 'var(--mp-muted)' }}>SNF %</span>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            placeholder="N/A"
                            value={d.snf === 'N/A' ? '' : d.snf}
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              updateDraft(d.draftId, {
                                snf: raw === '' ? 'N/A' : Math.max(0, round1(safeNumber(raw, 0))),
                              });
                            }}
                            className="mp-input mt-0.5 min-h-[34px] w-full rounded-lg px-1.5 font-mono text-xs font-bold tabular-nums"
                          />
                        </div>
                        <div>
                          <span className="block" style={{ color: 'var(--mp-muted)' }}>{hi ? 'भाव/L' : 'Rate'}</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={d.useExtractedRate && d.rate > 0 ? d.rate : calc.rate}
                            onChange={(e) =>
                              updateDraft(d.draftId, {
                                rate: Math.max(0, safeNumber(e.target.value, 0)),
                                useExtractedRate: true,
                              })
                            }
                            className="mp-input mt-0.5 min-h-[34px] w-full rounded-lg px-1.5 font-mono text-xs font-bold tabular-nums"
                          />
                        </div>
                      </div>
                    )}

                    {d.notes && (
                      <p className="text-[10px]" style={{ color: 'var(--mp-muted)' }}>
                        {d.notes}
                      </p>
                    )}

                    {dup && (
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-950/35 px-2.5 py-1.5 text-[11px] text-amber-200">
                        <input
                          type="checkbox"
                          checked={d.replaceDuplicate}
                          onChange={(e) => updateDraft(d.draftId, { replaceDuplicate: e.target.checked })}
                          className="h-3.5 w-3.5 accent-[#f59e0b]"
                        />
                        <span>
                          {hi
                            ? `इस दिन/शिफ्ट/पशु की एंट्री पहले से है (${dup.liter}L) — पुरानी को बदलें?`
                            : `Duplicate exists (${dup.liter}L) — replace existing?`}
                        </span>
                      </label>
                    )}
                  </div>
                );
              })}

              {hasActualRate && settings.rateMode !== 'fixed' && (
                <label
                  className="flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs"
                  style={{
                    backgroundColor: 'var(--mp-card-raised)',
                    borderColor: 'var(--mp-gold-border)',
                    color: 'var(--mp-gold)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={autoUpdateSlab}
                    onChange={(e) => setAutoUpdateSlab(e.target.checked)}
                    className="h-4 w-4 accent-[#f5c842]"
                  />
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>
                    {hi
                      ? 'पर्ची के असली भाव से Auto-Slab भी अपडेट करें'
                      : 'Auto-update Fat slab from scanned actual rates'}
                  </span>
                </label>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {!scanning && drafts.length > 0 && (
          <div
            className="space-y-2 border-t px-5 py-3.5"
            style={{ borderColor: 'var(--mp-border)' }}
          >
            <button
              type="button"
              disabled={selectedDrafts.length === 0}
              onClick={handleSaveSelected}
              className="mp-btn-gold flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold disabled:opacity-40"
            >
              <CheckCircle2 className="h-5 w-5" />
              <span>
                {hi
                  ? `चुनी हुई ${selectedDrafts.length} एंट्री सेव करें`
                  : `Save ${selectedDrafts.length} Selected Entries`}
              </span>
            </button>
            {drafts.length === 1 && onSendSingleToForm && !drafts[0].isHoliday && (
              <button
                type="button"
                onClick={() => {
                  const first = drafts[0];
                  onSendSingleToForm({
                    rawDate: first.rawDate,
                    shift: first.shift,
                    animal: first.animal,
                    liter: first.liter,
                    fat: first.fat,
                    snf: first.snf === 'N/A' ? '' : String(first.snf),
                    rate: first.useExtractedRate && first.rate > 0 ? first.rate : undefined,
                  });
                }}
                className="min-h-[40px] w-full rounded-xl border text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--mp-input)',
                  borderColor: 'var(--mp-border)',
                  color: 'var(--mp-text-soft)',
                }}
              >
                {hi ? 'एंट्री फॉर्म में खोलें (Review in Form)' : 'Open in Entry Form'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
