interface ToggleSwitchProps {
  checked: boolean;
  onToggle: () => void;
  ariaLabel: string;
  tone?: 'emerald' | 'amber' | 'sky';
  size?: 'sm' | 'md';
}

const LAMP: Record<NonNullable<ToggleSwitchProps['tone']>, string> = {
  emerald: '#5CF2A0',
  amber: '#FFD34D',
  sky: '#7CD4FF',
};

/** Brass cockpit lever with a pilot lamp: up and lit is on, down and dark is off. */
export function ToggleSwitch({
  checked,
  onToggle,
  ariaLabel,
  tone = 'emerald',
  size = 'md',
}: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onToggle}
      className={`shrink-0 cursor-pointer rounded-md ${size === 'sm' ? 'w-11 h-11' : 'w-12 h-13'}`}
    >
      <svg viewBox="0 0 48 52" className="w-full h-full" aria-hidden="true">
        <rect x="5" y="3" width="38" height="46" rx="6" fill="#B98434" stroke="#3A2208" strokeWidth="2" />
        <rect x="7.5" y="5.5" width="33" height="41" rx="4" fill="none" stroke="#FCE29A" strokeOpacity="0.55" />
        <rect x="15" y="11" width="9" height="30" rx="4.5" fill="#1C1006" stroke="#5B380B" />
        <circle
          cx="33.5"
          cy="13"
          r="4.5"
          fill={checked ? LAMP[tone] : '#3A2A18'}
          stroke="#2A1705"
          strokeWidth="1.5"
          style={checked ? { filter: `drop-shadow(0 0 5px ${LAMP[tone]})` } : undefined}
        />
        <g
          className="transition-transform duration-150 ease-out"
          style={{ transform: `translateY(${checked ? 0 : 20}px)` }}
        >
          <rect x="16.5" y={checked ? 16 : 6} width="6" height="12" fill="#D8DEE5" stroke="#2A1705" />
          <circle cx="19.5" cy="16" r="8" fill="#C2283A" stroke="#2A0A0E" strokeWidth="2" />
          <circle cx="17" cy="13" r="2.4" fill="#FF9AA5" />
        </g>
        <text x="33" y="40" textAnchor="middle" fontSize="7" fontWeight="800" fill="#2A1705">
          {checked ? 'ON' : 'OFF'}
        </text>
      </svg>
    </button>
  );
}
