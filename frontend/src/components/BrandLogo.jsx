import { useId } from 'react';

const SIZE_MAP = {
  sm: { px: 31, gapClass: 'gap-2', textClass: 'text-[15px]' },
  md: { px: 36, gapClass: 'gap-2.5', textClass: 'text-[17px]' },
  lg: { px: 42, gapClass: 'gap-3', textClass: 'text-[19.5px]' },
};

export function BrandLogo({ variant = 'light', compact = false, size = 'md' }) {
  const isDark = variant === 'dark';
  const uid = useId().replace(/:/g, '');
  const { px, gapClass, textClass } = SIZE_MAP[size] || SIZE_MAP.md;

  const shieldGradId = `abc-shield-${uid}`;
  const goldGradId = `abc-gold-${uid}`;
  const emeraldGradId = `abc-emerald-${uid}`;

  return (
    <span
      className={`inline-flex items-center ${gapClass} select-none whitespace-nowrap shrink-0`}
      data-testid="brand-logo"
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="ABC CPA & Advisory Emblem"
        className="shrink-0"
      >
        <defs>
          <linearGradient
            id={shieldGradId}
            x1="6"
            y1="3"
            x2="34"
            y2="37"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor={isDark ? '#1F3A5F' : '#183152'} />
            <stop offset="100%" stopColor={isDark ? '#0D1C30' : '#0E1F35'} />
          </linearGradient>
          <linearGradient
            id={goldGradId}
            x1="11"
            y1="28"
            x2="29"
            y2="33"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#DFBA70" />
            <stop offset="55%" stopColor="#C59B4E" />
            <stop offset="100%" stopColor="#A98037" />
          </linearGradient>
          <linearGradient
            id={emeraldGradId}
            x1="20"
            y1="17"
            x2="20"
            y2="27"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#1BC59E" />
            <stop offset="100%" stopColor="#0D7A63" />
          </linearGradient>
        </defs>

        {/* Fiduciary Architectural Shield */}
        <path
          d="M20 2.4L34.1 6.7C35.2 7.05 35.9 8.05 35.9 9.2V20.4C35.9 28.35 29.45 34.1 20.65 37.3C20.23 37.45 19.77 37.45 19.35 37.3C10.55 34.1 4.1 28.35 4.1 20.4V9.2C4.1 8.05 4.8 7.05 5.9 6.7L20 2.4Z"
          fill={`url(#${shieldGradId})`}
          stroke={isDark ? 'rgba(223,186,112,0.52)' : 'rgba(17,34,56,0.18)'}
          strokeWidth="1"
        />

        {/* Subtle Inner Gold Crest Hairline */}
        <path
          d="M20 5.1L32.1 8.8C32.7 9 33.1 9.55 33.1 10.2V20.15C33.1 26.75 27.8 31.55 20 34.5C12.2 31.55 6.9 26.75 6.9 20.15V10.2C6.9 9.55 7.3 9 7.9 8.8L20 5.1Z"
          stroke={`url(#${goldGradId})`}
          strokeOpacity={isDark ? '0.45' : '0.35'}
          strokeWidth="0.85"
        />

        {/* Sculpted Architectural "A" Apex Pillars */}
        <path
          d="M11.1 26.1L20 9.4L28.9 26.1H25.15L20 15.85L14.85 26.1H11.1Z"
          fill="#FFFFFF"
        />
        <path
          d="M20 9.4L28.9 26.1H25.15L20 15.85V9.4Z"
          fill="#94A3B8"
          fillOpacity="0.22"
        />

        {/* Emerald Ascending Advisory & Growth Spire */}
        <path
          d="M18.35 26.1V21.15L20 18.85L21.65 21.15V26.1H18.35Z"
          fill={`url(#${emeraldGradId})`}
        />

        {/* Reconciled Accounting Double-Underline Ledger Base (Champagne Gold) */}
        <rect
          x="11.2"
          y="28.1"
          width="17.6"
          height="1.9"
          rx="0.95"
          fill={`url(#${goldGradId})`}
        />
        <rect
          x="14.5"
          y="31.0"
          width="11.0"
          height="1.5"
          rx="0.75"
          fill={`url(#${goldGradId})`}
          fillOpacity="0.82"
        />
      </svg>

      {!compact && (
        <span
          className={`inline-flex items-baseline -translate-y-[0.5px] font-serif ${textClass} font-semibold tracking-tight leading-none whitespace-nowrap ${
            isDark ? 'text-white' : 'text-[#0B1320]'
          }`}
        >
          <span className="tracking-[0.01em]">ABC CPA</span>
          <span
            className={`inline-block italic font-normal text-[0.94em] ml-[0.18em] mr-[0.26em] ${
              isDark ? 'text-[#DFB96B]' : 'text-[#9A7228]'
            }`}
          >
            &amp;
          </span>
          <span
            className={
              isDark
                ? 'text-slate-200 font-medium tracking-[-0.005em]'
                : 'text-[#1E3656] font-medium tracking-[-0.005em]'
            }
          >
            Advisory
          </span>
        </span>
      )}
    </span>
  );
}

export default BrandLogo;
