/** A square toolbar button with an SVG path icon (move navigation, flip). */
export function IconButton({ label, onClick, disabled, d, stroke }: { label: string; onClick: () => void; disabled?: boolean; d: string; stroke?: boolean }) {
  return (
    <button type="button" className="icon-btn" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path
          d={d}
          fill={stroke ? "none" : "currentColor"}
          stroke="currentColor"
          strokeWidth={stroke ? 2.2 : 2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
