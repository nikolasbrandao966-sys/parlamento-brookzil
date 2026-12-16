import Link from "next/link";

export function Logo({ subtitle = true }: { subtitle?: boolean }) {
  return (
    <Link href="/" className="brand" aria-label="Parlamento Brookzil — página inicial">
      <span className="brand-emblem" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="30" height="30" fill="currentColor">
          <path d="M24 5 43 15.5H5L24 5Z" opacity="0.95" />
          <rect x="8" y="17.4" width="32" height="2.4" rx="1.2" opacity="0.9" />
          <rect x="10" y="22" width="3.2" height="11" rx="0.8" />
          <rect x="16.2" y="22" width="3.2" height="11" rx="0.8" />
          <rect x="22.4" y="22" width="3.2" height="11" rx="0.8" />
          <rect x="28.6" y="22" width="3.2" height="11" rx="0.8" />
          <rect x="34.8" y="22" width="3.2" height="11" rx="0.8" />
          <rect x="8" y="32" width="32" height="2.4" rx="1.1" />
          <rect x="5" y="36.2" width="38" height="3.6" rx="1.3" />
          <rect x="2.8" y="41.2" width="42.4" height="2.8" rx="1.3" opacity="0.65" />
          <circle cx="24" cy="11.6" r="2.2" fill="#12314d" opacity="0.7" />
        </svg>
      </span>
      <span className="brand-text">
        <strong>Parlamento Brookzil</strong>
        {subtitle && <small>RP Político · Brookhaven</small>}
      </span>
    </Link>
  );
}
