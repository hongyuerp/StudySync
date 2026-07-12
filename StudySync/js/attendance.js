/* ============================================================
   ATTENDANCE.JS — MEMBER 4'S FEATURE
   ============================================================
   Screen: Attendance (Screen 5 in wireframes)
   Owner: Member 4

   👉 See auth.js for the reference pattern (IIFE + public API).

   Only the session leader (session.createdBy) can mark attendance
   for anyone in the group. Everyone else sees a read-only view.

   DATA MODEL:
     DB.attendance → { id, sessionId, userId, markedBy, createdAt }

   Public API:
     - Attendance.renderPage()
   ============================================================ */

const Attendance = (function () {

  // ============ HELPERS ============
  function _escape(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function _todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function _isSessionLeader(sessionId, userId) {
    const session = DB.sessions.find(sessionId);
    return session && session.createdBy === userId;
  }

  function _getGroupMembers(groupId) {
    return DB.memberships
      .where(m => m.groupId === groupId)
      .map(m => DB.users.find(m.userId))
      .filter(Boolean);
  }

  function _isMarked(sessionId, userId) {
    return DB.attendance.where(a => a.sessionId === sessionId && a.userId === userId).length > 0;
  }

  // ============ ACTIONS ============

  function markPresent(sessionId, targetUserId) {
    const currentUserId = DB.currentUserId.get();
    if (!_isSessionLeader(sessionId, currentUserId)) return; // guard: leader only
    if (_isMarked(sessionId, targetUserId)) return;
    DB.attendance.create({ sessionId, userId: targetUserId, markedBy: currentUserId });
    renderPage();
  }

  function unmark(sessionId, targetUserId) {
    const currentUserId = DB.currentUserId.get();
    if (!_isSessionLeader(sessionId, currentUserId)) return; // guard: leader only
    DB.attendance.removeWhere(a => a.sessionId === sessionId && a.userId === targetUserId);
    renderPage();
  }

  // ============ RENDER HELPERS ============

  function _attendeeChips(sessionId) {
    const attendees = DB.attendance
      .where(a => a.sessionId === sessionId)
      .map(a => DB.users.find(a.userId))
      .filter(Boolean);

    if (attendees.length === 0) {
      return `<span class="badge badge-gray">No one marked yet</span>`;
    }

    const shown = attendees.slice(0, 3)
      .map(u => `<span class="chip">${_escape(u.name)}</span>`).join(' ');
    const extra = attendees.length > 3
      ? ` <span class="chip">+${attendees.length - 3} more</span>`
      : '';
    return shown + extra;
  }

  function _renderSessionRow(session) {
    const currentUserId = DB.currentUserId.get();
    const isLeader = _isSessionLeader(session.id, currentUserId);
    const members = _getGroupMembers(session.groupId);
    const group = DB.groups.find(session.groupId);
    const myMarked = _isMarked(session.id, currentUserId);

    const controls = isLeader
      ? `
        <div style="margin-top:10px;padding:10px;background:var(--bg);border-radius:8px;">
          <div style="font-size:11px;font-weight:600;color:var(--muted);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.5px;">
            Group members
          </div>
          ${members.map(member => {
            const present = _isMarked(session.id, member.id);
            return `
              <label style="display:flex;align-items:center;gap:8px;padding:6px 0;font-size:13px;cursor:pointer;">
                <input type="checkbox"
                       data-session-id="${session.id}"
                       data-user-id="${member.id}"
                       ${present ? 'checked' : ''}
                       style="width:16px;height:16px;cursor:pointer;">
                ${_escape(member.name)}
                ${present ? '<span class="badge badge-green">Present</span>' : ''}
              </label>
            `;
          }).join('')}
        </div>
      `
      : `<p style="font-size:12px;color:var(--muted);font-style:italic;margin-top:8px;">
           Only the session leader can mark attendance.
         </p>`;

    return `
      <div style="padding:14px 0;border-bottom:1px solid var(--border);">
        <div>
          <h4 style="font-size:14px;font-weight:600;margin-bottom:3px;">
            ${_escape(session.title)}
            ${myMarked ? '<span class="badge badge-green">Attended</span>' : ''}
            ${isLeader ? '<span class="badge badge-amber">You lead</span>' : ''}
          </h4>
          <p style="font-size:12px;color:var(--muted);">
            <strong>${_escape(group?.name || '')}</strong> · ${session.date} · ${session.time}
            ${session.location ? ' · 📍 ' + _escape(session.location) : ''}
          </p>
          <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:4px;">
            ${_attendeeChips(session.id)}
          </div>
        </div>
        ${controls}
      </div>
    `;
  }

  function _renderHistory() {
    const userId = DB.currentUserId.get();
    const history = DB.attendance
      .where(a => a.userId === userId)
      .map(a => ({ ...a, session: DB.sessions.find(a.sessionId) }))
      .filter(a => a.session)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    if (history.length === 0) {
      return `<div class="empty" style="padding:24px 0;">
        <div class="icon">📋</div>
        <p>No attendance history yet</p>
      </div>`;
    }

    return history.map(a => {
      const g = DB.groups.find(a.session.groupId);
      const marker = DB.users.find(a.markedBy);
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border);">
          <div>
            <div style="font-weight:500;font-size:14px;">${_escape(a.session.title)}</div>
            <div style="font-size:12px;color:var(--muted);">
              ${_escape(g?.name || '')} · ${a.session.date} · ${a.session.time}
              ${marker ? '· Marked by ' + _escape(marker.name) : ''}
            </div>
          </div>
          <span class="badge badge-green">Present</span>
        </div>
      `;
    }).join('');
  }

  // ============ RENDER PAGE ============

  function renderPage() {
    const userId = DB.currentUserId.get();
    const today = _todayStr();
    const myAttendanceCount = DB.attendance.where(a => a.userId === userId).length;

    // Show sessions from the user's groups where date <= today
    const myGroupIds = DB.memberships
      .where(m => m.userId === userId).map(m => m.groupId);
    const markableSessions = DB.sessions
      .where(s => myGroupIds.includes(s.groupId) && s.date <= today)
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

    const container = document.getElementById('main-content');
    container.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div>
            <h3>Attendance</h3>
            <p style="color:var(--muted);font-size:13px;margin-top:2px;">
              You've been marked present at ${myAttendanceCount} session${myAttendanceCount !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        <div class="card" style="margin-bottom:18px;">
          <div class="section-title">Mark attendance</div>
          <p style="font-size:12px;color:var(--muted);margin-bottom:14px;">
            Only session leaders can mark attendance. If you lead a session, you'll see checkboxes below.
          </p>
          ${markableSessions.length === 0
            ? '<div class="empty" style="padding:24px 0;"><div class="icon">✅</div><p>No sessions to mark yet — sessions become markable on their date.</p></div>'
            : markableSessions.map(_renderSessionRow).join('')}
        </div>

        <div class="card">
          <div class="section-title">Your attendance history</div>
          ${_renderHistory()}
        </div>
      </div>
    `;

    // Wire up checkbox events (only present when user is the leader)
    container.querySelectorAll('input[type="checkbox"][data-session-id]').forEach(box => {
      box.onchange = () => {
        const sessionId = Number(box.dataset.sessionId);
        const targetUserId = Number(box.dataset.userId);
        if (box.checked) {
          markPresent(sessionId, targetUserId);
        } else {
          unmark(sessionId, targetUserId);
        }
      };
    });
  }

  // ============ PUBLIC API ============
  return {
    renderPage,
    markPresent,
    unmark,
  };
})();
