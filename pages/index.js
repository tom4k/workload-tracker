import { useState, useEffect, useCallback, useRef } from "react";
import Head from "next/head";

// ── Constants ────────────────────────────────────────────────────────────────
const PALETTES = [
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

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// ── Helpers ──────────────────────────────────────────────────────────────────
const getDaysInMonth = (y, m) => new Date(y, m, 0).getDate();
const getDOW = (y, m, d) => {
  const r = new Date(y, m - 1, d).getDay();
  return r === 0 ? 6 : r - 1;
};
const entryKey = (y, m, d, s) => `${y}-${m}-${d}-${s}`;
const getPal = (idx) => PALETTES[idx % PALETTES.length];

function generateTimeSlots(interval) {
  const slots = [];
  for (let h = 7; h < 22; h++) {
    for (let m = 0; m < 60; m += interval) {
      slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    }
  }
  return slots;
}

const getMonthName = (y, m) => new Date(y, m - 1, 1).toLocaleString('default', { month: 'long' });

function formatDuration(totalMins) {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function getMonthMins(empId, y, m, entries) {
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

function getTotalMins(empId, entries) {
  let n = 0;
  for (const k in entries) {
    if (entries[k] && entries[k][empId]) {
      n += Number(entries[k][empId].duration) || 0;
    }
  }
  return n;
}

// ── API calls ────────────────────────────────────────────────────────────────
async function apiFetch(action, payload) {
  const res = await fetch("/api/data", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, payload }),
  });
  return res.json();
}

// ── Components ───────────────────────────────────────────────────────────────

function LoadingSpinner() {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "60vh", flexDirection: "column", gap: 16 }}>
      <div style={{ width: 36, height: 36, border: "3px solid #e8eef5", borderTopColor: "#1E3A5F", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      <p style={{ color: "#888", fontSize: 14 }}>Loading data...</p>
    </div>
  );
}

