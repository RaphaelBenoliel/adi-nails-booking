import { NextResponse } from "next/server";
import { supabaseServerWithServiceRole } from "@/lib/db/supabaseServer";
import { createAppointmentSchema } from "@/lib/validators/appointment";

function mustGetEnv(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createAppointmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { serviceId, startISO, customerName, customerPhone } = parsed.data;
    const supabase = supabaseServerWithServiceRole();
    const businessId = mustGetEnv("BOOKING_BUSINESS_ID");

    // Get duration to compute end_at on server (source of truth)
    const serviceRes = await supabase
      .from("services")
      .select("duration_minutes")
      .eq("id", serviceId)
      .eq("business_id", businessId)
      .single();

    if (serviceRes.error || !serviceRes.data) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }

    const start = new Date(startISO);
    const end = new Date(start.getTime() + serviceRes.data.duration_minutes * 60_000);

    // Insert pending (overlap constraint ensures atomic safety)
    const insertRes = await supabase.from("appointments").insert({
      business_id: businessId,
      service_id: serviceId,
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      customer_name: customerName,
      customer_phone: customerPhone,
      status: "pending",
    }).select("id").single();

    if (insertRes.error) {
      // overlap error code can differ; message includes "conflicting key value violates exclusion constraint"
      const msg = insertRes.error.message.toLowerCase();
      if (msg.includes("exclusion") || msg.includes("overlap") || msg.includes("conflict")) {
        return NextResponse.json({ error: "Slot just got taken. Please choose another time." }, { status: 409 });
      }
      return NextResponse.json({ error: insertRes.error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, appointmentId: insertRes.data.id });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Unknown error" }, { status: 500 });
  }
}
