import { useState, useMemo, useRef, useEffect } from 'react';
import { getPal, formatDuration, getMonthName, generateTimeSlots } from '../lib/utils';

export default function TableView({ employees, entries, interval, onAddEntry, onEditEntry, onDeleteEntry }) {
  const todayStr = new Date().toISOString().split('T')[0];
  const [formData, setFormData] = useState({
    date: todayStr,
    empIds: [],
    startTime: '09:00',
    endTime: '10:00',
  });

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  
  const [editingRow, setEditingRow] = useState(null);
  const [editTimes, setEditTimes] = useState({ start: '', end: '' });

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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
    if (formData.empIds.length === 0 || !formData.date || !formData.startTime || !formData.endTime) {
      alert("Please fill in all fields and select at least one TA.");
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

    onAddEntry(formData.date, formData.empIds, formData.startTime, durationMins);
    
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

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, minWidth: '180px', position: 'relative' }} ref={dropdownRef}>
            <label style={{ fontSize: 12, color: '#555', fontWeight: 600 }}>TAs</label>
            
            <div 
              className="tv-input" 
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              style={{ 
                minHeight: '38px', 
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#fff',
                padding: '0 12px'
              }}
            >
              <span style={{ fontSize: 13, color: formData.empIds.length ? '#111' : '#777', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {formData.empIds.length === 0 
                  ? 'Select TAs...' 
                  : formData.empIds.length === 1 
                    ? employees.find(e => e.id === formData.empIds[0])?.name || `${formData.empIds.length} TA Selected`
                    : `${formData.empIds.length} TAs Selected`}
              </span>
              <span style={{ fontSize: 10, color: '#999', transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s', userSelect: 'none' }}>▼</span>
            </div>

            {isDropdownOpen && (
              <div style={{
                position: 'absolute',
                top: 'calc(100% + 4px)',
                left: 0,
                right: 0,
                background: '#fff',
                border: '1px solid #dde3eb',
                borderRadius: '8px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                maxHeight: '200px',
                overflowY: 'auto',
                zIndex: 100,
                padding: '8px 0'
              }}>
                {employees.length === 0 && <div style={{ padding: '8px 12px', fontSize: 13, color: '#999' }}>No TAs available</div>}
                {employees.map(e => {
                  const isSelected = formData.empIds.includes(e.id);
                  return (
                    <label 
                      key={e.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '8px 12px',
                        cursor: 'pointer',
                        background: isSelected ? '#f5f9ff' : 'transparent',
                        transition: 'background 0.1s'
                      }}
                      onMouseOver={ev => { if (!isSelected) ev.currentTarget.style.background = '#f8f9fa'; }}
                      onMouseOut={ev => { if (!isSelected) ev.currentTarget.style.background = 'transparent'; }}
                    >
                      <input 
                        type="checkbox"
                        checked={isSelected}
                        onChange={(ev) => {
                          if (ev.target.checked) {
                            setFormData({...formData, empIds: [...formData.empIds, e.id]});
                          } else {
                            setFormData({...formData, empIds: formData.empIds.filter(id => id !== e.id)});
                          }
                        }}
                        style={{ margin: 0, cursor: 'pointer' }}
                      />
                      <span style={{ fontSize: 13, color: '#333', fontWeight: isSelected ? 500 : 400 }}>{e.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected TA Chips */}
          {formData.empIds.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', width: '100%', marginTop: '4px' }}>
              {formData.empIds.map(id => {
                const emp = employees.find(e => e.id === id);
                if (!emp) return null;
                return (
                  <div 
                    key={id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: '#e6f4ea',
                      color: '#137333',
                      border: '1px solid #ceead6',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: 11,
                      fontWeight: 500
                    }}
                  >
                    {emp.name}
                    <button 
                      type="button"
                      onClick={() => setFormData({...formData, empIds: formData.empIds.filter(eId => eId !== id)})}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#137333',
                        cursor: 'pointer',
                        padding: '0 2px',
                        fontSize: 14,
                        lineHeight: 1,
                        opacity: 0.7
                      }}
                      onMouseOver={e => e.currentTarget.style.opacity = 1}
                      onMouseOut={e => e.currentTarget.style.opacity = 0.7}
                    >
                      &times;
                    </button>
                  </div>
                );
              })}
            </div>
          )}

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
                      {editingRow === `${entry.k}-${entry.eid}` ? (
                        <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', alignItems: 'center' }}>
                          <input type="time" value={editTimes.start} onChange={e => setEditTimes({...editTimes, start: e.target.value})} className="tv-input" style={{ width: '90px', height: '28px', padding: '0 6px' }} />
                          <span style={{color: '#999'}}>-</span>
                          <input type="time" value={editTimes.end} onChange={e => setEditTimes({...editTimes, end: e.target.value})} className="tv-input" style={{ width: '90px', height: '28px', padding: '0 6px' }} />
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                          <span>{entry.timeSlot} — {entry.toTime}</span>
                          <button 
                            title="Edit Time"
                            onClick={() => { 
                              setEditingRow(`${entry.k}-${entry.eid}`); 
                              setEditTimes({ start: entry.timeSlot, end: entry.toTime }); 
                            }} 
                            style={{ 
                              background: 'none', border: 'none', cursor: 'pointer', color: '#999', 
                              padding: '2px', display: 'flex', alignItems: 'center' 
                            }}
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M12 20h9"></path>
                              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                            </svg>
                          </button>
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '10px 16px', fontSize: 13, fontWeight: 500, textAlign: 'right', color: '#1E3A5F' }}>
                      {editingRow === `${entry.k}-${entry.eid}` ? <span style={{color:'#ccc'}}>-</span> : formatDuration(entry.durMins)}
                    </td>
                    <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                      {editingRow === `${entry.k}-${entry.eid}` ? (
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                          <button 
                            type="button"
                            onClick={() => {
                              const [sh, sm] = editTimes.start.split(':').map(Number);
                              const [eh, em] = editTimes.end.split(':').map(Number);
                              const dur = (eh * 60 + em) - (sh * 60 + sm);
                              if (dur <= 0) { alert('End time must be after start time.'); return; }
                              onEditEntry(entry.k, entry.eid, entry.dateStr, editTimes.start, dur);
                              setEditingRow(null);
                            }} 
                            style={{ background: '#e6f4ea', color: '#137333', border: '1px solid #ceead6', borderRadius: '4px', padding: '4px 8px', fontSize: 11, cursor: 'pointer', fontWeight: 600 }}
                          >
                            Save
                          </button>
                          <button 
                            type="button"
                            onClick={() => setEditingRow(null)} 
                            style={{ background: '#f8f9fa', color: '#555', border: '1px solid #dde3eb', borderRadius: '4px', padding: '4px 8px', fontSize: 11, cursor: 'pointer' }}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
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
                      )}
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
