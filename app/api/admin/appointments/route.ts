import { NextResponse } from "next/server";
import { supabaseServerWithServiceRole } from "@/lib/db/supabaseServer";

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

  // Simple allowlist by email
  const adminEmail = mustGetEnv("ADMIN_EMAIL").toLowerCase();
  if ((data.user.email || "").toLowerCase() !== adminEmail) return null;

  return { user: data.user, supabase };
}

export async function GET(req: Request) {
  try {
    const admin = await requireAdmin(req);
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const url = new URL(req.url);
    const date = url.searchParams.get("date");
    if (!date) return NextResponse.json({ error: "Missing date" }, { status: 400 });

    const businessId = mustGetEnv("BOOKING_BUSINESS_ID");

    const dateLocal = new Date(`${date}T00:00:00`);
    const dayStart = new Date(dateLocal); dayStart.setHours(0,0,0,0);
    const dayEnd = new Date(dateLocal); dayEnd.setHours(23,59,59,999);

    const res = await admin.supabase
      .from("appointments")
      .select("id,start_at,end_at,status,customer_name,customer_phone,note,service_id, services(name)")
      .eq("business_id", businessId)
      .gte("start_at", dayStart.toISOString())
      .lte("start_at", dayEnd.toISOString())
      .order("start_at", { ascending: true });

    if (res.error) return NextResponse.json({ error: res.error.message }, { status: 500 });

    return NextResponse.json({ date, items: res.data });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Unknown error" }, { status: 500 });
  }
}
