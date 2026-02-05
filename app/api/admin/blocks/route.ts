import { NextResponse } from "next/server";
import { supabaseServerWithServiceRole } from "@/lib/db/supabaseServer";
import { z } from "zod";

const schema = z.object({
  startISO: z.string().datetime(),
  endISO: z.string().datetime(),
  reason: z.string().max(120).optional(),
});

function mustGetEnv(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

async function requireAdmin(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  if (!token) return null;

  const supabase = supabaseServerWithServiceRole();
  const { data } = await supabase.auth.getUser(token);
  if (!data?.user) return null;

  const adminEmail = mustGetEnv("ADMIN_EMAIL").toLowerCase();
  if ((data.user.email || "").toLowerCase() !== adminEmail) return null;

  return { supabase };
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin(req);
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const businessId = mustGetEnv("BOOKING_BUSINESS_ID");

    const res = await admin.supabase
      .from("blocks")
      .insert({
        business_id: businessId,
        start_at: parsed.data.startISO,
        end_at: parsed.data.endISO,
        reason: parsed.data.reason ?? null,
      })
      .select("id")
      .single();

    if (res.error) {
      const msg = res.error.message.toLowerCase();
      if (msg.includes("exclusion") || msg.includes("overlap") || msg.includes("conflict")) {
        return NextResponse.json({ error: "Block overlaps existing block." }, { status: 409 });
      }
      return NextResponse.json({ error: res.error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, blockId: res.data.id });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Unknown error" }, { status: 500 });
  }
}
