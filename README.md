# Time Tracker 2026

A shared time tracking app — Next.js frontend + Upstash Redis database.
All data is shared across users in real time.

---

## Deploy to Vercel (step by step)

### 1. Create a free Upstash Redis database

1. Go to [console.upstash.com](https://console.upstash.com) and sign up (free)
2. Click **"Create Database"**
3. Name it (e.g. `time-tracker`), pick the region closest to you, click **Create**
4. On the database page, copy:
   - **REST URL**  →  `UPSTASH_REDIS_REST_URL`
   - **REST Token** → `UPSTASH_REDIS_REST_TOKEN`

### 2. Push to GitHub

```bash
git init
git add .
git commit -m "initial commit"
git remote add origin https://github.com/YOUR_USERNAME/time-tracker.git
git push -u origin main
```

### 3. Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your repo
2. Before clicking Deploy, go to **Environment Variables** and add:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
3. Click **Deploy** — share the URL with your team

---

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in your Upstash credentials
npm run dev
# Open http://localhost:3000
```

---

## Test without a database (in-memory mode)

Replace `pages/api/data.js` with this — no credentials needed, data resets on restart:

```js
let employees = [{ id: 1, name: "Tom" }, { id: 2, name: "Sarah" }, { id: 3, name: "Mike" }];
let entries = {};

export default function handler(req, res) {
  if (req.method === "GET") return res.json({ employees, entries });
  const { action, payload } = req.body;
  if (action === "toggle_entry") {
    const { y, m, d, slot, empId } = payload;
    const k = `${y}-${m}-${d}-${slot}`;
    if (!entries[k]) entries[k] = [];
    const i = entries[k].indexOf(empId);
    if (i >= 0) entries[k].splice(i, 1); else entries[k].push(empId);
    return res.json({ ok: true, entries });
  }
  if (action === "save_employees") { employees = payload.employees; return res.json({ ok: true }); }
  if (action === "save_entries")   { entries = payload.entries;     return res.json({ ok: true }); }
  res.status(400).json({ error: "unknown" });
}
```

---

## Where is data stored?

| What | Redis key |
|------|-----------|
| Employee list | `tt:employees` |
| All time entries | `tt:entries` |

View/edit raw data in the [Upstash console](https://console.upstash.com).
