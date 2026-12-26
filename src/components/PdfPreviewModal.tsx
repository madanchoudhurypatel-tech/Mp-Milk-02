import { Download, Share2, X } from 'lucide-react';
import { formatAnimalLabel, formatINR, getWhatsAppShareUrl } from '../lib/formatters';
import { getCopy } from '../lib/i18n';
import type { AppSettings, MilkEntry } from '../types';

interface PdfPreviewModalProps {
  monthLabel: string;
  entries: MilkEntry[];
  totalLiter: number;
  totalAmount: number;
  settings: AppSettings;
  onClose: () => void;
  onPrint: () => void;
}

export function PdfPreviewModal({
  monthLabel,
  entries,
  totalLiter,
  totalAmount,
  settings,
  onClose,
  onPrint,
}: PdfPreviewModalProps) {
  const t = getCopy(settings.lang);

  const shareSummary = [
    `🥛 *MP Milk - Dairy Accounting Report*`,
    `👤 Kisan: ${settings.farmer}`,
    `📅 Period: ${monthLabel}`,
    `🧾 Entries: ${entries.length}`,
    `⚖️ Total Liter: ${totalLiter.toFixed(2)} L`,
    `💰 *Grand Total: ${formatINR(totalAmount)}*`,
    `_Generated offline via MP Milk_`,
  ].join('\n');

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.pdfPreviewTitle}
      onClick={onClose}
    >
      <div
        className="animate-sheet-up mp-card flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-3xl p-4 sm:rounded-2xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--mp-border)' }}>
          <h3 className="text-base font-semibold" style={{ color: 'var(--mp-text)' }}>
            {t.pdfPreviewTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancel}
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl transition-colors"
            style={{ color: 'var(--mp-muted)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Crisp White A4 Paper Sheet Preview */}
        <div className="mt-4 flex-1 overflow-y-auto rounded-xl bg-white p-4 text-slate-900 shadow-inner sm:p-6">
          <div className="border-b-2 border-slate-800 pb-3 text-center">
            <h4 className="text-lg font-bold tracking-tight text-slate-900">
              MP MILK — DAIRY ACCOUNTING REPORT
            </h4>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              Kisan: <strong>{settings.farmer}</strong> · Period: <strong>{monthLabel}</strong> ·
              Total: <strong>{totalLiter.toFixed(2)} L</strong> · Amount:{' '}
              <strong>{formatINR(totalAmount)}</strong>
            </p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                  <th className="px-2 py-2 font-semibold">Date</th>
                  <th className="px-2 py-2 font-semibold">Shift</th>
                  <th className="px-2 py-2 font-semibold">Animal</th>
                  <th className="px-2 py-2 text-right font-semibold">Liter</th>
                  <th className="px-2 py-2 text-right font-semibold">Fat</th>
                  <th className="px-2 py-2 text-right font-semibold">Rate</th>
                  <th className="px-2 py-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {entries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center font-sans text-slate-500">
                      {t.noMonthEntries}
                    </td>
                  </tr>
                ) : (
                  entries.map((e) => (
                    <tr key={e.id}>
                      <td className="px-2 py-1.5">{e.date.slice(0, 5)}</td>
                      <td className="px-2 py-1.5 font-sans">{e.shift}</td>
                      <td className="px-2 py-1.5 font-sans">
                        {formatAnimalLabel(e.animal, settings.lang).split(' ')[0]}
                      </td>
                      <td className="px-2 py-1.5 text-right">{e.liter.toFixed(2)}</td>
                      <td className="px-2 py-1.5 text-right">{e.fat.toFixed(1)}%</td>
                      <td className="px-2 py-1.5 text-right">₹{e.rate.toFixed(2)}</td>
                      <td className="px-2 py-1.5 text-right font-semibold">
                        {formatINR(e.total)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-800 bg-slate-50 font-mono font-bold tabular-nums">
                  <td colSpan={3} className="px-2 py-2.5 font-sans">
                    Grand Total
                  </td>
                  <td className="px-2 py-2.5 text-right">{totalLiter.toFixed(2)} L</td>
                  <td colSpan={2} />
                  <td className="px-2 py-2.5 text-right">{formatINR(totalAmount)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-4 text-center text-[10px] text-slate-500">
            MP Milk — Developed by MP Choudhary · 100% Local Offline Ledger
          </p>
        </div>

        {/* Actions */}
        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              window.setTimeout(onPrint, 120);
            }}
            className="mp-btn-accent flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold"
          >
            <Download className="h-4 w-4" />
            <span>{t.downloadPdfBtn}</span>
          </button>

          <a
            href={getWhatsAppShareUrl(shareSummary)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors"
            style={{
              backgroundColor: 'var(--mp-card-raised)',
              borderColor: 'var(--mp-border-strong)',
              color: 'var(--mp-accent)',
            }}
          >
            <Share2 className="h-4 w-4" />
            <span>{t.sharePdfBtn}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
