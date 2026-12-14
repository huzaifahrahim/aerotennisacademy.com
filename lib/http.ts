import { NextResponse } from "next/server";
export const fail = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });
export const isUuid = (s: unknown): s is string =>
  typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
