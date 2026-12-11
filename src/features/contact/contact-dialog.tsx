"use client";

import { type MouseEvent, useEffect, useRef, useState } from "react";
import type { ContactItem } from "@/lib/content";

const opensInPlace = (href: string) => /^(mailto:|tel:)/i.test(href);

/** Follow a contact link: mail and phone links hand over to their app, everything else opens a new tab. */
export function openContact(href: string) {
  if (opensInPlace(href)) window.location.href = href;
  else window.open(href, "_blank", "noopener,noreferrer");
}

function DialogBody({ item, onClose }: { item: ContactItem; onClose: () => void }) {
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");

  async function copyValue() {
    try {
      await navigator.clipboard.writeText(item.copyValue);
      setCopy("copied");
    } catch {
      // Clipboard access can be refused; the value stays on screen to select by hand.
      setCopy("failed");
    }
  }

  return (
    <>
      <strong id="contact-dialog-title">{item.label}</strong>
      <div className="contact-dialog__value">{item.copyValue}</div>
      <button type="button" onClick={copyValue} aria-live="polite">
        {copy === "copied" ? "Copied" : "Copy to clipboard"}
      </button>
      {copy === "failed" && <small role="status">Copy blocked. Select the text above to copy it manually.</small>}
      <a
        href={item.href}
        target={opensInPlace(item.href) ? undefined : "_blank"}
        rel="noopener noreferrer"
        onClick={onClose}
      >
        {item.href.startsWith("mailto:") ? "Open mail app" : item.href.startsWith("tel:") ? "Call" : "Open directly"}
      </a>
      <button type="button" className="contact-dialog__close" onClick={onClose}>
        Close
      </button>
    </>
  );
}

/**
 * The copy-or-open dialog for one contact. A modal `<dialog>`, so the browser
 * traps focus inside it, closes it on Escape and returns focus to the word
 * that opened it.
 */
export function ContactDialog({ item, onClose }: { item: ContactItem | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element || !item) return;
    element.showModal();
    return () => element.close();
  }, [item]);

  // A click on the dialog element itself (not its card) landed on the backdrop.
  function onBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <dialog ref={dialog} className="contact-dialog" aria-labelledby="contact-dialog-title" onCancel={onClose} onClick={onBackdrop}>
      {item && (
        <div className="contact-dialog__card">
          <DialogBody key={item.href} item={item} onClose={onClose} />
        </div>
      )}
    </dialog>
  );
}
