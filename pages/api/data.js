import { Redis } from "@upstash/redis";

const kv = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

const EMP_KEY      = "tt:employees";
const ENTRIES_KEY  = "tt:entries";
const SETTINGS_KEY = "tt:settings";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  if (req.method === "GET") {
    const [employees, rawEntries, settings] = await Promise.all([
      kv.get(EMP_KEY),
      kv.get(ENTRIES_KEY),
      kv.get(SETTINGS_KEY),
    ]);

    let entries = rawEntries || {};
    const interval = settings?.interval || 30;

    // Migrate old format (array of IDs) to new format (object with durations)
    let needsMigration = false;
    for (const k in entries) {
      if (Array.isArray(entries[k])) {
        needsMigration = true;
        const newObj = {};
        for (const empId of entries[k]) {
          newObj[empId] = { duration: interval };
        }
        entries[k] = newObj;
      }
    }

    if (needsMigration) {
      await kv.set(ENTRIES_KEY, entries);
    }

    return res.json({
      employees: employees || [
        { id: 1, name: "Tom" },
        { id: 2, name: "Sarah" },
        { id: 3, name: "Mike" },
      ],
      entries,
      settings: settings || { interval },
    });
  }

  if (req.method === "POST") {
    const { action, payload } = req.body;

    if (action === "toggle_entry") {
      const { y, m, d, slot, empId, interval } = payload;
      const k = `${y}-${m}-${d}-${slot}`;
      const entries = (await kv.get(ENTRIES_KEY)) || {};
      
      // Auto-migrate on toggle defensively if KV has arrays
      if (Array.isArray(entries[k])) {
        const newObj = {};
        for (const extId of entries[k]) {
          newObj[extId] = { duration: 30 };
        }
        entries[k] = newObj;
      } else if (!entries[k]) {
        entries[k] = {};
      }
      
      const empIdStr = String(empId);
      if (entries[k][empIdStr]) {
        delete entries[k][empIdStr];
      } else {
        entries[k][empIdStr] = { duration: interval || 30 };
      }
      
      // Clean up empty time slots entirely
      if (Object.keys(entries[k]).length === 0) {
        delete entries[k];
      }
      
      await kv.set(ENTRIES_KEY, entries);
      return res.json({ ok: true, entries });
    }

    if (action === "save_employees") {
      await kv.set(EMP_KEY, payload.employees);
      return res.json({ ok: true });
    }

    if (action === "save_settings") {
      await kv.set(SETTINGS_KEY, payload.settings);
      return res.json({ ok: true });
    }



    if (action === "save_entries") {
      await kv.set(ENTRIES_KEY, payload.entries);
      return res.json({ ok: true });
    }

    if (action === "clear_entries") {
      await kv.set(ENTRIES_KEY, {});
      return res.json({ ok: true });
    }

    return res.status(400).json({ error: "Unknown action" });
  }

  res.status(405).json({ error: "Method not allowed" });
}
