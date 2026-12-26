import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { getCopy } from '../lib/i18n';
import type { Language } from '../types';

export function OfflineIndicator({ lang }: { lang: Language }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  const t = getCopy(lang);
  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-20 left-4 right-4 lg:bottom-6 lg:left-auto lg:right-6 z-40 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-[#17211e] px-3.5 py-2.5 text-xs font-medium text-amber-300 shadow-lg"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="truncate">{t.offlineBanner}</span>
    </div>
  );
}
