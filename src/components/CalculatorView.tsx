import { Calculator, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatINR, round2, safeNumber } from '../lib/formatters';
import { calculateRate } from '../lib/rateEngine';
import type { AnimalType, AppSettings } from '../types';

interface CalculatorViewProps {
  settings: AppSettings;
  onSendToEntry: (data: {
    animal: AnimalType;
    liter: number;
    fat: number;
    snf: string;
  }) => void;
}

function safeEvalArithmetic(expr: string): string {
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/[^0-9+\-*/.() ]/g, '').trim();
  if (!cleaned) return '0';

  const tokens = cleaned.match(/(\d+\.?\d*|\.\d+|[+\-*/()])/g);
  if (!tokens || tokens.length === 0) return '0';

  let pos = 0;
  const parseExpr = (): number => {
    let left = parseTerm();
    while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };
  const parseTerm = (): number => {
    let left = parseFactor();
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++];
      const right = parseFactor();
      if (op === '/') left = right === 0 ? NaN : left / right;
      else left = left * right;
    }
    return left;
  };
  const parseFactor = (): number => {
    const tok = tokens[pos];
    if (tok === '-') {
      pos++;
      return -parseFactor();
    }
    if (tok === '(') {
      pos++;
      const val = parseExpr();
      if (tokens[pos] === ')') pos++;
      return val;
    }
    pos++;
    return parseFloat(tok);
  };

  try {
    const result = parseExpr();
    if (!Number.isFinite(result)) return 'Error';
    return String(round2(result));
  } catch {
    return 'Error';
  }
}

