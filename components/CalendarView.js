import { DAYS, getDaysInMonth, getDOW, entryKey, getPal, generateTimeSlots } from '../lib/utils';

export default function CalendarView({ currentDate, interval, employees, entries, onCellClick, copiedDay, onCopyDay, onPasteDay }) {
  const y = currentDate.getFullYear();
  const m = currentDate.getMonth() + 1;
  const TIME_SLOTS = generateTimeSlots(interval);
  const baseColW = 46;
  const colW = Math.max(baseColW, 20 + employees.length * 18);
  const timeW = 56;
  const cellHeight = 36;
  
  // Create array of 7 Date objects for the current week
  const weekDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + i);
    return d;
  });

  // Generate all possible sub-slots within a cell's time window
  // e.g. for 60m interval at 14:00 → ["14:00", "14:15", "14:30", "14:45"]
  const getSubSlots = (slotStr) => {
    const [h, mn] = slotStr.split(':').map(Number);
    const startMins = h * 60 + mn;
    const subSlots = [];
    // Check every 15-min increment within this cell's window
    const step = 15;
    for (let t = startMins; t < startMins + interval; t += step) {
      const sh = String(Math.floor(t / 60)).padStart(2, '0');
      const sm = String(t % 60).padStart(2, '0');
      subSlots.push(`${sh}:${sm}`);
    }
    return subSlots;
  };

  // Collect all entries within a cell's time window for a given day
  // Returns: { [empId]: { duration, offsetMins } } where offsetMins is from cell start
  const getCellEntries = (dateObj, slot) => {
    const dy = dateObj.getFullYear();
    const dm = dateObj.getMonth() + 1;
    const dd = dateObj.getDate();
    
    const [h, mn] = slot.split(':').map(Number);
    const cellStart = h * 60 + mn;
    const subSlots = getSubSlots(slot);
    const result = {}; // empId → { duration, offsetMins }
    
    for (const sub of subSlots) {
      const k = entryKey(dy, dm, dd, sub);
      if (entries[k]) {
        const [sh, sm] = sub.split(':').map(Number);
        const subStart = sh * 60 + sm;
        const offsetMins = subStart - cellStart;
        
        for (const eid in entries[k]) {
          if (!result[eid]) {
            result[eid] = { 
              duration: Number(entries[k][eid].duration) || 0, 
              offsetMins,
              slot: sub 
            };
          }
          // If same employee appears in multiple sub-slots, keep earliest
        }
      }
    }
    return result;
  };

  return (
    <div className="cal-scroll">
      <div style={{ minWidth: timeW + 7 * colW }}>
        {/* Day headers */}
        <div className="cal-header" style={{ gridTemplateColumns: `${timeW}px repeat(7, minmax(${colW}px, 1fr))` }}>
          <div className="ch corner" />
          {weekDates.map((dateObj, i) => {
            const dy = dateObj.getFullYear();
            const dm = dateObj.getMonth() + 1;
            const dd = dateObj.getDate();
            const dow = getDOW(dy, dm, dd);
            const isCopied = copiedDay && copiedDay.y === dy && copiedDay.m === dm && copiedDay.d === dd;
            return (
              <div key={i} className={`ch ${dow >= 5 ? "wkend" : ""}`}>
                <div>
                  {DAYS[dow][0]}
                  <br />
                  {dd}
                </div>
                <div className="ch-actions">
                  <button 
                    className={`ch-btn ${isCopied ? 'active' : ''}`} 
                    onClick={() => onCopyDay(dd)}
                    title="Copy day"
                  >
                    Copy
                  </button>
                  <button 
                    className="ch-btn" 
                    onClick={() => onPasteDay(dd)}
                    disabled={!copiedDay || isCopied}
                    title="Paste day"
                  >
                    Paste
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Time rows */}
        <div className="cal-body" style={{ gridTemplateColumns: `${timeW}px repeat(7, minmax(${colW}px, 1fr))` }}>
          {TIME_SLOTS.map((slot) => (
            <>
              <div key={`t-${slot}`} className="time-col">{slot}</div>
              {weekDates.map((dateObj, i) => {
                const dy = dateObj.getFullYear();
                const dm = dateObj.getMonth() + 1;
                const dd = dateObj.getDate();
                const dow = getDOW(dy, dm, dd);
                const cellEntries = getCellEntries(dateObj, slot);
                const empIds = Object.keys(cellEntries).map(Number);
                
                return (
                  <div
                    key={`${i}-${slot}`}
                    className={`day-cell ${dow >= 5 ? "wkend" : ""}`}
                    onClick={() => onCellClick(dy, dm, dd, slot)}
                  >
                    {empIds.map((eid, eIdx) => {
                      const ei = employees.findIndex((e) => e.id === eid);
                      if (ei < 0) return null;
                      const pal = getPal(ei);
                      
                      const { duration, offsetMins } = cellEntries[eid];
                      // Scale height based on duration vs cell interval
                      // Don't cap — let it overflow into subsequent cells
                      const heightScale = duration / interval;
                      const calcHeight = Math.max(16, (cellHeight * heightScale) - 4);
                      // Offset top position based on where within the cell this entry starts
                      const topOffset = (offsetMins / interval) * cellHeight;
                      
                      const numEmps = empIds.length;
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
                            top: `${topOffset + 2}px`,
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
