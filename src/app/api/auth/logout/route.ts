import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  clearSessionCookie,
  readSessionTokenFromRequest,
  revokeSession,
} from "@/lib/auth/session";

export async function POST(request: Request) {
  const token = readSessionTokenFromRequest(request);
  if (token) {
    const db = await getDb();
    await revokeSession(db, token);
  }

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
