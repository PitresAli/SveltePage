"use client";

import { useEffect, useRef, useState } from "react";
import { Lightbox } from "@/components/lightbox";
import { useSettings } from "@/lib/toolbox/settings";
import { argoChallenges, argoPhoto } from "./content";
import { ticker } from "@/lib/render/ticker";
import { setStage } from "./world/stage";
import { argoSettings } from "./settings";

const count = argoChallenges.length;

export function ArgoChallenges() {
  const { cylinder } = useSettings(argoSettings);
  const [zoom, setZoom] = useState<number | null>(null);
  const [position, setPosition] = useState(0);
  const step = Math.round(position);
  const motion = useRef({ position: 0, speed: 0, target: 0, held: false });
  function setStep(next: number) {
    Object.assign(motion.current, { target: next, speed: 0, held: false });
  }

  useEffect(() => ticker.add("argo-cylinder", ({ delta, still }) => {
    const m = motion.current;
    if (m.held || zoom !== null || (m.position === m.target && !m.speed)) return;
    if (still) {
      m.position = m.target;
      m.speed = 0;
    } else {
      const dt = Math.min(delta, 64) / 1000;
      if (Math.abs(m.speed) > 1.4) {
        // Freewheel with viscous drag, then catch the nearest detent.
        const decay = Math.exp(-cylinder.friction * dt);
        m.position += m.speed * (1 - decay) / cylinder.friction;
        m.speed *= decay;
        m.target = Math.round(m.position + m.speed * .19);
      } else {
        const rate = 8500 / cylinder.travel;
        const x = m.position - m.target;
        const decay = Math.exp(-rate * dt);
        m.position = m.target + x * decay;
        m.speed = 0;
        if (Math.abs(m.position - m.target) < .001) m.position = m.target;
      }
    }
    setPosition(m.position);
  }), [cylinder, zoom]);
  const selected = argoChallenges[((step % count) + count) % count];
  useEffect(() => {
    setStage({ challengeImage: selected?.image ?? "" });
    return () => setStage({ challengeImage: "" });
  }, [selected]);
  const drum = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = drum.current;
    if (root?.contains(document.activeElement)) {
      root.querySelector<HTMLButtonElement>("[data-active=true]")?.focus({ preventScroll: true });
    }
  }, [step]);
  const start = useRef<{ y: number; pointer: number; at: number; position: number } | null>(null);
  const wheel = useRef({ at: -1000, force: 0 });
  const drag = useRef(false);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (zoom !== null || (e.target instanceof Element && e.target.closest(".toolbox,dialog,input,textarea"))) return;
      if (!["ArrowDown","ArrowUp","ArrowLeft","ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      setStep(step + (["ArrowDown","ArrowRight"].includes(e.key) ? 1 : -1));
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [zoom, step]);

  return (
    <>
    <div ref={drum} className="argo-drum" role="region" aria-label="Challenges" style={{
      "--travel": cylinder.travel + "ms",
    }}
      onWheel={e => {
        if (zoom !== null || e.ctrlKey || !e.deltaY) return;
        const m = motion.current;
        const w = wheel.current;
        const dy = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 600 : 1);
        const fresh = e.timeStamp - w.at > 170 || Math.sign(w.force) !== Math.sign(dy);
        w.at = e.timeStamp;
        if (fresh) w.force = 0;
        const prior = Math.abs(w.force);
        w.force += dy;
        const direction = Math.sign(dy);
        if (Math.abs(w.force) >= 225) {
          const impulse = Math.min(22, (prior < 225 ? 4 : 0) + Math.abs(dy) * .022);
          m.speed = direction * Math.min(22, Math.max(0, m.speed * direction) + impulse);
          m.target = step + direction;
        } else if (prior < 10 && Math.abs(w.force) >= 10) {
          setStep(step + direction);
        }
      }}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        const m = motion.current;
        start.current = { y: e.clientY, pointer: e.pointerId, at: e.timeStamp, position: m.position };
        drag.current = Math.abs(m.speed) > 1;
        m.held = true;
        m.speed = 0;
      }}
      onPointerMove={e => {
        const origin = start.current;
        if (origin?.pointer !== e.pointerId) return;
        const dy = origin.y - e.clientY;
        if (!drag.current && Math.abs(dy) < 7) return;
        drag.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        motion.current.position = origin.position + dy / (e.currentTarget.clientHeight * .245);
        setPosition(motion.current.position);
      }}
      onPointerCancel={() => { start.current = null; setStep(step); }}
      onPointerUp={e => {
        const origin = start.current;
        if (origin?.pointer !== e.pointerId) return;
        start.current = null;
        const dy = origin.y - e.clientY;
        const speed = dy / Math.max(45, e.timeStamp - origin.at);
        const nudge = Math.abs(dy) > 24 && Math.round(origin.position) === step;
        setStep(step + (nudge ? Math.sign(dy) : 0));
        if (drag.current && Math.abs(speed) > .85) motion.current.speed = Math.max(-22, Math.min(22, speed * 7));
      }}>
      {argoChallenges.map((item, i) => {
        const offset = ((i - step % count + count + Math.floor(count / 2)) % count) - Math.floor(count / 2);
        const distance = offset + step - position;
        const angle = Math.max(-90, Math.min(90, distance * cylinder.pitch));
        const active = !offset;
        return (
          <button key={item.id} type="button" aria-label={item.theme.label + ", " + item.title} aria-current={active} tabIndex={active ? 0 : -1}
            aria-hidden={Math.abs(offset) > 1} data-active={active}
            style={{ "--turn": -angle + "deg",
              opacity: Math.max(0, Math.cos(angle * Math.PI / 180)) ** 3.6,
              filter: "blur(" + Math.min(5, Math.abs(distance) * 2.2).toFixed(2) + "px)",
              pointerEvents: Math.abs(offset) <= 1 ? "auto" : "none",
              transition: "none" }}
            onClick={e => {
              if (drag.current && e.detail !== 0) return;
              if (!active) setStep(step + offset);
              else if (item.image) setZoom(i);
            }}>
            <span className="argo-drum__word" aria-hidden="true">
              {Array.from(item.theme.label).map((letter, index) => {
                const x = (2 * index + 1) / item.theme.label.length - 1;
                const magnification = 1 + cylinder.bulge * (1 - 2 * x * x);
                return (
                  <span key={index} aria-hidden="true" style={{ "--magnification": magnification }}>
                    {letter}
                  </span>
                );
              })}
            </span>
            <small>{item.title}</small>
          </button>
        );
      })}
    </div>
      {zoom !== null && argoChallenges[zoom] && (
        <Lightbox
          bodyFont="ClashDisplay"
          images={[argoPhoto(argoChallenges[zoom])]}
          index={0}
          title={argoChallenges[zoom].title}
          onClose={() => setZoom(null)}
        />
      )}
    </>
  );
}
