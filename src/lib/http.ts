import { NextResponse } from "next/server";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export function parseUuidParam(
  id: string,
  errorMessage = "ID tidak valid",
): { ok: true; id: string } | { ok: false; response: NextResponse } {
  if (!uuidSchema.safeParse(id).success) {
    return {
      ok: false,
      response: NextResponse.json({ error: errorMessage }, { status: 400 }),
    };
  }
  return { ok: true, id };
}

export async function parseJsonBody<TSchema extends z.ZodTypeAny>(
  request: Request,
  schema: TSchema,
  validationFallback = "Data permintaan tidak valid",
): Promise<
  | { ok: true; data: z.output<TSchema> }
  | { ok: false; response: NextResponse }
> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Format permintaan tidak valid" },
        { status: 400 },
      ),
    };
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? validationFallback },
        { status: 400 },
      ),
    };
  }

  return { ok: true, data: parsed.data };
}
