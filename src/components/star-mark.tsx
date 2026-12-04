/** Ali's four-point star, traced from his original mark. Sized by the parent's font-size. */
export function StarMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="-330 -228 660 456"
      className={className}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M0-225.4C0-12.3 141.7 0 327 0 141.7 0 0 12.3 0 225.4 0 12.3-141.7 0-327 0-141.7 0 0-12.3 0-225.4Z" />
    </svg>
  );
}
