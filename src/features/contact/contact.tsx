"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useNavigation, usePageReady } from "@/components/navigation";
import { PageChrome } from "@/components/page-header";
import { SceneGrade } from "@/components/scene-grade";
import { contactContent, type ContactItem } from "@/lib/content";
import { useDevice } from "@/lib/render/device";
import { type SceneStatus, useScene } from "@/lib/render/use-scene";
import { useSettings } from "@/lib/toolbox/settings";
import { getTypeSettings, renderSettings } from "@/lib/toolbox/shared";
import { ContactDialog, openContact } from "./contact-dialog";
import { createEarthScene, type SceneLink, type TextureTier, textureTier, type WordRegion } from "./earth-scene";
import { contactGrade, contactSettings, contactToolbox } from "./settings";
import { createStarField } from "./star-field";
import "./contact.css";

/** Only real destinations are shown, as in the original. */
const usable = (items: readonly ContactItem[]) => items.filter((item) => /^(https?:\/\/|mailto:|tel:)/i.test(item.href));
const ITEMS = {
  desktop: usable(contactContent.profiles.desktop),
  mobile: usable(contactContent.profiles.mobile),
};

/**
 * What this page tells its globe scene (see `SceneLink`). The page is the only
 * writer, from effects and event handlers; the scene reads it every frame, so
 * none of it needs to go through React.
 */
const link: SceneLink = { items: ITEMS.desktop, hovered: -1, covered: true, keepOut: null, onRegions: () => {} };

const contactType = getTypeSettings("contact");

const subscribeNever = () => () => {};

const labelFor = (item: ContactItem) => (item.copyValue?.trim() ? `Contact via ${item.label}` : `Open ${item.label}`);

