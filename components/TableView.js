import { useState, useMemo } from 'react';
import { getPal, formatDuration, getMonthName, generateTimeSlots } from '../lib/utils';

export default function TableView({ employees, entries, interval, onAddEntry, onDeleteEntry }) {
  const todayStr = new Date().toISOString().split('T')[0];
  const [formData, setFormData] = useState({
    date: todayStr,
    empId: '',
    startTime: '09:00',
    endTime: '10:00',
  });

  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [filterEmpId, setFilterEmpId] = useState('');

  const TIME_SLOTS = useMemo(() => generateTimeSlots(interval), [interval]);

  // Flatten entries into an array for the table
  const flatEntries = useMemo(() => {
    const arr = [];
    for (const k in entries) {
      if (!entries[k]) continue;
      const [y, m, d, timeSlot] = k.split('-');
      
      for (const eid in entries[k]) {
        const emp = employees.find(e => e.id === Number(eid));
        if (!emp) continue;
        
        const durMins = entries[k][eid].duration;
        const [fh, fm] = timeSlot.split(':').map(Number);
        const endTotal = fh * 60 + fm + durMins;
        const toTime = `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`;
        
        arr.push({
          k,
          eid: Number(eid),
          empName: emp.name,
          dateObj: new Date(y, m - 1, d),
          dateStr: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`,
          displayDate: `${getMonthName(y, m)} ${d}, ${y}`,
          timeSlot,
          toTime,
          durMins
        });
      }
    }
    // Sort by Date descending, then Time ascending
    return arr.sort((a, b) => {
      if (b.dateStr !== a.dateStr) return b.dateStr.localeCompare(a.dateStr);
      return a.timeSlot.localeCompare(b.timeSlot);
    });
  }, [entries, employees]);

  const filteredEntries = useMemo(() => {
    return flatEntries.filter(entry => {
      if (filterDateFrom && entry.dateStr < filterDateFrom) return false;
      if (filterDateTo && entry.dateStr > filterDateTo) return false;
      if (filterEmpId && entry.eid !== Number(filterEmpId)) return false;
      return true;
    });
  }, [flatEntries, filterDateFrom, filterDateTo, filterEmpId]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.empId || !formData.date || !formData.startTime || !formData.endTime) {
      alert("Please fill in all fields.");
      return;
    }
    
    // Calculate duration in minutes
    const [sh, sm] = formData.startTime.split(':').map(Number);
    const [eh, em] = formData.endTime.split(':').map(Number);
    const startMins = sh * 60 + sm;
    const endMins = eh * 60 + em;
    
    const durationMins = endMins - startMins;
    if (durationMins <= 0) {
      alert("End time must be after start time.");
      return;
    }

    onAddEntry(formData.date, Number(formData.empId), formData.startTime, durationMins);
    
    // Optional: Reset just the times or keep them for quick sequential entry
    setFormData(prev => ({ ...prev, startTime: formData.endTime, endTime: '' }));
  };

  const exportToCSV = (entryList, filename) => {
    if (entryList.length === 0) {
      alert("No data to export.");
      return;
    }
    const rows = [["Date", "TA Name", "Start Time", "End Time", "Duration (Hours)", "Duration (Mins)"]];
    entryList.forEach(e => {
      rows.push([
        e.dateStr,
        e.empName,
        e.timeSlot,
        e.toTime,
        formatDuration(e.durMins),
        e.durMins
      ]);
    });
    const csv = rows.map(r => r.map(v => `"${v}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = filename;
    a.click();
  };

  const exportAll = () => exportToCSV(flatEntries, `time_tracker_all_entries_${todayStr}.csv`);
  const exportFiltered = () => exportToCSV(filteredEntries, `time_tracker_current_view_${todayStr}.csv`);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Add Entry Card */}
      <div className="section-card">
        <h3>Add Workload Entry</h3>
        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, minWidth: '140px' }}>
            <label style={{ fontSize: 12, color: '#555', fontWeight: 600 }}>Date</label>
            <input 
              type="date"
              className="tv-input"
              value={formData.date}
              onChange={e => setFormData({...formData, date: e.target.value})}
              required
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, minWidth: '140px' }}>
            <label style={{ fontSize: 12, color: '#555', fontWeight: 600 }}>TA Name</label>
            <select 
              className="tv-input"
              value={formData.empId}
              onChange={e => setFormData({...formData, empId: e.target.value})}
              required
            >
              <option value="" disabled>Select TA...</option>
              {employees.map(e => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, minWidth: '100px' }}>
            <label style={{ fontSize: 12, color: '#555', fontWeight: 600 }}>Start Time</label>
            <input 
              type="time"
              className="tv-input"
              value={formData.startTime}
              onChange={e => setFormData({...formData, startTime: e.target.value})}
              required
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, minWidth: '100px' }}>
            <label style={{ fontSize: 12, color: '#555', fontWeight: 600 }}>End Time</label>
            <input 
              type="time"
              className="tv-input"
              value={formData.endTime}
              onChange={e => setFormData({...formData, endTime: e.target.value})}
              required
            />
          </div>

          <button type="submit" className="btn-primary" style={{ height: '38px', padding: '0 24px' }}>
            Add Entry
          </button>
        </form>
      </div>

      {/* Entries List */}
      <div className="section-card" style={{ padding: 0, overflow: 'hidden' }}>
        
        {/* Filters */}
        <div style={{ padding: '16px', borderBottom: '1px solid #dde3eb', display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap', background: '#fafbfc' }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#555' }}>Filters:</div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: 12, color: '#666' }}>From:</span>
            <input 
              type="date"
              className="tv-input"
              value={filterDateFrom}
              onChange={e => setFilterDateFrom(e.target.value)}
              style={{ height: '32px', fontSize: 12, padding: '4px 8px' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: 12, color: '#666' }}>To:</span>
            <input 
              type="date"
              className="tv-input"
              value={filterDateTo}
              onChange={e => setFilterDateTo(e.target.value)}
              style={{ height: '32px', fontSize: 12, padding: '4px 8px' }}
            />
          </div>
          
          <select 
            className="tv-input"
            value={filterEmpId}
            onChange={e => setFilterEmpId(e.target.value)}
            style={{ height: '32px', fontSize: 12, padding: '4px 8px' }}
          >
            <option value="">All TAs</option>
            {employees.map(e => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
          
          {(filterDateFrom || filterDateTo || filterEmpId) && (
            <button 
              onClick={() => { setFilterDateFrom(''); setFilterDateTo(''); setFilterEmpId(''); }}
              style={{ background: 'none', border: 'none', color: '#888', fontSize: 13, cursor: 'pointer', textDecoration: 'underline' }}
            >
              Clear
            </button>
          )}

          <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
            <button 
              onClick={exportFiltered} 
              className="btn-primary" 
              style={{ padding: '6px 16px', fontSize: 13, height: '32px' }}
              title="Export only the entries currently visible in the table"
            >
              Export View
            </button>
            <button 
              onClick={exportAll} 
              className="btn-primary" 
              style={{ padding: '6px 16px', fontSize: 13, height: '32px' }}
              title="Export all entries in the database"
            >
              Export All
            </button>
          </div>
        </div>

        <table className="sum-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ padding: '12px 16px', textAlign: 'left', background: '#f8f9fb', color: '#555', fontSize: 12, borderBottom: '1px solid #dde3eb', width: '20%' }}>Date</th>
              <th style={{ padding: '12px 16px', textAlign: 'left', background: '#f8f9fb', color: '#555', fontSize: 12, borderBottom: '1px solid #dde3eb', width: '30%' }}>TA Name</th>
              <th style={{ padding: '12px 16px', textAlign: 'center', background: '#f8f9fb', color: '#555', fontSize: 12, borderBottom: '1px solid #dde3eb', width: '25%' }}>Time</th>
              <th style={{ padding: '12px 16px', textAlign: 'right', background: '#f8f9fb', color: '#555', fontSize: 12, borderBottom: '1px solid #dde3eb', width: '15%' }}>Duration</th>
              <th style={{ padding: '12px 16px', textAlign: 'center', background: '#f8f9fb', color: '#555', fontSize: 12, borderBottom: '1px solid #dde3eb', width: '10%' }}></th>
            </tr>
          </thead>
          <tbody>
            {filteredEntries.length === 0 ? (
              <tr>
                <td colSpan="5" style={{ padding: '2rem', textAlign: 'center', color: '#888', fontSize: 13 }}>
                  No entries found.
                </td>
              </tr>
            ) : (
              filteredEntries.map((entry, idx) => {
                const ei = employees.findIndex((e) => e.id === entry.eid);
                const pal = getPal(ei >= 0 ? ei : 0);
                return (
                  <tr key={`${entry.k}-${entry.eid}-${idx}`} style={{ borderBottom: '1px solid #f0f0f0' }}>
                    <td style={{ padding: '10px 16px', fontSize: 13, color: '#333' }}>
                      {entry.displayDate}
                    </td>
                    <td style={{ padding: '10px 16px' }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div className="dot" style={{ background: pal.dot, width: 8, height: 8 }} />
                        <span style={{ fontWeight: 500, fontSize: 13 }}>{entry.empName}</span>
                      </div>
                    </td>
                    <td style={{ padding: '10px 16px', fontSize: 13, color: '#555', fontFamily: 'monospace', textAlign: 'center' }}>
                      {entry.timeSlot} — {entry.toTime}
                    </td>
                    <td style={{ padding: '10px 16px', fontSize: 13, fontWeight: 500, textAlign: 'right', color: '#1E3A5F' }}>
                      {formatDuration(entry.durMins)}
                    </td>
                    <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                      <button 
                        className="emp-del" 
                        title="Delete entry"
                        onClick={() => onDeleteEntry(entry.k, entry.eid)}
                        style={{ padding: '2px 6px', fontSize: 16 }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
                          <path d="M3 6h18"></path>
                          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
                          <line x1="10" y1="11" x2="10" y2="17"></line>
                          <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <style jsx>{`
        .tv-input {
          padding: 8px 12px;
          border: 1px solid #dde3eb;
          border-radius: 8px;
          font-size: 13px;
          font-family: inherit;
          outline: none;
          background: #fff;
          transition: border-color 0.2s;
          height: 38px;
        }
        .tv-input:focus {
          border-color: #378ADD;
        }
      `}</style>
    </div>
  );
}
