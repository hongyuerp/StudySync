/* ============================================================
   ATTENDANCE.JS — MEMBER 4'S FEATURE
   ============================================================
   Screen: Attendance (Screen 5 in wireframes)
   Owner: Member 4

   👉 See auth.js for the reference pattern (IIFE + public API).

   TODO — Acceptance criteria (from Team Briefing Section 3):
     [x] Only sessions with date ≤ today appear in "Mark Attendance" list
     [x] Only the group leader can mark/unmark attendance (for any group member)
     [x] Non-leaders see a read-only "Only the group leader can mark attendance" message
     [x] Each session shows attendee list (max 3 chips, then "+N more")
     [x] Attendance History section shows chronological list
     [x] Show "Attended" badge on marked sessions

   DATA MODEL:
     DB.attendance → { id, sessionId, userId, markedAt }

   USEFUL DB HELPERS:
     const attended  = DB.attendance.where(a => a.userId === currentUserId);
     const forSess   = DB.attendance.where(a => a.sessionId === sid);
     const alreadyMarked = forSess.some(a => a.userId === currentUserId);

     // Mark:
     DB.attendance.create({ sessionId, userId });
     // Unmark:
     DB.attendance.removeWhere(a => a.sessionId === sid && a.userId === currentUserId);

   Public API:
     - Attendance.renderPage()
   ============================================================ */

const Attendance = (function () {

  // ============ CONFIG ============
  // ⚠️ Adjust these lines if Auth's / the DB's real API differs —
  // everything else in this file only goes through these.
  const getCurrentUserId = () =>
    (typeof Auth !== 'undefined' && Auth.currentUserId) ? Auth.currentUserId() : Auth.currentUser().id;
  const getSessionById = id =>
    DB.sessions.find ? DB.sessions.find(id) : DB.sessions.where(s => s.id === id)[0];
  const getUserById = id =>
    DB.users.find ? DB.users.find(id) : DB.users.where(u => u.id === id)[0];
  // Assumes a `memberships` table: { id, groupId, userId, role }, role is "leader" or "member".
  // If groups.js exposes this differently (e.g. Groups.isLeader()), swap it in here.
  const isGroupLeader = (groupId, userId) =>
    DB.memberships.where(m => m.groupId === groupId && m.userId === userId && m.role === 'leader').length > 0;
  const getGroupMembers = groupId =>
    DB.memberships.where(m => m.groupId === groupId).map(m => getUserById(m.userId)).filter(Boolean);

  // ============ ACTIONS ============

  function markPresent(sessionId, targetUserId) {
    const session = getSessionById(sessionId);
    const currentUserId = getCurrentUserId();
    if (!session || !isGroupLeader(session.groupId, currentUserId)) return; // guard: leader only
    const alreadyMarked = DB.attendance
      .where(a => a.sessionId === sessionId && a.userId === targetUserId)
      .some(() => true);
    if (alreadyMarked) return;
    DB.attendance.create({ sessionId, userId: targetUserId });
    renderPage();
  }

  function unmark(sessionId, targetUserId) {
    const session = getSessionById(sessionId);
    const currentUserId = getCurrentUserId();
    if (!session || !isGroupLeader(session.groupId, currentUserId)) return; // guard: leader only
    DB.attendance.removeWhere(a => a.sessionId === sessionId && a.userId === targetUserId);
    renderPage();
  }

  // ============ HELPERS ============

  function isToday(dateStr) {
    const today = new Date().toISOString().slice(0, 10);
    return dateStr <= today;
  }

  function attendeeChips(sessionId) {
    const attendees = DB.attendance
      .where(a => a.sessionId === sessionId)
      .map(a => getUserById(a.userId))
      .filter(Boolean);

    if (attendees.length === 0) {
      return `<span class="chip chip-muted">No one marked yet</span>`;
    }

    const shown = attendees.slice(0, 3).map(u => `<span class="chip">${u.name}</span>`).join('');
    const extra = attendees.length > 3
      ? `<span class="chip chip-muted">+${attendees.length - 3} more</span>`
      : '';
    return shown + extra;
  }

  function renderSessionRow(session) {
    const currentUserId = getCurrentUserId();
    const leader = isGroupLeader(session.groupId, currentUserId);
    const members = getGroupMembers(session.groupId);
    const myRecordMarked = DB.attendance
      .where(a => a.sessionId === session.id && a.userId === currentUserId)
      .some(() => true);

    const controls = leader
      ? `
        <div class="attendance-controls">
          ${members.map(member => {
            const present = DB.attendance
              .where(a => a.sessionId === session.id && a.userId === member.id)
              .some(() => true);
            return `
              <label class="member-toggle">
                <input
                  type="checkbox"
                  data-session-id="${session.id}"
                  data-user-id="${member.id}"
                  ${present ? 'checked' : ''}
                >
                ${member.name}
              </label>
            `;
          }).join('')}
        </div>
      `
      : `<p class="muted">Only the group leader can mark attendance.</p>`;

    return `
      <div class="attendance-row" data-session-id="${session.id}">
        <div class="attendance-row-info">
          <h4>${session.title} ${myRecordMarked ? '<span class="badge badge-green">Attended</span>' : ''}</h4>
          <p class="muted">${session.date} · ${session.time}${session.location ? ' · ' + session.location : ''}</p>
          <div class="chip-list">${attendeeChips(session.id)}</div>
        </div>
        ${controls}
      </div>
    `;
  }

  function renderHistory() {
    const userId = getCurrentUserId();
    const history = DB.attendance
      .where(a => a.userId === userId)
      .map(a => ({ ...a, session: getSessionById(a.sessionId) }))
      .filter(a => a.session)
      .sort((a, b) => b.markedAt.localeCompare(a.markedAt));

    if (history.length === 0) {
      return `<p class="muted">No attendance history yet.</p>`;
    }

    return history.map(a => `
      <div class="history-row">
        <div>
          <strong>${a.session.title}</strong>
          <p class="muted">${a.session.date} · ${a.session.time}</p>
        </div>
        <span class="badge badge-green">Present</span>
      </div>
    `).join('');
  }

  // ============ RENDER ============

  function renderPage() {
    const userId = getCurrentUserId();
    const myAttendanceCount = DB.attendance.where(a => a.userId === userId).length;

    const markableSessions = DB.sessions.where(s => isToday(s.date));

    const container = document.getElementById('main-content');
    container.innerHTML = `
      <div class="attendance-page">
        <div class="page-header">
          <h2>✅ Attendance</h2>
          <p class="muted">You've attended ${myAttendanceCount} session${myAttendanceCount !== 1 ? 's' : ''} so far.</p>
        </div>

        <section class="card">
          <h3>Mark Attendance</h3>
          ${markableSessions.length === 0
            ? '<p class="muted">No sessions to mark yet — sessions become markable on their date.</p>'
            : markableSessions.map(renderSessionRow).join('')}
        </section>

        <section class="card">
          <h3>Attendance History</h3>
          ${renderHistory()}
        </section>
      </div>
    `;

    attachHandlers();
  }

  function attachHandlers() {
    document.querySelectorAll('.attendance-controls input[type="checkbox"]').forEach(box => {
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
