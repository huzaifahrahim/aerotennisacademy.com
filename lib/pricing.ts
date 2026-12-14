import type { Coach, GroupClass, SessionType } from "./types";

export const RACKET_PRICE = 10;          // RM per racket, per session
export const PACKAGE_DISCOUNT = 5;       // RM off per session (per player) on the 12-session package
export const LEVELS = {
  adult: ["Newcomers", "Beginner", "Upper Beginner", "Intermediate", "Advanced"],
  kids: ["Kids Newcomers", "Kids Beginner", "Kids Upper Beginner", "Kids Intermediate"],
};
export const SESSION_TYPES: { id: SessionType; name: string; detail: string }[] = [
  { id: "personal", name: "1-to-1", detail: "1 player, 1 coach" },
  { id: "pairing", name: "Pairing", detail: "2 players" },
  { id: "gp", name: "Group private", detail: "3 to 4 players, priced per person" },
];

export type Promo = { code: string; percent: number };
export const cleanCode = (s: unknown) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const rm = (n: number) => "RM" + round2(n).toLocaleString("en-MY", { maximumFractionDigits: 2 });

export function players(sessionType: SessionType | undefined, pax: number | undefined) {
  if (sessionType === "pairing") return 2;
  if (sessionType === "gp") return pax === 4 ? 4 : 3;
  return 1;
}

export function privatePrice(coach: Coach, sessionType: SessionType, pax?: number) {
  if (sessionType === "gp") return Number(coach.price_group_pp) * players("gp", pax);
  return Number(sessionType === "pairing" ? coach.price_pairing : coach.price_personal);
}

export function quote(opts: {
  perSession: number; players: number; sessions: 1 | 12; rackets: number; promo?: Promo | null; instalments: 1 | 2;
}) {
  const per = opts.sessions === 12 ? opts.perSession - PACKAGE_DISCOUNT * opts.players : opts.perSession;
  const base = round2(per * opts.sessions);
  const rackets = round2(Math.max(0, Math.min(4, opts.rackets)) * RACKET_PRICE * opts.sessions);
  const code = opts.promo?.code ?? "";
  const rate = opts.promo ? Math.max(0, Math.min(100, opts.promo.percent)) / 100 : 0;
  const discount = round2(base * rate);
  const total = round2(base + rackets - discount);
  const instalments = opts.sessions === 12 ? opts.instalments : 1;
  const first = instalments === 2 ? Math.ceil((total / 2) * 100) / 100 : total;
  return { per, base, rackets, discount, total, instalments, first, second: round2(total - first), promo: rate ? code : null };
}

export const groupQuote = (c: GroupClass) => Number(c.price);
