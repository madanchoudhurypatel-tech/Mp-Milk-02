export function BrandCircleLogo({ size = 56 }: { size?: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: '#0b2019',
        border: '2px solid rgba(245, 200, 66, 0.72)',
      }}
      className="flex shrink-0 items-center justify-center rounded-full shadow-lg"
    >
      <svg viewBox="0 0 64 64" className="h-[72%] w-[72%]" aria-hidden="true">
        <path
          d="M22 20 C22 18 24 16 26 16 L38 16 C40 16 42 18 42 20 L42 25 L46 30 L46 50 C46 52 44 54 42 54 L22 54 C20 54 18 52 18 50 L18 30 L22 25 Z"
          fill="#0f3326"
          stroke="#f5c842"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <rect x="24" y="10" width="16" height="6" rx="2.5" fill="#f5c842" />
        <path
          d="M44 36 C44 36 53 44 53 49.5 C53 53.5 49.5 56.5 45.5 56.5 C41.5 56.5 38 53.5 38 49.5 C38 44 44 36 44 36 Z"
          fill="#f5c842"
        />
        <circle cx="43.5" cy="49" r="1.8" fill="#fffdf4" opacity="0.9" />
      </svg>
    </div>
  );
}

export function SplashScreen({ lang }: { lang: 'en' | 'hi' }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center px-6"
      style={{ backgroundColor: '#040a08' }}
    >
      <div className="relative flex h-32 w-32 items-center justify-center">
        <svg viewBox="0 0 120 120" className="animate-spin-slow absolute inset-0 h-full w-full">
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="#16382c"
            strokeWidth="5"
          />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="#10b981"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="110 220"
          />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="#f5c842"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="65 265"
            strokeDashoffset="-150"
          />
        </svg>
        <BrandCircleLogo size={78} />
      </div>

      <h1
        className="mt-8 text-center text-xl font-bold tracking-wide"
        style={{ color: '#f5c842' }}
      >
        {lang === 'hi' ? 'MP Milk लोड हो रहा है...' : 'MP Milk is loading...'}
      </h1>

      <div
        className="mt-4 h-3 w-full max-w-xs overflow-hidden rounded-full border p-0.5"
        style={{ borderColor: 'rgba(245, 200, 66, 0.35)', backgroundColor: '#091b14' }}
      >
        <div
          className="animate-progress-fill h-full rounded-full"
          style={{ background: 'linear-gradient(90deg, #10b981 0%, #f5c842 100%)' }}
        />
      </div>

      <p className="mt-3 text-center text-xs" style={{ color: '#8ea89e' }}>
        {lang === 'hi'
          ? 'आपका डेयरी हिसाब और भाव तैयार किया जा रहा है...'
          : 'Preparing your local dairy ledger and rates...'}
      </p>
    </div>
  );
}
