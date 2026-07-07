/* ============================================================
   GROUPS.JS — MEMBER 2'S FEATURE
   ============================================================
   Screen: Groups (Screen 3 in wireframes)
   Owner: Member 2

   Public API (called from app.js):
     - Groups.renderPage()
   ============================================================ */

const Groups = (function () {

  // ============ INTERNAL STATE ============
  let activeTab = 'all';       // 'all' | 'mine'
  let modalOpen = false;
  let formError = '';

  // ============ HELPERS ============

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

  function isMember(groupId) {
    const uid = _currentUserId();
    return DB.memberships.where(m => m.groupId === groupId && m.userId === uid).length > 0;
  }

  function memberCount(groupId) {
    return DB.memberships.where(m => m.groupId === groupId).length;
  }

  // ============ ACTIONS ============

  function createGroup(name, module, description) {
    const uid = _currentUserId();
    const newGroup = DB.groups.create({
      name: name.trim(),
      module: (module || '').trim(),
      description: (description || '').trim(),
      ownerId: uid,
    });
    DB.memberships.create({ groupId: newGroup.id, userId: uid });
    return newGroup;
  }

  function joinGroup(groupId) {
    const uid = _currentUserId();
    if (isMember(groupId)) return;
    DB.memberships.create({ groupId, userId: uid });
  }

  function leaveGroup(groupId) {
    const uid = _currentUserId();
    DB.memberships.removeWhere(m => m.groupId === groupId && m.userId === uid);
  }

  // ============ RENDER ============

  function renderPage() {
    const container = document.getElementById('main-content');
    const uid = _currentUserId();

    const allGroups = DB.groups.all().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const visibleGroups = activeTab === 'mine'
      ? allGroups.filter(g => isMember(g.id))
      : allGroups;

    container.innerHTML = `
      <div class="page">
        <div class="page-header">
          <h3>Groups</h3>
          <button class="btn btn-primary" id="new-group-btn">+ New Group</button>
        </div>

        <div style="display:flex;gap:8px;margin-bottom:20px;">
          <button class="btn btn-sm ${activeTab === 'all' ? 'btn-primary' : 'btn-secondary'}" data-tab="all">All Groups</button>
          <button class="btn btn-sm ${activeTab === 'mine' ? 'btn-primary' : 'btn-secondary'}" data-tab="mine">My Groups</button>
        </div>

        ${visibleGroups.length === 0 ? `
          <div class="empty">
            <div class="icon">👥</div>
            <p>${activeTab === 'mine' ? "You haven't joined any groups yet." : 'No groups yet — be the first to create one!'}</p>
          </div>
        ` : `
          <div class="card-grid">
            ${visibleGroups.map(g => _renderCard(g, uid)).join('')}
          </div>
        `}
      </div>

      ${modalOpen ? _renderModal() : ''}
    `;

    _wireEvents();
  }

  function _renderCard(g, uid) {
    const owner = DB.users.find(g.ownerId);
    const count = memberCount(g.id);
    const member = isMember(g.id);
    const isOwner = g.ownerId === uid;

    return `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <h3 style="font-size:16px;">${_escape(g.name)}</h3>
          ${g.module ? `<span class="chip">${_escape(g.module)}</span>` : ''}
        </div>
        <p style="font-size:13px;color:${g.description ? 'var(--text)' : 'var(--muted)'};font-style:${g.description ? 'normal' : 'italic'};margin:10px 0 14px;min-height:36px;">
          ${g.description ? _escape(g.description) : 'No description provided.'}
        </p>
        <div style="display:flex;align-items:center;justify-content:space-between;padding-top:12px;border-top:1px solid var(--border);">
          <div style="display:flex;align-items:center;gap:8px;">
            <div class="avatar">${_initials(owner ? owner.name : '?')}</div>
            <div>
              <div style="font-size:12px;font-weight:600;">${owner ? _escape(owner.name) : 'Unknown'}${isOwner ? ' <span class="badge badge-gray">Owner</span>' : ''}</div>
              <div style="font-size:11px;color:var(--muted);">${count} member${count === 1 ? '' : 's'}</div>
            </div>
          </div>
          ${member ? `
            <button class="btn btn-sm btn-secondary leave-btn" data-id="${g.id}">Leave</button>
          ` : `
            <button class="btn btn-sm btn-primary join-btn" data-id="${g.id}">Join</button>
          `}
        </div>
      </div>
    `;
  }

  function _renderModal() {
    return `
      <div class="modal-backdrop" id="group-modal-backdrop">
        <div class="modal">
          <h3>New Group</h3>
          ${formError ? `<div class="error-msg">${_escape(formError)}</div>` : ''}
          <form id="group-form">
            <div class="form-group">
              <label>Group name</label>
              <input id="g-name" placeholder="e.g. Algorithms Study Squad" required />
            </div>
            <div class="form-group">
              <label>Module code</label>
              <input id="g-module" placeholder="e.g. CS2040" />
            </div>
            <div class="form-group">
              <label>Description</label>
              <textarea id="g-description" placeholder="What's this group about?"></textarea>
            </div>
            <div style="display:flex;gap:10px;">
              <button type="submit" class="btn btn-primary">Create group</button>
              <button type="button" class="btn btn-secondary" id="g-cancel">Cancel</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  // ============ EVENTS ============

  function _wireEvents() {
    document.getElementById('new-group-btn').onclick = () => {
      formError = '';
      modalOpen = true;
      renderPage();
    };

    document.querySelectorAll('[data-tab]').forEach(btn => {
      btn.onclick = () => {
        activeTab = btn.dataset.tab;
        renderPage();
      };
    });

    document.querySelectorAll('.join-btn').forEach(btn => {
      btn.onclick = () => {
        joinGroup(Number(btn.dataset.id));
        renderPage();
      };
    });

    document.querySelectorAll('.leave-btn').forEach(btn => {
      btn.onclick = () => {
        const confirmed = window.confirm('Leave this group? You can rejoin later.');
        if (confirmed) {
          leaveGroup(Number(btn.dataset.id));
          renderPage();
        }
      };
    });

    if (modalOpen) {
      const backdrop = document.getElementById('group-modal-backdrop');
      backdrop.onclick = e => {
        if (e.target === backdrop) {
          modalOpen = false;
          renderPage();
        }
      };

      document.getElementById('g-cancel').onclick = () => {
        modalOpen = false;
        renderPage();
      };

      document.getElementById('group-form').onsubmit = e => {
        e.preventDefault();
        const name = document.getElementById('g-name').value.trim();
        const module = document.getElementById('g-module').value.trim();
        const description = document.getElementById('g-description').value.trim();

        if (!name) {
          formError = 'Group name is required';
          renderPage();
          return;
        }

        createGroup(name, module, description);
        modalOpen = false;
        formError = '';
        renderPage();
      };
    }
  }

  // ============ PUBLIC API ============
  return {
    renderPage,
  };
})();