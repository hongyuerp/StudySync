/* ============================================================
   SESSIONS.JS — Member 3 (Session Scheduling)
   ============================================================ */

// ---------- SESSIONS (Member 3) ----------
function createSession(groupId, title, description, location, date, time) {
  state.sessions.push({ id: uid(), groupId, title, description, location, date, time, createdBy: state.currentUserId, createdAt: new Date().toISOString() });
  persist();
}
function deleteSession(id) {
  state.sessions = state.sessions.filter(s => s.id !== id);
  state.attendance = state.attendance.filter(a => a.sessionId !== id);
  persist();
}
const mySessions = () => {
  const myGroupIds = myGroups().map(g => g.id);
  return state.sessions.filter(s => myGroupIds.includes(s.groupId));
};

// ---------- SESSIONS PAGE (Member 3) ----------
function renderSessions() {
  const all = mySessions().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = all.filter(s => s.date >= today);
  const past = all.filter(s => s.date < today).reverse();

  const renderSession = s => {
    const g = state.groups.find(x => x.id === s.groupId);
    const d = new Date(s.date + 'T00:00');
    const isOwner = s.createdBy === state.currentUserId;
    return `
      <div class="session-item">
        <div class="session-date-box">
          <div class="day">${d.getDate()}</div>
          <div class="mon">${d.toLocaleString('en', { month: 'short' })}</div>
        </div>
        <div class="session-info">
          <h4>${escapeHtml(s.title)}</h4>
          <p><strong>${escapeHtml(g?.name || '')}</strong> · ${s.time}</p>
          ${s.location ? `<p>📍 ${escapeHtml(s.location)}</p>` : ''}
          ${s.description ? `<p style="font-style:italic;margin-top:4px;">${escapeHtml(s.description)}</p>` : ''}
        </div>
        ${isOwner ? `<button class="btn btn-sm btn-secondary" data-delete="${s.id}" title="Delete">🗑</button>` : ''}
      </div>
    `;
  };

  return `
    <div class="page">
      <div class="page-header">
        <div>
          <h3>Study Sessions</h3>
          <p style="color:var(--muted);font-size:13px;margin-top:2px;">${upcoming.length} upcoming · ${past.length} past</p>
        </div>
        <button class="btn btn-primary" id="new-session" ${myGroups().length === 0 ? 'disabled' : ''}>+ Schedule session</button>
      </div>
      ${myGroups().length === 0 ? `
        <div class="card" style="margin-bottom:18px;background:#FEF3C7;border-color:#FCD34D;color:#78350F;">
          ⓘ Join a group first before scheduling a session.
        </div>
      ` : ''}
      <div class="card" style="margin-bottom:20px;">
        <div class="section-title">Upcoming sessions</div>
        ${upcoming.length === 0
          ? '<div class="empty"><div class="icon">📅</div><p>No upcoming sessions</p></div>'
          : upcoming.map(renderSession).join('')}
      </div>
      ${past.length > 0 ? `
        <div class="card">
          <div class="section-title">Past sessions</div>
          ${past.map(renderSession).join('')}
        </div>` : ''}
    </div>
  `;
}
function attachSessionsHandlers() {
  document.getElementById('new-session').onclick = openSessionModal;
  document.querySelectorAll('[data-delete]').forEach(b => b.onclick = () => { if (confirm('Delete this session?')) { deleteSession(parseInt(b.dataset.delete)); render(); } });
}
function openSessionModal() {
  const groups = myGroups();
  const modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  modal.innerHTML = `
    <div class="modal">
      <h3>Schedule a session</h3>
      <form id="session-form">
        <div class="form-group">
          <label>Group *</label>
          <select id="s-group" required>${groups.map(g => `<option value="${g.id}">${escapeHtml(g.name)}</option>`).join('')}</select>
        </div>
        <div class="form-group"><label>Session title *</label><input id="s-title" placeholder="Midterm revision" required /></div>
        <div class="form-row">
          <div class="form-group"><label>Date *</label><input id="s-date" type="date" value="${new Date().toISOString().slice(0,10)}" required /></div>
          <div class="form-group"><label>Time *</label><input id="s-time" type="time" value="14:00" required /></div>
        </div>
        <div class="form-group"><label>Location</label><input id="s-location" placeholder="Library Level 3 / Zoom link" /></div>
        <div class="form-group"><label>Description</label><textarea id="s-desc" placeholder="What will you cover?"></textarea></div>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" id="s-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Create session</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(modal);
  const close = () => modal.remove();
  modal.onclick = e => { if (e.target === modal) close(); };
  modal.querySelector('#s-cancel').onclick = close;
  modal.querySelector('#session-form').onsubmit = e => {
    e.preventDefault();
    createSession(
      parseInt(modal.querySelector('#s-group').value),
      modal.querySelector('#s-title').value.trim(),
      modal.querySelector('#s-desc').value.trim(),
      modal.querySelector('#s-location').value.trim(),
      modal.querySelector('#s-date').value,
      modal.querySelector('#s-time').value
    );
    close(); render();
  };
}

