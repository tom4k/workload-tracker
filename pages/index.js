import { useState, useEffect, useCallback, useRef } from "react";
import Head from "next/head";
import { apiFetch } from '../lib/utils';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import CalendarView from '../components/CalendarView';
import TeamView from '../components/TeamView';
import SummaryView from '../components/SummaryView';
import TableView from '../components/TableView';

// ── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [employees, setEmployees]   = useState([]);
  const [entries, setEntries]       = useState({});
  // Calculate the Monday of the current week for the default date
  const [currentDate, setCurrentDate] = useState(() => {
    const d = new Date();
    const dow = d.getDay(); // 0 is Sunday, 1 is Monday
    const diff = (dow === 0 ? -6 : 1 - dow);
    d.setDate(d.getDate() + diff);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });
  const [interval, setIntervalVal]  = useState(30);
  const [view, setView]             = useState("table");
  const [modal, setModal]           = useState(null);
  const [nextId, setNextId]         = useState(10);
  const [showJump, setShowJump]     = useState(false);
  const [copiedDay, setCopiedDay]   = useState(null);
  const [copiedWeek, setCopiedWeek] = useState(null);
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
      apiFetch("toggle_entry", { clear: true }),
    ]);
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

  const handleCopyDay = (d) => {
    setCopiedDay({ y: currentDate.getFullYear(), m: currentDate.getMonth() + 1, d });
  };

  const handlePasteDay = async (targetD) => {
    if (!copiedDay) return;
    const y = currentDate.getFullYear();
    const m = currentDate.getMonth() + 1;
    if (copiedDay.y === y && copiedDay.m === m && copiedDay.d === targetD) return;
    
    if (!confirm(`Paste entries from ${copiedDay.m}/${copiedDay.d} to ${m}/${targetD}? This will overwrite existing entries on the target day.`)) return;
    
    setSaving(true);
    const updatedEntries = { ...entries };
    
    // Clear target day
    for (const k in updatedEntries) {
      if (k.startsWith(`${y}-${m}-${targetD}-`)) {
        delete updatedEntries[k];
      }
    }
    
    // Copy from source day
    const sourcePrefix = `${copiedDay.y}-${copiedDay.m}-${copiedDay.d}-`;
    for (const k in entries) {
      if (k.startsWith(sourcePrefix)) {
        const targetK = `${y}-${m}-${targetD}-${k.split('-')[3]}`;
        updatedEntries[targetK] = { ...entries[k] };
      }
    }
    
    setEntries(updatedEntries);
    setCopiedDay(null);
    await fetch("/api/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_entries", payload: { entries: updatedEntries } }),
    });
    setSaving(false);
  };

  const handleCopyWeek = () => {
    setCopiedWeek({ y: currentDate.getFullYear(), m: currentDate.getMonth() + 1, d: currentDate.getDate() });
  };

  const handlePasteWeek = async () => {
    if (!copiedWeek) return;
    
    // Calculate source dates
    const sourceDates = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(copiedWeek.y, copiedWeek.m - 1, copiedWeek.d);
      d.setDate(d.getDate() + i);
      return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
    });

    // Calculate target dates (current week)
    const targetDates = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(currentDate);
      d.setDate(d.getDate() + i);
      return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
    });

    // To prevent pasting a week over itself
    if (sourceDates[0].y === targetDates[0].y && sourceDates[0].m === targetDates[0].m && sourceDates[0].d === targetDates[0].d) return;

    if (!confirm(`Paste entries from the week of ${sourceDates[0].m}/${sourceDates[0].d} to the week of ${targetDates[0].m}/${targetDates[0].d}? This will overwrite existing entries for the target week.`)) return;

    setSaving(true);
    const updatedEntries = { ...entries };

    // Clear target week
    for (const targetDate of targetDates) {
      for (const k in updatedEntries) {
        if (k.startsWith(`${targetDate.y}-${targetDate.m}-${targetDate.d}-`)) {
          delete updatedEntries[k];
        }
      }
    }

    // Copy from source week
    for (let i = 0; i < 7; i++) {
      const sourceDate = sourceDates[i];
      const targetDate = targetDates[i];
      const sourcePrefix = `${sourceDate.y}-${sourceDate.m}-${sourceDate.d}-`;
      for (const k in entries) {
        if (k.startsWith(sourcePrefix)) {
          const targetK = `${targetDate.y}-${targetDate.m}-${targetDate.d}-${k.split('-').slice(3).join('-')}`;
          updatedEntries[targetK] = { ...entries[k] };
        }
      }
    }

    setEntries(updatedEntries);
    setCopiedWeek(null);
    await fetch("/api/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_entries", payload: { entries: updatedEntries } }),
    });
    setSaving(false);
  };

  const handleAddCustomEntry = async (dateStr, empIds, startTime, durationMins) => {
    // dateStr is 'YYYY-MM-DD'
    const [y, m, d] = dateStr.split('-');
    const mNum = parseInt(m, 10);
    const dNum = parseInt(d, 10);
    const k = `${y}-${mNum}-${dNum}-${startTime}`;
    
    setSaving(true);
    const updatedEntries = { ...entries };
    if (!updatedEntries[k]) updatedEntries[k] = {};
    
    // Support array of IDs or fallback to single ID
    const ids = Array.isArray(empIds) ? empIds : [empIds];
    ids.forEach(id => {
      updatedEntries[k][id] = { duration: durationMins };
    });
    
    setEntries(updatedEntries);
    await fetch("/api/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_entries", payload: { entries: updatedEntries } }),
    });
    setSaving(false);
  };

  const handleEditEntry = async (oldK, empId, newDateStr, newStartTime, newDurationMins) => {
    // newDateStr is 'YYYY-MM-DD'
    const [y, m, d] = newDateStr.split('-');
    const mNum = parseInt(m, 10);
    const dNum = parseInt(d, 10);
    const newK = `${y}-${mNum}-${dNum}-${newStartTime}`;
    
    setSaving(true);
    const updatedEntries = { ...entries };
    
    // Remove old entry
    if (updatedEntries[oldK] && updatedEntries[oldK][empId]) {
      delete updatedEntries[oldK][empId];
      if (Object.keys(updatedEntries[oldK]).length === 0) {
        delete updatedEntries[oldK];
      }
    }
    
    // Add new entry
    if (!updatedEntries[newK]) updatedEntries[newK] = {};
    updatedEntries[newK][empId] = { duration: newDurationMins };
    
    setEntries(updatedEntries);
    await fetch("/api/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_entries", payload: { entries: updatedEntries } }),
    });
    setSaving(false);
  };

  const handleDeleteEntry = async (k, empId) => {
    if (!confirm("Are you sure you want to delete this entry?")) return;
    setSaving(true);
    const updatedEntries = { ...entries };
    if (updatedEntries[k] && updatedEntries[k][empId]) {
      delete updatedEntries[k][empId];
      // Clean up empty time slots
      if (Object.keys(updatedEntries[k]).length === 0) {
        delete updatedEntries[k];
      }
    }
    setEntries(updatedEntries);
    await fetch("/api/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_entries", payload: { entries: updatedEntries } }),
    });
    setSaving(false);
  };

  const handlePrevWeek = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() - 7));
  };
  const handleNextWeek = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 7));
  };

  const jumpToMonth = (y, m) => {
    // Find the first day of the selected month
    const firstDay = new Date(y, m, 1);
    // Find the Monday of that week
    const dow = firstDay.getDay(); // 0 is Sunday, 1 is Monday
    const diff = (dow === 0 ? -6 : 1 - dow);
    firstDay.setDate(firstDay.getDate() + diff);
    setCurrentDate(firstDay);
    setShowJump(false);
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
      <Head><title>WORKLOAD TRACKER</title></Head>
      <LoadingSpinner />
    </>
  );

  const weekEnd = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate() + 6);
  
  let displayRange = "";
  if (currentDate.getMonth() === weekEnd.getMonth()) {
    displayRange = `${currentDate.toLocaleString('default', { month: 'short' })} ${currentDate.getDate()} - ${weekEnd.getDate()}, ${currentDate.getFullYear()}`;
  } else if (currentDate.getFullYear() === weekEnd.getFullYear()) {
    displayRange = `${currentDate.toLocaleString('default', { month: 'short' })} ${currentDate.getDate()} - ${weekEnd.toLocaleString('default', { month: 'short' })} ${weekEnd.getDate()}, ${currentDate.getFullYear()}`;
  } else {
    displayRange = `${currentDate.toLocaleString('default', { month: 'short' })} ${currentDate.getFullYear()} - ${weekEnd.toLocaleString('default', { month: 'short' })} ${weekEnd.getFullYear()}`;
  }

  return (
    <>
      <Head>
        <title>WORKLOAD TRACKER</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
      </Head>

      <div className="app">
        {/* Top bar */}
        <div className="topbar">
          <div className="topbar-left">
            <span className="title">WORKLOAD TRACKER</span>
            {saving && <span className="saving-badge">Saving...</span>}
            
            <div className="controls">
              {view === "calendar" && (
                <>
                  <div className="month-picker-wrap" ref={jumpRef}>
                    <button 
                      className="vbtn" 
                      onClick={() => setShowJump(s => !s)} 
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#fff', border: '1px solid #dde3eb' }}
                    >
                      <span style={{ fontWeight: 600, color: '#1E3A5F' }}>
                        {currentDate.toLocaleString('default', { month: 'short', year: 'numeric' })}
                      </span>
                      <span style={{ fontSize: 10, opacity: 0.5 }}>▼</span>
                    </button>
                    {showJump && (
                      <div className="month-jump open" style={{ top: '100%', left: 0, transform: 'none' }}>
                        <select 
                          value={currentDate.getMonth()} 
                          onChange={(e) => jumpToMonth(currentDate.getFullYear(), parseInt(e.target.value))}
                          className="jump-select"
                        >
                          {Array.from({length: 12}, (_, i) => (
                            <option key={i} value={i}>{new Date(2000, i).toLocaleString('default', {month: 'long'})}</option>
                          ))}
                        </select>
                        <select 
                          value={currentDate.getFullYear()} 
                          onChange={(e) => jumpToMonth(parseInt(e.target.value), currentDate.getMonth())}
                          className="jump-select"
                        >
                          {Array.from({length: 11}, (_, i) => 2020 + i).map(yr => (
                            <option key={yr} value={yr}>{yr}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="month-nav">
                    <button className="nav-arrow" onClick={handlePrevWeek}>&#8249;</button>
                    <span className="month-label" style={{ minWidth: 140, cursor: 'default' }}>
                      {displayRange}
                    </span>
                    <button className="nav-arrow" onClick={handleNextWeek}>&#8250;</button>
                  </div>
                  <div className="week-actions" style={{ display: 'flex', gap: '4px' }}>
                    <button 
                      className={`vbtn ${copiedWeek?.y === currentDate.getFullYear() && copiedWeek?.m === currentDate.getMonth() + 1 && copiedWeek?.d === currentDate.getDate() ? 'active' : ''}`}
                      onClick={handleCopyWeek}
                      style={{ fontSize: 11, padding: '4px 8px', border: '1px solid #dde3eb' }}
                      title="Copy Week"
                    >
                      Copy Week
                    </button>
                    <button 
                      className="vbtn"
                      onClick={handlePasteWeek}
                      disabled={!copiedWeek || (copiedWeek.y === currentDate.getFullYear() && copiedWeek.m === currentDate.getMonth() + 1 && copiedWeek.d === currentDate.getDate())}
                      style={{ fontSize: 11, padding: '4px 8px', border: '1px solid #dde3eb', opacity: (!copiedWeek || (copiedWeek.y === currentDate.getFullYear() && copiedWeek.m === currentDate.getMonth() + 1 && copiedWeek.d === currentDate.getDate())) ? 0.5 : 1 }}
                      title="Paste Week"
                    >
                      Paste Week
                    </button>
                  </div>
                  
                  <select className="interval-picker" value={interval} onChange={handleIntervalChange}>
                    <option value={15}>15m slots</option>
                    <option value={30}>30m slots</option>
                    <option value={60}>1h slots</option>
                  </select>
                </>
              )}
            </div>
          </div>
          <div className="view-btns">
            {["table", "calendar", "summary", "TA"].map((v) => (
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
              copiedDay={copiedDay}
              onCopyDay={handleCopyDay}
              onPasteDay={handlePasteDay}
            />
          )}
          {view === "summary" && (
            <SummaryView 
              employees={employees} 
              entries={entries} 
              currentDate={currentDate} 
              interval={interval} 
              onClearAll={handleClearAll}
            />
          )}
          {view === "table" && (
            <TableView
              employees={employees}
              entries={entries}
              interval={interval}
              onAddEntry={handleAddCustomEntry}
              onEditEntry={handleEditEntry}
              onDeleteEntry={handleDeleteEntry}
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
        .ch { background: #f0f4f8; padding: 6px 2px; text-align: center; font-size: 11px; font-weight: 600; color: #666; border-right: 1px solid #e8eef5; border-bottom: 1px solid #dde3eb; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 4px; }
        .ch.wkend { color: #993C1D; background: #fff4f0; }
        .ch.corner { border-radius: 14px 0 0 0; }
        .ch-actions { display: flex; gap: 2px; opacity: 0; transition: opacity .2s; }
        .ch:hover .ch-actions { opacity: 1; }
        .ch-btn { background: #fff; border: 1px solid #dde3eb; border-radius: 4px; padding: 2px 4px; font-size: 9px; cursor: pointer; color: #555; }
        .ch-btn:hover { background: #e8eef5; color: #1E3A5F; border-color: #cbd5e1; }
        .ch-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .ch-btn.active { background: #eef4ff; color: #378ADD; border-color: #378ADD; }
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
