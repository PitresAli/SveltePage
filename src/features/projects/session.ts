/**
 * What the projects pages remember for the length of a visit. Session storage
 * can be unavailable (private modes, blocked cookies); the pages work without it.
 */

/** Which project had the spotlight, so coming back (or reloading) returns to it. */
export const SPOTLIGHT_KEY = "projectSpotlightIndex";
/** Set on the way into a project's page: on return its cover is shown already open. */
export const RETURNING_KEY = "projectTransitionComplete";

export function recall(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Store `value` under `key`, or forget the key if `value` is null. */
export function remember(key: string, value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    // Not remembered, then.
  }
}
