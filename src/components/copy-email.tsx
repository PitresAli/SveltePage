"use client";

import { useState } from "react";

const LABELS = { idle: "Copy address", copied: "Copied", failed: "Couldn't copy, select it above" } as const;

/** Copies the address and confirms in place, for people without a mail client set up. */
export function CopyEmail({ email }: { email: string }) {
  const [state, setState] = useState<keyof typeof LABELS>("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      setState("copied");
    } catch {
      // Clipboard access can be denied (permissions, insecure origin).
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="small rounded-full border border-line px-4 py-2 text-mute transition-colors hover:border-ink hover:text-ink"
    >
      <span aria-live="polite">{LABELS[state]}</span>
    </button>
  );
}
