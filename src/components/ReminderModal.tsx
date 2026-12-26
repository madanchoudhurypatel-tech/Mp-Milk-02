import { Bell, Check, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';
import type { AppSettings } from '../types';

interface ReminderModalProps {
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
}

export function ReminderModal({ settings, onSave, onClose }: ReminderModalProps) {
  const hi = settings.lang === 'hi';
  const [morning, setMorning] = useState(settings.morningReminder || '07:00');
  const [evening, setEvening] = useState(settings.eveningReminder || '18:30');
  const [enabled, setEnabled] = useState(settings.remindersEnabled);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...settings,
      morningReminder: morning,
      eveningReminder: evening,
      remindersEnabled: enabled,
    });
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Reminder Settings"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up mp-card-gold w-full max-w-sm rounded-3xl p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5" style={{ color: 'var(--mp-gold)' }} />
            <h3 className="text-base font-bold" style={{ color: 'var(--mp-gold)' }}>
              {hi ? 'दूध रिमाइंडर सेटिंग' : 'Milk Entry Reminders'}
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

        <div className="mt-4 space-y-3">
          <div
            className="flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3"
            style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
          >
            <span className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--mp-text)' }}>
              <Sun className="h-4 w-4" style={{ color: 'var(--mp-gold)' }} />
              {hi ? 'सुबह दूध एंट्री रिमाइंडर' : 'Morning Entry'}
            </span>
            <input
              type="time"
              value={morning}
              onChange={(e) => setMorning(e.target.value)}
              className="rounded-lg border px-2.5 py-1.5 font-mono text-xs font-bold tabular-nums"
              style={{ backgroundColor: 'var(--mp-card)', borderColor: 'var(--mp-border-strong)', color: 'var(--mp-text)' }}
            />
          </div>

          <div
            className="flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3"
            style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
          >
            <span className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--mp-text)' }}>
              <Moon className="h-4 w-4" style={{ color: 'var(--mp-accent)' }} />
              {hi ? 'शाम दूध एंट्री रिमाइंडर' : 'Evening Entry'}
            </span>
            <input
              type="time"
              value={evening}
              onChange={(e) => setEvening(e.target.value)}
              className="rounded-lg border px-2.5 py-1.5 font-mono text-xs font-bold tabular-nums"
              style={{ backgroundColor: 'var(--mp-card)', borderColor: 'var(--mp-border-strong)', color: 'var(--mp-text)' }}
            />
          </div>

          <label
            className="flex cursor-pointer items-center justify-between rounded-2xl border px-3.5 py-3"
            style={{ backgroundColor: 'var(--mp-input)', borderColor: 'var(--mp-border)' }}
          >
            <span className="text-xs font-semibold" style={{ color: 'var(--mp-text-soft)' }}>
              {hi ? 'रिमाइंडर अलर्ट चालू रखें' : 'Keep reminder alerts active'}
            </span>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#f5c842]"
            />
          </label>
        </div>

        <button
          type="submit"
          className="mp-btn-gold mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold"
        >
          <Check className="h-4 w-4" strokeWidth={2.8} />
          <span>{hi ? 'रिमाइंडर सेट करें' : 'Save Reminders'}</span>
        </button>
      </form>
    </div>
  );
}
