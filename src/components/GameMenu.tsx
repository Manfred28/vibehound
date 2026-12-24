import { useEffect, useRef } from 'react';

export interface GameMenuItem {
  label: string;
  detail?: string;
  onSelect: () => void;
}

/** Big painted menu lines with a spinning propeller beside the one you are on. */
export function GameMenu({ items, label }: { items: GameMenuItem[]; label: string }) {
  const firstRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    firstRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <nav aria-label={label} className="flex flex-col items-start">
      {items.map((item, i) => (
        <button
          key={item.label}
          ref={i === 0 ? firstRef : undefined}
          type="button"
          onClick={item.onSelect}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') e.currentTarget.focus({ preventScroll: true });
          }}
          className="menu-line group relative min-h-[52px] short:min-h-[44px] pl-12 pr-4 text-left cursor-pointer"
        >
          <svg viewBox="0 0 40 40" aria-hidden="true" className="menu-prop absolute left-0 top-1/2 -mt-[18px] w-9 h-9">
            <path
              d="M20 20C15 13 15 4 20 1C25 4 25 13 20 20C25 27 25 36 20 39C15 36 15 27 20 20Z"
              fill="#D9A446"
              stroke="#3A2208"
              strokeWidth="2"
            />
            <circle cx="20" cy="20" r="4.5" fill="#FFE9A8" stroke="#3A2208" strokeWidth="2" />
          </svg>
          <span className="block font-display text-2xl sm:text-[32px] short:text-2xl font-bold leading-tight">
            {item.label}
          </span>
          {item.detail && (
            <span className="block text-[13px] sm:text-sm font-medium opacity-85 -mt-0.5">{item.detail}</span>
          )}
        </button>
      ))}
    </nav>
  );
}
