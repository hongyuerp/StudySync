/* ============================================================
   GROUPS.JS — MEMBER 2'S FEATURE
   ============================================================
   Screen: Groups (Screen 3 in wireframes)
   Owner: Member 2 (Tanesh)

   Phase 2: All DB operations are now async — every DB.* call
   requires `await`, and every function/handler that calls them
   is marked `async`.

   Public API:
     - Groups.renderPage()      (async)
     - Groups.createGroup()     (async)
     - Groups.joinGroup()       (async)
     - Groups.leaveGroup()      (async)
   ============================================================ */

const Groups = (function () {

  // ============ INTERNAL STATE ============
  let activeTab = 'all';   // 'all' | 'mine'
  let modalOpen = false;
  let formError = '';
  let editingGroupId = null; // groupId currently being edited, or null
  let editFormError = '';

  // ============ HELPERS ============

  function _escape(str) {
    return String(str || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function _currentUserId() {
    return DB.currentUserId.get();
  }

  async function _memberCount(groupId) {
    const rows = await DB.memberships.where(m => m.groupId === groupId);
    return rows.length;
  }

  async function _isMember(groupId, userId) {
    const rows = await DB.memberships.where(m => m.groupId === groupId && m.userId === userId);
    return rows.length > 0;
  }

  async function _myGroupIds() {
    const uid = _currentUserId();
    const rows = await DB.memberships.where(m => m.userId === uid);
    return rows.map(m => m.groupId);
  }

  // ============ ACTIONS ============

  async function createGroup(name, module, description) {
    const uid = _currentUserId();
    if (!name || !name.trim()) throw new Error('Group name is required');

    // Block duplicate group name (case-insensitive)
    const nameTaken = await DB.groups.where(g => g.name.toLowerCase() === name.trim().toLowerCase());
    if (nameTaken.length > 0) {
      throw new Error('A group with that name already exists. Please choose another name.');
    }

    // Profanity check — uses the profanity-cleaner library loaded from CDN.
    if (typeof profanityCleaner !== 'undefined') {
      const cleaned = profanityCleaner.clean(name);
      if (cleaned !== name) {
        throw new Error('Group name contains inappropriate language. Please choose another name.');
      }
    }

    const group = await DB.groups.create({
      name: name.trim(),
      module: (module || '').trim(),
      description: (description || '').trim(),
      ownerId: uid,
    });

    // Auto-add the creator as a member (and leader)
    await DB.memberships.create({ groupId: group.id, userId: uid, role: 'leader' });

    return group;
  }

  async function editGroup(groupId, name, module, description) {
    const uid = _currentUserId();
    const group = await DB.groups.find(groupId);
    if (!group) throw new Error('Group not found');
    if (group.ownerId !== uid) throw new Error('Only the group leader can edit this group.');

    if (!name || !name.trim()) throw new Error('Group name is required');
    const trimmedName = name.trim();

    // Block duplicate group name (case-insensitive), excluding this group's own record
    const nameTaken = await DB.groups.where(g =>
      g.id !== groupId && g.name.toLowerCase() === trimmedName.toLowerCase()
    );
    if (nameTaken.length > 0) {
      throw new Error('A group with that name already exists. Please choose another name.');
    }

    // Profanity check — uses the profanity-cleaner library loaded from CDN.
    if (typeof profanityCleaner !== 'undefined') {
      const cleaned = profanityCleaner.clean(trimmedName);
      if (cleaned !== trimmedName) {
        throw new Error('Group name contains inappropriate language. Please choose another name.');
      }
    }

    return await DB.groups.update(groupId, {
      name: trimmedName,
      module: (module || '').trim(),
      description: (description || '').trim(),
    });
  }

  async function joinGroup(groupId) {
    const uid = _currentUserId();
    if (await _isMember(groupId, uid)) return; // already a member, no-op
    await DB.memberships.create({ groupId, userId: uid, role: 'member' });
  }

  async function leaveGroup(groupId) {
    const uid = _currentUserId();
    const group = await DB.groups.find(groupId);
    if (group && group.ownerId === uid) {
      throw new Error('The group leader can\'t leave their own group. Delete the group instead.');
    }
    await DB.memberships.removeWhere(m => m.groupId === groupId && m.userId === uid);
  }

  async function deleteGroup(groupId) {
    const uid = _currentUserId();
    const group = await DB.groups.find(groupId);
    if (!group) throw new Error('Group not found');
    if (group.ownerId !== uid) throw new Error('Only the group leader can delete this group.');

    // Cascade cleanup so we don't leave orphaned records behind.
    const sessions = await DB.sessions.where(s => s.groupId === groupId);
    for (const s of sessions) {
      await DB.attendance.removeWhere(a => a.sessionId === s.id);
      await DB.rsvps.removeWhere(r => r.sessionId === s.id);
      await DB.sessions.remove(s.id);
    }
    await DB.memberships.removeWhere(m => m.groupId === groupId);
    await DB.groups.remove(groupId);
  }

  // ============ RENDER ============

  async function renderPage() {
    const container = document.getElementById('main-content');
    const uid = _currentUserId();
    const myGroupIds = await _myGroupIds();

    const allGroups = await DB.groups.all();
    const groupsToShow = activeTab === 'mine'
      ? allGroups.filter(g => myGroupIds.includes(g.id))
      : allGroups;

    // Pre-compute per-card data since template literal rendering is sync
    const cards = [];
    for (const g of groupsToShow) {
      cards.push(await _renderGroupCard(g, uid));
    }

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
          : `<div class="card-grid">${cards.join('')}</div>`
        }
      </div>

      ${modalOpen ? _renderNewGroupModal() : ''}
      ${editingGroupId ? await _renderEditGroupModal(editingGroupId) : ''}
    `;

    _wireEvents();
  }

  async function _renderGroupCard(g, uid) {
    const owner = await DB.users.find(g.ownerId);
    const memberCount = await _memberCount(g.id);
    const isMember = await _isMember(g.id, uid);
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
        <div style="margin-top:14px;display:flex;align-items:center;gap:8px;">
          ${isOwner
            ? `<span class="badge badge-gray">You lead this group</span>
               <button class="btn btn-sm btn-secondary" data-edit="${g.id}">Edit</button>
               <button class="btn btn-sm btn-secondary" style="color:#dc2626;" data-delete="${g.id}" title="Delete group">🗑 Delete</button>`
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

  async function _renderEditGroupModal(groupId) {
    const g = await DB.groups.find(groupId);
    if (!g) return '';
    return `
      <div class="modal-backdrop" id="edit-group-modal-backdrop">
        <div class="modal">
          <h3>Edit Group</h3>
          ${editFormError ? `<div class="error-msg">${_escape(editFormError)}</div>` : ''}
          <form id="edit-group-form">
            <div class="form-group">
              <label>Group name</label>
              <input id="eg-name" value="${_escape(g.name)}" required />
            </div>
            <div class="form-group">
              <label>Module code</label>
              <input id="eg-module" value="${_escape(g.module || '')}" />
            </div>
            <div class="form-group">
              <label>Description</label>
              <textarea id="eg-description">${_escape(g.description || '')}</textarea>
            </div>
            <div style="display:flex;gap:10px;">
              <button type="submit" class="btn btn-primary">Save changes</button>
              <button type="button" class="btn btn-secondary" id="eg-cancel">Cancel</button>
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
      btn.onclick = async () => {
        await joinGroup(Number(btn.dataset.join));
        renderPage();
      };
    });

    document.querySelectorAll('[data-edit]').forEach(btn => {
      btn.onclick = () => {
        editFormError = '';
        editingGroupId = Number(btn.dataset.edit);
        renderPage();
      };
    });

    document.querySelectorAll('[data-delete]').forEach(btn => {
      btn.onclick = async () => {
        if (window.confirm('Delete this group? This will also remove its sessions and attendance records. This cannot be undone.')) {
          try {
            await deleteGroup(Number(btn.dataset.delete));
          } catch (err) {
            window.alert(err.message);
          }
          renderPage();
        }
      };
    });

    document.querySelectorAll('[data-leave]').forEach(btn => {
      btn.onclick = async () => {
        if (window.confirm('Leave this group?')) {
          try {
            await leaveGroup(Number(btn.dataset.leave));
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
      document.getElementById('group-form').onsubmit = async e => {
        e.preventDefault();
        try {
          await createGroup(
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

    if (editingGroupId) {
      const editBackdrop = document.getElementById('edit-group-modal-backdrop');
      editBackdrop.onclick = e => {
        if (e.target === editBackdrop) {
          editingGroupId = null;
          renderPage();
        }
      };
      document.getElementById('eg-cancel').onclick = () => {
        editingGroupId = null;
        renderPage();
      };
      document.getElementById('edit-group-form').onsubmit = async e => {
        e.preventDefault();
        try {
          await editGroup(
            editingGroupId,
            document.getElementById('eg-name').value,
            document.getElementById('eg-module').value,
            document.getElementById('eg-description').value
          );
          editingGroupId = null;
          editFormError = '';
          renderPage();
        } catch (err) {
          editFormError = err.message;
          renderPage();
        }
      };
    }
  }

  // ============ PUBLIC API ============
  return {
    renderPage,
    createGroup,
    editGroup,
    deleteGroup,
    joinGroup,
    leaveGroup,
  };
})();
