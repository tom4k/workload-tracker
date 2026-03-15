import { useState, useEffect } from 'react';
import { getPal, getMonthName, formatDuration, getTotalMins, getMonthMins } from '../lib/utils';

export default function SummaryView({ employees, entries, currentDate, interval, onClearAll }) {
  // Use local state so the summary month is independent of the calendar week
  const [summaryDate, setSummaryDate] = useState(() => new Date(currentDate.getFullYear(), currentDate.getMonth(), 1));
  const y = summaryDate.getFullYear();
  const m = summaryDate.getMonth() + 1;
  const monthName = getMonthName(y, m);
  
  const [selectedIds, setSelectedIds] = useState(() => new Set(employees.map(e => e.id)));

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
    const rows = [["Name", `${monthName} ${y} Hours`, "Total Hours"]];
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
    a.download = `time_tracker_summary_${y}_${String(m).padStart(2, '0')}.csv`;
    a.click();
  };

  const exportFullCSV = () => {
    const selSet = new Set(selected.map(e => e.id));
    const rows = [["Name", "Year", "Month", "Day", "From", "To", "Duration"]];
    for (const k in entries) {
      if (entries[k] && Object.keys(entries[k]).length > 0) {
        const [sy, sm, sd, timeSlot] = k.split('-');
        
        // Only export entries matching the selected summary month/year
        if (parseInt(sy) !== y || parseInt(sm) !== m) continue;
        
        for (const eid in entries[k]) {
          if (!selSet.has(Number(eid))) continue;
          const emp = employees.find((e) => e.id === Number(eid));
          const durMins = entries[k][eid].duration;
          const [fh, fm] = timeSlot.split(':').map(Number);
          const endTotal = fh * 60 + fm + durMins;
          const toTime = `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`;
          if (emp) rows.push([emp.name, sy, monthName, sd, timeSlot, toTime, formatDuration(durMins)]);
        }
      }
    }
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = `time_tracker_full_export_${y}_${String(m).padStart(2, '0')}.csv`;
    a.click();
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', background: '#fff', padding: '12px 16px', borderRadius: 12, border: '1px solid #dde3eb' }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: '#1E3A5F' }}>Summary Timeframe</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <select 
            value={summaryDate.getMonth()} 
            onChange={(e) => setSummaryDate(new Date(summaryDate.getFullYear(), parseInt(e.target.value), 1))}
            style={{ padding: '6px 12px', border: '1px solid #dde3eb', borderRadius: 8, fontSize: 13, background: '#f8f9fb', outline: 'none', cursor: 'pointer' }}
          >
            {Array.from({length: 12}, (_, i) => (
              <option key={i} value={i}>{new Date(2000, i).toLocaleString('default', {month: 'long'})}</option>
            ))}
          </select>
          <select 
            value={summaryDate.getFullYear()} 
            onChange={(e) => setSummaryDate(new Date(parseInt(e.target.value), summaryDate.getMonth(), 1))}
            style={{ padding: '6px 12px', border: '1px solid #dde3eb', borderRadius: 8, fontSize: 13, background: '#f8f9fb', outline: 'none', cursor: 'pointer' }}
          >
            {Array.from({length: 11}, (_, i) => 2020 + i).map(yr => (
              <option key={yr} value={yr}>{yr}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="stats-row" style={{ marginBottom: '1.5rem' }}>
        <div className="stat-card">
          <div className="stat-label">Selected TAs</div>
          <div className="stat-val">{selected.length}<span style={{ fontSize: 14, color: '#888', fontWeight: 400 }}> / {employees.length}</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{monthName} hours</div>
          <div className="stat-val">{formatDuration(curMMins)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">All-time hours</div>
          <div className="stat-val">{formatDuration(totalAllMins)}</div>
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

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: '2rem', paddingBottom: '2rem' }}>
        <div className="data-info" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 16, fontWeight: 500, color: '#1E3A5F' }}>
            {selected.length === employees.length ? 'All' : `${selected.length}/${employees.length}`} selected for export
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button 
              className="btn-primary" 
              onClick={exportSummaryCSV} 
              disabled={selected.length === 0} 
              style={{ padding: '6px 16px', fontSize: 13, height: '32px' }}
            >
              Export Summary
            </button>
          </div>
        </div>

        <div style={{ background: '#fff4f0', border: '1px solid #ffccbc', borderRadius: 10, padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
          <div>
            <div style={{ fontWeight: 600, color: '#993C1D', fontSize: 13, marginBottom: 4 }}>Danger Zone: Clear All Data</div>
            <div style={{ color: '#888', fontSize: 12 }}>Permanently erase all TA profiles, logged hours, and application settings. This action requires the admin password.</div>
          </div>
          <button className="clear-all-btn" onClick={onClearAll} style={{ padding: '8px 16px', background: '#fff' }}>Clear All Database</button>
        </div>
      </div>
    </>
  );
}
