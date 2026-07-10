    /* ============================================================
       STUDYSYNC — single-file demo
       All data persisted to localStorage. No backend required.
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
    const escapeHtml = s => (s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const initials = name => (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

    // Simple password "hash" — for demo only. Real apps use bcrypt server-side.
    const hashPwd = pwd => btoa(pwd + 'studysync_salt');

    // ---------- ROUTER ----------
    function navigate(page) { state.page = page; render(); }

    // ---------- AUTH (Member 1) ----------
    function registerUser(name, email, password) {
      if (state.users.find(u => u.email === email)) throw new Error('Email already registered');
      const user = { id: uid(), name, email, password: hashPwd(password), bio: '', createdAt: new Date().toISOString() };
      state.users.push(user);
      state.currentUserId = user.id;
      persist();
    }
    function loginUser(email, password) {
      const user = state.users.find(u => u.email === email && u.password === hashPwd(password));
      if (!user) throw new Error('Invalid email or password');
      state.currentUserId = user.id;
      persist();
    }
    function logout() { state.currentUserId = null; persist(); render(); }

    // ---------- GROUPS (Member 2) ----------
    function createGroup(name, module, description) {
      const g = { id: uid(), name, module, description, ownerId: state.currentUserId, createdAt: new Date().toISOString() };
      state.groups.push(g);
      state.memberships.push({
        id: uid(),
        groupId: g.id,
        userId: state.currentUserId,
        role: "leader",
        joinedAt: new Date().toISOString()
      });
      persist();
    }
    function joinGroup(groupId) {
      if (state.memberships.find(m => m.groupId === groupId && m.userId === state.currentUserId)) return;
      state.memberships.push({
        id: uid(),
        groupId,
        userId: state.currentUserId,
        role: "member",
        joinedAt: new Date().toISOString()
      });
    }
    function leaveGroup(groupId) {
      state.memberships = state.memberships.filter(m => !(m.groupId === groupId && m.userId === state.currentUserId));
      persist();
    }
    const isMember = groupId => state.memberships.some(m => m.groupId === groupId && m.userId === state.currentUserId);
    const memberCount = groupId => state.memberships.filter(m => m.groupId === groupId).length;
    const myGroups = () => state.memberships.filter(m => m.userId === state.currentUserId).map(m => state.groups.find(g => g.id === m.groupId)).filter(Boolean);

    function isLeader(groupId) {
      return state.memberships.some(m =>
        m.groupId === groupId &&
        m.userId === state.currentUserId &&
        m.role === "leader"
      );
    }

    function getGroupMembers(groupId) {
      return state.memberships
        .filter(m => m.groupId === groupId)
        .map(m => state.users.find(u => u.id === m.userId))
        .filter(Boolean);
    }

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

    // ---------- ATTENDANCE (Member 4) ----------
    function markAttendance(sessionId) {
      if (state.attendance.find(a => a.sessionId === sessionId && a.userId === state.currentUserId)) return;
      state.attendance.push({ id: uid(), sessionId, userId: state.currentUserId, markedAt: new Date().toISOString() });
      persist();
    }
    function unmarkAttendance(sessionId) {
      state.attendance = state.attendance.filter(a => !(a.sessionId === sessionId && a.userId === state.currentUserId));
      persist();
    }
    const hasAttended = sessionId => state.attendance.some(a => a.sessionId === sessionId && a.userId === state.currentUserId);
    const attendeesFor = sessionId => state.attendance.filter(a => a.sessionId === sessionId).map(a => state.users.find(u => u.id === a.userId)).filter(Boolean);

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
          const w = Math.ceil(((now - d) / 86400000 - i * 7 + d.getDay() + 1) / 7);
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

    // ---------- AUTH SCREEN ----------
    let authMode = 'login';
    function renderAuth() {
      return `
    <div class="auth-page">
      <div class="auth-box">
        <div class="auth-logo"><h1>Study<span>Sync</span></h1></div>
        <h2>${authMode === 'login' ? 'Welcome back' : 'Create account'}</h2>
        <p class="sub">${authMode === 'login' ? 'Sign in to your account' : 'Join StudySync today'}</p>
        <div id="auth-error"></div>
        <form id="auth-form">
          ${authMode === 'register' ? `
            <div class="form-group">
              <label>Full name</label>
              <input id="auth-name" placeholder="Alex Tan" required />
            </div>` : ''}
          <div class="form-group">
            <label>Email</label>
            <input id="auth-email" type="email" placeholder="you@rp.edu.sg" required />
          </div>
          <div class="form-group">
            <label>Password</label>
            <input id="auth-password" type="password" placeholder="••••••••" required minlength="4" />
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;justify-content:center;padding:11px;">
            ${authMode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>
        <p style="text-align:center;margin-top:18px;font-size:13px;color:var(--muted);">
          ${authMode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <button class="link-btn" id="toggle-auth">${authMode === 'login' ? 'Sign up' : 'Sign in'}</button>
        </p>
      </div>
    </div>
  `;
    }

    function attachAuthHandlers() {
      document.getElementById('toggle-auth').onclick = () => { authMode = authMode === 'login' ? 'register' : 'login'; render(); };
      document.getElementById('auth-form').onsubmit = e => {
        e.preventDefault();
        const err = document.getElementById('auth-error');
        err.innerHTML = '';
        try {
          const email = document.getElementById('auth-email').value.trim();
          const password = document.getElementById('auth-password').value;
          if (authMode === 'login') {
            loginUser(email, password);
          } else {
            const name = document.getElementById('auth-name').value.trim();
            registerUser(name, email, password);
          }
          render();
        } catch (e) {
          err.innerHTML = `<div class="error-msg">${escapeHtml(e.message)}</div>`;
        }
      };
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
          { id: 'dashboard', icon: '📊', label: 'Dashboard' },
          { id: 'groups', icon: '👥', label: 'Groups' },
          { id: 'sessions', icon: '📅', label: 'Sessions' },
          { id: 'attendance', icon: '✅', label: 'Attendance' },
          { id: 'profile', icon: '👤', label: 'Profile' },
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
        case 'dashboard': return renderDashboard();
        case 'groups': return renderGroups();
        case 'sessions': return renderSessions();
        case 'attendance': return renderAttendance();
        case 'profile': return renderProfile();
      }
    }

    function attachPageHandlers() {
      switch (state.page) {
        case 'dashboard': return attachDashboardHandlers();
        case 'groups': return attachGroupsHandlers();
        case 'sessions': return attachSessionsHandlers();
        case 'attendance': return attachAttendanceHandlers();
        case 'profile': return attachProfileHandlers();
      }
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

    function attachDashboardHandlers() { }

    // ---------- GROUPS PAGE (Member 2) ----------
    let groupsTab = 'all';
    function renderGroups() {
      const visible = groupsTab === 'mine' ? myGroups() : state.groups;
      return `
    <div class="page">
      <div class="page-header">
        <div>
          <h3>Study Groups</h3>
          <p style="color:var(--muted);font-size:13px;margin-top:2px;">${state.groups.length} groups available</p>
        </div>
        <button class="btn btn-primary" id="new-group">+ New group</button>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:18px;">
        <button class="btn btn-sm ${groupsTab === 'all' ? 'btn-primary' : 'btn-secondary'}" data-tab="all">All groups</button>
        <button class="btn btn-sm ${groupsTab === 'mine' ? 'btn-primary' : 'btn-secondary'}" data-tab="mine">My groups</button>
      </div>
      ${visible.length === 0 ? `
        <div class="empty"><div class="icon">👥</div><p>${groupsTab === 'mine' ? "You haven't joined any groups yet" : 'No groups found — create the first one!'}</p></div>
      ` : `
        <div class="card-grid">
          ${visible.map(g => {
        const owner = state.users.find(u => u.id === g.ownerId);
        const mine = isMember(g.id);
        return `
              <div class="card group-card">
                <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                  <h4>${escapeHtml(g.name)}</h4>
                  ${g.module ? `<span class="chip">${escapeHtml(g.module)}</span>` : ''}
                </div>
                ${g.description ? `<p>${escapeHtml(g.description)}</p>` : ''}
                <div class="meta">
                  <span style="flex:1;">👥 ${memberCount(g.id)} member${memberCount(g.id) !== 1 ? 's' : ''} · by ${escapeHtml(owner?.name || 'unknown')}</span>
                  ${mine
            ? `<button class="btn btn-sm btn-secondary" data-leave="${g.id}">Leave</button>`
            : `<button class="btn btn-sm btn-primary" data-join="${g.id}">Join</button>`}
                </div>
              </div>
            `;
      }).join('')}
        </div>
      `}
    </div>
  `;
    }
    function attachGroupsHandlers() {
      document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { groupsTab = b.dataset.tab; render(); });
      document.getElementById('new-group').onclick = openGroupModal;
      document.querySelectorAll('[data-join]').forEach(b => b.onclick = () => { joinGroup(parseInt(b.dataset.join)); render(); });
      document.querySelectorAll('[data-leave]').forEach(b => b.onclick = () => { if (confirm('Leave this group?')) { leaveGroup(parseInt(b.dataset.leave)); render(); } });
    }
    function openGroupModal() {
      const modal = document.createElement('div');
      modal.className = 'modal-backdrop';
      modal.innerHTML = `
    <div class="modal">
      <h3>Create a study group</h3>
      <form id="group-form">
        <div class="form-group"><label>Group name *</label><input id="g-name" placeholder="C270 DevOps Squad" required /></div>
        <div class="form-group"><label>Module code</label><input id="g-module" placeholder="C270" /></div>
        <div class="form-group"><label>Description</label><textarea id="g-desc" placeholder="What is this group for?"></textarea></div>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" id="g-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Create group</button>
        </div>
      </form>
    </div>
  `;
      document.body.appendChild(modal);
      const close = () => modal.remove();
      modal.onclick = e => { if (e.target === modal) close(); };
      modal.querySelector('#g-cancel').onclick = close;
      modal.querySelector('#group-form').onsubmit = e => {
        e.preventDefault();
        createGroup(
          modal.querySelector('#g-name').value.trim(),
          modal.querySelector('#g-module').value.trim(),
          modal.querySelector('#g-desc').value.trim()
        );
        close(); render();
      };
    }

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
          <div class="form-group"><label>Date *</label><input id="s-date" type="date" value="${new Date().toISOString().slice(0, 10)}" required /></div>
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

    // ---------- ATTENDANCE PAGE (Member 4) ----------
    function renderAttendance() {
      const today = new Date().toISOString().slice(0, 10);
      const markable = mySessions().filter(s => s.date <= today).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
      const history = state.attendance
        .filter(a => a.userId === state.currentUserId)
        .map(a => ({ ...a, session: state.sessions.find(s => s.id === a.sessionId) }))
        .filter(x => x.session)
        .sort((a, b) => b.markedAt.localeCompare(a.markedAt));
      return `
    <div class="page">
      <div class="page-header">
        <div>
          <h3>Attendance</h3>
          <p style="color:var(--muted);font-size:13px;margin-top:2px;">
            You've attended ${history.length} session${history.length !== 1 ? 's' : ''} so far
          </p>
        </div>
      </div>

      <div class="card" style="margin-bottom:18px;">
        <div class="section-title">Mark attendance</div>
        <p style="font-size:13px;color:var(--muted);margin-bottom:12px;">Mark yourself present for sessions you attended.</p>
        ${markable.length === 0
          ? '<div class="empty"><div class="icon">✅</div><p>No sessions to mark yet — sessions become markable on their date.</p></div>'
          : markable.map(s => {
            const g = state.groups.find(x => x.id === s.groupId);
            const attended = hasAttended(s.id);
            const attendees = attendeesFor(s.id);
            const leader = isLeader(s.groupId);
            const members = getGroupMembers(s.groupId);
            const d = new Date(s.date + 'T00:00');
            return `
              <div class="session-item">
                <div class="session-date-box">
                  <div class="day">${d.getDate()}</div>
                  <div class="mon">${d.toLocaleString('en', { month: 'short' })}</div>
                </div>
                <div class="session-info">
                  <h4>${escapeHtml(s.title)}${attended ? '<span class="badge badge-green">Attended</span>' : ''}</h4>
                  <p><strong>${escapeHtml(g?.name || '')}</strong> · ${s.time}</p>
                  <p>${attendees.length} attendee${attendees.length !== 1 ? 's' : ''} marked${attendees.length > 0 ? ': ' + attendees.map(a => escapeHtml(a.name)).join(', ') : ''}</p>
                </div>
                ${leader ? `
<div style="min-width:220px">

${members.map(member => {

              const present = state.attendance.some(a =>
                a.sessionId === s.id &&
                a.userId === member.id
              );

              return `
<label style="display:block;margin-bottom:8px;">
<input
type="checkbox"
data-session="${s.id}"
data-user="${member.id}"
${present ? "checked" : ""}
>
${escapeHtml(member.name)}
</label>
`;

            }).join("")}

<button
class="btn btn-sm btn-primary"
data-save="${s.id}">
Save Attendance
</button>

</div>

` : `

<div style="font-size:13px;color:var(--muted)">
Only the Group Leader can take attendance.
</div>

`}
              </div>
            `;
          }).join('')}
      </div>

      <div class="card">
        <div class="section-title">Your attendance history</div>
        ${history.length === 0
          ? '<div class="empty"><div class="icon">📋</div><p>No attendance records yet</p></div>'
          : history.map(h => {
            const g = state.groups.find(x => x.id === h.session.groupId);
            return `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border);">
                <div>
                  <div style="font-weight:500;font-size:14px;">${escapeHtml(h.session.title)}</div>
                  <div style="font-size:12px;color:var(--muted);">${escapeHtml(g?.name || '')} · ${h.session.date} ${h.session.time}</div>
                </div>
                <span class="badge badge-green">Present</span>
              </div>
            `;
          }).join('')}
      </div>
    </div>
  `;
    }
    function attachAttendanceHandlers() {

        document.querySelectorAll("[data-save]").forEach(button => {

          button.onclick = () => {

            const sessionId = Number(button.dataset.save);

            state.attendance =
              state.attendance.filter(a => a.sessionId !== sessionId);

            document.querySelectorAll(
              `input[data-session="${sessionId}"]`
            ).forEach(box => {

              if (box.checked) {

                state.attendance.push({
                  id: uid(),
                  sessionId,
                  userId: Number(box.dataset.user),
                  markedAt: new Date().toISOString()
                });

              }

            });

            persist();

            render();

          };

        });

      }

      // ---------- PROFILE PAGE ----------
      let profileEditing = false;
      let profileSaved = false;
      function renderProfile() {
        const u = currentUser();
        const joined = new Date(u.createdAt).toLocaleDateString('en-SG', { day: 'numeric', month: 'long', year: 'numeric' });
        return `
    <div class="page">
      <div class="page-header"><h3>Profile</h3></div>
      <div class="card" style="max-width:600px;">
        <div style="display:flex;align-items:center;gap:16px;margin-bottom:22px;">
          <div class="profile-avatar">${initials(u.name)}</div>
          <div>
            <h2 style="font-size:20px;">${escapeHtml(u.name)}</h2>
            <p style="font-size:13px;color:var(--muted);">${escapeHtml(u.email)}</p>
            <p style="font-size:12px;color:var(--muted);margin-top:2px;">Joined ${joined}</p>
          </div>
        </div>
        ${profileSaved ? '<div class="success-msg">✓ Profile updated</div>' : ''}
        ${profileEditing ? `
          <form id="profile-form">
            <div class="form-group"><label>Name</label><input id="p-name" value="${escapeHtml(u.name)}" required /></div>
            <div class="form-group"><label>Bio</label><textarea id="p-bio" placeholder="Tell us about yourself…">${escapeHtml(u.bio || '')}</textarea></div>
            <div style="display:flex;gap:10px;">
              <button type="submit" class="btn btn-primary">Save changes</button>
              <button type="button" class="btn btn-secondary" id="p-cancel">Cancel</button>
            </div>
          </form>
        ` : `
          <div style="padding-top:16px;border-top:1px solid var(--border);">
            <div class="section-title">About</div>
            <p style="font-size:14px;color:${u.bio ? 'var(--text)' : 'var(--muted)'};font-style:${u.bio ? 'normal' : 'italic'};">
              ${u.bio ? escapeHtml(u.bio) : 'No bio yet — add one to introduce yourself to study partners.'}
            </p>
          </div>
          <button class="btn btn-primary" style="margin-top:18px;" id="p-edit">Edit profile</button>
        `}
      </div>
    </div>
  `;
      }
      function attachProfileHandlers() {
        if (profileEditing) {
          document.getElementById('p-cancel').onclick = () => { profileEditing = false; render(); };
          document.getElementById('profile-form').onsubmit = e => {
            e.preventDefault();
            const u = currentUser();
            u.name = document.getElementById('p-name').value.trim();
            u.bio = document.getElementById('p-bio').value.trim();
            persist();
            profileEditing = false; profileSaved = true; render();
            setTimeout(() => { profileSaved = false; if (state.page === 'profile') render(); }, 2500);
          };
        } else {
          const editBtn = document.getElementById('p-edit');
          if (editBtn) editBtn.onclick = () => { profileEditing = true; render(); };
        }
      }

      // ---------- BOOT ----------
      render();
