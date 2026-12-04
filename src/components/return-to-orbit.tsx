"use client";

/** At the bottom of the abyss: fly the whole descent in reverse. */
export function ReturnToOrbit() {
  return (
    <button
      type="button"
      // No `behavior`: the page's own CSS scrolls smoothly, or instantly with reduced motion.
      onClick={() => window.scrollTo({ top: 0 })}
      className="small rounded-full border border-line px-4 py-2 text-mute transition-colors hover:border-ink hover:text-ink"
    >
      Back to orbit
    </button>
  );
}
