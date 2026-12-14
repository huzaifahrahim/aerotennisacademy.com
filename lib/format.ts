const TZ = "Asia/Kuala_Lumpur";
export const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-MY", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-MY", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true });
export const fmtDayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
