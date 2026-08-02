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
  let authMode = 'login';   // 'login' | 'register' | 'reset'
  let resetDone = false;
  let profileEditing = false;
  let profileSaved = false;
  let profileError = '';
  let passwordEditing = false;
  let passwordSaved = false;
  let passwordError = '';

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

  async function registerUser(name, email, password) {
    const existing = await DB.users.where(u => u.email === email);
    if (existing.length > 0) throw new Error('Email already registered');

    // Block duplicate names (case-insensitive)
    const nameTaken = await DB.users.where(u => u.name.toLowerCase() === name.trim().toLowerCase());
    if (nameTaken.length > 0) throw new Error('That name is already taken. Please choose another.');

    const user = await DB.users.create({
      name,
      email,
      passwordHash: _hash(password),
      bio: '',
    });
    DB.currentUserId.set(user.id);
    return user;
  }

  async function loginUser(email, password) {
    const users = await DB.users.where(u => u.email === email && u.passwordHash === _hash(password));
    const user = users[0];
    if (!user) throw new Error('Invalid email or password');
    DB.currentUserId.set(user.id);
    return user;
  }

  function logout() {
    DB.currentUserId.clear();
    App.render();  // App is defined in app.js
  }

  // No email/backend available to verify identity, so this resets a
  // password by email match alone — weaker than a real "email me a link"
  // flow, but consistent with this app's lightweight auth model.
  async function resetPassword(email, newPassword) {
    const users = await DB.users.where(u => u.email === email.trim());
    const user = users[0];
    if (!user) throw new Error('No account found with that email');
    await DB.users.update(user.id, { passwordHash: _hash(newPassword) });
    return user;
  }

  // ============ RENDER: AUTH SCREEN ============

  function renderAuthScreen() {
    const container = document.getElementById('auth-screen');
    const titles = { login: 'Welcome back', register: 'Create account', reset: 'Reset password' };
    const subs = {
      login: 'Sign in to your account',
      register: 'Join StudySync today',
      reset: 'Enter your account email and a new password',
    };

    container.innerHTML = `
      <div class="auth-page">
        <div class="auth-box">
          <div class="auth-logo"><h1>Study<span>Sync</span></h1></div>
          <h2>${titles[authMode]}</h2>
          <p class="sub">${subs[authMode]}</p>
          <div id="auth-error"></div>

          ${authMode === 'reset' ? `
            <p style="font-size:12px;color:var(--muted);margin:-8px 0 16px;">
              ⓘ There's no email step yet — this resets the password immediately once we match the email to an account.
            </p>
          ` : ''}
          ${resetDone ? '<div class="success-msg" style="margin-bottom:16px;">✓ Password reset. Sign in with your new password.</div>' : ''}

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
            ${authMode === 'reset' ? `
              <div class="form-group">
                <label>New password</label>
                <input id="auth-new-password" type="password" placeholder="••••••••" required minlength="4" />
              </div>
              <div class="form-group">
                <label>Confirm new password</label>
                <input id="auth-confirm-password" type="password" placeholder="••••••••" required minlength="4" />
              </div>
            ` : `
              <div class="form-group">
                <label>Password</label>
                <input id="auth-password" type="password" placeholder="••••••••" required minlength="4" />
              </div>
            `}
            ${authMode === 'login' ? `
              <p style="text-align:right;margin:-6px 0 14px;">
                <button type="button" class="link-btn" id="forgot-password" style="font-size:12px;">Forgot password?</button>
              </p>
            ` : ''}
            <button type="submit" class="btn btn-primary" style="width:100%;justify-content:center;padding:11px;">
              ${authMode === 'login' ? 'Sign in' : authMode === 'register' ? 'Create account' : 'Reset password'}
            </button>
          </form>

          <p style="text-align:center;margin-top:18px;font-size:13px;color:var(--muted);">
            ${authMode === 'reset'
              ? `<button class="link-btn" id="back-to-login">Back to sign in</button>`
              : `${authMode === 'login' ? "Don't have an account? " : 'Already have an account? '}
                 <button class="link-btn" id="toggle-auth">${authMode === 'login' ? 'Sign up' : 'Sign in'}</button>`
            }
          </p>
        </div>
      </div>
    `;

    // Wire up events
    if (authMode === 'reset') {
      document.getElementById('back-to-login').onclick = () => {
        authMode = 'login'; resetDone = false; renderAuthScreen();
      };
    } else {
      document.getElementById('toggle-auth').onclick = () => {
        authMode = authMode === 'login' ? 'register' : 'login';
        resetDone = false;
        renderAuthScreen();
      };
      const forgotBtn = document.getElementById('forgot-password');
      if (forgotBtn) {
        forgotBtn.onclick = () => { authMode = 'reset'; resetDone = false; renderAuthScreen(); };
      }
    }

    document.getElementById('auth-form').onsubmit = async e => {
      e.preventDefault();
      const err = document.getElementById('auth-error');
      err.innerHTML = '';
      resetDone = false;
      try {
        const email = document.getElementById('auth-email').value.trim();
        if (authMode === 'login') {
          const password = document.getElementById('auth-password').value;
          await loginUser(email, password);
          App.render();  // switch to app screen
        } else if (authMode === 'register') {
          const password = document.getElementById('auth-password').value;
          const name = document.getElementById('auth-name').value.trim();
          await registerUser(name, email, password);
          App.render();  // switch to app screen
        } else {
          const newPassword = document.getElementById('auth-new-password').value;
          const confirmPassword = document.getElementById('auth-confirm-password').value;
          if (newPassword !== confirmPassword) throw new Error('Passwords do not match');
          await resetPassword(email, newPassword);
          authMode = 'login';
          resetDone = true;
          renderAuthScreen();
        }
      } catch (e) {
        err.innerHTML = `<div class="error-msg">${_escape(e.message)}</div>`;
      }
    };
  }

  // ============ RENDER: PROFILE PAGE ============

  async function renderProfile() {
    const container = document.getElementById('main-content');
    const u = await DB.currentUser();
    const joined = new Date(u.createdAt).toLocaleDateString('en-SG', {
      day: 'numeric', month: 'long', year: 'numeric'
    });

    // Level + badges (Member 5's Dashboard exposes these)
    const level = await Dashboard.computeLevel(u.id);
    const badges = await Dashboard.computeBadges(u.id);
    const earnedBadges = badges.filter(b => b.earned);

    container.innerHTML = `
      <div class="page">
        <div class="page-header"><h3>Profile</h3></div>

        <div class="card" style="max-width:600px;">
          <div style="display:flex;align-items:center;gap:16px;margin-bottom:22px;">
            <div class="profile-avatar">${_initials(u.name)}</div>
            <div style="flex:1;">
              <h2 style="font-size:20px;">
                ${_escape(u.name)}
                <span style="background:${level.color};color:#fff;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;margin-left:8px;vertical-align:middle;">
                  LVL ${level.level} · ${_escape(level.name)}
                </span>
              </h2>
              <p style="font-size:13px;color:var(--muted);">${_escape(u.email)}</p>
              <p style="font-size:12px;color:var(--muted);margin-top:2px;">Joined ${joined}</p>
            </div>
          </div>

          ${profileSaved ? '<div class="success-msg">✓ Profile updated</div>' : ''}
          ${profileError ? `<div class="error-msg">${_escape(profileError)}</div>` : ''}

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

            <div style="margin-top:22px;padding-top:18px;border-top:1px solid var(--border);">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                <div>
                  <div class="section-title" style="margin-bottom:2px;">Your progress</div>
                  <p style="font-size:12px;color:var(--muted);">
                    ${level.next
                      ? `${level.toNext} more session${level.toNext !== 1 ? 's' : ''} to reach <strong>${_escape(level.next.name)}</strong>`
                      : 'You\'ve reached the highest level! 🎉'}
                  </p>
                </div>
                <div style="text-align:right;font-size:12px;color:var(--muted);">
                  ${level.attendedCount} sessions attended
                </div>
              </div>
              <div style="height:10px;background:var(--bg);border-radius:10px;overflow:hidden;">
                <div style="height:100%;width:${level.progress}%;background:linear-gradient(90deg, ${level.color}, var(--teal));border-radius:10px;transition:width 0.4s;"></div>
              </div>
            </div>

            <div style="margin-top:22px;padding-top:18px;border-top:1px solid var(--border);">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
                <div class="section-title" style="margin-bottom:0;">🏆 Achievements</div>
                <span style="font-size:12px;color:var(--muted);">${earnedBadges.length} of ${badges.length} unlocked</span>
              </div>

              ${earnedBadges.length > 0 ? `
                <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;">
                  ${earnedBadges.map(b => `
                    <div style="display:inline-flex;align-items:center;gap:6px;padding:6px 12px;background:var(--teal-lt);border:1px solid var(--teal);border-radius:20px;">
                      <span style="font-size:16px;">${b.icon}</span>
                      <span style="font-size:12px;font-weight:600;color:var(--teal);">${_escape(b.name)}</span>
                    </div>
                  `).join('')}
                </div>
              ` : ''}

              <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(180px, 1fr));gap:12px;">
                ${badges.map(b => `
                  <div style="padding:14px;background:${b.earned ? 'var(--teal-lt)' : 'var(--bg)'};border:1px solid ${b.earned ? 'var(--teal)' : 'var(--border)'};border-radius:8px;position:relative;opacity:${b.earned ? '1' : '0.6'};">
                    <div style="font-size:28px;margin-bottom:6px;${b.earned ? '' : 'filter:grayscale(1);'}">${b.icon}</div>
                    <div style="font-size:13px;font-weight:600;margin-bottom:2px;">${_escape(b.name)}</div>
                    <div style="font-size:11px;color:var(--muted);margin-bottom:8px;">${_escape(b.desc)}</div>
                    <div style="height:5px;background:${b.earned ? 'var(--teal)' : 'var(--border)'};border-radius:3px;overflow:hidden;">
                      <div style="height:100%;width:${(b.progress / b.target) * 100}%;background:var(--teal);border-radius:3px;"></div>
                    </div>
                    <div style="font-size:10px;color:var(--muted);margin-top:4px;text-align:right;">${b.progress} / ${b.target}</div>
                    ${b.earned ? '<div style="position:absolute;top:8px;right:8px;background:var(--teal);color:#fff;font-size:9px;font-weight:700;padding:2px 6px;border-radius:20px;">✓ EARNED</div>' : ''}
                  </div>
                `).join('')}
              </div>
            </div>

            <button class="btn btn-primary" style="margin-top:22px;" id="p-edit">Edit profile</button>

            <div style="margin-top:22px;padding-top:18px;border-top:1px solid var(--border);">
              <div class="section-title">Password</div>
              ${passwordSaved ? '<div class="success-msg">✓ Password changed</div>' : ''}
              ${passwordError ? `<div class="error-msg">${_escape(passwordError)}</div>` : ''}
              ${passwordEditing ? `
                <form id="password-form">
                  <div class="form-group">
                    <label>Current password</label>
                    <input id="pw-current" type="password" required />
                  </div>
                  <div class="form-group">
                    <label>New password</label>
                    <input id="pw-new" type="password" required minlength="4" />
                  </div>
                  <div class="form-group">
                    <label>Confirm new password</label>
                    <input id="pw-confirm" type="password" required minlength="4" />
                  </div>
                  <div style="display:flex;gap:10px;">
                    <button type="submit" class="btn btn-primary">Update password</button>
                    <button type="button" class="btn btn-secondary" id="pw-cancel">Cancel</button>
                  </div>
                </form>
              ` : `
                <button class="btn btn-secondary" id="pw-edit">Change password</button>
              `}
            </div>
          `}
        </div>
      </div>
    `;

    // Wire up events
    if (profileEditing) {
      document.getElementById('p-cancel').onclick = () => { profileEditing = false; profileError = ''; renderProfile(); };
      document.getElementById('profile-form').onsubmit = async e => {
        e.preventDefault();

        const newName = document.getElementById('p-name').value.trim();
        const newBio = document.getElementById('p-bio').value.trim();

        // Block duplicate name (case-insensitive), excluding this user's own record
        const nameTaken = await DB.users.where(other =>
          other.id !== u.id && other.name.toLowerCase() === newName.toLowerCase()
        );
        if (nameTaken.length > 0) {
          profileError = 'That name is already taken. Please choose another.';
          renderProfile();
          return;
        }

        await DB.users.update(u.id, { name: newName, bio: newBio });
        profileEditing = false;
        profileSaved = true;
        profileError = '';
        renderProfile();
        // App.render() re-renders sidebar to show new name
        setTimeout(() => App.render(), 100);
        setTimeout(() => { profileSaved = false; if (App.currentPage() === 'profile') renderProfile(); }, 2500);
      };
    } else {
      document.getElementById('p-edit').onclick = () => { profileEditing = true; renderProfile(); };

      if (passwordEditing) {
        document.getElementById('pw-cancel').onclick = () => {
          passwordEditing = false; passwordError = ''; renderProfile();
        };
        document.getElementById('password-form').onsubmit = async e => {
          e.preventDefault();
          const current = document.getElementById('pw-current').value;
          const next = document.getElementById('pw-new').value;
          const confirm = document.getElementById('pw-confirm').value;

          if (_hash(current) !== u.passwordHash) {
            passwordError = 'Current password is incorrect';
            renderProfile();
            return;
          }
          if (next !== confirm) {
            passwordError = 'New passwords do not match';
            renderProfile();
            return;
          }
          if (next === current) {
            passwordError = 'New password must be different from the current password';
            renderProfile();
            return;
          }

          await DB.users.update(u.id, { passwordHash: _hash(next) });
          passwordEditing = false;
          passwordError = '';
          passwordSaved = true;
          renderProfile();
          setTimeout(() => { passwordSaved = false; if (App.currentPage() === 'profile') renderProfile(); }, 2500);
        };
      } else {
        document.getElementById('pw-edit').onclick = () => {
          passwordEditing = true; passwordError = ''; renderProfile();
        };
      }
    }
  }

  // ============ PUBLIC API ============
  return {
    renderAuthScreen,
    renderProfile,
    logout,
  };
})();
