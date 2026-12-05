/** The pulsing star shown while a page or an image loads. */
export function LoadingLogo({ label = "Loading", decorative = false }: { label?: string; decorative?: boolean }) {
  return (
    <div
      className="loading-logo"
      role={decorative ? undefined : "status"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative || undefined}
    >
      <span aria-hidden="true" />
    </div>
  );
}
