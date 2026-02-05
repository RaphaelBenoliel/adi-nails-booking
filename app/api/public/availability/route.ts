import { NextResponse } from "next/server";
import { supabaseServerWithServiceRole } from "@/lib/db/supabaseServer";
import { computeAvailability } from "@/lib/availability/slots";

function mustGetEnv(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const date = url.searchParams.get("date"); // YYYY-MM-DD
    const serviceId = url.searchParams.get("serviceId");

    if (!date || !serviceId) {
      return NextResponse.json({ error: "Missing date or serviceId" }, { status: 400 });
    }

    const supabase = supabaseServerWithServiceRole();
    const businessId = mustGetEnv("BOOKING_BUSINESS_ID");

    // 1) get duration
    const serviceRes = await supabase
      .from("services")
      .select("duration_minutes")
      .eq("id", serviceId)
      .eq("business_id", businessId)
      .single();

    if (serviceRes.error || !serviceRes.data) {
      return NextResponse.json({ error: serviceRes.error?.message || "Service not found" }, { status: 404 });
    }

    const duration = serviceRes.data.duration_minutes;

    // 2) build day range in ISO using UTC-noon trick (stable)
    const dayStart = new Date(`${date}T00:00:00.000Z`);
    const dayEnd = new Date(`${date}T23:59:59.999Z`);

    // 3) fetch busy intervals (appointments + blocks)
    const [apptsRes, blocksRes] = await Promise.all([
      supabase
        .from("appointments")
        .select("start_at,end_at,status")
        .eq("business_id", businessId)
        .in("status", ["pending", "confirmed"])
        .lt("start_at", dayEnd.toISOString())
        .gt("end_at", dayStart.toISOString()),
      supabase
        .from("blocks")
        .select("start_at,end_at")
        .eq("business_id", businessId)
        .lt("start_at", dayEnd.toISOString())
        .gt("end_at", dayStart.toISOString()),
    ]);

    if (apptsRes.error) return NextResponse.json({ error: apptsRes.error.message }, { status: 500 });
    if (blocksRes.error) return NextResponse.json({ error: blocksRes.error.message }, { status: 500 });

    const busy = [
      ...(apptsRes.data ?? []).map((x) => ({ start: new Date(x.start_at), end: new Date(x.end_at) })),
      ...(blocksRes.data ?? []).map((x) => ({ start: new Date(x.start_at), end: new Date(x.end_at) })),
    ];

    // dateLocal for slot generation (use local interpretation)
    const dateLocal = new Date(`${date}T00:00:00`);

    const free = computeAvailability({
      dateLocal,
      serviceDurationMinutes: duration,
      busy,
    });

    return NextResponse.json({
      date,
      serviceId,
      slots: free.map((i) => ({
        startISO: i.start.toISOString(),
        endISO: i.end.toISOString(),
        label: i.start.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" }),
      })),
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Unknown error" }, { status: 500 });
  }
}
