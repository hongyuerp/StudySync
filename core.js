/* ============================================================
   CORE.JS — Shared app infrastructure (not owned by one member)
   Storage layer, global state, router, and the render engine
   that every member's page-render functions plug into.
   ============================================================ */

// ---------- STORAGE LAYER ----------
const DB = {
  load(key, fallback) { try { return JSON.parse(localStorage.getItem('studysync_' + key)) ?? fallback; } catch { return fallback; } },
  save(key, val) { localStorage.setItem('studysync_' + key, JSON.stringify(val)); },
};

// ---------- STATE ----------
let state = {
  users: DB.load('users', []),
  groups: DB.load('groups', []),
  sessions: DB.load('sessions', []),
  memberships: DB.load('memberships', []),
  attendance: DB.load('attendance', []),
  currentUserId: DB.load('currentUserId', null),
  page: 'dashboard',
};

function persist() {
  DB.save('users', state.users);
  DB.save('groups', state.groups);
  DB.save('sessions', state.sessions);
  DB.save('memberships', state.memberships);
  DB.save('attendance', state.attendance);
  DB.save('currentUserId', state.currentUserId);
}

const uid = () => Date.now() + Math.floor(Math.random() * 1000);
const currentUser = () => state.users.find(u => u.id === state.currentUserId);
const escapeHtml = s => (s || '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const initials = name => (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

// ---------- ROUTER ----------
function navigate(page) { state.page = page; render(); }

/* ============================================================
   RENDER LAYER
   ============================================================ */

function render() {
  const app = document.getElementById('app');
  if (!currentUser()) {
    app.innerHTML = renderAuth();
    attachAuthHandlers();
  } else {
    app.innerHTML = renderLayout();
    attachAppHandlers();
    if (state.page === 'dashboard') renderChart();
  }
}

// ---------- LAYOUT ----------
function renderLayout() {
  const u = currentUser();
  return `
    <div class="layout">
      <div class="sidebar">
        <div class="sidebar-logo">
          <h1>Study<span>Sync</span></h1>
          <p>Study Group Tracker</p>
        </div>
        <nav>
          ${[
            { id: 'dashboard',  icon: '📊', label: 'Dashboard' },
            { id: 'groups',     icon: '👥', label: 'Groups' },
            { id: 'sessions',   icon: '📅', label: 'Sessions' },
            { id: 'attendance', icon: '✅', label: 'Attendance' },
            { id: 'profile',    icon: '👤', label: 'Profile' },
          ].map(item => `
            <button class="nav-item ${state.page === item.id ? 'active' : ''}" data-page="${item.id}">
              <span class="icon">${item.icon}</span> ${item.label}
            </button>
          `).join('')}
        </nav>
        <div class="sidebar-footer">
          <strong>${escapeHtml(u.name)}</strong>
          <p>${escapeHtml(u.email)}</p>
          <button class="btn btn-sm btn-secondary" style="margin-top:10px;width:100%;" id="logout">Sign out</button>
        </div>
      </div>
      <div class="main">${renderPage()}</div>
    </div>
  `;
}

function attachAppHandlers() {
  document.querySelectorAll('.nav-item').forEach(b => b.onclick = () => navigate(b.dataset.page));
  document.getElementById('logout').onclick = logout;
  attachPageHandlers();
}

function renderPage() {
  switch (state.page) {
    case 'dashboard':  return renderDashboard();
    case 'groups':     return renderGroups();
    case 'sessions':   return renderSessions();
    case 'attendance': return renderAttendance();
    case 'profile':    return renderProfile();
  }
}

function attachPageHandlers() {
  switch (state.page) {
    case 'dashboard':  return attachDashboardHandlers();
    case 'groups':     return attachGroupsHandlers();
    case 'sessions':   return attachSessionsHandlers();
    case 'attendance': return attachAttendanceHandlers();
    case 'profile':    return attachProfileHandlers();
  }
}
