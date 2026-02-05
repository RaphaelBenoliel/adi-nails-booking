import Link from "next/link";

export default function DonePage() {
  return (
    <main className="min-h-screen p-6 max-w-md mx-auto flex flex-col justify-center">
      <div className="rounded-3xl border p-6 bg-white shadow-sm">
        <div className="text-2xl font-bold">נקלט! ✅</div>
        <p className="text-gray-700 mt-2">
          הבקשה נשלחה. התור יופיע כ־<b>ממתין לאישור</b> עד שאשתך תאשר.
        </p>
        <p className="text-gray-600 mt-3 text-sm">
          אישור יישלח בוואטסאפ (שלב 2 אפשר אוטומציה).
        </p>

        <Link href="/book" className="mt-6 inline-block w-full text-center rounded-2xl bg-black text-white py-4 font-bold">
          לקבוע תור נוסף
        </Link>
      </div>
    </main>
  );
}
