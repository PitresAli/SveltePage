"use client";

import { useState } from "react";

/** Copies the address and confirms in place, for people without a mail client set up. */
export function CopyEmail({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="small rounded-full border border-line px-4 py-2 text-mute transition-colors hover:border-ink hover:text-ink"
    >
      <span aria-live="polite">{copied ? "Copied" : "Copy address"}</span>
    </button>
  );
}
