import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { buildings } from "@/db/schema";
import { requirePlatformOrSuperAdmin } from "@/lib/auth/guards";
import {
  buildBuildingPublicUrl,
  generateBuildingQrPng,
  generateBuildingQrSvg,
} from "@/lib/qr";

const uuidSchema = z.string().uuid("ID Building tidak valid");
const formatSchema = z.enum(["png", "svg"]).default("png");

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePlatformOrSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: "ID Building tidak valid" },
      { status: 400 },
    );
  }

  const url = new URL(request.url);
  const rawFormat = url.searchParams.get("format") ?? undefined;
  const formatParsed = formatSchema.safeParse(rawFormat);
  if (!formatParsed.success) {
    return NextResponse.json(
      { error: "Format QR harus png atau svg" },
      { status: 400 },
    );
  }

  const [building] = await auth.db
    .select({ id: buildings.id, slug: buildings.slug })
    .from(buildings)
    .where(eq(buildings.id, id))
    .limit(1);

  if (!building) {
    return NextResponse.json(
      { error: "Building tidak ditemukan" },
      { status: 404 },
    );
  }

  const targetUrl = buildBuildingPublicUrl(building.slug, url.origin);
  const inline = url.searchParams.get("disposition") === "inline";
  const format = formatParsed.data;
  const contentDisposition = inline
    ? "inline"
    : `attachment; filename="jarak-qr-${building.slug}.${format}"`;

  if (format === "svg") {
    const svg = await generateBuildingQrSvg(targetUrl);
    return new Response(svg, {
      status: 200,
      headers: {
        "content-type": "image/svg+xml; charset=utf-8",
        "content-disposition": contentDisposition,
        "cache-control": "private, no-store",
      },
    });
  }

  const pngBuffer = await generateBuildingQrPng(targetUrl);
  return new Response(new Uint8Array(pngBuffer), {
    status: 200,
    headers: {
      "content-type": "image/png",
      "content-disposition": contentDisposition,
      "cache-control": "private, no-store",
    },
  });
}
