type WemoHeaderProps = {
  onBack: () => void;
  backDisabled?: boolean;
};

export default function WemoHeader({ onBack, backDisabled }: WemoHeaderProps) {
  return (
    <header className="grid grid-cols-3 items-center text-wemo-ink">
      <button
        type="button"
        disabled={backDisabled}
        onClick={onBack}
        aria-label="뒤로 가기"
        className="-ml-3 grid size-11 place-items-center rounded-full transition-colors hover:bg-wemo-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wemo-blue-600 disabled:opacity-50"
      >
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="m15 5-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <span className="justify-self-center text-xl font-black tracking-[0.12em]">WEMO</span>
    </header>
  );
}