function Modal({ modal, employees, entries, interval, onToggle, onClose }) {
  if (!modal) return null;
  const { y, m, day, slot } = modal;
  const monthName = getMonthName(y, m);
  const dow = getDOW(y, m, day);
  const k = entryKey(y, m, day, slot);
  const activeObj = entries[k] || {};

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3>Log attendance</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <p className="modal-date">
          {DAYS[dow]}, {day} {monthName} {y} · {slot}
        </p>
        <div className="emp-list">
          {employees.map((emp, ei) => {
            const pal = getPal(ei);
            const on = !!activeObj[emp.id];
            return (
              <div
                key={emp.id}
                className={`emp-row ${on ? "active" : ""}`}
                style={on ? { background: pal.bg, borderColor: pal.dot } : {}}
                onClick={() => onToggle(emp.id)}
              >
                <div className="emp-name-row">
                  <div className="dot" style={{ background: pal.dot }} />
                  <span style={{ fontWeight: on ? 600 : 400, color: on ? pal.fg : "inherit" }}>
                    {emp.name}
                  </span>
                </div>
                <div className={`checkbox ${on ? "on" : ""}`} />
              </div>
            );
          })}
        </div>
        <p style={{ fontSize: 12, color: "#aaa", marginBottom: 16 }}>Each slot = {interval} minutes</p>
        <div className="modal-footer">
          <button className="btn-primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

function CalendarView({ currentDate, interval, employees, entries, onCellClick }) {
  const y = currentDate.getFullYear();
  const m = currentDate.getMonth() + 1;
  const nd = getDaysInMonth(y, m);
  const TIME_SLOTS = generateTimeSlots(interval);
  const colW = 46;
  const timeW = 56;

  return (
    <div className="cal-scroll">
      <div style={{ minWidth: timeW + nd * colW }}>
        {/* Day headers */}
        <div className="cal-header" style={{ gridTemplateColumns: `${timeW}px repeat(${nd}, ${colW}px)` }}>
          <div className="ch corner" />
          {Array.from({ length: nd }, (_, i) => i + 1).map((d) => {
            const dow = getDOW(y, m, d);
            return (
              <div key={d} className={`ch ${dow >= 5 ? "wkend" : ""}`}>
                {DAYS[dow][0]}
                <br />
                {d}
              </div>
            );
          })}
        </div>

        {/* Time rows */}
        <div className="cal-body" style={{ gridTemplateColumns: `${timeW}px repeat(${nd}, ${colW}px)` }}>
          {TIME_SLOTS.map((slot) => (
            <>
              <div key={`t-${slot}`} className="time-col">{slot}</div>
              {Array.from({ length: nd }, (_, i) => i + 1).map((d) => {
                const dow = getDOW(y, m, d);
                const k = entryKey(y, m, d, slot);
                const empsObj = entries[k] || {};
                const emps = Object.keys(empsObj).map(Number);
                
                return (
                  <div
                    key={`${d}-${slot}`}
                    className={`day-cell ${dow >= 5 ? "wkend" : ""}`}
                    onClick={() => onCellClick(y, m, d, slot)}
                  >
                    {emps.map((eid, eIdx) => {
                      const ei = employees.findIndex((e) => e.id === eid);
                      if (ei < 0) return null;
                      const pal = getPal(ei);
                      
                      const duration = empsObj[eid].duration;
                      // Calculate height based on interval vs duration
                      const heightScale = duration / interval;
                      const cellHeight = 36; // min-height of day-cell from css
                      const calcHeight = Math.max(20, (cellHeight * heightScale) - 4);
                      
                      const numEmps = emps.length;
                      const wPct = 100 / numEmps;
                      const leftPct = eIdx * wPct;

                      return (
                        <div
                          key={eid}
                          className="emp-chip"
                          style={{ 
                            background: pal.bg, 
                            color: pal.fg,
                            position: 'absolute',
                            top: '2px',
                            left: `calc(${leftPct}% + 1px)`,
                            width: `calc(${wPct}% - 2px)`,
                            height: `${calcHeight}px`,
                            minHeight: `${calcHeight}px`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 10 + eIdx,
                            boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                          }}
                          title={`${employees[ei].name} (${duration}m)`}
                        >
                          {employees[ei].name[0]}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </>
          ))}
        </div>
      </div>
    </div>
  );
}

function TeamView({ employees, entries, currentDate, interval, onAdd, onDelete }) {
  const [name, setName] = useState("");
  const inputRef = useRef();
  
  const y = currentDate.getFullYear();
  const m = currentDate.getMonth() + 1;
  const monthName = getMonthName(y, m);

  const handleAdd = () => {
    const n = name.trim();
    if (!n) return;
    onAdd(n);
    setName("");
    inputRef.current?.focus();
  };

  return (
    <div className="section-card">
      <h3>Team TAs</h3>
      <div className="emp-grid">
        {employees.map((emp, ei) => {
          const pal = getPal(ei);
          const total = formatDuration(getTotalMins(emp.id, entries));
          const currentMonthHrs = formatDuration(getMonthMins(emp.id, y, m, entries));
          const init = emp.name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
          
          return (
            <div key={emp.id} className="emp-card">
              <div className="emp-initials" style={{ background: pal.bg, color: pal.fg }}>{init}</div>
              <div className="emp-info">
                <div className="emp-info-name">{emp.name}</div>
                <div className="emp-info-hrs">{total} total  ·  {monthName.slice(0, 3)}: {currentMonthHrs}</div>
              </div>
              <button className="emp-del" onClick={() => onDelete(emp.id)} title="Remove">×</button>
            </div>
          );
        })}
      </div>
      <div className="add-emp-row">
        <input
          ref={inputRef}
          type="text"
          placeholder="New TA name..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
        />
        <button className="add-btn" onClick={handleAdd}>+ Add</button>
      </div>
    </div>
  );
}

function SummaryView({ employees, entries, currentDate, interval }) {
  const y = currentDate.getFullYear();
  const m = currentDate.getMonth() + 1;
  const monthName = getMonthName(y, m);
  const [selectedIds, setSelectedIds] = useState(() => new Set(employees.map(e => e.id)));

  // Keep selectedIds in sync if employees change
  useEffect(() => {
    setSelectedIds(new Set(employees.map(e => e.id)));
  }, [employees.length]);

  const toggleSelect = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === employees.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(employees.map(e => e.id)));
  };

  const selected = employees.filter(e => selectedIds.has(e.id));

  const totalAllMins = selected.reduce((a, e) => a + getTotalMins(e.id, entries), 0);
  const curMMins = selected.reduce((a, e) => a + getMonthMins(e.id, y, m, entries), 0);
  const maxMins = Math.max(1, ...employees.map((e) => getTotalMins(e.id, entries)));

  const exportSummaryCSV = () => {
    const rows = [["Name", `${monthName} Hours`, "Total Hours"]];
    for (const emp of selected) {
      rows.push([emp.name, formatDuration(getMonthMins(emp.id, y, m, entries)), formatDuration(getTotalMins(emp.id, entries))]);
    }
    if (selected.length > 1) {
      const selTotalMins = selected.reduce((a, e) => a + getTotalMins(e.id, entries), 0);
      const selMonthMins = selected.reduce((a, e) => a + getMonthMins(e.id, y, m, entries), 0);
      rows.push(["Total", formatDuration(selMonthMins), formatDuration(selTotalMins)]);
    }
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = "time_tracker_summary.csv";
    a.click();
  };

  const exportFullCSV = () => {
    const selSet = new Set(selected.map(e => e.id));
    const rows = [["Name", "Year", "Month", "Day", "From", "To", "Duration"]];
    for (const k in entries) {
      if (entries[k] && Object.keys(entries[k]).length > 0) {
        const [sy, sm, sd, timeSlot] = k.split('-');
        const moName = getMonthName(parseInt(sy), parseInt(sm));
        for (const eid in entries[k]) {
          if (!selSet.has(Number(eid))) continue;
          const emp = employees.find((e) => e.id === Number(eid));
          const durMins = entries[k][eid].duration;
          const [fh, fm] = timeSlot.split(':').map(Number);
          const endTotal = fh * 60 + fm + durMins;
          const toTime = `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`;
          if (emp) rows.push([emp.name, sy, moName, sd, timeSlot, toTime, formatDuration(durMins)]);
        }
      }
    }
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = "time_tracker_full_export.csv";
    a.click();
  };

  return (
    <>
      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-label">Selected TAs</div>
          <div className="stat-val">{selected.length}<span style={{ fontSize: 14, color: '#888', fontWeight: 400 }}> / {employees.length}</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total hours logged</div>
          <div className="stat-val">{formatDuration(totalAllMins)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{monthName} hours</div>
          <div className="stat-val">{formatDuration(curMMins)}</div>
        </div>
      </div>

      <div className="sum-table-wrap">
        <table className="sum-table">
          <thead>
            <tr>
              <th style={{ width: 36 }}>
                <input 
                  type="checkbox" 
                  checked={selectedIds.size === employees.length} 
                  onChange={toggleAll}
                  style={{ cursor: 'pointer' }}
                />
              </th>
              <th>Name</th>
              <th>{monthName}</th>
              <th>Total Hours</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((emp, ei) => {
              const pal = getPal(ei);
              const totalM = getTotalMins(emp.id, entries);
              const monthM = getMonthMins(emp.id, y, m, entries);
              const barW = Math.round((totalM / maxMins) * 100);
              const checked = selectedIds.has(emp.id);
              return (
                <tr key={emp.id} style={{ opacity: checked ? 1 : 0.45 }}>
                  <td>
                    <input 
                      type="checkbox" 
                      checked={checked} 
                      onChange={() => toggleSelect(emp.id)}
                      style={{ cursor: 'pointer' }}
                    />
                  </td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div className="dot" style={{ background: pal.dot }} />
                      <span style={{ fontWeight: 500 }}>{emp.name}</span>
                    </div>
                  </td>
                  <td>{formatDuration(monthM)}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{formatDuration(totalM)}</div>
                    <div className="bar-bg">
                      <div className="bar" style={{ width: `${barW}%`, background: pal.dot }} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td></td>
              <td>{selected.length === employees.length ? 'All TAs' : `${selected.length} selected`}</td>
              <td>{formatDuration(curMMins)}</td>
              <td style={{ fontWeight: 600 }}>{formatDuration(totalAllMins)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="data-info">
        <span>{selected.length === employees.length ? 'All' : `${selected.length}/${employees.length}`} selected for export</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="export-btn" onClick={exportSummaryCSV} disabled={selected.length === 0}>Export Summary</button>
          <button className="export-btn" onClick={exportFullCSV} disabled={selected.length === 0}>Export Full</button>
        </div>
      </div>
    </>
  );
}

// ── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [employees, setEmployees]   = useState([]);
  const [entries, setEntries]       = useState({});
  const [currentDate, setCurrentDate] = useState(new Date(2026, 2, 1)); // Default March 2026 based on original constraints
  const [interval, setIntervalVal]  = useState(30);
  const [view, setView]             = useState("calendar");
  const [modal, setModal]           = useState(null);
  const [nextId, setNextId]         = useState(10);
  const [showJump, setShowJump]     = useState(false);
  const jumpRef = useRef();

  // Close month jump dropdown on outside click
  useEffect(() => {
    if (!showJump) return;
    const handler = (e) => {
      if (jumpRef.current && !jumpRef.current.contains(e.target)) {
        setShowJump(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showJump]);

  // Load data on mount
  useEffect(() => {
    fetch("/api/data")
      .then((r) => r.json())
      .then((data) => {
        setEmployees(data.employees || []);
        setEntries(data.entries || {});
        if (data.settings && data.settings.interval) {
          setIntervalVal(data.settings.interval);
        }
        const maxId = Math.max(0, ...(data.employees || []).map((e) => e.id));
        setNextId(maxId + 1);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  const handleToggle = useCallback(async (empId) => {
    if (!modal) return;
    const { y, m, day, slot } = modal;
    setSaving(true);
    const res = await apiFetch("toggle_entry", { y, m, d: day, slot, empId, interval });
    if (res.entries) setEntries({ ...res.entries });
    setSaving(false);
  }, [modal, interval]);

  const handleAddEmployee = async (name) => {
    const newEmp = { id: nextId, name };
    const updated = [...employees, newEmp];
    setEmployees(updated);
    setNextId(nextId + 1);
    await apiFetch("save_employees", { employees: updated });
  };

  const handleDeleteEmployee = async (id) => {
    if (!confirm("Remove this TA? Their logged hours will also be cleared.")) return;
    const updated = employees.filter((e) => e.id !== id);
    // Clear their entries
    const updatedEntries = { ...entries };
    for (const k in updatedEntries) {
      if (updatedEntries[k][id]) {
        delete updatedEntries[k][id];
      }
    }
    setEmployees(updated);
    setEntries(updatedEntries);
    await Promise.all([
      apiFetch("save_employees", { employees: updated }),
      apiFetch("toggle_entry", { clear: true }), // handled via save_employees re-sync
    ]);
    // Save cleaned entries
    await fetch("/api/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_entries", payload: { entries: updatedEntries } }),
    });
  };

  const handleClearAll = async () => {
    const pwd = prompt("Enter admin password to clear all data:");
    if (pwd !== "clearall@123456789") {
      if (pwd !== null) alert("Incorrect password.");
      return;
    }
    if (!confirm("This will permanently delete ALL entries and TAs. Are you sure?")) return;
    setSaving(true);
    await Promise.all([
      apiFetch("clear_entries", {}),
      apiFetch("save_employees", { employees: [] }),
      apiFetch("save_settings", { settings: { interval: 30 } }),
    ]);
    setEntries({});
    setEmployees([]);
    setIntervalVal(30);
    setSaving(false);
  };

  const handlePrevMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };
  const handleNextMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleIntervalChange = async (e) => {
    const newInterval = parseInt(e.target.value);
    if (newInterval !== interval) {
      setIntervalVal(newInterval);
      await apiFetch("save_settings", { settings: { interval: newInterval } });
    }
  };

  if (loading) return (
    <>
      <Head><title>Time Tracker</title></Head>
      <LoadingSpinner />
    </>
  );

  const displayMonth = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });

  return (
    <>
      <Head>
        <title>Time Tracker</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
      </Head>

      <div className="app">
        {/* Top bar */}
        <div className="topbar">
          <div className="topbar-left">
            <span className="title">Time Tracker</span>
            {saving && <span className="saving-badge">Saving...</span>}
            
            <div className="controls">
              <div className="month-nav">
                <button className="nav-arrow" onClick={handlePrevMonth}>&#8249;</button>
                <div className="month-picker-wrap" ref={jumpRef}>
                  <span className="month-label" onClick={() => setShowJump(s => !s)}>
                    {displayMonth} <span style={{ fontSize: 10, opacity: 0.5 }}>▼</span>
                  </span>
                  {showJump && (
                    <div className="month-jump open">
                      <select 
                        value={currentDate.getMonth()} 
                        onChange={(e) => {
                          setCurrentDate(new Date(currentDate.getFullYear(), parseInt(e.target.value), 1));
                          setShowJump(false);
                        }}
                        className="jump-select"
                      >
                        {Array.from({length: 12}, (_, i) => (
                          <option key={i} value={i}>{new Date(2000, i).toLocaleString('default', {month: 'long'})}</option>
                        ))}
                      </select>
                      <select 
                        value={currentDate.getFullYear()} 
                        onChange={(e) => {
                          setCurrentDate(new Date(parseInt(e.target.value), currentDate.getMonth(), 1));
                          setShowJump(false);
                        }}
                        className="jump-select"
                      >
                        {Array.from({length: 11}, (_, i) => 2020 + i).map(yr => (
                          <option key={yr} value={yr}>{yr}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                <button className="nav-arrow" onClick={handleNextMonth}>&#8250;</button>
              </div>
              
              <select className="interval-picker" value={interval} onChange={handleIntervalChange}>
                <option value={15}>15m slots</option>
                <option value={30}>30m slots</option>
                <option value={60}>1h slots</option>
              </select>

              <button className="clear-all-btn" onClick={handleClearAll}>Clear All</button>
            </div>
          </div>
          <div className="view-btns">
            {["calendar", "summary", "TA"].map((v) => (
              <button key={v} className={`vbtn ${view === v ? "active" : ""}`} onClick={() => setView(v)}>
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className={view === "calendar" ? "cal-wrapper" : "plain-wrapper"}>
          {view === "calendar" && (
            <CalendarView
              currentDate={currentDate}
              interval={interval}
              employees={employees}
              entries={entries}
              onCellClick={(y, m, d, slot) => setModal({ y, m, day: d, slot })}
            />
          )}
          {view === "summary" && (
            <SummaryView 
              employees={employees} 
              entries={entries} 
              currentDate={currentDate} 
              interval={interval} 
            />
          )}
          {view === "TA" && (
            <TeamView 
              employees={employees} 
              entries={entries} 
              currentDate={currentDate} 
              interval={interval}
              onAdd={handleAddEmployee} 
              onDelete={handleDeleteEmployee} 
            />
          )}
        </div>
      </div>

      <Modal
        modal={modal}
        employees={employees}
        entries={entries}
        interval={interval}
        onToggle={handleToggle}
        onClose={() => setModal(null)}
      />

      <style jsx global>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'DM Sans', -apple-system, sans-serif; background: #f0f4f8; color: #1a1a1a; min-height: 100vh; }
        @keyframes spin { to { transform: rotate(360deg); } }

        .app { max-width: 1280px; margin: 0 auto; padding: 1.5rem 1rem 3rem; }

        .topbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 1.25rem; flex-wrap: wrap; }
        .topbar-left { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
        .title { font-size: 20px; font-weight: 600; color: #1E3A5F; letter-spacing: -0.3px; }
        .saving-badge { font-size: 12px; color: #1D9E75; background: #E1F5EE; padding: 3px 10px; border-radius: 20px; }
        
        .controls { display: flex; gap: 8px; align-items: center; }
        .month-nav { display: flex; align-items: center; gap: 4px; background: #fff; border: 1px solid #dde3eb; border-radius: 10px; padding: 2px; }
        .nav-arrow { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; border: none; background: transparent; cursor: pointer; font-size: 20px; color: #555; border-radius: 8px; transition: all .15s; font-family: inherit; }
        .nav-arrow:hover { background: #e8eef5; color: #1E3A5F; }
        .month-label { font-size: 13px; font-weight: 600; color: #1E3A5F; padding: 0 8px; min-width: 120px; text-align: center; user-select: none; cursor: pointer; }
        .month-label:hover { color: #378ADD; }
        .month-picker-wrap { position: relative; }
        .month-jump { display: none; position: absolute; top: 100%; left: 50%; transform: translateX(-50%); margin-top: 8px; background: #fff; border: 1px solid #dde3eb; border-radius: 10px; padding: 10px; gap: 6px; box-shadow: 0 8px 24px rgba(0,0,0,.12); z-index: 100; flex-direction: row; }
        .month-jump.open { display: flex; }
        .jump-select { padding: 6px 10px; border: 1px solid #dde3eb; border-radius: 8px; font-size: 13px; font-family: inherit; outline: none; cursor: pointer; background: #f8f9fb; color: #333; }
        .jump-select:focus { border-color: #378ADD; }
        .interval-picker { padding: 6px 12px; border-radius: 8px; border: 1px solid #dde3eb; font-size: 13px; background: #fff; color: #555; cursor: pointer; transition: all .15s; font-family: inherit; outline: none; }
        .interval-picker:focus { border-color: #378ADD; box-shadow: 0 0 0 2px rgba(55,138,221,.1); }
        .clear-all-btn { padding: 6px 12px; border-radius: 8px; border: 1px solid #e24b4a; font-size: 12px; background: #fff; color: #e24b4a; cursor: pointer; transition: all .15s; font-family: inherit; font-weight: 500; }
        .clear-all-btn:hover { background: #e24b4a; color: #fff; }

        .view-btns { display: flex; gap: 4px; background: #e2e9f0; border-radius: 10px; padding: 3px; }
        .vbtn { padding: 6px 14px; border-radius: 8px; border: none; font-size: 13px; background: transparent; color: #555; cursor: pointer; transition: all .15s; font-family: inherit; }
        .vbtn.active { background: #fff; color: #1E3A5F; font-weight: 600; }

        .cal-wrapper { background: #fff; border-radius: 14px; border: 1px solid #dde3eb; overflow: hidden; }
        .plain-wrapper { }
        .cal-scroll { overflow-x: auto; width: 100%; }

        .cal-header, .cal-body { display: grid; }
        .cal-body { grid-auto-rows: 36px; }
        .cal-header { position: sticky; top: 0; z-index: 2; background: #f0f4f8; }
        .ch { background: #f0f4f8; padding: 8px 4px; text-align: center; font-size: 11px; font-weight: 600; color: #666; border-right: 1px solid #e8eef5; border-bottom: 1px solid #dde3eb; }
        .ch.wkend { color: #993C1D; background: #fff4f0; }
        .ch.corner { border-radius: 14px 0 0 0; }
        .time-col { background: #f8f9fb; padding: 5px 8px; text-align: right; font-size: 11px; color: #aaa; white-space: nowrap; border-right: 1px solid #eee; border-bottom: 1px solid #f0f0f0; }
        .day-cell { position: relative; background: #fff; cursor: pointer; border-right: 1px solid #f0f0f0; border-bottom: 1px solid #f0f0f0; transition: background .1s; }
        .day-cell:hover { background: #eef4ff; }
        .day-cell.wkend { background: #fff8f6; }
        .day-cell.wkend:hover { background: #fdeee8; }
        .emp-chip { display: flex; align-items: center; justify-content: center; border-radius: 4px; padding: 2px; font-size: 10px; font-weight: 600; cursor: default; }


        /* Modal */
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 1rem; }
        .modal { background: #fff; border-radius: 16px; padding: 1.5rem; width: 360px; max-width: 100%; }
        .modal-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
        .modal h3 { font-size: 16px; font-weight: 600; }
        .modal-close { background: none; border: none; font-size: 22px; color: #aaa; cursor: pointer; line-height: 1; padding: 0 2px; }
        .modal-close:hover { color: #333; }
        .modal-date { font-size: 13px; color: #888; margin-bottom: 1rem; }
        .emp-list { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; max-height: 260px; overflow-y: auto; }
        .emp-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border-radius: 10px; border: 1px solid #eee; cursor: pointer; transition: all .12s; user-select: none; }
        .emp-row:hover { border-color: #ccc; }
        .emp-row.active { border-color: transparent; }
        .emp-name-row { display: flex; align-items: center; gap: 10px; }
        .dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
        .checkbox { width: 20px; height: 20px; border-radius: 5px; border: 2px solid #ccc; background: #fff; flex-shrink: 0; transition: all .12s; position: relative; }
        .checkbox.on { background: #1D9E75; border-color: #1D9E75; }
        .checkbox.on::after { content: ''; position: absolute; top: 3px; left: 3px; width: 10px; height: 6px; border-left: 2px solid #fff; border-bottom: 2px solid #fff; transform: rotate(-45deg); }
        .modal-footer { display: flex; justify-content: flex-end; padding-top: 12px; border-top: 1px solid #eee; }
        .btn-primary { background: #1E3A5F; color: #fff; border: none; border-radius: 8px; padding: 8px 20px; font-size: 13px; font-weight: 500; cursor: pointer; font-family: inherit; }
        .btn-primary:hover { background: #162d4a; }

        /* Team */
        .section-card { background: #fff; border-radius: 14px; border: 1px solid #dde3eb; padding: 1.5rem; }
        .section-card h3 { font-size: 16px; font-weight: 600; margin-bottom: 1rem; }
        .emp-grid { display: flex; flex-direction: column; gap: 8px; margin-bottom: 1.25rem; }
        .emp-card { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 10px; border: 1px solid #eee; }
        .emp-initials { width: 38px; height: 38px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 600; flex-shrink: 0; }
        .emp-info { flex: 1; min-width: 0; }
        .emp-info-name { font-size: 14px; font-weight: 600; }
        .emp-info-hrs { font-size: 12px; color: #888; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .emp-del { background: transparent; border: none; color: #ccc; font-size: 20px; cursor: pointer; padding: 0 4px; border-radius: 4px; font-family: inherit; }
        .emp-del:hover { color: #e24b4a; background: #fff0f0; }
        .add-emp-row { display: flex; gap: 8px; }
        .add-emp-row input { flex: 1; padding: 8px 12px; border: 1px solid #dde3eb; border-radius: 8px; font-size: 14px; outline: none; font-family: inherit; }
        .add-emp-row input:focus { border-color: #378ADD; box-shadow: 0 0 0 3px rgba(55,138,221,.12); }
        .add-btn { background: #1E3A5F; color: #fff; border: none; border-radius: 8px; padding: 8px 16px; font-size: 13px; font-weight: 500; cursor: pointer; white-space: nowrap; font-family: inherit; }
        .add-btn:hover { background: #162d4a; }

        /* Summary */
        .stats-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; margin-bottom: 1.5rem; }
        .stat-card { background: #fff; border-radius: 12px; padding: 1rem 1.25rem; border: 1px solid #dde3eb; }
        .stat-label { font-size: 12px; color: #888; margin-bottom: 4px; }
        .stat-val { font-size: 28px; font-weight: 600; color: #1E3A5F; letter-spacing: -0.5px; }
        .sum-table-wrap { border-radius: 12px; border: 1px solid #dde3eb; overflow: hidden; background: #fff; }
        .sum-table { width: 100%; border-collapse: collapse; font-size: 13px; }
        .sum-table th { text-align: left; padding: 10px 14px; background: #f0f4f8; font-weight: 600; font-size: 12px; color: #555; border-bottom: 1px solid #dde3eb; }
        .sum-table th:not(:first-child) { text-align: right; }
        .sum-table td { padding: 10px 14px; border-top: 1px solid #f0f0f0; }
        .sum-table td:not(:first-child) { text-align: right; }
        .sum-table tr:hover td { background: #f8fafc; }
        .sum-table tfoot td { font-weight: 600; background: #f0f4f8; border-top: 2px solid #dde3eb; }
        .bar-bg { background: #e8eef5; border-radius: 4px; height: 5px; margin-top: 5px; overflow: hidden; min-width: 60px; }
        .bar { height: 100%; border-radius: 4px; transition: width .3s ease; }
        .data-info { margin-top: 1rem; padding: 12px 16px; background: #fff; border: 1px solid #dde3eb; border-radius: 10px; font-size: 12px; color: #888; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
        .export-btn { background: #fff; border: 1px solid #dde3eb; border-radius: 6px; padding: 6px 14px; font-size: 12px; color: #333; cursor: pointer; font-family: inherit; }
        .export-btn:hover { background: #f0f4f8; }
      `}</style>
    </>
  );
}
