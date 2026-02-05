"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/db/supabaseBrowser";

type Service = { id: string; name: string; duration_minutes: number };
type Slot = { startISO: string; endISO: string; label: string };

function yyyyMmDd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function BookDateTimePage() {
  const params = useParams<{ serviceId: string }>();
  const serviceId = params.serviceId;
  const router = useRouter();

  const [service, setService] = useState<Service | null>(null);
  const [date, setDate] = useState(() => yyyyMmDd(new Date()));
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selected, setSelected] = useState<Slot | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const canSubmit = useMemo(() => !!selected && name.trim().length >= 2 && phone.trim().length >= 8, [selected, name, phone]);

  useEffect(() => {
    const supabase = supabaseBrowser();
    supabase
      .from("services")
      .select("id,name,duration_minutes")
      .eq("id", serviceId)
      .single()
      .then(({ data }) => setService(data as any));
  }, [serviceId]);

  useEffect(() => {
    setSelected(null);
    setLoadingSlots(true);
    fetch(`/api/public/availability?date=${encodeURIComponent(date)}&serviceId=${encodeURIComponent(serviceId)}`)
      .then((r) => r.json())
      .then((data) => setSlots(data.slots || []))
      .finally(() => setLoadingSlots(false));
  }, [date, serviceId]);

  async function submit() {
    if (!canSubmit || !selected) return;

    const res = await fetch("/api/public/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId,
        startISO: selected.startISO,
        customerName: name.trim(),
        customerPhone: phone.trim(),
      }),
    });

    if (res.status === 409) {
      alert("השעה נתפסה הרגע 😅 בחרי שעה אחרת");
      // refresh availability
      setSelected(null);
      setLoadingSlots(true);
      const r2 = await fetch(`/api/public/availability?date=${encodeURIComponent(date)}&serviceId=${encodeURIComponent(serviceId)}`);
      const d2 = await r2.json();
      setSlots(d2.slots || []);
      setLoadingSlots(false);
      return;
    }

    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      alert(j?.error ? JSON.stringify(j.error) : "שגיאה. נסי שוב.");
      return;
    }

    router.push(`/book/${serviceId}/done`);
  }

  return (
    <main className="min-h-screen p-5 max-w-md mx-auto">
      <button onClick={() => router.push("/book")} className="text-sm text-gray-600 mb-3">
        ← חזרה לשירותים
      </button>

      <h1 className="text-2xl font-bold">{service ? service.name : "טוען…"}</h1>
      <p className="text-gray-600 mt-1 mb-5">בחרי תאריך ושעה פנויה</p>

      <label className="block text-sm font-medium mb-2">תאריך</label>
      <input
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className="w-full rounded-2xl border p-4 text-lg"
      />

      <div className="mt-6">
        <div className="flex items-center justify-between mb-2">
          <div className="text-sm font-medium">שעות פנויות</div>
          {loadingSlots && <div className="text-xs text-gray-500">טוען…</div>}
        </div>

        {(!loadingSlots && slots.length === 0) ? (
          <div className="rounded-2xl border p-4 text-gray-600">
            אין שעות פנויות בתאריך הזה. נסי תאריך אחר.
            <div className="text-xs text-gray-500 mt-2">ו׳/שבת סגור.</div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {slots.map((s) => {
              const active = selected?.startISO === s.startISO;
              return (
                <button
                  key={s.startISO}
                  onClick={() => setSelected(s)}
                  className={[
                    "rounded-2xl border py-3 text-base font-semibold",
                    active ? "bg-black text-white" : "bg-white"
                  ].join(" ")}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-7 space-y-3">
        <label className="block text-sm font-medium">שם</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="לדוגמה: דנה"
          className="w-full rounded-2xl border p-4 text-lg"
        />

        <label className="block text-sm font-medium">טלפון</label>
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="05XXXXXXXX"
          inputMode="tel"
          className="w-full rounded-2xl border p-4 text-lg"
        />

        <button
          disabled={!canSubmit}
          onClick={submit}
          className={[
            "w-full rounded-2xl py-4 text-lg font-bold",
            canSubmit ? "bg-black text-white" : "bg-gray-200 text-gray-500"
          ].join(" ")}
        >
          בקשי תור
        </button>

        <div className="text-center text-sm text-gray-600">
          לאחר הבקשה: <b>העסק יאשר בוואטסאפ</b>
        </div>
      </div>
    </main>
  );
}
