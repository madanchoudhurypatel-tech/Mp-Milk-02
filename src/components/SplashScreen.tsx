export function BrandCircleLogo({ size = 56 }: { size?: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
      }}
      className="hw-badge flex shrink-0 items-center justify-center rounded-xl"
    >
      <svg viewBox="0 0 64 64" className="h-[74%] w-[74%]" aria-hidden="true">
        <path
          d="M22 20 C22 18 24 16 26 16 L38 16 C40 16 42 18 42 20 L42 25 L46 30 L46 50 C46 52 44 54 42 54 L22 54 C20 54 18 52 18 50 L18 30 L22 25 Z"
          fill="#15241e"
          stroke="#d9b25f"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <rect x="24" y="10" width="16" height="6" rx="2.5" fill="#d9b25f" />
        <path
          d="M44 36 C44 36 53 44 53 49.5 C53 53.5 49.5 56.5 45.5 56.5 C41.5 56.5 38 53.5 38 49.5 C38 44 44 36 44 36 Z"
          fill="#d9b25f"
        />
        <circle cx="43.5" cy="49" r="1.8" fill="#fdf6e3" opacity="0.88" />
      </svg>
    </div>
  );
}

export function SplashScreen({ lang }: { lang: 'en' | 'hi' }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center px-6"
      style={{ backgroundColor: '#0e1110' }}
    >
      <div className="relative flex h-32 w-32 items-center justify-center">
        <svg viewBox="0 0 120 120" className="animate-spin-slow absolute inset-0 h-full w-full">
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="#242c29"
            strokeWidth="5"
          />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="#2ea87e"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="110 220"
          />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="#d9b25f"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="65 265"
            strokeDashoffset="-150"
          />
        </svg>
        <BrandCircleLogo size={74} />
      </div>

      <h1
        className="mt-8 text-center text-xl font-bold tracking-wide"
        style={{ color: 'var(--mp-gold)' }}
      >
        {lang === 'hi' ? 'MP Milk लोड हो रहा है...' : 'MP Milk is loading...'}
      </h1>

      <div className="hw-gauge-track mt-4 h-3 w-full max-w-xs overflow-hidden rounded-full p-0.5">
        <div
          className="animate-progress-fill h-full rounded-full"
          style={{ background: 'linear-gradient(90deg, #2ea87e 0%, #d9b25f 100%)' }}
        />
      </div>

      <p className="mt-3 text-center text-xs" style={{ color: 'var(--mp-muted)' }}>
        {lang === 'hi'
          ? 'डिजिटल डेयरी स्केल और हिसाब तैयार हो रहा है...'
          : 'Calibrating your offline dairy scale and ledger...'}
      </p>
    </div>
  );
}
