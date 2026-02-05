"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/db/supabaseBrowser";

type Service = { id: string; name: string; duration_minutes: number };

export default function BookServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = supabaseBrowser();
    supabase
      .from("services")
      .select("id,name,duration_minutes")
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (!error && data) setServices(data as any);
        setLoading(false);
      });
  }, []);

  return (
    <main className="min-h-screen p-5 max-w-md mx-auto">
      <h1 className="text-2xl font-bold mb-2">קביעת תור</h1>
      <p className="text-gray-600 mb-6">בחרי שירות (בלי הרשמה, 2 דקות וזהו)</p>

      {loading ? (
        <div className="animate-pulse text-gray-500">טוען שירותים…</div>
      ) : (
        <div className="space-y-3">
          {services.map((s) => (
            <Link
              key={s.id}
              href={`/book/${s.id}`}
              className="block rounded-2xl border p-4 active:scale-[0.99] bg-white shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="text-lg font-semibold">{s.name}</div>
                <div className="text-sm text-gray-500">{s.duration_minutes} דק׳</div>
              </div>
              <div className="mt-2 text-sm text-gray-600">לחצי לבחירת תאריך ושעה</div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
