/* ============================================================
   ATTENDANCE.JS — Member 4 (Attendance Tracking)
   ============================================================ */

// ---------- ATTENDANCE (Member 4) ----------
function markAttendance(sessionId) {
  if (state.attendance.find(a => a.sessionId === sessionId && a.userId === state.currentUserId)) return;
  state.attendance.push({ id: uid(), sessionId, userId: state.currentUserId, markedAt: new Date().toISOString() });
  persist();
}
function unmarkAttendance(sessionId) {
  state.attendance = state.attendance.filter(a => !(a.sessionId === sessionId && a.userId === state.currentUserId));
  persist();
}
const hasAttended = sessionId => state.attendance.some(a => a.sessionId === sessionId && a.userId === state.currentUserId);
const attendeesFor = sessionId => state.attendance.filter(a => a.sessionId === sessionId).map(a => state.users.find(u => u.id === a.userId)).filter(Boolean);


// ---------- ATTENDANCE PAGE (Member 4) ----------
function renderAttendance() {
  const today = new Date().toISOString().slice(0, 10);
  const markable = mySessions().filter(s => s.date <= today).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const history = state.attendance
    .filter(a => a.userId === state.currentUserId)
    .map(a => ({ ...a, session: state.sessions.find(s => s.id === a.sessionId) }))
    .filter(x => x.session)
    .sort((a, b) => b.markedAt.localeCompare(a.markedAt));

  return `
    <div class="page">
      <div class="page-header">
        <div>
          <h3>Attendance</h3>
          <p style="color:var(--muted);font-size:13px;margin-top:2px;">
            You've attended ${history.length} session${history.length !== 1 ? 's' : ''} so far
          </p>
        </div>
      </div>

      <div class="card" style="margin-bottom:18px;">
        <div class="section-title">Mark attendance</div>
        <p style="font-size:13px;color:var(--muted);margin-bottom:12px;">Mark yourself present for sessions you attended.</p>
        ${markable.length === 0
          ? '<div class="empty"><div class="icon">✅</div><p>No sessions to mark yet — sessions become markable on their date.</p></div>'
          : markable.map(s => {
            const g = state.groups.find(x => x.id === s.groupId);
            const attended = hasAttended(s.id);
            const attendees = attendeesFor(s.id);
            const d = new Date(s.date + 'T00:00');
            return `
              <div class="session-item">
                <div class="session-date-box">
                  <div class="day">${d.getDate()}</div>
                  <div class="mon">${d.toLocaleString('en', { month: 'short' })}</div>
                </div>
                <div class="session-info">
                  <h4>${escapeHtml(s.title)}${attended ? '<span class="badge badge-green">Attended</span>' : ''}</h4>
                  <p><strong>${escapeHtml(g?.name || '')}</strong> · ${s.time}</p>
                  <p>${attendees.length} attendee${attendees.length !== 1 ? 's' : ''} marked${attendees.length > 0 ? ': ' + attendees.map(a => escapeHtml(a.name)).join(', ') : ''}</p>
                </div>
                ${attended
                  ? `<button class="btn btn-sm btn-secondary" data-unmark="${s.id}">Unmark</button>`
                  : `<button class="btn btn-sm btn-primary" data-mark="${s.id}">Mark present</button>`}
              </div>
            `;
          }).join('')}
      </div>

      <div class="card">
        <div class="section-title">Your attendance history</div>
        ${history.length === 0
          ? '<div class="empty"><div class="icon">📋</div><p>No attendance records yet</p></div>'
          : history.map(h => {
            const g = state.groups.find(x => x.id === h.session.groupId);
            return `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border);">
                <div>
                  <div style="font-weight:500;font-size:14px;">${escapeHtml(h.session.title)}</div>
                  <div style="font-size:12px;color:var(--muted);">${escapeHtml(g?.name || '')} · ${h.session.date} ${h.session.time}</div>
                </div>
                <span class="badge badge-green">Present</span>
              </div>
            `;
          }).join('')}
      </div>
    </div>
  `;
}
function attachAttendanceHandlers() {
  document.querySelectorAll('[data-mark]').forEach(b => b.onclick = () => { markAttendance(parseInt(b.dataset.mark)); render(); });
  document.querySelectorAll('[data-unmark]').forEach(b => b.onclick = () => { unmarkAttendance(parseInt(b.dataset.unmark)); render(); });
}

