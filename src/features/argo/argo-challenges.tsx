"use client";

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { Lightbox } from "@/components/lightbox";
import { argoPageTitles } from "@/lib/content";
import { argoChallenges } from "./content";
import { useWorldStatus } from "./argo-shell";
import { challengePointer } from "./world/stage";

const title = argoPageTitles.challenges ?? "Challenges";
const images = argoChallenges.map((challenge) => ({
  src: challenge.image,
  title: challenge.title,
  subtitle: challenge.theme.label,
  bodyHtml: challenge.bodyHtml,
}));
const accent = ([r, g, b]: readonly [number, number, number]) => `rgb(${r} ${g} ${b} / 0.95)`;

/**
 * The challenges, as glass cells lying on the sea bed. The cells themselves
 * are drawn by the world; this page adds the title, the readout that names
 * the cell under the pointer, a button per cell for the keyboard, and the
 * lightbox a cell opens. Without WebGL the cells become a plain grid.
 */
export function ArgoChallenges() {
  const status = useWorldStatus();
  const hovered = useSyncExternalStore(challengePointer.subscribe, challengePointer.hovered, () => -1);
  const [active, setActive] = useState<number | null>(null);
  const opening = useRef(0);

  function open(index: number) {
    window.clearTimeout(opening.current);
    // A beat for the cell's glow to answer the press before the lightbox covers it.
    opening.current = window.setTimeout(() => setActive(index), 80);
  }

  const onPick = useEffectEvent(open);

  useEffect(() => {
    const stop = challengePointer.onPick((index) => onPick(index));
    return () => {
      stop();
      challengePointer.setFocused(-1);
      window.clearTimeout(opening.current);
    };
  }, []);

  const named = argoChallenges[hovered];

  return (
    <>
      <div className="argo-challenges">
        <h1 className="argo-challenges__title">{title}</h1>
        <div className="argo-readout" data-shown={named !== undefined} aria-live="polite">
          {named && (
            <>
              <span className="argo-readout__class" style={{ color: accent(named.theme.accent) }}>
                {named.theme.label}
              </span>
              <span className="argo-readout__title">{named.title}</span>
            </>
          )}
        </div>
      </div>

      <ul className={status === "failed" ? "argo-challenge-grid" : "sr-only"}>
        {argoChallenges.map((challenge, index) => (
          <li key={challenge.id}>
            <button
              type="button"
              onFocus={() => challengePointer.setFocused(index)}
              onBlur={() => challengePointer.setFocused(-1)}
              onClick={() => open(index)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a small thumbnail that may come from the media bucket */}
              {status === "failed" && <img src={challenge.image} alt="" loading="lazy" />}
              <span>
                {challenge.title} <small style={{ color: accent(challenge.theme.accent) }}>{challenge.theme.label}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {active !== null && (
        <Lightbox
          images={images}
          index={active}
          onIndexChange={setActive}
          onClose={() => setActive(null)}
          title={title}
          displayFont="var(--font-pavanam)"
        />
      )}
    </>
  );
}
