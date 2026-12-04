"use client";

/** At the bottom of the abyss: fly the whole descent in reverse. */
export function ReturnToOrbit() {
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="small rounded-full border border-line px-4 py-2 text-mute transition-colors hover:border-ink hover:text-ink"
    >
      Back to orbit
    </button>
  );
}
