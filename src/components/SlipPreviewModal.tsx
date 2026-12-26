import { Check, Copy, MessageCircle, RefreshCw, X } from 'lucide-react';
import { useState } from 'react';
import { getWhatsAppShareUrl } from '../lib/formatters';
import { getCopy } from '../lib/i18n';
import type { Language } from '../types';

interface SlipPreviewModalProps {
  title: string;
  message: string;
  lang: Language;
  onClose: () => void;
  onNewSlip?: () => void;
}

export function SlipPreviewModal({
  title,
  message,
  lang,
  onClose,
  onNewSlip,
}: SlipPreviewModalProps) {
  const t = getCopy(lang);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = message;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="animate-sheet-up mp-card w-full max-w-md rounded-t-3xl p-5 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="mx-auto mb-3 h-1 w-10 rounded-full sm:hidden"
          style={{ backgroundColor: 'var(--mp-border-strong)' }}
        />
        <div
          className="flex items-center justify-between gap-3 border-b pb-3"
          style={{ borderColor: 'var(--mp-border)' }}
        >
          <h3 className="truncate text-base font-semibold" style={{ color: 'var(--mp-text)' }}>
            {title}
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleCopy}
              aria-label={t.copySlip}
              className="flex min-h-[38px] items-center gap-1 rounded-xl border px-2.5 text-xs font-medium whitespace-nowrap"
              style={{
                backgroundColor: 'var(--mp-card-raised)',
                borderColor: 'var(--mp-border)',
                color: 'var(--mp-text-soft)',
              }}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" style={{ color: 'var(--mp-accent)' }} />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? t.copied : t.copySlip}</span>
            </button>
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
        </div>

        <pre
          className="mt-4 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-2xl border p-4 font-mono text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--mp-input)',
            borderColor: 'var(--mp-border)',
            color: 'var(--mp-text-soft)',
          }}
        >
          {message}
        </pre>

        <div className="mt-3 text-center text-xs font-medium" style={{ color: 'var(--mp-muted)' }}>
          {t.slipReadyLabel}
        </div>

        <div className="mt-3 space-y-2.5">
          <a
            href={getWhatsAppShareUrl(message)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#25d366] px-4 text-sm font-bold text-[#052e16] transition-opacity hover:opacity-90 whitespace-nowrap"
          >
            <MessageCircle className="h-5 w-5" />
            <span>{t.sendOnWhatsAppBtn}</span>
          </a>

          {onNewSlip && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onNewSlip();
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors"
              style={{
                backgroundColor: 'var(--mp-card-raised)',
                borderColor: 'var(--mp-border)',
                color: 'var(--mp-text-soft)',
              }}
            >
              <RefreshCw className="h-4 w-4" />
              <span>{t.newSlipBtn}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
