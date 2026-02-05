import { NextResponse } from "next/server";
import { supabaseServerWithServiceRole } from "@/lib/db/supabaseServer";
import { patchAppointmentSchema } from "@/lib/validators/appointment";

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

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin(req);
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const body = await req.json();
    const parsed = patchAppointmentSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const businessId = mustGetEnv("BOOKING_BUSINESS_ID");

    const res = await admin.supabase
      .from("appointments")
      .update(parsed.data)
      .eq("id", id)
      .eq("business_id", businessId)
      .select("id,status,note")
      .single();

    if (res.error) return NextResponse.json({ error: res.error.message }, { status: 500 });

    return NextResponse.json({ ok: true, item: res.data });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Unknown error" }, { status: 500 });
  }
}
