type Interval = { start: Date; end: Date };

const SLOT_MINUTES = 15;

function addMinutes(d: Date, minutes: number) {
  return new Date(d.getTime() + minutes * 60_000);
}

function isSameDayLocal(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function overlaps(a: Interval, b: Interval) {
  return a.start < b.end && b.start < a.end;
}

function roundUpToSlot(d: Date) {
  const ms = d.getTime();
  const slotMs = SLOT_MINUTES * 60_000;
  return new Date(Math.ceil(ms / slotMs) * slotMs);
}

export function getWorkingHoursForDate(dateLocal: Date): { open: string; close: string; isClosed: boolean } {
  // local day (Asia/Jerusalem presentation handled by user browser; server stores timestamps)
  // Closed: Friday(5) & Saturday(6)
  const day = dateLocal.getDay(); // Sun=0 ... Sat=6
  if (day === 5 || day === 6) return { open: "08:30", close: "18:00", isClosed: true };
  // Sun-Thu
  return { open: "08:30", close: "18:00", isClosed: false };
}

function parseTimeOnDate(dateLocal: Date, hhmm: string) {
  const [hh, mm] = hhmm.split(":").map(Number);
  const d = new Date(dateLocal);
  d.setHours(hh, mm, 0, 0);
  return d;
}

export function computeAvailability(params: {
  dateLocal: Date; // date picked by customer (local)
  serviceDurationMinutes: number;
  busy: Interval[]; // appointments (pending/confirmed) + blocks
}): Interval[] {
  const { dateLocal, serviceDurationMinutes, busy } = params;
  const hours = getWorkingHoursForDate(dateLocal);
  if (hours.isClosed) return [];

  const openAt = parseTimeOnDate(dateLocal, hours.open);
  const closeAt = parseTimeOnDate(dateLocal, hours.close);

  // Generate slot start times from open->close, check service fits fully
  const results: Interval[] = [];

  let cursor = roundUpToSlot(openAt);
  while (addMinutes(cursor, serviceDurationMinutes) <= closeAt) {
    const candidate: Interval = { start: cursor, end: addMinutes(cursor, serviceDurationMinutes) };

    // Only compare busy intervals that are on same day (cheap filter)
    const conflict = busy.some((b) => isSameDayLocal(b.start, dateLocal) && overlaps(candidate, b));
    if (!conflict) results.push(candidate);

    cursor = addMinutes(cursor, SLOT_MINUTES);
  }

  return results;
}
