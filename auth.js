/* ============================================================
   AUTH.JS — Member 1 (Auth & Profiles)
   Registration/login/logout/password, the auth screen UI,
   and the Profile page (edit profile, change password).
   ============================================================ */

// Simple password "hash" — for demo only. Real apps use bcrypt server-side.
const hashPwd = pwd => btoa(pwd + 'studysync_salt');
const isValidEmail = email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// ---------- ROUTER ----------
function navigate(page) { state.page = page; render(); }

// ---------- AUTH (Member 1) ----------
function registerUser(name, email, password) {
  if (!name || !name.trim()) throw new Error('Please enter your full name');
  if (!isValidEmail(email)) throw new Error('Please enter a valid email address');
  if (!password || password.length < 6) throw new Error('Password must be at least 6 characters');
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
function changePassword(currentPassword, newPassword, confirmPassword) {
  const u = currentUser();
  if (u.password !== hashPwd(currentPassword)) throw new Error('Current password is incorrect');
  if (!newPassword || newPassword.length < 6) throw new Error('New password must be at least 6 characters');
  if (newPassword !== confirmPassword) throw new Error('New password and confirmation do not match');
  u.password = hashPwd(newPassword);
  persist();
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
            <input id="auth-password" type="password" placeholder="••••••••" required minlength="6" />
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


// ---------- PROFILE PAGE ----------
let profileEditing = false;
let profileSaved = false;
let pwdModalOpen = false;
function renderProfile() {
  const u = currentUser();
  const joined = new Date(u.createdAt).toLocaleDateString('en-SG', { day: 'numeric', month: 'long', year: 'numeric' });
  const daysMember = Math.max(0, Math.floor((Date.now() - new Date(u.createdAt)) / 86400000));
  const stats = dashboardStats();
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
          <div style="display:flex;gap:10px;margin-top:18px;">
            <button class="btn btn-primary" id="p-edit">Edit profile</button>
            <button class="btn btn-secondary" id="p-change-pwd">Change password</button>
          </div>
        `}
      </div>

      <div class="stat-row" style="max-width:600px;margin-top:18px;">
        <div class="stat-card"><div class="num">${stats.groupCount}</div><div class="lbl">Groups</div></div>
        <div class="stat-card"><div class="num">${stats.sessionCount}</div><div class="lbl">Sessions</div></div>
        <div class="stat-card"><div class="num">${daysMember}d</div><div class="lbl">Member</div></div>
      </div>
    </div>

    ${pwdModalOpen ? `
      <div class="modal-backdrop" id="pwd-backdrop">
        <div class="modal">
          <h3>Change Password</h3>
          <div id="pwd-error"></div>
          <form id="pwd-form">
            <div class="form-group"><label>Current password</label><input id="pwd-current" type="password" required /></div>
            <div class="form-group"><label>New password</label><input id="pwd-new" type="password" required minlength="6" /></div>
            <div class="form-group"><label>Confirm new password</label><input id="pwd-confirm" type="password" required minlength="6" /></div>
            <div style="display:flex;gap:10px;">
              <button type="submit" class="btn btn-primary">Save password</button>
              <button type="button" class="btn btn-secondary" id="pwd-cancel">Cancel</button>
            </div>
          </form>
        </div>
      </div>
    ` : ''}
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
    const pwdBtn = document.getElementById('p-change-pwd');
    if (pwdBtn) pwdBtn.onclick = () => { pwdModalOpen = true; render(); };
  }

  if (pwdModalOpen) {
    document.getElementById('pwd-cancel').onclick = () => { pwdModalOpen = false; render(); };
    document.getElementById('pwd-form').onsubmit = e => {
      e.preventDefault();
      const err = document.getElementById('pwd-error');
      err.innerHTML = '';
      try {
        changePassword(
          document.getElementById('pwd-current').value,
          document.getElementById('pwd-new').value,
          document.getElementById('pwd-confirm').value
        );
        pwdModalOpen = false;
        render();
      } catch (e) {
        err.innerHTML = `<div class="error-msg">${escapeHtml(e.message)}</div>`;
      }
    };
  }
}

