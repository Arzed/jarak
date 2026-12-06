import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/guards";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  getMediaStorage,
  MAX_IMAGE_SIZE_BYTES,
} from "@/lib/media/storage";

const MIME_TO_EXT: Record<(typeof ALLOWED_IMAGE_MIME_TYPES)[number], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  const auth = await requireRole(request, [
    "SELLER",
    "PLATFORM_ADMIN",
    "SUPER_ADMIN",
  ]);
  if (!auth.ok) return auth.response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Format unggahan tidak valid" },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "File gambar wajib dipilih" },
      { status: 400 },
    );
  }

  if (
    !(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)
  ) {
    return NextResponse.json(
      { error: "Format gambar harus JPG, PNG, atau WebP" },
      { status: 400 },
    );
  }

  if (file.size === 0 || file.size > MAX_IMAGE_SIZE_BYTES) {
    return NextResponse.json(
      { error: "Ukuran gambar maksimal 4 MB" },
      { status: 400 },
    );
  }

  const ext =
    MIME_TO_EXT[file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]];
  const pathname = `uploads/${auth.user.id}/${randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { url } = await getMediaStorage().upload({
    pathname,
    body: buffer,
    contentType: file.type,
  });

  return NextResponse.json({ url }, { status: 201 });
}
