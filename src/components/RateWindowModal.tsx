import { Check, IndianRupee, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { round2, safeNumber } from '../lib/formatters';
import { autoCalibrateSlabsFromEntries } from '../lib/rateEngine';
import type { AppSettings, BuffaloSlab, MilkEntry, RateMode } from '../types';

interface RateWindowModalProps {
  entries: MilkEntry[];
  settings: AppSettings;
  onSave: (next: AppSettings, toast?: string) => void;
  onClose: () => void;
}

export function RateWindowModal({ entries, settings, onSave, onClose }: RateWindowModalProps) {
  const hi = settings.lang === 'hi';
  const [rateMode, setRateMode] = useState<RateMode>(settings.rateMode);
  const [cowBase, setCowBase] = useState(String(settings.cowBase));
  const [cowMult, setCowMult] = useState(String(settings.cowMult));
  const [cowFixed, setCowFixed] = useState(String(settings.cowFixedRate));
  const [bufFixed, setBufFixed] = useState(String(settings.bufFixedRate));
  const [slabs, setSlabs] = useState<[BuffaloSlab, BuffaloSlab, BuffaloSlab]>(settings.buffaloSlabs);
  const [autoMsg, setAutoMsg] = useState<string | null>(null);

  const cBase = safeNumber(cowBase, 22);
  const cMult = safeNumber(cowMult, 4.7);
  const cExample = round2(cBase + 4.0 * cMult);
  const bBase = safeNumber(slabs[1].base, 22);
  const bMult = safeNumber(slabs[1].multiplier, 6.5);
  const bExample = round2(bBase + 6.2 * bMult);

  const updateSlab = (idx: 0 | 1 | 2, patch: Partial<BuffaloSlab>) => {
    setSlabs((prev) => {
      const next: [BuffaloSlab, BuffaloSlab, BuffaloSlab] = [
        { ...prev[0] },
        { ...prev[1] },
        { ...prev[2] },
      ];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const handleAutoCalibrate = () => {
    const { nextSettings, updatedLabels } = autoCalibrateSlabsFromEntries(entries, {
      ...settings,
      cowBase: Math.max(0, round2(cBase)),
      buffaloSlabs: slabs,
    });
    if (updatedLabels.length === 0) {
      setAutoMsg(
        hi
          ? 'Auto-Slab के लिए पहले कम से कम 1 दूध एंट्री सेव करें।'
          : 'Save at least 1 milk entry first to auto-calibrate slabs.'
      );
      return;
    }
    setCowMult(String(nextSettings.cowMult));
    setSlabs(nextSettings.buffaloSlabs);
    setAutoMsg(
      hi
        ? `Auto-Slab सेट हुआ: ${updatedLabels.join(', ')}`
        : `Auto-calibrated: ${updatedLabels.join(', ')}`
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const s1Max = Math.max(1, round2(safeNumber(slabs[0].maxFat, 5.5)));
    const s2Max = Math.max(s1Max + 0.1, round2(safeNumber(slabs[1].maxFat, 7.5)));
    onSave(
      {
        ...settings,
        rateMode,
        cowBase: Math.max(0, round2(cBase)),
        cowMult: Math.max(0, round2(cMult)),
        cowFixedRate: Math.max(0, round2(safeNumber(cowFixed, 45))),
        bufFixedRate: Math.max(0, round2(safeNumber(bufFixed, 62))),
        buffaloSlabs: [
          { ...slabs[0], maxFat: s1Max, base: Math.max(0, round2(slabs[0].base)), multiplier: Math.max(0, round2(slabs[0].multiplier)) },
          { ...slabs[1], maxFat: s2Max, base: Math.max(0, round2(slabs[1].base)), multiplier: Math.max(0, round2(slabs[1].multiplier)) },
          { ...slabs[2], maxFat: null, base: Math.max(0, round2(slabs[2].base)), multiplier: Math.max(0, round2(slabs[2].multiplier)) },
        ],
      },
      hi ? 'भाव सेटिंग सेव हो गई!' : 'Rate settings saved!'
    );
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Rate Window"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up mp-card-gold max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5" style={{ color: 'var(--mp-gold)' }} />
            <h3 className="text-base font-bold" style={{ color: 'var(--mp-gold)' }}>
              {hi ? 'डेयरी भाव सेटिंग (Rate Window)' : 'Dairy Rate Settings'}
            </h3>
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

        <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--mp-muted)' }}>
          {hi
            ? 'डेयरी के हिसाब के अनुसार भाव मोड चुनें। नई एंट्री पर तुरंत यही रेट लागू होगा।'
            : 'Choose your rate formula mode. New entries use this rate automatically.'}
        </p>

        {/* 3 Mode Selector */}
        <div className="mt-3.5 grid grid-cols-3 gap-1.5 rounded-xl border p-1" style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}>
          {([
            { id: 'auto', label: hi ? 'डेयरी ऑटो' : 'Dairy Auto' },
            { id: 'fat_snf', label: 'Fat + SNF' },
            { id: 'fixed', label: hi ? 'फिक्स/लीटर' : 'Fixed/L' },
          ] as const).map((m) => {
            const active = rateMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setRateMode(m.id)}
                className="min-h-[38px] rounded-lg px-2 text-xs font-bold transition-colors whitespace-nowrap"
                style={
                  active
                    ? { backgroundColor: '#f5f5f4', color: '#0b1812' }
                    : { color: 'var(--mp-muted)' }
                }
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Auto-Slab Calibrate Button */}
        {rateMode !== 'fixed' && (
          <div className="mt-3">
            <button
              type="button"
              onClick={handleAutoCalibrate}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors"
              style={{
                backgroundColor: 'var(--mp-accent-soft)',
                borderColor: 'var(--mp-accent)',
                color: 'var(--mp-accent)',
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {hi
                  ? 'रोज़ के दूध भाव से Auto-Slab सेट करें'
                  : 'Auto-Calibrate Slabs from Daily Milk Rates'}
              </span>
            </button>
            {autoMsg && (
              <p className="mt-1.5 text-center font-mono text-[11px]" style={{ color: 'var(--mp-gold)' }}>
                {autoMsg}
              </p>
            )}
          </div>
        )}

        {rateMode === 'fixed' ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl border p-3.5" style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}>
              <div className="text-xs font-bold" style={{ color: 'var(--mp-accent)' }}>
                {hi ? 'गाय (Cow) फिक्स रेट (₹/L)' : 'Cow Fixed Rate (₹/L)'}
              </div>
              <input
                type="number"
                step="0.5"
                min="0"
                value={cowFixed}
                onChange={(e) => setCowFixed(e.target.value)}
                className="mp-input mt-2 min-h-[44px] w-full rounded-xl px-3 font-mono text-base font-bold tabular-nums"
              />
            </div>
            <div className="rounded-2xl border p-3.5" style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}>
              <div className="text-xs font-bold" style={{ color: 'var(--mp-gold)' }}>
                {hi ? 'भैंस (Buffalo) फिक्स रेट (₹/L)' : 'Buffalo Fixed Rate (₹/L)'}
              </div>
              <input
                type="number"
                step="0.5"
                min="0"
                value={bufFixed}
                onChange={(e) => setBufFixed(e.target.value)}
                className="mp-input mt-2 min-h-[44px] w-full rounded-xl px-3 font-mono text-base font-bold tabular-nums"
              />
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl border p-3.5" style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}>
              <div className="text-xs font-bold" style={{ color: 'var(--mp-accent)' }}>
                {hi ? 'गाय (Cow) का भाव नियम' : 'Cow Rate Rule'}
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px]" style={{ color: 'var(--mp-muted)' }}>
                    {hi ? 'बेस (₹)' : 'Base (₹)'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={cowBase}
                    onChange={(e) => setCowBase(e.target.value)}
                    className="mp-input mt-1 min-h-[42px] w-full rounded-xl px-3 font-mono text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px]" style={{ color: 'var(--mp-muted)' }}>
                    {hi ? 'Fat गुणांक (₹)' : 'Fat Multiplier'}
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    value={cowMult}
                    onChange={(e) => setCowMult(e.target.value)}
                    className="mp-input mt-1 min-h-[42px] w-full rounded-xl px-3 font-mono text-sm font-bold tabular-nums"
                  />
                </div>
              </div>
              <div className="mt-2 font-mono text-[11px] tabular-nums" style={{ color: 'var(--mp-gold)' }}>
                {hi ? 'उदाहरण:' : 'Example:'} 4.0% Fat → ₹{cExample.toFixed(2)}/L
              </div>
            </div>

            <div className="rounded-2xl border p-3.5" style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}>
              <div className="text-xs font-bold" style={{ color: 'var(--mp-gold)' }}>
                {hi ? 'भैंस (Buffalo) 3-स्लैब भाव नियम' : 'Buffalo 3-Slab Rate Rule'}
              </div>
              <div className="mt-2 space-y-2">
                {slabs.map((slab, i) => {
                  const idx = i as 0 | 1 | 2;
                  return (
                    <div key={slab.id} className="grid grid-cols-3 gap-2 text-[11px]">
                      <div>
                        <span className="block" style={{ color: 'var(--mp-muted)' }}>
                          {slab.maxFat !== null ? `${slab.label} ≤Fat%` : `${slab.label} >${slabs[1].maxFat}%`}
                        </span>
                        {slab.maxFat !== null ? (
                          <input
                            type="number"
                            step="0.1"
                            min="0.5"
                            value={slab.maxFat}
                            onChange={(e) => updateSlab(idx, { maxFat: safeNumber(e.target.value, 5.5) })}
                            className="mp-input mt-0.5 min-h-[36px] w-full rounded-lg px-2 font-mono text-xs tabular-nums"
                          />
                        ) : (
                          <div className="mt-0.5 flex min-h-[36px] items-center rounded-lg border px-2 font-mono text-[11px]" style={{ borderColor: 'var(--mp-border)', color: 'var(--mp-muted)' }}>
                            Max
                          </div>
                        )}
                      </div>
                      <div>
                        <span className="block" style={{ color: 'var(--mp-muted)' }}>Base ₹</span>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={slab.base}
                          onChange={(e) => updateSlab(idx, { base: safeNumber(e.target.value, 22) })}
                          className="mp-input mt-0.5 min-h-[36px] w-full rounded-lg px-2 font-mono text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <span className="block" style={{ color: 'var(--mp-muted)' }}>Fat ×</span>
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          value={slab.multiplier}
                          onChange={(e) => updateSlab(idx, { multiplier: safeNumber(e.target.value, 6.5) })}
                          className="mp-input mt-0.5 min-h-[36px] w-full rounded-lg px-2 font-mono text-xs tabular-nums"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 font-mono text-[11px] tabular-nums" style={{ color: 'var(--mp-gold)' }}>
                {hi ? 'उदाहरण:' : 'Example:'} 6.2% Fat → ₹{bExample.toFixed(2)}/L
              </div>
            </div>
          </div>
        )}

        <button
          type="submit"
          className="mp-btn-gold mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold"
        >
          <Check className="h-4 w-4" strokeWidth={2.8} />
          <span>{hi ? 'भाव सेटिंग सेव करें' : 'Save Rate Settings'}</span>
        </button>
      </form>
    </div>
  );
}
