import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  getSessionUser,
  readSessionTokenFromRequest,
} from "@/lib/auth/session";

export async function GET(request: Request) {
  const token = readSessionTokenFromRequest(request);
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  const user = await getSessionUser(db, token);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({ user });
}
