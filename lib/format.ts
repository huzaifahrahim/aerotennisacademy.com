const TZ = "Asia/Kuala_Lumpur";
export const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-MY", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-MY", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true });
export const fmtDayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
/** Start and end (ISO) of a Malaysia calendar day, `offset` days from today. */
export function myDay(offset = 0) {
  const key = new Date(Date.now() + offset * 86400_000).toLocaleDateString("en-CA", { timeZone: TZ });
  const start = new Date(`${key}T00:00:00+08:00`);
  return { key, from: start.toISOString(), to: new Date(start.getTime() + 86400_000).toISOString() };
}
