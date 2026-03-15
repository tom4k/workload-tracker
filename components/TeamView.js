import { useState, useRef } from 'react';
import { getPal, getMonthName, formatDuration, getTotalMins, getMonthMins } from '../lib/utils';

export default function TeamView({ employees, entries, currentDate, interval, onAdd, onDelete }) {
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
              <button className="emp-del" onClick={() => onDelete(emp.id)} title="Remove" style={{ padding: '6px' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
                  <path d="M3 6h18"></path>
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
                  <line x1="10" y1="11" x2="10" y2="17"></line>
                  <line x1="14" y1="11" x2="14" y2="17"></line>
                </svg>
              </button>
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
