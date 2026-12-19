import type { ReactNode } from "react";

export function FilterPill({ selected, onClick, children }: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className="min-h-11 rounded-full bg-wemo-orange-50 px-5 font-semibold text-wemo-orange-800 aria-pressed:bg-wemo-orange-500 aria-pressed:text-wemo-orange-950 focus-visible:outline-2 focus-visible:outline-wemo-orange-700"
    >
      {children}
    </button>
  );
}