function Stars({ bloom }: { bloom: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const status = useScene(canvas, createStarField, { maxPixels: 1_500_000 });
  usePageReady(status !== "pending");
  return (
    <canvas
      ref={canvas}
      className="contact__stars"
      aria-hidden="true"
      style={{ filter: bloom ? "url(#contact-bloom-stars)" : undefined }}
    />
  );
}

function Globe({ tier, onStatus }: { tier: TextureTier; onStatus: (status: SceneStatus) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const create = useCallback(
    (element: HTMLCanvasElement, signal: AbortSignal) => createEarthScene(element, signal, tier, link),
    [tier],
  );
  const status = useScene(canvas, create);
  usePageReady(status !== "pending");
  useEffect(() => {
    onStatus(status);
    return () => onStatus("pending");
  }, [status, onStatus]);
  return <canvas ref={canvas} className="contact__globe" aria-hidden="true" />;
}

/** Put a word's focus target over the word, and shape its pointer area and focus ring to the word's outline. */
function place(target: HTMLElement, region: WordRegion | undefined) {
  if (!region) {
    target.style.visibility = "hidden";
    return;
  }
  const { left, top, right, bottom } = region.box;
  const width = Math.max(right - left, 0.0001);
  const height = Math.max(bottom - top, 0.0001);
  target.style.visibility = "";
  target.style.left = `${((left + right) * 50).toFixed(2)}%`;
  target.style.top = `${((top + bottom) * 50).toFixed(2)}%`;
  target.style.width = `${(width * 100).toFixed(2)}%`;
  target.style.height = `${(height * 100).toFixed(2)}%`;
  // In the target's own 100 × 100 box, which the SVG inside it stretches to fit.
  const points: string[] = [];
  for (let i = 0; i < region.outline.length; i += 2) {
    const x = ((region.outline[i] - left) / width) * 100;
    const y = ((region.outline[i + 1] - top) / height) * 100;
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  target.querySelector("polygon")?.setAttribute("points", points.join(" "));
}

/**
 * The contacts page: a night-side Earth among the stars with the contact
 * words (email, school, discord, linked in) wrapped onto it as 3D text.
 * Pointing at a word lights it; clicking, tapping or pressing Enter on it
 * opens a small dialog to copy the address or open it.
 *
 * With "Map contact lines onto globe" off, or when WebGL is unavailable, the
 * same words are set flat as ordinary text over the stars.
 */
export function Contact() {
  const settings = useSettings(contactSettings);
  const profile = useSyncExternalStore(contactSettings.subscribe, contactSettings.profile, () => "desktop" as const);
  const { heading } = useSettings(contactType);
  const renderQuality = useSettings(renderSettings).render.quality;
  const device = useDevice();
  // False while hydrating, when `device` is still the server's desktop stand-in: the globe
  // must not start downloading desktop-sized textures before the real device is known.
  const deviceKnown = useSyncExternalStore(subscribeNever, () => true, () => false);
  const { covered } = useNavigation();
  const [hovered, setHovered] = useState(-1);
  const [active, setActive] = useState<ContactItem | null>(null);
  const [globeStatus, setGlobeStatus] = useState<SceneStatus>("pending");
  const [textures, setTextures] = useState<{ key: string; tier: TextureTier } | null>(null);
  const stage = useRef<HTMLElement>(null);
  const targets = useRef<(HTMLButtonElement | null)[]>([]);
  const regions = useRef<WordRegion[]>([]);

  useEffect(() => () => setActive(null), []);

  const items = ITEMS[profile];
  const { planet, stars, layout, text, bloom, page } = settings;
  // The texture tier is chosen when the page opens and again only if one of the two settings
  // behind it changes: resizing the window across a breakpoint must not reload the globe.
  const tierKey = `${planet.textureQuality}/${renderQuality}`;
  if (deviceKnown && textures?.key !== tierKey) setTextures({ key: tierKey, tier: textureTier(planet.textureQuality, device) });
  const flat = !layout.wrapEnabled || !planet.enabled || globeStatus !== "running";

  useEffect(() => {
    link.items = items;
    link.covered = covered;
    link.hovered = hovered;
  }, [items, covered, hovered]);

  useEffect(() => {
    link.onRegions = (next) => {
      regions.current = next;
      targets.current.forEach((target, index) => target && place(target, next[index]));
    };
    return () => {
      link.onRegions = () => {};
    };
  }, []);

  // The globe keeps the words clear of the title and the screen's unsafe edges, wherever the Type tab and the device put them.
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const measure = () => {
      const bounds = element.getBoundingClientRect();
      if (bounds.width < 1 || bounds.height < 1) return;
      const style = getComputedStyle(element);
      const inset = (side: string) => Number.parseFloat(style.getPropertyValue(`--safe-${side}`)) || 0;
      // The heading is a full-width block; a range gives the box of its letters.
      const title = document.querySelector(".page-header__title");
      const range = document.createRange();
      if (title) range.selectNodeContents(title);
      const letters = range.getBoundingClientRect();
      link.keepOut = {
        title: title && {
          left: (letters.left - bounds.left) / bounds.width,
          right: (letters.right - bounds.left) / bounds.width,
          // From the top of the screen, so the back star above the title is covered too.
          top: 0,
          bottom: (letters.bottom - bounds.top) / bounds.height,
        },
        inset: {
          left: inset("left") / bounds.width,
          top: inset("top") / bounds.height,
          right: inset("right") / bounds.width,
          bottom: inset("bottom") / bounds.height,
        },
      };
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    // A frame later, once the root's heading variables have been applied.
    const frame = requestAnimationFrame(measure);
    document.fonts.ready.then(measure, () => {});
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [heading]);

  function open(item: ContactItem) {
    setHovered(-1);
    if (item.copyValue?.trim()) setActive(item);
    else openContact(item.href);
  }

  return (
    <main
      className="contact"
      style={{
        "--scene-fade": `${page.fade}ms`,
        "--backdrop-top": page.backdropTop,
        "--backdrop-bottom": page.backdropBottom,
        "--backdrop-start": `${page.backdropStart}%`,
      }}
    >
      <PageChrome toolboxTitle="Contacts toolbox" settings={contactToolbox} title="contacts" />

      <div className="contact__reveal" data-visible={!covered}>
        <SceneGrade settings={contactGrade} className="contact__scene">
          {stars.enabled && <Stars bloom={device.quality !== "low" && bloom.stars > 0} />}
          {planet.enabled && textures && <Globe key={textures.key} tier={textures.tier} onStatus={setGlobeStatus} />}

          <section
            ref={stage}
            className="contact__stage"
            aria-label="Contact links"
            data-mode={flat ? "flat" : "globe"}
            style={{
              "--count": Math.max(items.length, 1),
              "--middle": (items.length - 1) / 2,
              "--font-scale": text.fontScale,
              "--gap": layout.lineGap,
              "--step": layout.lineStepX,
              "--offset-x": layout.offsetX,
              "--offset-y": layout.offsetY,
              "--top-opacity": text.topOpacity,
              "--bottom-opacity": text.bottomOpacity,
              "--bottom-grey": text.bottomGrey,
              fontFamily: `"${text.fontFamily}", sans-serif`,
              fontWeight: text.fontWeight,
              filter: flat && device.quality !== "low" && bloom.text > 0 ? "url(#contact-bloom-text)" : undefined,
            }}
          >
            {items.map((item, index) =>
              flat ? (
                <button
                  key={`flat-${index}`}
                  type="button"
                  className="contact__line"
                  data-align={layout.alignment}
                  aria-label={labelFor(item)}
                  style={{ "--index": index }}
                  onClick={() => open(item)}
                >
                  {item.text}
                </button>
              ) : (
                <button
                  key={`globe-${index}`}
                  ref={(target) => {
                    targets.current[index] = target;
                    if (target) place(target, regions.current[index]);
                    return () => {
                      targets.current[index] = null;
                    };
                  }}
                  type="button"
                  className="contact__target"
                  aria-label={labelFor(item)}
                  onFocus={() => setHovered(index)}
                  onBlur={() => setHovered(-1)}
                  onClick={() => open(item)}
                >
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                    <polygon
                      onPointerEnter={() => setHovered(index)}
                      onPointerDown={() => setHovered(index)}
                      onPointerLeave={() => setHovered(-1)}
                    />
                  </svg>
                </button>
              ),
            )}
          </section>

          {(bloom.stars > 0 || bloom.text > 0) && (
            <svg className="contact__defs" aria-hidden="true">
              <defs>
                {(["stars", "text"] as const).map((layer) => (
                  <filter
                    key={layer}
                    id={`contact-bloom-${layer}`}
                    x="-5%"
                    y="-5%"
                    width="110%"
                    height="110%"
                    colorInterpolationFilters="sRGB"
                  >
                    <feComponentTransfer>
                      <feFuncR type="linear" slope="1.25" intercept="-0.05" />
                      <feFuncG type="linear" slope="1.25" intercept="-0.05" />
                      <feFuncB type="linear" slope="1.25" intercept="-0.05" />
                    </feComponentTransfer>
                    <feGaussianBlur stdDeviation={3 + bloom[layer] * .35} />
                    <feComponentTransfer>
                      <feFuncA type="linear" slope={bloom[layer] / 2} />
                    </feComponentTransfer>
                    <feBlend in2="SourceGraphic" mode="screen" />
                  </filter>
                ))}
              </defs>
            </svg>
          )}
        </SceneGrade>
      </div>

      <ContactDialog item={active} onClose={() => setActive(null)} />
    </main>
  );
}
