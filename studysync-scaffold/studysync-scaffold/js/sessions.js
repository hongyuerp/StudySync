/* ============================================================
   SESSIONS.JS — MEMBER 3'S FEATURE
   ============================================================
   Screen: Sessions (Screen 4 in wireframes)
   Owner: Member 3

   👉 See auth.js for the reference pattern (IIFE + public API).

   TODO — Acceptance criteria (from Team Briefing Section 3):
     [ ] "+ Schedule Session" button opens a modal with:
         - group (dropdown, only user's groups)
         - title (required)
         - date + time (required)
         - location
         - description
     [ ] Sessions split into "Upcoming" (date ≥ today) and "Past" sections
     [ ] Upcoming sorted ascending by date, past sorted descending
     [ ] RSVP toggle: "Going" or "Cancel RSVP"
     [ ] Session owner sees delete button (trash icon)
     [ ] Show "Going" badge on RSVP'd sessions

   DATA MODEL:
     DB.sessions → { id, groupId, title, description, location, date, time, createdBy, createdAt }
     DB.rsvps    → { id, sessionId, userId, status }

   USEFUL DB HELPERS:
     const mySessions = DB.sessions.where(s => myGroupIds.includes(s.groupId));
     const newSess    = DB.sessions.create({ groupId, title, date, time, ... createdBy: currentUserId });
     const myRsvp     = DB.rsvps.where(r => r.sessionId === sid && r.userId === currentUserId)[0];

   NOTE: Deleting a session should also remove its rsvps and attendance records.

   Public API:
     - Sessions.renderPage()
   ============================================================ */

const Sessions = (function () {

  // ============ INTERNAL STATE ============
  // (none needed by default)

  // ============ ACTIONS ============

  // TODO: createSession(groupId, title, description, location, date, time)
  //   - DB.sessions.create({...})
  //   - Then DB.rsvps.create({...}) to auto-RSVP creator

  // TODO: deleteSession(id)
  //   - Remove session + rsvps + attendance records

  // TODO: toggleRsvp(sessionId, status)
  //   - status: 'going' or 'not_going'
  //   - Upsert into DB.rsvps

  // ============ RENDER ============

  function renderPage() {
    const container = document.getElementById('main-content');
    container.innerHTML = `
      <div class="placeholder-page">
        <div class="badge-owner">Member 3 — Session Scheduling</div>
        <h2>📅 Sessions Page</h2>
        <p>This is where Member 3 builds their feature. See <strong>wireframe Screen 4</strong> and <strong>Team Briefing Section 3</strong>.</p>
        <div class="todo-box">
          <h4>📋 To Build</h4>
          <ul>
            <li>Page header with title + "+ Schedule Session" button</li>
            <li>Upcoming sessions list (sorted ascending)</li>
            <li>Past sessions list (sorted descending)</li>
            <li>Session card: date box, title, group, time, location, RSVP button</li>
            <li>Modal for scheduling a new session</li>
            <li>Delete button only for session owner</li>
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
