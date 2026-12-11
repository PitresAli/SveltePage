"use client";

import { type PointerEvent, useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { ticker } from "@/lib/render/ticker";
import type { Control } from "@/lib/toolbox/schema";
import type { Profile, SettingsHandle } from "@/lib/toolbox/settings";
import { renderSettings, typeSettings } from "@/lib/toolbox/shared";
import "./toolbox.css";

/** Settings every page's toolbox ends with, after the page's own tabs. */
const SITE_SETTINGS: readonly SettingsHandle[] = [typeSettings, renderSettings];

type Entry = { handle: SettingsHandle; name: string; label: string; controls: [string, Control][] };

const decimals = (step: number) => String(step).split(".")[1]?.length ?? 0;

/** A value somewhere in the control's range, for the shuffle tool. */
function randomValue(control: Control) {
  switch (control.kind) {
    case "slider": {
      const steps = Math.round((control.max - control.min) / control.step);
      return control.min + Math.round(Math.random() * steps) * control.step;
    }
    case "toggle":
      return Math.random() < 0.5;
    case "select":
      return control.options[Math.floor(Math.random() * control.options.length)];
    case "color":
      return `#${Math.floor(Math.random() * 0xffffff)
        .toString(16)
        .padStart(6, "0")}`;
  }
}

function Field({ control, value, onChange }: { control: Control; value: unknown; onChange: (value: unknown) => void }) {
  switch (control.kind) {
    case "slider":
      return (
        <label className="toolbox-field">
          <span>
            {control.label}
            <output>{Number(value).toFixed(decimals(control.step))}</output>
          </span>
          <input
            type="range"
            min={control.min}
            max={control.max}
            step={control.step}
            value={Number(value)}
            onChange={(event) => onChange(event.target.valueAsNumber)}
          />
        </label>
      );
    case "toggle":
      return (
        <label className="toolbox-field toolbox-field--inline">
          <input type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} />
          {control.label}
        </label>
      );
    case "select":
      return (
        <label className="toolbox-field toolbox-field--inline">
          {control.label}
          <select value={String(value)} onChange={(event) => onChange(event.target.value)}>
            {control.options.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </label>
      );
    case "color":
      return (
        <label className="toolbox-field toolbox-field--inline">
          {control.label}
          <input type="color" value={String(value)} onChange={(event) => onChange(event.target.value)} />
        </label>
      );
  }
}

function FrameRate() {
  const fps = useSyncExternalStore(ticker.subscribeStats, ticker.fps, () => 0);
  return <p className="toolbox-note">Drawing at {fps} frames a second.</p>;
}

/**
 * The sliders in the top-right corner of every page and the panel it opens: the
 * page's own visual parameters (from the settings it passes in) followed by
 * the site-wide Type and Render tabs. Changes apply live and are remembered
 * in the browser, separately for desktop and for phones/tablets.
 *
 * `settings` must be a stable array: define it at module level.
 */
export function Toolbox({ title, settings }: { title: string; settings: readonly SettingsHandle[] }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [note, setNote] = useState("");
  const [dragging, setDragging] = useState(false);
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  const panel = useRef<HTMLElement>(null);
  const noteTimer = useRef<number | undefined>(undefined);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  useEffect(() => {
    if (!open) return;
    const stops = [...settings, ...SITE_SETTINGS].map((handle) => handle.subscribe(refresh));
    return () => stops.forEach((stop) => stop());
  }, [open, settings]);

  // Leaving the page (or closing the panel) ends any other-device preview.
  useEffect(() => {
    if (!open) return;
    return () => [...settings, ...SITE_SETTINGS].forEach((handle) => handle.preview(null));
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    function endDrag() {
      setDragging(false);
    }
    function dismiss(event: globalThis.PointerEvent) {
      if (!(event.target instanceof Node)) return;
      if (!panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    window.addEventListener("blur", endDrag);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      window.removeEventListener("blur", endDrag);
    };
  }, [open]);

  const entries: Entry[] = (open ? [...settings, ...SITE_SETTINGS] : []).flatMap((handle) =>
    Object.entries(handle.schema).map(([name, section]) => ({
      handle,
      name,
      label: section.label,
      controls: Object.entries(section.controls),
    })),
  );
  const tabs = [...new Set(entries.map((entry) => entry.handle.schema[entry.name].tab))];
  const activeTab = tab !== null && tabs.includes(tab) ? tab : tabs[0];
  const inTab = entries.filter((entry) => entry.handle.schema[entry.name].tab === activeTab);
  const term = query.trim().toLowerCase();
  const visible = (term ? entries : inTab)
    .map((entry) => ({
      ...entry,
      controls: entry.controls.filter(([, control]) => `${control.label} ${entry.label}`.toLowerCase().includes(term)),
    }))
    .filter((entry) => entry.controls.length > 0);
  const profile = open ? settings[0]?.profile() : undefined;
  const presets = (open ? settings : []).flatMap((handle) => handle.presets.map((name) => ({ handle, name })));

  function say(message: string) {
    setNote(message);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(""), 2400);
  }

  function resetTab() {
    for (const handle of new Set(inTab.map((entry) => entry.handle))) {
      handle.reset(inTab.filter((entry) => entry.handle === handle).map((entry) => entry.name));
    }
    say(`${activeTab} reset`);
  }

  function shuffleTab() {
    for (const entry of inTab) {
      entry.handle.merge({ [entry.name]: Object.fromEntries(entry.controls.map(([key, control]) => [key, randomValue(control)])) });
    }
  }

  async function copy() {
    const all = Object.fromEntries([...settings, ...SITE_SETTINGS].map((handle) => [handle.id, handle.read()]));
    try {
      await navigator.clipboard.writeText(JSON.stringify(all, null, 2));
      say("Settings copied");
    } catch {
      say("Copy was blocked by the browser");
    }
  }

  async function paste() {
    try {
      const pasted: unknown = JSON.parse(await navigator.clipboard.readText());
      if (typeof pasted !== "object" || pasted === null) throw new Error("not an object");
      const handles = [...settings, ...SITE_SETTINGS];
      for (const [id, values] of Object.entries(pasted)) handles.find((handle) => handle.id === id)?.merge(values);
      say("Settings applied");
    } catch {
      say("Nothing usable on the clipboard");
    }
  }

  function preview(next: Profile) {
    [...settings, ...SITE_SETTINGS].forEach((handle) => handle.preview(next));
  }

  // Fade the panel while a slider is being dragged, so the scene behind it stays visible.
  function onPointerDown(event: PointerEvent) {
    if (event.target instanceof HTMLInputElement && event.target.type === "range") setDragging(true);
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="toolbox-trigger"
        aria-label={title}
        aria-expanded={open}
        onClick={() => { setOpen(!open); setDragging(false); }}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          {open ? <path d="M5 5l14 14M19 5 5 19" strokeLinecap="round" /> : (
            <>
              <path d="M2 7h4m5 0h11M2 17h11m5 0h4" strokeLinecap="round" />
              <circle cx="8.5" cy="7" r="2.5" />
              <circle cx="15.5" cy="17" r="2.5" />
            </>
          )}
        </svg>
      </button>

      {open && (
        <aside
          ref={panel}
          className="toolbox"
          data-dragging={dragging}
          aria-label={title}
          onPointerDown={onPointerDown}
        >
          <header className="toolbox-header">
            <h2>{title}</h2>
            <div className="toolbox-actions">
              <button type="button" disabled={!!term} onClick={resetTab} title={"Reset " + activeTab}>
                Reset
              </button>
              <button type="button" disabled={!!term} onClick={shuffleTab} title={"Shuffle " + activeTab}>
                Shuffle
              </button>
              <button type="button" onClick={copy} title="Copy all settings for this device">
                Copy
              </button>
              <button type="button" onClick={paste} title="Paste settings for this device">
                Paste
              </button>
            </div>
            <p className="toolbox-status" role="status">
              {note}
            </p>
          </header>

          <div className="toolbox-tabs toolbox-tabs--two" role="group" aria-label="Device the settings apply to">
            {(["desktop", "mobile"] as const).map((device) => (
              <button key={device} type="button" aria-pressed={profile === device} onClick={() => preview(device)}>
                {device === "desktop" ? "Desktop" : "Mobile / tablet"}
              </button>
            ))}
          </div>

          <div className="toolbox-tabs" role="group" aria-label="Toolbox sections">
            {tabs.map((name) => (
              <button key={name} type="button" aria-pressed={!term && name === activeTab} onClick={() => { setTab(name); setQuery(""); }}>
                {name}
              </button>
            ))}
          </div>

          <input
            type="search"
            className="toolbox-search"
            aria-label="Find a control in all sections"
            placeholder="Find a control…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />

          {!term && presets.length > 0 && activeTab === tabs[0] && (
            <label className="toolbox-field toolbox-field--inline">
              Preset
              <select
                value=""
                onChange={(event) => {
                  const preset = presets[Number(event.target.value)];
                  preset?.handle.applyPreset(preset.name);
                }}
              >
                <option value="" disabled>
                  Choose…
                </option>
                {presets.map((preset, index) => (
                  <option key={preset.name} value={index}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {activeTab === "Render" && <FrameRate />}
          {visible.length === 0 && <p className="toolbox-note">No matching controls.</p>}
          {visible.map((entry) => (
            <section key={`${entry.handle.id}:${entry.name}`} className="toolbox-section">
              <h3>{term && entry.handle.schema[entry.name].tab + " / "}{entry.label}</h3>
              {entry.controls.map(([key, control]) => (
                <Field
                  key={key}
                  control={control}
                  value={entry.handle.read()[entry.name][key]}
                  onChange={(value) => entry.handle.write(entry.name, key, value)}
                />
              ))}
            </section>
          ))}
        </aside>
      )}
    </>
  );
}
