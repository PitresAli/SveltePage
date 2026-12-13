import { useSyncExternalStore } from "react";
import type { Control, PartialValues, Schema, Values } from "./schema";

type Value = number | boolean | string;
type Raw = Record<string, Record<string, Value>>;

/** Phones and tablets get their own set of values, as the original contact page did. */
export type Profile = "desktop" | "mobile";
const PROFILES = ["desktop", "mobile"] as const;
const MOBILE_QUERY = "(max-width: 1024px)";

/**
 * What the toolbox panel needs from a settings store, without the schema's
 * types. Page code uses the typed `Settings<S>` instead.
 */
export type SettingsHandle = {
  readonly id: string;
  readonly schema: Schema;
  readonly presets: readonly string[];
  read(): Raw;
  subscribe(listener: () => void): () => void;
  write(section: string, control: string, value: unknown): void;
  /** Merge any JSON-shaped object in, ignoring whatever does not fit the schema. */
  merge(values: unknown): void;
  applyPreset(name: string): void;
  /** Back to defaults: the named sections, or everything. */
  reset(sections?: readonly string[]): void;
  dirty(): boolean;
  save(): void;
  revert(): void;
  profile(): Profile;
  /** Edit and show the other device's values, or null to follow the screen again. */
  preview(profile: Profile | null): void;
};

export type Settings<S extends Schema> = SettingsHandle & {
  /** Current values. The object keeps its identity until something changes, so it is cheap to call every frame. */
  get(): Values<S>;
  /** The desktop defaults, which is what the server renders. */
  initial(): Values<S>;
  set<K extends keyof S & string, C extends keyof S[K]["controls"] & string>(
    section: K,
    control: C,
    value: Values<S>[K][C],
  ): void;
};

/** The control's value if `value` is usable for it, otherwise undefined. */
function accept(control: Control, value: unknown): Value | undefined {
  switch (control.kind) {
    case "slider":
      return typeof value === "number" && Number.isFinite(value)
        ? Math.min(control.max, Math.max(control.min, value))
        : undefined;
    case "toggle":
      return typeof value === "boolean" ? value : undefined;
    case "select":
      return typeof value === "string" && control.options.includes(value) ? value : undefined;
    case "color":
      return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : undefined;
  }
}

