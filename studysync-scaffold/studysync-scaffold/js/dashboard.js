/* ============================================================
   DASHBOARD.JS — MEMBER 5'S FEATURE
   ============================================================
   Screen: Dashboard (Screen 2 in wireframes)
   Owner: Member 5
   👉 Follows the same IIFE + public API pattern as auth.js.

   DATA MODEL (read-only — no new tables):
     DB.users        → { id, name, email, passwordHash, bio }
     DB.groups       → { id, name, module, description, ownerId }
     DB.memberships  → { id, groupId, userId, joinedAt }
     DB.sessions     → { id, groupId, title, description, location, date, time, createdBy }
     DB.attendance   → { id, sessionId, userId, present, markedBy, markedAt }
       NOTE: attendance has no date of its own — resolve via sessionId → session.date.
       A record counts as "attended" unless present === false (explicit absence).

   Public API:
     - Dashboard.renderPage()
   ============================================================ */

const Dashboard = (function () {

  let chartInstance = null;  // keep reference to destroy on re-render

  // ============ HELPERS (match auth.js / sessions.js conventions) ============

  function _escape(str) {
    return String(str || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function _initials(name) {
    return (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  function _currentUserId() {
    return DB.currentUserId.get();
  }

  function _todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function _toDateStr(d) {
    return d.toISOString().slice(0, 10);
  }

  // ============ STATS COMPUTATION ============

  function computeStats() {
    const uid = _currentUserId();

    const myMemberships = DB.memberships.where(m => m.userId === uid);
    const myGroupIds = myMemberships.map(m => m.groupId);
    const myGroups = DB.groups.where(g => myGroupIds.includes(g.id));
    const mySessions = DB.sessions.where(s => myGroupIds.includes(s.groupId));

    const sessionsById = new Map(DB.sessions.all().map(s => [s.id, s]));

    const today = _todayStr();
    const upcomingAll = mySessions
      .filter(s => s.date >= today)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const upcoming = upcomingAll.slice(0, 5);

    // Attended = has an attendance record for the user, not explicitly marked absent.
    const attended = DB.attendance.where(a => a.userId === uid && a.present !== false);

    const sessionCount = attended.length;
    const groupCount = myGroups.length;
    const streak = _computeStreak(attended, sessionsById);
    const weeklyActivity = _computeWeeklyActivity(attended, sessionsById);

    return {
      uid,
      sessionCount,
      groupCount,
      streak,
      upcoming,
      upcomingCount: upcomingAll.length,
      weeklyActivity,
      myGroups,
    };
  }

  function _sessionDateForAttendance(a, sessionsById) {
    const s = sessionsById.get(a.sessionId);
    return s ? s.date : null;
  }

  function _computeStreak(attended, sessionsById) {
    const dates = new Set();
    attended.forEach(a => {
      const d = _sessionDateForAttendance(a, sessionsById);
      if (d) dates.add(d);
    });
    if (dates.size === 0) return 0;

    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);

    // Streak stays "alive" through yesterday if nothing's logged for today yet.
    if (!dates.has(_toDateStr(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
      if (!dates.has(_toDateStr(cursor))) return 0;
    }

    let streak = 0;
    while (dates.has(_toDateStr(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function _computeWeeklyActivity(attended, sessionsById) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dayOfWeek = today.getDay(); // 0 = Sun ... 6 = Sat
    const diffToMonday = (dayOfWeek + 6) % 7;
    const thisMonday = new Date(today);
    thisMonday.setDate(today.getDate() - diffToMonday);

    const weeks = [];
    for (let i = 5; i >= 0; i--) {
      const weekStart = new Date(thisMonday);
      weekStart.setDate(thisMonday.getDate() - i * 7);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);

      const startStr = _toDateStr(weekStart);
      const endStr = _toDateStr(weekEnd);

      const count = attended.filter(a => {
        const d = _sessionDateForAttendance(a, sessionsById);
        return d && d >= startStr && d <= endStr;
      }).length;

      weeks.push({
        week: weekStart.toLocaleDateString('en-SG', { month: 'short', day: 'numeric' }),
        count,
      });
    }
    return weeks;
  }

  // ============ RENDER HELPERS ============

  function _renderStatCard(icon, value, label, sub) {
    return `
      <div class="stat-card">
        <div class="stat-icon">${icon}</div>
        <div class="stat-value">${value}</div>
        <div class="stat-label">${label}</div>
        <div class="stat-sub">${sub}</div>
      </div>
    `;
  }

  function _renderUpcomingItem(s) {
    const g = DB.groups.find(s.groupId);
    const d = new Date(s.date + 'T00:00');
    return `
      <div class="session-item">
        <div class="session-date-box">
          <div class="day">${d.getDate()}</div>
          <div class="mon">${d.toLocaleString('en', { month: 'short' })}</div>
        </div>
        <div class="session-info">
          <h4>${_escape(s.title)}</h4>
          <p><strong>${_escape(g ? g.name : '')}</strong> · ${s.time}</p>
          ${s.location ? `<p>📍 ${_escape(s.location)}</p>` : ''}
        </div>
      </div>
    `;
  }

  function _renderGroupTile(g) {
    const memberCount = DB.memberships.where(m => m.groupId === g.id).length;
    return `
      <div class="group-tile">
        <div class="avatar">${_initials(g.name)}</div>
        <div>
          <div class="group-tile-name">${_escape(g.name)}</div>
          <div class="group-tile-meta">${memberCount} member${memberCount === 1 ? '' : 's'}${g.module ? ` · ${_escape(g.module)}` : ''}</div>
        </div>
      </div>
    `;
  }

  // ============ RENDER ============

  function renderPage() {
    _injectStyles();

    const container = document.getElementById('main-content');
    const stats = computeStats();
    const user = DB.currentUser();
    const firstName = (user && user.name) ? user.name.split(' ')[0] : 'there';

    container.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div>
            <h3>Dashboard</h3>
            <p style="color:var(--muted);font-size:13px;margin-top:2px;">Welcome back, ${_escape(firstName)} 👋</p>
          </div>
        </div>

        <div class="stat-grid">
          ${_renderStatCard('🎯', stats.sessionCount, 'Sessions attended', 'Your total completed sessions')}
          ${_renderStatCard('👥', stats.groupCount, 'Groups joined', 'Study groups you belong to')}
          ${_renderStatCard('🔥', stats.streak, 'Day streak', 'Consecutive active study days')}
          ${_renderStatCard('📅', stats.upcomingCount, 'Upcoming', 'Scheduled future sessions')}
        </div>

        <div class="eyebrow">Progress</div>
        <div class="card" style="margin-bottom:20px;">
          <div class="section-title">Weekly activity</div>
          <p style="font-size:12px;color:var(--muted);margin-bottom:10px;">Last 6 weeks</p>
          <div class="chart-wrapper">
            <canvas id="activity-chart"></canvas>
          </div>
        </div>

        <div class="eyebrow">Schedule</div>
        <div class="card" style="margin-bottom:20px;">
          <div class="section-title-row">
            <div class="section-title">Upcoming sessions</div>
            <button class="link-btn" id="dash-view-sessions">View all</button>
          </div>
          ${stats.upcoming.length === 0
        ? `<div class="empty"><div class="icon">📅</div><p>No upcoming sessions</p><p style="font-size:12px;color:var(--muted);">Join a group or create a session to see it here.</p></div>`
        : stats.upcoming.map(_renderUpcomingItem).join('')}
        </div>

        <div class="eyebrow">Community</div>
        <div class="card">
          <div class="section-title-row">
            <div class="section-title">Your groups</div>
            <button class="link-btn" id="dash-view-groups">View all</button>
          </div>
          ${stats.myGroups.length === 0
        ? `<div class="empty"><div class="icon">👥</div><p>You have not joined any groups</p><p style="font-size:12px;color:var(--muted);">Your joined groups will appear here.</p></div>`
        : `<div class="group-tiles">${stats.myGroups.map(_renderGroupTile).join('')}</div>`}
        </div>
      </div>
    `;

    _wireEvents();
    _initChart(stats.weeklyActivity);
  }

  function _wireEvents() {
    const viewSessions = document.getElementById('dash-view-sessions');
    if (viewSessions) viewSessions.onclick = () => App.navigate('sessions');

    const viewGroups = document.getElementById('dash-view-groups');
    if (viewGroups) viewGroups.onclick = () => App.navigate('groups');
  }

  function _initChart(weeklyActivity) {
    const canvas = document.getElementById('activity-chart');
    if (!canvas || typeof Chart === 'undefined') return;

    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }

    chartInstance = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: weeklyActivity.map(w => w.week),
        datasets: [{
          label: 'Sessions attended',
          data: weeklyActivity.map(w => w.count),
          backgroundColor: '#6366f1',
          borderRadius: 6,
          maxBarThickness: 40,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, ticks: { precision: 0 } },
        },
      },
    });
  }

  // ============ SCOPED STYLES ============
  // No dedicated stat-card / chart styles exist in styles.css yet, so these
  // are injected once here. Uses the same CSS vars (--border, --muted, --text)
  // as the rest of the app so it stays on-theme. Safe to delete this block
  // once equivalent rules are added to styles.css.
  function _injectStyles() {
    if (document.getElementById('dashboard-inline-styles')) return;
    const style = document.createElement('style');
    style.id = 'dashboard-inline-styles';
    style.textContent = `
      .stat-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 16px;
        margin-bottom: 24px;
      }
      .stat-card {
        background: #fff;
        border: 1px solid var(--border, #e5e7eb);
        border-radius: 10px;
        padding: 16px;
      }
      .stat-icon { font-size: 18px; margin-bottom: 8px; }
      .stat-value { font-size: 26px; font-weight: 700; line-height: 1.1; }
      .stat-label { font-size: 13px; font-weight: 600; margin-top: 4px; }
      .stat-sub { font-size: 11px; color: var(--muted, #6b7280); margin-top: 2px; }
      .eyebrow {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.06em;
        color: var(--muted, #6b7280);
        text-transform: uppercase;
        margin: 4px 0 8px;
      }
      .section-title-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 4px;
      }
      .chart-wrapper { position: relative; height: 220px; }
      .group-tiles {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 12px;
      }
      .group-tile {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px;
        border: 1px solid var(--border, #e5e7eb);
        border-radius: 8px;
      }
      .group-tile-name { font-size: 13px; font-weight: 600; }
      .group-tile-meta { font-size: 11px; color: var(--muted, #6b7280); }
      @media (max-width: 900px) {
        .stat-grid { grid-template-columns: repeat(2, 1fr); }
      }
    `;
    document.head.appendChild(style);
  }

  // ============ PUBLIC API ============
  return {
    renderPage,
  };
})();