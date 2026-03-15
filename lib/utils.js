// ── Constants ────────────────────────────────────────────────────────────────
export const PALETTES = [
  { bg: "#E6F1FB", fg: "#0C447C", dot: "#378ADD" },
  { bg: "#E1F5EE", fg: "#085041", dot: "#1D9E75" },
  { bg: "#FAECE7", fg: "#712B13", dot: "#D85A30" },
  { bg: "#EEEDFE", fg: "#26215C", dot: "#7F77DD" },
  { bg: "#FBEAF0", fg: "#4B1528", dot: "#D4537E" },
  { bg: "#FAEEDA", fg: "#412402", dot: "#EF9F27" },
  { bg: "#EAF3DE", fg: "#173404", dot: "#639922" },
  { bg: "#FCEBEB", fg: "#501313", dot: "#E24B4A" },
  { bg: "#E0F7FA", fg: "#00363A", dot: "#00838F" },
  { bg: "#F3E5F5", fg: "#4A148C", dot: "#8E24AA" },
];

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// ── Helpers ──────────────────────────────────────────────────────────────────
export const getDaysInMonth = (y, m) => new Date(y, m, 0).getDate();
export const getDOW = (y, m, d) => {
  const r = new Date(y, m - 1, d).getDay();
  return r === 0 ? 6 : r - 1;
};
export const entryKey = (y, m, d, s) => `${y}-${m}-${d}-${s}`;
export const getPal = (idx) => PALETTES[idx % PALETTES.length];

export function generateTimeSlots(interval) {
  const slots = [];
  for (let h = 7; h < 22; h++) {
    for (let m = 0; m < 60; m += interval) {
      slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    }
  }
  return slots;
}

export const getMonthName = (y, m) => new Date(y, m - 1, 1).toLocaleString('default', { month: 'long' });

export function formatDuration(totalMins) {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function getMonthMins(empId, y, m, entries) {
  let n = 0;
  for (const k in entries) {
    if (entries[k] && entries[k][empId]) {
      const [ky, km] = k.split('-');
      if (parseInt(ky) === y && parseInt(km) === m) {
        n += Number(entries[k][empId].duration) || 0;
      }
    }
  }
  return n;
}

export function getTotalMins(empId, entries) {
  let n = 0;
  for (const k in entries) {
    if (entries[k] && entries[k][empId]) {
      n += Number(entries[k][empId].duration) || 0;
    }
  }
  return n;
}

// ── API calls ────────────────────────────────────────────────────────────────
export async function apiFetch(action, payload) {
  const res = await fetch("/api/data", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, payload }),
  });
  return res.json();
}
