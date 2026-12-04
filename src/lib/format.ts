const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "2026-01-15" -> "15 Jan 2026". Content dates are plain ISO days. */
export function formatDate(isoDay: string) {
  return dateFormat.format(new Date(`${isoDay}T00:00:00Z`));
}
