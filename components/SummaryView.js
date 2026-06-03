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
    const items = [];
    for (const k in entries) {
      if (entries[k] && Object.keys(entries[k]).length > 0) {
        const [sy, sm, sd, timeSlot] = k.split('-');
        
        // Only export entries matching the selected summary month/year
        if (parseInt(sy) !== y || parseInt(sm) !== m) continue;
        
        for (const eid in entries[k]) {
          if (!selSet.has(Number(eid))) continue;
          const emp = employees.find((e) => e.id === Number(eid));
          if (!emp) continue;
          const durMins = entries[k][eid].duration;
          const [fh, fm] = timeSlot.split(':').map(Number);
          const endTotal = fh * 60 + fm + durMins;
          const toTime = `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`;
          
          items.push({
            empName: emp.name,
            sy,
            monthName,
            sd,
            timeSlot,
            toTime,
            durMins,
            dayNum: parseInt(sd)
          });
        }
      }
    }
    
    // Sort chronologically by day, then time slot
    items.sort((a, b) => {
      if (a.dayNum !== b.dayNum) return a.dayNum - b.dayNum;
      return a.timeSlot.localeCompare(b.timeSlot);
    });
    
    const rows = [["Name", "Year", "Month", "Day", "From", "To", "Duration"]];
    items.forEach(e => {
      rows.push([e.empName, e.sy, e.monthName, e.sd, e.timeSlot, e.toTime, formatDuration(e.durMins)]);
    });
    
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = `time_tracker_full_export_${y}_${String(m).padStart(2, '0')}.csv`;
    a.click();
  };

  const exportAllToExcel = async () => {
    try {
      const ExcelJS = await import('exceljs');
      const workbook = new ExcelJS.Workbook();
      const selSet = new Set(selected.map(e => e.id));
      const todayStr = new Date().toISOString().split('T')[0];
      
      // ─── 1. Consolidated Summary Sheet ───
      const summarySheet = workbook.addWorksheet('Consolidated Summary');
      summarySheet.columns = [
        { header: 'TA Name', key: 'name', width: 25 },
        { header: 'Total Hours Logged (All-time)', key: 'totalHours', width: 35 }
      ];
      
      // Style headers
      summarySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      summarySheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E3A5F' }
      };
      
      for (const emp of selected) {
        summarySheet.addRow({
          name: emp.name,
          totalHours: formatDuration(getTotalMins(emp.id, entries))
        });
      }
      
      if (selected.length > 1) {
        const selTotalMins = selected.reduce((a, e) => a + getTotalMins(e.id, entries), 0);
        const totalRow = summarySheet.addRow({
          name: 'Total',
          totalHours: formatDuration(selTotalMins)
        });
        totalRow.font = { bold: true };
      }
      
      // ─── 2. All Entries Sheet ───
      const allEntriesSheet = workbook.addWorksheet('All Entries');
      allEntriesSheet.columns = [
        { header: 'Date', key: 'date', width: 15 },
        { header: 'TA Name', key: 'name', width: 25 },
        { header: 'Start Time', key: 'start', width: 15 },
        { header: 'End Time', key: 'end', width: 15 },
        { header: 'Duration (Hours)', key: 'durationHrs', width: 20 },
        { header: 'Duration (Mins)', key: 'durationMins', width: 20 }
      ];
      
      // Style headers
      allEntriesSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      allEntriesSheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E3A5F' }
      };
      
      // Gather all entries
      const allEntries = [];
      for (const k in entries) {
        if (entries[k] && Object.keys(entries[k]).length > 0) {
          const [sy, sm, sd, timeSlot] = k.split('-');
          const dateStr = `${sy}-${String(sm).padStart(2, '0')}-${String(sd).padStart(2, '0')}`;
          
          for (const eid in entries[k]) {
            if (!selSet.has(Number(eid))) continue;
            const emp = employees.find(e => e.id === Number(eid));
            if (!emp) continue;
            
            const durMins = entries[k][eid].duration;
            const [fh, fm] = timeSlot.split(':').map(Number);
            const endTotal = fh * 60 + fm + durMins;
            const toTime = `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`;
            
            allEntries.push({
              dateStr,
              empName: emp.name,
              timeSlot,
              toTime,
              durMins
            });
          }
        }
      }
      
      // Sort chronologically (Date ascending, Start Time ascending)
      allEntries.sort((a, b) => {
        if (a.dateStr !== b.dateStr) return a.dateStr.localeCompare(b.dateStr);
        return a.timeSlot.localeCompare(b.timeSlot);
      });
      
      for (const entry of allEntries) {
        allEntriesSheet.addRow({
          date: entry.dateStr,
          name: entry.empName,
          start: entry.timeSlot,
          end: entry.toTime,
          durationHrs: formatDuration(entry.durMins),
          durationMins: entry.durMins
        });
      }
      
      // ─── 3. Individual TA Sheets ───
      for (const emp of selected) {
        const cleanedName = emp.name.replace(/[\\\/\?\*\[\]]/g, '').slice(0, 31) || `TA ${emp.id}`;
        const taSheet = workbook.addWorksheet(cleanedName);
        taSheet.columns = [
          { header: 'Date', key: 'date', width: 15 },
          { header: 'Start Time', key: 'start', width: 15 },
          { header: 'End Time', key: 'end', width: 15 },
          { header: 'Duration (Hours)', key: 'durationHrs', width: 20 },
          { header: 'Duration (Mins)', key: 'durationMins', width: 20 }
        ];
        
        // Style headers
        taSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        taSheet.getRow(1).fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF1D9E75' }
        };
        
        const taEntries = allEntries.filter(entry => entry.empName === emp.name);
        let taTotalMins = 0;
        for (const entry of taEntries) {
          taSheet.addRow({
            date: entry.dateStr,
            start: entry.timeSlot,
            end: entry.toTime,
            durationHrs: formatDuration(entry.durMins),
            durationMins: entry.durMins
          });
          taTotalMins += entry.durMins;
        }
        
        const totalRow = taSheet.addRow({
          date: 'Total',
          start: '',
          end: '',
          durationHrs: formatDuration(taTotalMins),
          durationMins: taTotalMins
        });
        totalRow.font = { bold: true };
      }
      
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `time_tracker_export_${todayStr}.xlsx`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (error) {
      console.error('Failed to export Excel file:', error);
      alert('Failed to export Excel file. Please try again.');
    }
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
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button 
              className="btn-primary" 
              onClick={exportSummaryCSV} 
              disabled={selected.length === 0} 
              style={{ padding: '6px 16px', fontSize: 13, height: '32px' }}
              title="Export a summary of hours for the selected month/year"
            >
              Export Month Summary
            </button>
            <button 
              className="btn-primary" 
              onClick={exportFullCSV} 
              disabled={selected.length === 0} 
              style={{ padding: '6px 16px', fontSize: 13, height: '32px' }}
              title="Export all detailed entries for the selected month/year"
            >
              Export Month Entries
            </button>
            <button 
              className="btn-primary" 
              onClick={exportAllToExcel} 
              disabled={selected.length === 0} 
              style={{ 
                padding: '6px 16px', 
                fontSize: 13, 
                height: '32px', 
                background: '#1D9E75',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
              onMouseOver={(e) => { e.currentTarget.style.background = '#157b5a'; }}
              onMouseOut={(e) => { e.currentTarget.style.background = '#1D9E75'; }}
              title="Export all-time data to an Excel workbook with summaries, combined entries, and individual sheets"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
                <polyline points="10 9 9 9 8 9"></polyline>
              </svg>
              Export All to Excel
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
