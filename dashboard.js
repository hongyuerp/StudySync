/* ============================================================
   DASHBOARD.JS — Member 5 (Progress Dashboard)
   ============================================================ */

// ---------- DASHBOARD STATS (Member 5) ----------
function dashboardStats() {
  const uId = state.currentUserId;
  const myAtt = state.attendance.filter(a => a.userId === uId);
  const groupCount = myGroups().length;
  const sessionCount = myAtt.length;

  // Upcoming sessions
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = mySessions()
    .filter(s => s.date >= today)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .slice(0, 5);

  // Weekly activity (last 6 weeks)
  const buckets = {};
  myAtt.forEach(a => {
    const d = new Date(a.markedAt);
    const ws = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil(((d - ws) / 86400000 + ws.getDay() + 1) / 7);
    const key = `W${week}`;
    buckets[key] = (buckets[key] || 0) + 1;
  });
  const weeklyActivity = Object.entries(buckets).slice(-6).map(([week, count]) => ({ week, count }));
  if (weeklyActivity.length === 0) {
    // Show empty buckets so the chart isn't blank
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), 0, 1);
      const w = Math.ceil(((now - d) / 86400000 - i*7 + d.getDay() + 1) / 7);
      weeklyActivity.push({ week: `W${w}`, count: 0 });
    }
  }

  // Streak — consecutive days with attendance
  const days = [...new Set(myAtt.map(a => a.markedAt.slice(0, 10)))].sort().reverse();
  let streak = 0;
  if (days.length > 0) {
    const today2 = new Date().toISOString().slice(0, 10);
    let cursor = new Date(today2);
    for (const day of days) {
      const diff = Math.floor((cursor - new Date(day)) / 86400000);
      if (diff <= 1) { streak++; cursor = new Date(day); cursor.setDate(cursor.getDate() - 1); }
      else break;
    }
  }

  return { groupCount, sessionCount, streak, upcoming, weeklyActivity };
}

// ---------- DASHBOARD PAGE (Member 5) ----------
function renderDashboard() {
  const u = currentUser();
  const stats = dashboardStats();
  return `
    <div class="page">
      <div class="welcome-banner">
        <div class="profile-avatar">${initials(u.name)}</div>
        <div>
          <h2>Welcome back, ${escapeHtml(u.name.split(' ')[0])} 👋</h2>
          <p>Here's your study activity at a glance</p>
        </div>
      </div>

      <div class="stat-row">
        <div class="stat-card"><div class="num">${stats.sessionCount}</div><div class="lbl">Sessions attended</div></div>
        <div class="stat-card"><div class="num">${stats.groupCount}</div><div class="lbl">Groups joined</div></div>
        <div class="stat-card"><div class="num" style="color:var(--amber);">${stats.streak}</div><div class="lbl">Day streak 🔥</div></div>
        <div class="stat-card"><div class="num" style="color:var(--success);">${stats.upcoming.length}</div><div class="lbl">Upcoming sessions</div></div>
      </div>

      <div class="dashboard-grid">
        <div class="card">
          <div class="section-title">Weekly activity</div>
          <div style="height:200px;"><canvas id="activity-chart"></canvas></div>
        </div>

        <div class="card">
          <div class="section-title">Upcoming sessions</div>
          ${stats.upcoming.length === 0 ? `
            <div class="empty"><div class="icon">📅</div><p>No upcoming sessions</p></div>
          ` : stats.upcoming.map(s => {
            const g = state.groups.find(x => x.id === s.groupId);
            const d = new Date(s.date + 'T00:00');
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
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="card" style="grid-column: 1 / -1;">
          <div class="section-title">Your groups</div>
          ${myGroups().length === 0 ? `
            <div class="empty"><div class="icon">👥</div><p>Join groups to see them here</p></div>
          ` : `
            <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(200px, 1fr));gap:12px;">
              ${myGroups().slice(0, 4).map(g => `
                <div style="padding:14px;background:var(--bg);border-radius:8px;border:1px solid var(--border);">
                  <div style="font-weight:600;font-size:14px;margin-bottom:4px;">${escapeHtml(g.name)}</div>
                  ${g.module ? `<span class="chip" style="margin-bottom:6px;">${escapeHtml(g.module)}</span>` : ''}
                  <div style="font-size:12px;color:var(--muted);margin-top:4px;">👥 ${memberCount(g.id)} members</div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    </div>
  `;
}

let chartInstance = null;
function renderChart() {
  const stats = dashboardStats();
  const canvas = document.getElementById('activity-chart');
  if (!canvas) return;
  if (chartInstance) chartInstance.destroy();
  chartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: stats.weeklyActivity.map(w => w.week),
      datasets: [{ label: 'Sessions', data: stats.weeklyActivity.map(w => w.count), backgroundColor: '#028090', borderRadius: 4 }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { stepSize: 1, precision: 0 } } },
    },
  });
}

function attachDashboardHandlers() {}

