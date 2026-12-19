export function ChristmasGift({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className={className} fill="none">
      <g transform="rotate(-7 24 24)">
        <path d="M24 17C5 19 9 2 18 7c4 2 6 10 6 10Zm0 0C42 18 40 3 32 6c-5 1-8 11-8 11Z"
          className="fill-wemo-gold-100 stroke-wemo-gold-500" strokeWidth="4" strokeLinejoin="round" />
        <rect x="7" y="19" width="34" height="24" rx="5" className="fill-wemo-coral-500" />
        <path d="M7 21h34v5L7 28z" className="fill-wemo-coral-700/50" />
        <rect x="4" y="15" width="40" height="9" rx="3" className="fill-wemo-coral-400" />
        <path d="M20 15h8v28h-8z" className="fill-wemo-gold-400" />
        <path d="M20 15h8v9h-8z" className="fill-wemo-gold-200" />
        <path d="M8 17h8" className="stroke-wemo-coral-200" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}
