import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <Link className="px-6 py-4 rounded-2xl bg-black text-white text-lg" href="/book">
        קביעת תור
      </Link>
    </main>
  );
}
