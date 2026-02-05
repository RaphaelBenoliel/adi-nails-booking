"use client";

import { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/db/supabaseBrowser";

type Appointment = {
  id: string;
  start_at: string;
  end_at: string;
  status: "pending" | "confirmed" | "cancelled" | "no_show";
  customer_name: string;
  customer_phone: string;
  note: string | null;
  services?: { name: string } | null;
};

function yyyyMmDd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function AdminPage() {
  const supabase = useMemo(() => supabaseBrowser(), []);
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);

  const [date, setDate] = useState(() => yyyyMmDd(new Date()));
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => setSession(sess));
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  async function sendMagicLink() {
    setSending(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/admin` },
    });
    setSending(false);
    if (error) alert(error.message);
    else alert("נשלח קישור התחברות למייל ✅");
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  async function loadDay() {
    if (!session?.access_token) return;
    setLoading(true);
    const res = await fetch(`/api/admin/appointments?date=${encodeURIComponent(date)}`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    const j = await res.json();
    setLoading(false);
    if (!res.ok) {
      alert(j?.error || "שגיאה");
      return;
    }
    setItems(j.items || []);
  }

  useEffect(() => {
    if (session?.access_token) loadDay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.access_token, date]);

  async function patch(id: string, payload: any) {
    const res = await fetch(`/api/admin/appointments/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(payload),
    });
    const j = await res.json();
    if (!res.ok) {
      alert(j?.error || "שגיאה");
      return;
    }
    await loadDay();
  }

  async function createBlock() {
    const start = prompt("Start (HH:MM) למשל 12:00");
    if (!start) return;
    const end = prompt("End (HH:MM) למשל 13:00");
    if (!end) return;

    const startISO = new Date(`${date}T${start}:00`).toISOString();
    const endISO = new Date(`${date}T${end}:00`).toISOString();

    const res = await fetch(`/api/admin/blocks`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ startISO, endISO }),
    });

    const j = await res.json();
    if (!res.ok) {
      alert(j?.error || "שגיאה");
      return;
    }
    alert("חסימה נשמרה ✅");
    await loadDay();
  }

  if (!session) {
    return (
      <main className="min-h-screen p-6 max-w-md mx-auto">
        <h1 className="text-2xl font-bold mb-2">Admin</h1>
        <p className="text-gray-600 mb-6">התחברות למנהלת (Magic Link)</p>

        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="admin@email.com"
          className="w-full rounded-2xl border p-4 text-lg"
        />
        <button
          disabled={!email.trim() || sending}
          onClick={sendMagicLink}
          className="mt-3 w-full rounded-2xl py-4 text-lg font-bold bg-black text-white disabled:bg-gray-200 disabled:text-gray-500"
        >
          {sending ? "שולח…" : "שלחי לי קישור התחברות"}
        </button>
      </main>
    );
  }

  return (
    <main className="min-h-screen p-5 max-w-md mx-auto">
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-2xl font-bold">יומן תורים</h1>
        <button onClick={signOut} className="text-sm text-gray-600">התנתקות</button>
      </div>

      <div className="rounded-2xl border p-4 bg-white shadow-sm">
        <label className="text-sm font-medium block mb-2">תאריך</label>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full rounded-2xl border p-4 text-lg"
        />
        <div className="mt-3 flex gap-2">
          <button onClick={loadDay} className="flex-1 rounded-2xl border py-3 font-semibold">
            {loading ? "טוען…" : "רענון"}
          </button>
          <button onClick={createBlock} className="flex-1 rounded-2xl bg-black text-white py-3 font-semibold">
            + חסימה
          </button>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {items.length === 0 && !loading && (
          <div className="rounded-2xl border p-4 text-gray-600">אין תורים ביום הזה.</div>
        )}

        {items.map((a) => {
          const t = new Date(a.start_at).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
          const label = a.services?.name ?? "שירות";
          return (
            <div key={a.id} className="rounded-2xl border p-4 bg-white shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-lg">{t} · {label}</div>
                  <div className="text-gray-700">{a.customer_name} · {a.customer_phone}</div>
                  <div className="text-xs text-gray-500 mt-1">סטטוס: {a.status}</div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <button onClick={() => patch(a.id, { status: "confirmed" })} className="rounded-2xl bg-black text-white py-3 font-semibold">
                  אישור
                </button>
                <button onClick={() => patch(a.id, { status: "cancelled" })} className="rounded-2xl border py-3 font-semibold">
                  ביטול
                </button>
                <button onClick={() => patch(a.id, { status: "no_show" })} className="rounded-2xl border py-3 font-semibold">
                  No-show
                </button>
              </div>

              <div className="mt-3">
                <textarea
                  defaultValue={a.note ?? ""}
                  placeholder="הערה…"
                  className="w-full rounded-2xl border p-3"
                  rows={2}
                  onBlur={(e) => patch(a.id, { note: e.target.value })}
                />
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
