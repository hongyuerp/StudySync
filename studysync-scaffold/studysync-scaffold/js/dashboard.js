/* ============================================================
   DASHBOARD.JS — MEMBER 5'S FEATURE
   ============================================================
   Screen: Dashboard (Screen 2 in wireframes)
   Owner: Member 5

   👉 See auth.js for the reference pattern (IIFE + public API).

   TODO — Acceptance criteria (from Team Briefing Section 3):
     [ ] Welcome banner with user's first name
     [ ] 4 stat cards:
         - Sessions attended
         - Groups joined
         - Day streak
         - Upcoming count
     [ ] Weekly activity bar chart (last 6 weeks) using Chart.js
     [ ] Upcoming sessions list (top 5)
     [ ] Your groups quick tiles

   DATA MODEL:
     Reads from ALL other tables. No new tables.

   USEFUL DB HELPERS:
     const uid          = DB.currentUserId.get();
     const attended     = DB.attendance.where(a => a.userId === uid);
     const myMemberIds  = DB.memberships.where(m => m.userId === uid).map(m => m.groupId);
     const myGroups     = DB.groups.where(g => myMemberIds.includes(g.id));
     const mySessions   = DB.sessions.where(s => myMemberIds.includes(s.groupId));
     const upcoming     = mySessions.filter(s => s.date >= todayStr).sort(...);

   Chart.js is loaded from CDN globally in index.html — just use `new Chart(...)`.

   Public API:
     - Dashboard.renderPage()
   ============================================================ */

const Dashboard = (function () {

  let chartInstance = null;  // keep reference to destroy on re-render

  // ============ STATS COMPUTATION ============

  // TODO: computeStats()
  //   Returns { sessionCount, groupCount, streak, upcoming, weeklyActivity }
  //   - sessionCount: total attendance records for current user
  //   - groupCount: total memberships for current user
  //   - streak: consecutive days with at least 1 attendance
  //   - upcoming: top 5 upcoming sessions in user's groups
  //   - weeklyActivity: array of { week, count } for last 6 weeks

  // ============ RENDER ============

  function renderPage() {
    const container = document.getElementById('main-content');
    container.innerHTML = `
      <div class="placeholder-page">
        <div class="badge-owner">Member 5 — Progress Dashboard</div>
        <h2>📊 Dashboard Page</h2>
        <p>This is where Member 5 builds their feature. See <strong>wireframe Screen 2</strong> and <strong>Team Briefing Section 3</strong>.</p>
        <div class="todo-box">
          <h4>📋 To Build</h4>
          <ul>
            <li>Welcome banner with user's first name + avatar</li>
            <li>4 stat cards: sessions, groups, streak, upcoming</li>
            <li>Weekly activity bar chart (Chart.js)</li>
            <li>Upcoming sessions preview list</li>
            <li>Your groups tiles</li>
          </ul>
        </div>
      </div>
    `;

    // TODO: After rendering, initialise the chart:
    // const canvas = document.getElementById('activity-chart');
    // chartInstance = new Chart(canvas, { type: 'bar', data: {...}, options: {...} });
  }

  // ============ PUBLIC API ============
  return {
    renderPage,
  };
})();
