/** A round arrow button: the chevron slides and a ring sweeps round it on hover. */
export function ArrowControl({
  direction,
  label,
  onClick,
}: {
  direction: "prev" | "next";
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="argo-arrow" data-direction={direction} aria-label={label} onClick={onClick}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle
          className="argo-arrow__ring"
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="72 217"
          pathLength="289"
          transform="rotate(-90 50 50)"
        />
        <g transform={direction === "prev" ? "translate(8,0) scale(-1,1) translate(-100,0)" : undefined}>
          <path
            className="argo-arrow__chevron"
            d="M34 34 L58 50 L34 66"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </button>
  );
}
