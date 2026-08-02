/* ============================================================
   APP.JS — MAIN APPLICATION SHELL
   ============================================================
   Handles: routing between pages, sidebar rendering, boot logic.

   Phase 2: async because DB.currentUser() is now async
   (it fetches from Supabase).

   Public API (used by feature files):
     - App.render()          → re-render the whole app (async)
     - App.navigate(page)    → switch to a page ('dashboard', 'groups', ...)
     - App.currentPage()     → get current page name
   ============================================================ */

const App = (function () {

  // ============ ROUTING ============

  const PAGES = {
    dashboard:  { label: 'Dashboard',  icon: '📊', render: () => Dashboard.renderPage() },
    groups:     { label: 'Groups',     icon: '👥', render: () => Groups.renderPage() },
    sessions:   { label: 'Sessions',   icon: '📅', render: () => Sessions.renderPage() },
    attendance: { label: 'Attendance', icon: '✅', render: () => Attendance.renderPage() },
    profile:    { label: 'Profile',    icon: '👤', render: () => Auth.renderProfile() },
  };

  // Remember which page the user was on across refreshes, instead of
  // always dropping them back on the dashboard.
  const STORAGE_KEY = 'studysync_currentPage';
  const savedPage = localStorage.getItem(STORAGE_KEY);
  let currentPage = PAGES[savedPage] ? savedPage : 'dashboard';

  function navigate(page) {
    if (!PAGES[page]) return;
    currentPage = page;
    localStorage.setItem(STORAGE_KEY, page);
    render();
  }

  // ============ SIDEBAR ============

  function _escape(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  async function renderSidebar() {
    const sidebar = document.getElementById('sidebar');
    const user = await DB.currentUser();
    if (!user) return;

    sidebar.innerHTML = `
      <div class="sidebar-logo">
        <h1>Study<span>Sync</span></h1>
        <p>Study Group Tracker</p>
      </div>
      <nav>
        ${Object.entries(PAGES).map(([key, page]) => `
          <button class="nav-item ${currentPage === key ? 'active' : ''}" data-page="${key}">
            <span class="icon">${page.icon}</span> ${page.label}
          </button>
        `).join('')}
      </nav>
      <div class="sidebar-footer">
        <strong>${_escape(user.name)}</strong>
        <p>${_escape(user.email)}</p>
        <button class="btn btn-sm btn-secondary" style="margin-top:10px;width:100%;" id="logout-btn">Sign out</button>
      </div>
    `;

    // Wire up nav clicks
    sidebar.querySelectorAll('.nav-item').forEach(btn => {
      btn.onclick = () => navigate(btn.dataset.page);
    });
    document.getElementById('logout-btn').onclick = () => Auth.logout();
  }

  // ============ MAIN RENDER ============

  async function render() {
    const authScreen = document.getElementById('auth-screen');
    const appScreen  = document.getElementById('app-screen');

    const user = await DB.currentUser();
    if (!user) {
      // Not logged in → show auth screen
      appScreen.classList.add('hidden');
      authScreen.classList.remove('hidden');
      Auth.renderAuthScreen();
    } else {
      // Logged in → show app
      authScreen.classList.add('hidden');
      appScreen.classList.remove('hidden');
      await renderSidebar();
      PAGES[currentPage].render();
    }
  }

  // ============ BOOT ============

  document.addEventListener('DOMContentLoaded', render);

  // ============ PUBLIC API ============
  return {
    render,
    navigate,
    currentPage: () => currentPage,
  };
})();
