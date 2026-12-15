import { cache } from "react";
import { admin } from "./supabase/server";
import type { Coach, GroupClass } from "./types";

// Used only if the database is not reachable yet
const FALLBACK_COACHES: Coach[] = [
  { id: "zai", name: "Coach Zai", title: "Head coach", price_personal: 155, price_pairing: 205, price_group_pp: 70, sort: 1 },
  { id: "nabil", name: "Coach Nabil", title: "Senior coach", price_personal: 140, price_pairing: 190, price_group_pp: 65, sort: 2 },
  { id: "azizul", name: "Coach Azizul", title: "Coach", price_personal: 135, price_pairing: 185, price_group_pp: 60, sort: 3 },
];
const FALLBACK_CLASSES: GroupClass[] = [
  { id: "out", name: "Open group, outdoor", description: "2 hours, per person", price: 80, duration_min: 120, audience: "adult", limited: false, sort: 1 },
  { id: "in", name: "Open group, indoor", description: "2 hours, per person", price: 100, duration_min: 120, audience: "adult", limited: false, sort: 2 },
  { id: "kids", name: "Kids group", description: "1 hour, up to 6 kids", price: 50, duration_min: 60, audience: "kids", limited: false, sort: 3 },
  { id: "trial", name: "Trial session", description: "1 hour, max 4 players, per person", price: 55, duration_min: 60, audience: null, limited: true, sort: 4 },
];

export const catalog = cache(async function catalog() {
  try {
    const db = admin();
    const [c, g] = await Promise.all([
      db.from("coaches").select("*").eq("active", true).order("sort"),
      db.from("group_classes").select("*").eq("active", true).order("sort"),
    ]);
    if (c.error || g.error || !c.data?.length) throw new Error("db");
    return { coaches: c.data as Coach[], classes: g.data as GroupClass[] };
  } catch {
    return { coaches: FALLBACK_COACHES, classes: FALLBACK_CLASSES };
  }
});

/** Coach photos in /public/coaches. Add a coach id here to show their photo on the home page. */
export const COACH_PHOTOS: Record<string, string> = { nabil: "/coaches/nabil.jpg", azizul: "/coaches/azizul.jpg" };

/** Photos for the "On court" gallery on the home page (files in /public). Add group photos here. */
export const GALLERY: { src: string; alt: string }[] = [
  { src: "/coaches/nabil.jpg", alt: "Coach Nabil on court" },
  { src: "/coaches/azizul.jpg", alt: "Coach Azizul on court" },
];

export const LOCATIONS = [
  { name: "Universiti Malaya", detail: "Courts on the UM campus, Kuala Lumpur." },
  { name: "PKNS Kelana Jaya", detail: "PKNS sports complex, Kelana Jaya, Petaling Jaya." },
  { name: "Partner condos", detail: "Condominiums with court access. Our coach comes to you." },
];
export const WHATSAPP = "60104521310";
export const WHATSAPP_DISPLAY = "010-452 1310";
