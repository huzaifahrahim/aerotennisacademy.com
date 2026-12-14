import { SESSION_TYPES } from "./pricing";
import type { Coach, GroupClass } from "./types";

type O = { kind: string; coach_id: string | null; class_id: string | null; session_type: string | null; pax: number; level: string | null };

/** "1-to-1 with Coach Zai" or "Open group, outdoor, Beginner" */
export function orderLabel(o: O, coaches: Coach[], classes: GroupClass[]) {
  return o.kind === "private"
    ? `${SESSION_TYPES.find((t) => t.id === o.session_type)?.name ?? "Private"}${o.session_type === "gp" ? ` (${o.pax})` : ""} with ${coaches.find((c) => c.id === o.coach_id)?.name ?? "coach"}`
    : `${classes.find((c) => c.id === o.class_id)?.name ?? "Group"}${o.level ? `, ${o.level}` : ""}`;
}
