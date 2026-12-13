"use client";

import { type PointerEvent, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { ticker } from "@/lib/render/ticker";
import type { Control } from "@/lib/toolbox/schema";
import { type Profile, type SettingsHandle, useSettings } from "@/lib/toolbox/settings";
import { getTypeSettings, renderSettings } from "@/lib/toolbox/shared";
import "./toolbox.css";

function readToolboxFlag() {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  if (!params.has("toolbox")) return false;
  const value = params.get("toolbox");
  return value !== "0" && value !== "false";
}

function subscribeUrl(listener: () => void) {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}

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
 * The sliders in the top-right corner of a page (shown only when `?toolbox` is
 * present in the URL) and the panel it opens: the page's own visual parameters
 * followed by this page's Type tab and the site-wide Render tab. Changes apply
 * live for preview and are persisted only when explicitly saved.
 *
 * `settings` must be a stable array: define it at module level.
 */
export function Toolbox({ title, settings }: { title: string; settings: readonly SettingsHandle[] }) {
  usePathname();
  const enabled = useSyncExternalStore(subscribeUrl, readToolboxFlag, () => false);
  const pageId = settings[0]?.id ?? "site";
  const pageType = getTypeSettings(pageId);
  const allHandles = useMemo(() => [...settings, pageType, renderSettings], [settings, pageType]);
  const { heading } = useSettings(pageType);

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [note, setNote] = useState("");
  const [dragging, setDragging] = useState(false);
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  const panel = useRef<HTMLElement>(null);
  const noteTimer = useRef<number | undefined>(undefined);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty("--heading-font", `"${heading.family}", sans-serif`);
    root.setProperty("--heading-scale", String(heading.scale));
    root.setProperty("--heading-tracking", String(heading.tracking));
    root.setProperty("--heading-weight", String(heading.weight));
  }, [heading]);

  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  const shown = enabled && open;

  useEffect(() => {
    if (!shown) return;
    const stops = allHandles.map((handle) => handle.subscribe(refresh));
    return () => stops.forEach((stop) => stop());
  }, [shown, allHandles]);

  // Leaving the page (or closing the panel) ends any other-device preview.
  useEffect(() => {
    if (!shown) return;
    return () => allHandles.forEach((handle) => handle.preview(null));
  }, [shown, allHandles]);

  useEffect(() => {
    if (!shown) return;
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
  }, [shown]);

  if (!enabled) return null;

  const entries: Entry[] = (shown ? allHandles : []).flatMap((handle) =>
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
  const profile = shown ? settings[0]?.profile() : undefined;
  const presets = (shown ? settings : []).flatMap((handle) => handle.presets.map((name) => ({ handle, name })));
  const hasUnsaved = shown && allHandles.some((handle) => handle.dirty());

  function say(message: string) {
    setNote(message);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(""), 2400);
  }

  function save() {
    allHandles.forEach((handle) => handle.save());
    say("Saved");
  }

  function revert() {
    allHandles.forEach((handle) => handle.revert());
    say("Reverted");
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
    const all = Object.fromEntries(allHandles.map((handle) => [handle.id, handle.read()]));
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
      for (const [id, values] of Object.entries(pasted)) allHandles.find((handle) => handle.id === id)?.merge(values);
      say("Settings applied");
    } catch {
      say("Nothing usable on the clipboard");
    }
  }

  function preview(next: Profile) {
    allHandles.forEach((handle) => handle.preview(next));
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
        <span aria-hidden="true" />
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
              <button type="button" className="toolbox-actions__save" disabled={!hasUnsaved} onClick={save} title="Save settings for this page">
                Save
              </button>
              <button type="button" disabled={!hasUnsaved} onClick={revert} title="Revert unsaved changes">
                Revert
              </button>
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
