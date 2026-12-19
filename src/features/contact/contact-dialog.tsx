"use client";

import { type MouseEvent, useEffect, useRef } from "react";
import { BackButton } from "@/components/back-button";
import type { ContactItem } from "@/lib/content";

const opensInPlace = (href: string) => /^(mailto:|tel:)/i.test(href);

/** Follow a contact link: mail and phone links hand over to their app, everything else opens a new tab. */
export function openContact(href: string) {
  if (opensInPlace(href)) window.location.href = href;
  else window.open(href, "_blank", "noopener,noreferrer");
}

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
        <>
          <BackButton label="Back" onClick={onClose} />
          <p id="contact-dialog-title">{item.label}: <span>{item.copyValue}</span></p>
        </>
      )}
    </dialog>
  );
}
