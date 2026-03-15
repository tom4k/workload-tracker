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
