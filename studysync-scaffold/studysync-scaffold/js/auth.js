/* ============================================================
   AUTH.JS — MEMBER 1'S FEATURE
   ============================================================
   Screens: Login/Register (Screen 1) + Profile (Screen 6)
   Owner: Member 1

   This file is the REFERENCE implementation.
   Other feature files (groups.js, sessions.js, etc.) should follow
   the same structure and patterns.

   Public API (called from app.js):
     - Auth.renderAuthScreen()  → shows login/register
     - Auth.renderProfile()     → shows profile page
     - Auth.logout()            → signs the user out

   Internal helpers are prefixed with underscore.
   ============================================================ */

const Auth = (function () {

  // ============ INTERNAL STATE ============
  let authMode = 'login';   // 'login' or 'register'
  let profileEditing = false;
  let profileSaved = false;

  // ============ HELPERS ============

  // Simple password hash — Phase 1a only. Real bcrypt when we add Supabase.
  function _hash(password) {
    return btoa(password + 'studysync_salt');
  }

  function _escape(str) {
    return String(str || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function _initials(name) {
    return (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  // ============ AUTH ACTIONS ============

  function registerUser(name, email, password) {
    const existing = DB.users.where(u => u.email === email);
    if (existing.length > 0) throw new Error('Email already registered');

    const user = DB.users.create({
      name,
      email,
      passwordHash: _hash(password),
      bio: '',
    });
    DB.currentUserId.set(user.id);
    return user;
  }

  function loginUser(email, password) {
    const user = DB.users.where(u => u.email === email && u.passwordHash === _hash(password))[0];
    if (!user) throw new Error('Invalid email or password');
    DB.currentUserId.set(user.id);
    return user;
  }

  function logout() {
    DB.currentUserId.clear();
    App.render();  // App is defined in app.js
  }

  // ============ RENDER: AUTH SCREEN ============

  function renderAuthScreen() {
    const container = document.getElementById('auth-screen');
    container.innerHTML = `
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
              </div>
            ` : ''}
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

    // Wire up events
    document.getElementById('toggle-auth').onclick = () => {
      authMode = authMode === 'login' ? 'register' : 'login';
      renderAuthScreen();
    };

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
        App.render();  // switch to app screen
      } catch (e) {
        err.innerHTML = `<div class="error-msg">${_escape(e.message)}</div>`;
      }
    };
  }

  // ============ RENDER: PROFILE PAGE ============

  function renderProfile() {
    const container = document.getElementById('main-content');
    const u = DB.currentUser();
    const joined = new Date(u.createdAt).toLocaleDateString('en-SG', {
      day: 'numeric', month: 'long', year: 'numeric'
    });

    container.innerHTML = `
      <div class="page">
        <div class="page-header"><h3>Profile</h3></div>

        <div class="card" style="max-width:600px;">
          <div style="display:flex;align-items:center;gap:16px;margin-bottom:22px;">
            <div class="profile-avatar">${_initials(u.name)}</div>
            <div>
              <h2 style="font-size:20px;">${_escape(u.name)}</h2>
              <p style="font-size:13px;color:var(--muted);">${_escape(u.email)}</p>
              <p style="font-size:12px;color:var(--muted);margin-top:2px;">Joined ${joined}</p>
            </div>
          </div>

          ${profileSaved ? '<div class="success-msg">✓ Profile updated</div>' : ''}

          ${profileEditing ? `
            <form id="profile-form">
              <div class="form-group">
                <label>Name</label>
                <input id="p-name" value="${_escape(u.name)}" required />
              </div>
              <div class="form-group">
                <label>Bio</label>
                <textarea id="p-bio" placeholder="Tell us about yourself…">${_escape(u.bio || '')}</textarea>
              </div>
              <div style="display:flex;gap:10px;">
                <button type="submit" class="btn btn-primary">Save changes</button>
                <button type="button" class="btn btn-secondary" id="p-cancel">Cancel</button>
              </div>
            </form>
          ` : `
            <div style="padding-top:16px;border-top:1px solid var(--border);">
              <div class="section-title">About</div>
              <p style="font-size:14px;color:${u.bio ? 'var(--text)' : 'var(--muted)'};font-style:${u.bio ? 'normal' : 'italic'};">
                ${u.bio ? _escape(u.bio) : 'No bio yet — add one to introduce yourself to study partners.'}
              </p>
            </div>
            <button class="btn btn-primary" style="margin-top:18px;" id="p-edit">Edit profile</button>
          `}
        </div>
      </div>
    `;

    // Wire up events
    if (profileEditing) {
      document.getElementById('p-cancel').onclick = () => { profileEditing = false; renderProfile(); };
      document.getElementById('profile-form').onsubmit = e => {
        e.preventDefault();
        DB.users.update(u.id, {
          name: document.getElementById('p-name').value.trim(),
          bio: document.getElementById('p-bio').value.trim(),
        });
        profileEditing = false;
        profileSaved = true;
        renderProfile();
        // App.render() re-renders sidebar to show new name
        setTimeout(() => App.render(), 100);
        setTimeout(() => { profileSaved = false; if (App.currentPage() === 'profile') renderProfile(); }, 2500);
      };
    } else {
      document.getElementById('p-edit').onclick = () => { profileEditing = true; renderProfile(); };
    }
  }

  // ============ PUBLIC API ============
  return {
    renderAuthScreen,
    renderProfile,
    logout,
  };
})();
