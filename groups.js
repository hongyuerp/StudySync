/* ============================================================
   GROUPS.JS — Member 2 (Group Management)
   ============================================================ */

// ---------- GROUPS (Member 2) ----------
function createGroup(name, module, description) {
  const g = { id: uid(), name, module, description, ownerId: state.currentUserId, createdAt: new Date().toISOString() };
  state.groups.push(g);
  state.memberships.push({ id: uid(), groupId: g.id, userId: state.currentUserId, joinedAt: new Date().toISOString() });
  persist();
}
function joinGroup(groupId) {
  if (state.memberships.find(m => m.groupId === groupId && m.userId === state.currentUserId)) return;
  state.memberships.push({ id: uid(), groupId, userId: state.currentUserId, joinedAt: new Date().toISOString() });
  persist();
}
function leaveGroup(groupId) {
  state.memberships = state.memberships.filter(m => !(m.groupId === groupId && m.userId === state.currentUserId));
  persist();
}
const isMember = groupId => state.memberships.some(m => m.groupId === groupId && m.userId === state.currentUserId);
const memberCount = groupId => state.memberships.filter(m => m.groupId === groupId).length;
const myGroups = () => state.memberships.filter(m => m.userId === state.currentUserId).map(m => state.groups.find(g => g.id === m.groupId)).filter(Boolean);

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
