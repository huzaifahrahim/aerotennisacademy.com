export type Coach = {
  id: string; name: string; title: string;
  price_personal: number; price_pairing: number; price_group_pp: number; sort: number;
};
export type GroupClass = {
  id: string; name: string; description: string; price: number;
  duration_min: number; audience: "adult" | "kids" | null; limited: boolean; sort: number;
};
export type Slot = {
  id: string; kind: "private" | "group"; coach_id: string | null; class_id: string | null;
  starts_at: string; duration_min: number; location: string; capacity: number; taken: number;
};
export type SessionType = "personal" | "pairing" | "gp";

/** What the booking form sends to the server. Prices are always recomputed server-side. */
export type Selection = {
  kind: "private" | "group";
  sessionType?: SessionType;
  pax?: number;
  coachId?: string;
  classId?: string;
  level?: string;
  slotId: string;
  sessions: 1 | 12;
  instalments: 1 | 2;
  rackets: number;
  promo?: string;
  fullName: string;
  phone: string;
};