export function CalculatorView({ settings, onSendToEntry }: CalculatorViewProps) {
  const hi = settings.lang === 'hi';
  const [animal, setAnimal] = useState<AnimalType>('Cow');
  const [literStr, setLiterStr] = useState('5.0');
  const [fatStr, setFatStr] = useState('4.0');
  const [snfStr, setSnfStr] = useState('9.0');

  // Basic calculator state
  const [display, setDisplay] = useState('0');
  const [justEvaluated, setJustEvaluated] = useState(false);

  const literVal = Math.max(0, safeNumber(literStr, 0));
  const fatVal = Math.max(0, safeNumber(fatStr, 0));
  const snfVal = snfStr.trim() ? safeNumber(snfStr, 0) : 'N/A';

  const rateCalc = useMemo(
    () => calculateRate(animal, fatVal, settings, snfVal),
    [animal, fatVal, settings, snfVal]
  );

  const totalAmount = useMemo(() => round2(literVal * rateCalc.rate), [literVal, rateCalc.rate]);

  const handleKey = (key: string) => {
    if (key === 'C') {
      setDisplay('0');
      setJustEvaluated(false);
      return;
    }
    if (key === '=') {
      setDisplay(safeEvalArithmetic(display));
      setJustEvaluated(true);
      return;
    }
    const isOp = ['+', '-', '×', '÷'].includes(key);
    if (display === 'Error' || (justEvaluated && !isOp)) {
      setDisplay(isOp ? '0' + key : key);
      setJustEvaluated(false);
      return;
    }
    setJustEvaluated(false);
    setDisplay((prev) => (prev === '0' && !isOp && key !== '.' ? key : prev + key));
  };

  const keys = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', '0', '.', '=', '+'];

  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
      {/* Dairy Rate Calculator (Frame 00:13) */}
      <section className="mp-card-gold rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Calculator className="h-5 w-5" style={{ color: 'var(--mp-gold)' }} />
          <h2 className="text-base font-bold" style={{ color: 'var(--mp-gold)' }}>
            {hi ? 'डेयरी भाव और कुल प्राइस कैलकुलेटर' : 'Dairy Price Calculator'}
          </h2>
        </div>
        <p className="mt-1 text-xs" style={{ color: 'var(--mp-muted)' }}>
          {hi ? 'लीटर + Fat व SNF → प्रति लीटर भाव और कुल रकम' : 'Liter + Fat & SNF → Rate & Total'}
        </p>

        {/* Cow / Buffalo toggle */}
        <div className="mt-3.5 grid grid-cols-2 gap-2">
          {(['Cow', 'Buffalo'] as const).map((a) => {
            const active = animal === a;
            return (
              <button
                key={a}
                type="button"
                onClick={() => setAnimal(a)}
                className="min-h-[42px] rounded-xl border text-xs font-bold transition-colors"
                style={
                  active
                    ? { background: 'var(--mp-gold-grad)', color: 'var(--mp-gold-ink)', borderColor: 'transparent' }
                    : { backgroundColor: 'var(--mp-input)', color: 'var(--mp-muted)', borderColor: 'var(--mp-border)' }
                }
              >
                {a === 'Cow' ? (hi ? 'गाय (Cow)' : 'Cow') : (hi ? 'भैंस (Buffalo)' : 'Buffalo')}
              </button>
            );
          })}
        </div>

        {/* Inputs */}
        <div className="mt-3.5 grid grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium" style={{ color: 'var(--mp-muted)' }}>
              {hi ? 'लीटर' : 'Liter'}
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={literStr}
              onChange={(e) => setLiterStr(e.target.value)}
              className="mp-input mt-1 min-h-[44px] w-full rounded-xl px-2.5 font-mono text-sm font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium" style={{ color: 'var(--mp-muted)' }}>
              Fat (%)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={fatStr}
              onChange={(e) => setFatStr(e.target.value)}
              className="mp-input mt-1 min-h-[44px] w-full rounded-xl px-2.5 font-mono text-sm font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium" style={{ color: 'var(--mp-muted)' }}>
              SNF (%)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={snfStr}
              onChange={(e) => setSnfStr(e.target.value)}
              className="mp-input mt-1 min-h-[44px] w-full rounded-xl px-2.5 font-mono text-sm font-bold tabular-nums"
            />
          </div>
        </div>

        {/* Result Box */}
        <div
          className="mt-3.5 grid grid-cols-2 gap-3 rounded-xl border p-3.5"
          style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
        >
          <div>
            <div className="text-[11px]" style={{ color: 'var(--mp-muted)' }}>
              {hi ? 'प्रति लीटर भाव (Rate)' : 'Rate / Liter'}
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold tabular-nums" style={{ color: 'var(--mp-accent)' }}>
              {formatINR(rateCalc.rate)}
            </div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: 'var(--mp-muted)' }}>
              {hi ? 'कुल मूल्य (Total)' : 'Total Amount'}
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold tabular-nums" style={{ color: 'var(--mp-gold)' }}>
              {formatINR(totalAmount)}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onSendToEntry({
              animal,
              liter: literVal,
              fat: fatVal,
              snf: snfStr.trim(),
            })
          }
          className="mp-btn-accent mt-3.5 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>
            {hi ? 'इस हिसाब को सीधे दूध एंट्री (Add +) में भेजें' : 'Send to Milk Entry (Add +)'}
          </span>
        </button>
      </section>

      {/* Basic Math Calculator (Frame 00:13) */}
      <section className="mp-card rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold" style={{ color: 'var(--mp-text)' }}>
            {hi ? 'सामान्य कैलकुलेटर' : 'Basic Calculator'}
          </h3>
          <button
            type="button"
            onClick={() => handleKey('C')}
            className="text-xs font-bold"
            style={{ color: 'var(--mp-gold)' }}
          >
            {hi ? 'साफ करें (C)' : 'Clear (C)'}
          </button>
        </div>

        <div
          className="mt-3 flex min-h-[60px] items-center justify-end overflow-x-auto rounded-xl border px-4 font-mono text-2xl font-bold tabular-nums"
          style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)', color: 'var(--mp-text)' }}
        >
          {display}
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2">
          {keys.map((k) => {
            const isEq = k === '=';
            const isOp = ['+', '-', '×', '÷'].includes(k);
            return (
              <button
                key={k}
                type="button"
                onClick={() => handleKey(k)}
                className="flex min-h-[50px] items-center justify-center rounded-xl border text-lg font-bold transition-transform active:scale-95"
                style={
                  isEq
                    ? { background: 'var(--mp-gold-grad)', color: 'var(--mp-gold-ink)', borderColor: 'transparent' }
                    : isOp
                    ? { backgroundColor: 'var(--mp-card-raised)', color: 'var(--mp-gold)', borderColor: 'var(--mp-border-strong)' }
                    : { backgroundColor: 'var(--mp-input)', color: 'var(--mp-text)', borderColor: 'var(--mp-border)' }
                }
              >
                {k}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
