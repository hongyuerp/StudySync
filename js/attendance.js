/* ============================================================
   ATTENDANCE.JS — MEMBER 4'S FEATURE
   ============================================================
   Screen: Attendance (Screen 5 in wireframes)
   Owner: Member 4

   Phase 2: All DB operations are async. Every DB.* call needs
   `await`, and every function that calls them is marked `async`.

   The session leader (session.createdBy) marks attendance for everyone
   else in the group, but can't mark their own — another member has to
   confirm the leader actually attended instead. Once a session's date
   has passed, its attendance locks and can't be changed by anyone.

   DATA MODEL:
     DB.attendance → { id, sessionId, userId, markedBy, createdAt }

   Public API:
     - Attendance.renderPage()  (async)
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

  async function _isSessionLeader(sessionId, userId) {
    const session = await DB.sessions.find(sessionId);
    return session && session.createdBy === userId;
  }

  async function _getGroupMembers(groupId) {
    const rows = await DB.memberships.where(m => m.groupId === groupId);
    const members = [];
    for (const m of rows) {
      const u = await DB.users.find(m.userId);
      if (u) members.push(u);
    }
    return members;
  }

  async function _isMarked(sessionId, userId) {
    const rows = await DB.attendance.where(a => a.sessionId === sessionId && a.userId === userId);
    return rows.length > 0;
  }

  // ============ ACTIONS ============

  // A leader manages everyone else's attendance but can't self-mark; a
  // non-leader may only confirm the session leader's own attendance.
  // Once the session's date has passed, attendance is locked for everyone.
  async function _canMark(session, currentUserId, targetUserId) {
    if (session.date < _todayStr()) return false;
    const isLeader = session.createdBy === currentUserId;
    if (isLeader) return targetUserId !== session.createdBy;
    if (targetUserId !== session.createdBy) return false;
    const members = await _getGroupMembers(session.groupId);
    return members.some(m => m.id === currentUserId);
  }

  async function markPresent(sessionId, targetUserId) {
    const currentUserId = DB.currentUserId.get();
    const session = await DB.sessions.find(sessionId);
    if (!session || !(await _canMark(session, currentUserId, targetUserId))) return;
    if (await _isMarked(sessionId, targetUserId)) return;
    await DB.attendance.create({ sessionId, userId: targetUserId, markedBy: currentUserId });
    renderPage();
  }

  async function unmark(sessionId, targetUserId) {
    const currentUserId = DB.currentUserId.get();
    const session = await DB.sessions.find(sessionId);
    if (!session || !(await _canMark(session, currentUserId, targetUserId))) return;
    await DB.attendance.removeWhere(a => a.sessionId === sessionId && a.userId === targetUserId);
    renderPage();
  }

  // ============ RENDER HELPERS ============

  async function _attendeeChips(sessionId) {
    const rows = await DB.attendance.where(a => a.sessionId === sessionId);
    const attendees = [];
    for (const a of rows) {
      const u = await DB.users.find(a.userId);
      if (u) attendees.push(u);
    }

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

  async function _renderSessionRow(session) {
    const currentUserId = DB.currentUserId.get();
    const isLeader = await _isSessionLeader(session.id, currentUserId);
    const members = await _getGroupMembers(session.groupId);
    const group = await DB.groups.find(session.groupId);
    const myMarked = await _isMarked(session.id, currentUserId);
    const chipsHtml = await _attendeeChips(session.id);

    // Leaders see everyone except themselves; other members see only the
    // leader's row, so they can confirm the leader actually attended.
    const rosterMembers = isLeader
      ? members.filter(m => m.id !== session.createdBy)
      : members.filter(m => m.id === session.createdBy);
    const isLocked = session.date < _todayStr();

    const memberRows = [];
    for (const member of rosterMembers) {
      const present = await _isMarked(session.id, member.id);
      memberRows.push(`
        <label style="display:flex;align-items:center;gap:8px;padding:6px 0;font-size:13px;cursor:${isLocked ? 'default' : 'pointer'};">
          <input type="checkbox"
                 data-session-id="${session.id}"
                 data-user-id="${member.id}"
                 ${present ? 'checked' : ''}
                 ${isLocked ? 'disabled' : ''}
                 style="width:16px;height:16px;cursor:${isLocked ? 'default' : 'pointer'};">
          ${_escape(member.name)}
          ${member.id === session.createdBy ? '<span class="badge badge-gray">Leader</span>' : ''}
          ${present ? '<span class="badge badge-green">Present</span>' : ''}
        </label>
      `);
    }

    const controls = `
      <div style="margin-top:10px;padding:10px;background:var(--bg);border-radius:8px;">
        <div style="font-size:11px;font-weight:600;color:var(--muted);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.5px;">
          ${isLeader ? 'Group members' : 'Verify leader attendance'}
        </div>
        ${isLocked
          ? `<p style="font-size:11px;color:var(--muted);margin-bottom:8px;">🔒 This session has ended — attendance is locked.</p>`
          : isLeader
            ? `<p style="font-size:11px;color:var(--muted);margin-bottom:8px;">Your own attendance must be confirmed by another member, not by you.</p>`
            : ''}
        ${memberRows.join('')}
      </div>
    `;

    return `
      <div style="padding:14px 0;border-bottom:1px solid var(--border);">
        <div>
          <h4 style="font-size:14px;font-weight:600;margin-bottom:3px;">
            ${_escape(session.title)}
            ${myMarked ? '<span class="badge badge-green">Attended</span>' : ''}
            ${isLeader ? '<span class="badge badge-amber">You lead</span>' : ''}
          </h4>
          <p style="font-size:12px;color:var(--muted);">
            <strong>${_escape(group?.name || '')}</strong> · ${DB.formatDateTime(session.date, session.time)}
            ${session.location ? ' · 📍 ' + _escape(session.location) : ''}
          </p>
          <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:4px;">
            ${chipsHtml}
          </div>
        </div>
        ${controls}
      </div>
    `;
  }

  async function _renderHistory() {
    const userId = DB.currentUserId.get();
    const rows = await DB.attendance.where(a => a.userId === userId);

    // Enrich with session data
    const history = [];
    for (const a of rows) {
      const session = await DB.sessions.find(a.sessionId);
      if (session) history.push({ ...a, session });
    }

    // Sort newest first
    history.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    if (history.length === 0) {
      return `<div class="empty" style="padding:24px 0;">
        <div class="icon">📋</div>
        <p>No attendance history yet</p>
      </div>`;
    }

    const items = [];
    for (const a of history) {
      const g = await DB.groups.find(a.session.groupId);
      const marker = a.markedBy ? await DB.users.find(a.markedBy) : null;
      items.push(`
        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border);">
          <div>
            <div style="font-weight:500;font-size:14px;">${_escape(a.session.title)}</div>
            <div style="font-size:12px;color:var(--muted);">
              ${_escape(g?.name || '')} · ${DB.formatDateTime(a.session.date, a.session.time)}
              ${marker ? '· Marked by ' + _escape(marker.name) : ''}
            </div>
          </div>
          <span class="badge badge-green">Present</span>
        </div>
      `);
    }
    return items.join('');
  }

  // ============ RENDER PAGE ============

  async function renderPage() {
    const userId = DB.currentUserId.get();
    const today = _todayStr();
    const allAttendance = await DB.attendance.where(a => a.userId === userId);
    const myAttendanceCount = allAttendance.length;

    // Show sessions from the user's groups where date <= today
    const memberships = await DB.memberships.where(m => m.userId === userId);
    const myGroupIds = memberships.map(m => m.groupId);
    const allSessions = await DB.sessions.where(s => myGroupIds.includes(s.groupId) && s.date <= today);
    const markableSessions = allSessions.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

    // Pre-render each session row
    const sessionRows = [];
    for (const s of markableSessions) {
      sessionRows.push(await _renderSessionRow(s));
    }

    const historyHtml = await _renderHistory();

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
            Leaders mark attendance for everyone else in the group. A leader's own attendance is confirmed by another member instead.
          </p>
          ${markableSessions.length === 0
            ? '<div class="empty" style="padding:24px 0;"><div class="icon">✅</div><p>No sessions to mark yet — sessions become markable on their date.</p></div>'
            : sessionRows.join('')}
        </div>

        <div class="card">
          <div class="section-title">Your attendance history</div>
          ${historyHtml}
        </div>
      </div>
    `;

    // Wire up checkbox events (only present when user is the leader)
    container.querySelectorAll('input[type="checkbox"][data-session-id]').forEach(box => {
      box.onchange = async () => {
        const sessionId = Number(box.dataset.sessionId);
        const targetUserId = Number(box.dataset.userId);
        if (box.checked) {
          await markPresent(sessionId, targetUserId);
        } else {
          await unmark(sessionId, targetUserId);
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