function defaultsFor(schema: Schema, profile: Profile): Raw {
  const out: Raw = {};
  for (const [name, section] of Object.entries(schema)) {
    out[name] = {};
    for (const [key, control] of Object.entries(section.controls)) {
      out[name][key] = profile === "mobile" && control.mobile !== undefined ? control.mobile : control.value;
    }
  }
  return out;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

function cloneProfiles(source: Record<Profile, Raw>): Record<Profile, Raw> {
  const out: Record<Profile, Raw> = { desktop: {}, mobile: {} };
  for (const target of PROFILES) {
    for (const [sectionName, section] of Object.entries(source[target])) {
      const entries = Object.entries(section);
      if (entries.length > 0) out[target][sectionName] = Object.fromEntries(entries);
    }
  }
  return out;
}

function profilesEqual(a: Record<Profile, Raw>, b: Record<Profile, Raw>): boolean {
  for (const target of PROFILES) {
    const sectionsA = Object.entries(a[target]).filter(([, s]) => Object.keys(s).length > 0);
    const sectionsB = Object.entries(b[target]).filter(([, s]) => Object.keys(s).length > 0);
    if (sectionsA.length !== sectionsB.length) return false;
    for (const [sectionName, sectionA] of sectionsA) {
      const sectionB = b[target][sectionName];
      if (!sectionB) return false;
      const keysA = Object.keys(sectionA);
      const keysB = Object.keys(sectionB);
      if (keysA.length !== keysB.length) return false;
      for (const key of keysA) {
        if (sectionA[key] !== sectionB[key]) return false;
      }
    }
  }
  return true;
}

/**
 * A page's visual parameters: defaults from the schema, the visitor's changes
 * kept in localStorage under `toolbox:<id>`, one set per device profile.
 * `presets` are named partial overrides the toolbox can apply.
 */
export function createSettings<const S extends Schema>(
  id: string,
  schema: S,
  presets: Record<string, PartialValues<S>> = {},
): Settings<S> {
  const storageKey = `toolbox:${id}`;
  const listeners = new Set<() => void>();
  const defaults = { desktop: defaultsFor(schema, "desktop"), mobile: defaultsFor(schema, "mobile") };
  // Only what differs from the defaults is stored, so a changed default still reaches returning visitors.
  const changes: Record<Profile, Raw> = { desktop: {}, mobile: {} };
  let saved: Record<Profile, Raw> = { desktop: {}, mobile: {} };
  let previewing: Profile | null = null;
  let media: MediaQueryList | null = null;
  let snapshot = defaults.desktop;
  let loaded = false;

  const profile = (): Profile => previewing ?? (media?.matches ? "mobile" : "desktop");

  function rebuild() {
    const active = profile();
    const next: Raw = {};
    for (const name of Object.keys(schema)) next[name] = { ...defaults[active][name], ...changes[active][name] };
    snapshot = next;
  }

  function notify() {
    rebuild();
    for (const listener of listeners) listener();
  }

  /** Record one value for a profile. Returns whether it fitted the schema. */
  function assign(target: Profile, sectionName: string, key: string, value: unknown) {
    const control = schema[sectionName]?.controls[key];
    const accepted = control ? accept(control, value) : undefined;
    if (accepted === undefined) return false;
    const section = (changes[target][sectionName] ??= {});
    if (accepted === defaults[target][sectionName][key]) delete section[key];
    else section[key] = accepted;
    return true;
  }

  function assignAll(target: Profile, values: unknown) {
    if (!isRecord(values)) return;
    for (const [sectionName, section] of Object.entries(values)) {
      if (!isRecord(section)) continue;
      for (const [key, value] of Object.entries(section)) assign(target, sectionName, key, value);
    }
  }

  /** Runs once in the browser, the first time anything reads the store. */
  function load() {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    media = window.matchMedia(MOBILE_QUERY);
    media.addEventListener("change", notify);
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      if (isRecord(stored)) for (const target of PROFILES) assignAll(target, stored[target]);
    } catch {
      // Unreadable storage: fall back to defaults.
    }
    saved = cloneProfiles(changes);
    rebuild();
  }

  function commit() {
    notify();
  }

  function read() {
    load();
    return snapshot;
  }

  function write(sectionName: string, key: string, value: unknown) {
    load();
    if (assign(profile(), sectionName, key, value)) commit();
  }

  function merge(values: unknown) {
    load();
    assignAll(profile(), values);
    commit();
  }

  return {
    id,
    schema,
    presets: Object.keys(presets),
    read,
    // The two places the runtime shape is declared to match the schema it was built from.
    get: () => read() as Values<S>,
    initial: () => defaults.desktop as Values<S>,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    write,
    set: write,
    merge,
    applyPreset: (name) => merge(presets[name]),
    reset(sections) {
      load();
      const active = profile();
      if (sections) for (const name of sections) delete changes[active][name];
      else changes[active] = {};
      commit();
    },
    dirty() {
      load();
      return !profilesEqual(changes, saved);
    },
    save() {
      load();
      saved = cloneProfiles(changes);
      try {
        localStorage.setItem(storageKey, JSON.stringify(saved));
      } catch {
        // Private mode or a full quota: the change still applies for this visit.
      }
      notify();
    },
    revert() {
      load();
      const restored = cloneProfiles(saved);
      changes.desktop = restored.desktop;
      changes.mobile = restored.mobile;
      notify();
    },
    profile() {
      load();
      return profile();
    },
    preview(next) {
      load();
      previewing = next;
      notify();
    },
  };
}

/** Subscribe a component to a page's settings. Scene loops should call `settings.get()` per frame instead. */
export function useSettings<S extends Schema>(settings: Settings<S>): Values<S> {
  return useSyncExternalStore(settings.subscribe, settings.get, settings.initial);
}
