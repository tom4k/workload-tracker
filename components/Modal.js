import { DAYS, getDOW, entryKey, getMonthName, getPal } from '../lib/utils';

export default function Modal({ modal, employees, entries, interval, onToggle, onClose }) {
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
