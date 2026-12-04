"use client";

import Image, { type StaticImageData } from "next/image";
import { createContext, use, useEffect, useId, useRef, useState, type ReactNode, type Ref } from "react";

export type LightboxImage = { image: StaticImageData; alt: string; caption?: string };

const OpenLightbox = createContext<(image: LightboxImage) => void>(() => {});

/**
 * Wrap a page's images in <Lightbox images={...}> and each <ZoomButton> inside
 * opens its image full-screen. Arrow keys and the on-screen arrows step through
 * `images` in order; Esc, the close button or a click on the backdrop closes.
 */
export function Lightbox({ images, children }: { images: readonly LightboxImage[]; children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const current = index === null ? null : images[index];
  const summaryId = useId();

  // Open only once the image and controls are rendered, so focus has somewhere to land.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (index === null || !dialog || dialog.open) return;
    dialog.showModal();
    closeRef.current?.focus();
  }, [index]);

  function open(image: LightboxImage) {
    const position = images.indexOf(image);
    if (position >= 0) setIndex(position);
  }

  // Every way out goes through here, so the state and the dialog can never disagree.
  function dismiss() {
    setIndex(null);
    dialogRef.current?.close();
  }

  function step(delta: number) {
    setIndex((value) => (value === null ? value : (value + delta + images.length) % images.length));
  }

  return (
    <OpenLightbox value={open}>
      {children}
      <dialog
        ref={dialogRef}
        aria-label="Image viewer"
        aria-describedby={current ? summaryId : undefined}
        className="m-0 h-dvh max-h-none w-dvw max-w-none bg-transparent text-white [--accent:#fff]"
        onCancel={(event) => {
          event.preventDefault();
          dismiss();
        }}
        onClick={(event) => event.target === event.currentTarget && dismiss()}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") step(1);
          if (event.key === "ArrowLeft") step(-1);
        }}
      >
        {current && (
          <figure className="pointer-events-none flex h-full flex-col p-4 sm:p-8">
            <div className="relative min-h-0 flex-1">
              <Image
                key={current.image.src}
                src={current.image}
                alt={current.alt}
                fill
                sizes="100vw"
                quality={90}
                placeholder="blur"
                className="object-contain"
              />
            </div>
            <figcaption className="small pointer-events-auto flex min-h-11 items-center justify-between gap-4 pt-4">
              <span className="text-white/70">{current.caption}</span>
              <span id={summaryId} className="sr-only" aria-live="polite">
                Image {(index ?? 0) + 1} of {images.length}. {current.alt}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {images.length > 1 && (
                  <>
                    <LightboxButton label="Previous image" onClick={() => step(-1)}>
                      <path d="M15 5l-7 7 7 7" />
                    </LightboxButton>
                    <span className="num w-14 text-center text-white/70" aria-hidden="true">
                      {(index ?? 0) + 1} / {images.length}
                    </span>
                    <LightboxButton label="Next image" onClick={() => step(1)}>
                      <path d="M9 5l7 7-7 7" />
                    </LightboxButton>
                  </>
                )}
                <LightboxButton ref={closeRef} label="Close" onClick={dismiss}>
                  <path d="M6 6l12 12M18 6L6 18" />
                </LightboxButton>
              </span>
            </figcaption>
          </figure>
        )}
      </dialog>
    </OpenLightbox>
  );
}

type LightboxButtonProps = { label: string; onClick: () => void; children: ReactNode; ref?: Ref<HTMLButtonElement> };

function LightboxButton({ label, onClick, children, ref }: LightboxButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full border border-white/25 transition-colors hover:border-white"
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        {children}
      </svg>
    </button>
  );
}

/** A button that opens `image` in the surrounding <Lightbox>. Put the thumbnail inside it. */
export function ZoomButton({ image, className, children }: { image: LightboxImage; className?: string; children: ReactNode }) {
  const open = use(OpenLightbox);
  return (
    <button type="button" onClick={() => open(image)} aria-label={`Enlarge: ${image.alt}`} className={`cursor-zoom-in ${className ?? ""}`}>
      {children}
    </button>
  );
}
