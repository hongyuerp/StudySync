/* ============================================================
   GROUPS.JS — MEMBER 2'S FEATURE
   ============================================================
   Screen: Groups (Screen 3 in wireframes)
   Owner: Member 2

   👉 See auth.js for the reference pattern (IIFE + public API).

   Acceptance criteria (from Team Briefing Section 3):
     [x] "+ New Group" button opens a modal with fields:
         - name (required)
         - module code
         - description
     [x] Creating a group auto-adds the creator as a member
     [x] Tabs toggle between "All Groups" and "My Groups"
     [x] Each card shows: name, module chip, description, member count, owner
     [x] "Join" button if not a member; "Leave" if member (with confirm)

   DATA MODEL:
     DB.groups      → { id, name, module, description, ownerId, createdAt }
     DB.memberships → { id, groupId, userId, role, createdAt }
                        role is "leader" or "member"

   NOTE: The group creator's membership record is stored with
   role: 'leader'. sessions.js checks leadership via
   group.ownerId === currentUserId, so both stay in sync —
   whoever creates the group is both g.ownerId AND has a
   'leader' membership row.

   Public API (called from app.js):
     - Groups.renderPage()
   ============================================================ */

const Groups = (function () {

  // ============ INTERNAL STATE ============
  let activeTab = 'all';     // 'all' | 'mine'
  let modalOpen = false;
  let formError = '';

  // ============ HELPERS ============

  function _escape(str) {
    return String(str || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function _currentUserId() {
    return DB.currentUserId.get();
  }

  function _members(groupId) {
    return DB.memberships.where(m => m.groupId === groupId)
      .map(m => DB.users.find(m.userId))
      .filter(Boolean);
  }

  function _memberCount(groupId) {
    return DB.memberships.where(m => m.groupId === groupId).length;
  }

  function _isMember(groupId, userId) {
    return DB.memberships.where(m => m.groupId === groupId && m.userId === userId).length > 0;
  }

  function _myGroupIds() {
    const uid = _currentUserId();
    return DB.memberships.where(m => m.userId === uid).map(m => m.groupId);
  }

  // ============ ACTIONS ============

  function createGroup(name, module, description) {
    const uid = _currentUserId();
    if (!name || !name.trim()) throw new Error('Group name is required');

    const group = DB.groups.create({
      name: name.trim(),
      module: (module || '').trim(),
      description: (description || '').trim(),
      ownerId: uid,
    });

    // Auto-add the creator as a member (and leader)
    DB.memberships.create({ groupId: group.id, userId: uid, role: 'leader' });

    return group;
  }

  function joinGroup(groupId) {
    const uid = _currentUserId();
    if (_isMember(groupId, uid)) return; // already a member, no-op
    DB.memberships.create({ groupId, userId: uid, role: 'member' });
  }

  function leaveGroup(groupId) {
    const uid = _currentUserId();
    const group = DB.groups.find(groupId);
    if (group && group.ownerId === uid) {
      throw new Error('The group leader can\'t leave their own group. Delete the group instead.');
    }
    DB.memberships.removeWhere(m => m.groupId === groupId && m.userId === uid);
  }

  // ============ RENDER ============

  function renderPage() {
    const container = document.getElementById('main-content');
    const uid = _currentUserId();
    const myGroupIds = _myGroupIds();

    const allGroups = DB.groups.all();
    const groupsToShow = activeTab === 'mine'
      ? allGroups.filter(g => myGroupIds.includes(g.id))
      : allGroups;

    container.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div>
            <h3>Groups</h3>
            <p style="color:var(--muted);font-size:13px;margin-top:2px;">${allGroups.length} total · ${myGroupIds.length} joined</p>
          </div>
          <button class="btn btn-primary" id="new-group-btn">+ New Group</button>
        </div>

        <div style="display:flex;gap:8px;margin-bottom:18px;">
          <button class="btn btn-sm ${activeTab === 'all' ? 'btn-primary' : 'btn-secondary'}" data-tab="all">All Groups</button>
          <button class="btn btn-sm ${activeTab === 'mine' ? 'btn-primary' : 'btn-secondary'}" data-tab="mine">My Groups</button>
        </div>

        ${groupsToShow.length === 0
          ? `<div class="empty"><div class="icon">👥</div><p>${activeTab === 'mine' ? "You haven't joined any groups yet." : 'No groups yet — create the first one!'}</p></div>`
          : `<div class="card-grid">${groupsToShow.map(g => _renderGroupCard(g, uid)).join('')}</div>`
        }
      </div>

      ${modalOpen ? _renderNewGroupModal() : ''}
    `;

    _wireEvents();
  }

  function _renderGroupCard(g, uid) {
    const owner = DB.users.find(g.ownerId);
    const memberCount = _memberCount(g.id);
    const isMember = _isMember(g.id, uid);
    const isOwner = g.ownerId === uid;

    return `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <h4 style="font-size:16px;">${_escape(g.name)}</h4>
          ${g.module ? `<span class="chip">${_escape(g.module)}</span>` : ''}
        </div>
        <p style="font-size:13px;color:var(--muted);margin-top:8px;min-height:20px;">
          ${g.description ? _escape(g.description) : '<em>No description</em>'}
        </p>
        <p style="font-size:12px;color:var(--muted);margin-top:12px;">
          👤 ${memberCount} member${memberCount !== 1 ? 's' : ''} · led by ${_escape(owner ? owner.name : 'Unknown')}${isOwner ? ' (you)' : ''}
        </p>
        <div style="margin-top:14px;">
          ${isOwner
            ? '<span class="badge badge-gray">You lead this group</span>'
            : isMember
              ? `<button class="btn btn-sm btn-secondary" data-leave="${g.id}">Leave</button>`
              : `<button class="btn btn-sm btn-primary" data-join="${g.id}">Join</button>`
          }
        </div>
      </div>
    `;
  }

  function _renderNewGroupModal() {
    return `
      <div class="modal-backdrop" id="group-modal-backdrop">
        <div class="modal">
          <h3>Create a New Group</h3>
          ${formError ? `<div class="error-msg">${_escape(formError)}</div>` : ''}
          <form id="group-form">
            <div class="form-group">
              <label>Group name</label>
              <input id="g-name" placeholder="e.g. C270 Study Squad" required />
            </div>
            <div class="form-group">
              <label>Module code</label>
              <input id="g-module" placeholder="e.g. C270" />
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
    document.querySelectorAll('[data-tab]').forEach(btn => {
      btn.onclick = () => {
        activeTab = btn.dataset.tab;
        renderPage();
      };
    });

    document.getElementById('new-group-btn').onclick = () => {
      formError = '';
      modalOpen = true;
      renderPage();
    };

    document.querySelectorAll('[data-join]').forEach(btn => {
      btn.onclick = () => {
        joinGroup(Number(btn.dataset.join));
        renderPage();
      };
    });

    document.querySelectorAll('[data-leave]').forEach(btn => {
      btn.onclick = () => {
        if (window.confirm('Leave this group?')) {
          try {
            leaveGroup(Number(btn.dataset.leave));
          } catch (err) {
            window.alert(err.message);
          }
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
        try {
          createGroup(
            document.getElementById('g-name').value,
            document.getElementById('g-module').value,
            document.getElementById('g-description').value
          );
          modalOpen = false;
          formError = '';
          renderPage();
        } catch (err) {
          formError = err.message;
          renderPage();
        }
      };
    }
  }

  // ============ PUBLIC API ============
  return {
    renderPage,
    createGroup,
    joinGroup,
    leaveGroup,
  };
})();
