/**
 * The vocabulary every page's toolbox is written in. A page describes its
 * visual parameters once as a schema; the settings store, the toolbox panel
 * and the scene code all take their types from it.
 *
 *   const schema = {
 *     planet: section("Earth globe", {
 *       size: slider("Size", 120, 10, 200, 1, 80),   // last value: phones and tablets
 *       clouds: toggle("Clouds", true),
 *     }),
 *   };
 *   // Values<typeof schema> is { planet: { size: number; clouds: boolean } }
 */

export type Slider = {
  kind: "slider";
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  mobile?: number;
};
export type Toggle = { kind: "toggle"; label: string; value: boolean; mobile?: boolean };
export type Select<T extends string = string> = {
  kind: "select";
  label: string;
  value: T;
  options: readonly T[];
  mobile?: T;
};
/** A `#rrggbb` colour. */
export type Color = { kind: "color"; label: string; value: string; mobile?: string };

export type Control = Slider | Toggle | Select | Color;

export type Section = {
  label: string;
  /** Which toolbox tab the section sits under. */
  tab: string;
  controls: Record<string, Control>;
};

export type Schema = Record<string, Section>;

type ValueOf<C extends Control> = C extends Select<infer T> ? T : C["value"];

/** The live values a schema describes: one object per section, one field per control. */
export type Values<S extends Schema> = {
  readonly [K in keyof S]: { readonly [C in keyof S[K]["controls"]]: ValueOf<S[K]["controls"][C]> };
};

/** Any subset of a schema's values, used for presets and imports. */
export type PartialValues<S extends Schema> = {
  readonly [K in keyof S]?: Partial<Values<S>[K]>;
};

export const slider = (
  label: string,
  value: number,
  min: number,
  max: number,
  step = 0.01,
  mobile?: number,
): Slider => ({ kind: "slider", label, value, min, max, step, mobile });

export const toggle = (label: string, value: boolean, mobile?: boolean): Toggle => ({
  kind: "toggle",
  label,
  value,
  mobile,
});

export const select = <const T extends string>(
  label: string,
  value: NoInfer<T>,
  options: readonly T[],
  mobile?: NoInfer<T>,
): Select<T> => ({ kind: "select", label, value, options, mobile });

export const color = (label: string, value: string, mobile?: string): Color => ({
  kind: "color",
  label,
  value,
  mobile,
});

/** A titled group of controls. `tab` defaults to the page's main "Scene" tab. */
export const section = <const C extends Record<string, Control>>(label: string, controls: C, tab = "Scene") => ({
  label,
  tab,
  controls,
});

/** `#rrggbb` → [r, g, b] in 0..1, the form shaders want. */
export function rgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}
