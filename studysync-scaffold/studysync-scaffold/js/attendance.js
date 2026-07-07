/* ============================================================
   ATTENDANCE.JS — MEMBER 4'S FEATURE
   ============================================================
   Screen: Attendance (Screen 5 in wireframes)
   Owner: Member 4

   👉 See auth.js for the reference pattern (IIFE + public API).

   TODO — Acceptance criteria (from Team Briefing Section 3):
     [ ] Only sessions with date ≤ today appear in "Mark Attendance" list
     [ ] "Mark Present" adds attendance record
     [ ] "Unmark" removes the record (toggle)
     [ ] Each session shows attendee list (max 3 chips, then "+N more")
     [ ] Attendance History section shows chronological list
     [ ] Show "Attended" badge on marked sessions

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

  // ============ ACTIONS ============

  // TODO: markPresent(sessionId)
  //   - Skip if already marked
  //   - DB.attendance.create({...})

  // TODO: unmark(sessionId)
  //   - DB.attendance.removeWhere(...)

  // ============ RENDER ============

  function renderPage() {
    const container = document.getElementById('main-content');
    container.innerHTML = `
      <div class="placeholder-page">
        <div class="badge-owner">Member 4 — Attendance Tracking</div>
        <h2>✅ Attendance Page</h2>
        <p>This is where Member 4 builds their feature. See <strong>wireframe Screen 5</strong> and <strong>Team Briefing Section 3</strong>.</p>
        <div class="todo-box">
          <h4>📋 To Build</h4>
          <ul>
            <li>Page header with total attendance count</li>
            <li>"Mark Attendance" section — past sessions only</li>
            <li>Mark / Unmark buttons per session</li>
            <li>Attendee chips list (max 3 shown then "+N more")</li>
            <li>Attendance History section — chronological list</li>
          </ul>
        </div>
      </div>
    `;
  }

  // ============ PUBLIC API ============
  return {
    renderPage,
  };
})();
