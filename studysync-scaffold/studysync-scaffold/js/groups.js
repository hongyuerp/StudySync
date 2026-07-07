/* ============================================================
   GROUPS.JS — MEMBER 2'S FEATURE
   ============================================================
   Screen: Groups (Screen 3 in wireframes)
   Owner: Member 2

   👉 See auth.js for the reference pattern (IIFE + public API).

   TODO — Acceptance criteria (from Team Briefing Section 3):
     [ ] "+ New Group" button opens a modal with fields:
         - name (required)
         - module code
         - description
     [ ] Creating a group auto-adds the creator as a member
     [ ] Tabs toggle between "All Groups" and "My Groups"
     [ ] Each card shows: name, module chip, description, member count, owner
     [ ] "Join" button if not a member; "Leave" if member (with confirm)

   DATA MODEL:
     DB.groups      → { id, name, module, description, ownerId, createdAt }
     DB.memberships → { id, groupId, userId, joinedAt }

   USEFUL DB HELPERS:
     const allGroups   = DB.groups.all();
     const myGroups    = DB.groups.where(g => isMember(g.id));
     const newGroup    = DB.groups.create({ name, module, description, ownerId });
     const memberCount = DB.memberships.where(m => m.groupId === groupId).length;

   Public API (called from app.js):
     - Groups.renderPage()
   ============================================================ */

const Groups = (function () {

  // ============ INTERNAL STATE ============
  // TODO: Track which tab is active ('all' | 'mine')

  // ============ ACTIONS ============

  // TODO: createGroup(name, module, description)
  //   - Use DB.groups.create({...})
  //   - Then DB.memberships.create({...}) to auto-join owner

  // TODO: joinGroup(groupId)
  //   - Check if already a member first
  //   - DB.memberships.create({...})

  // TODO: leaveGroup(groupId)
  //   - DB.memberships.removeWhere(m => m.groupId === groupId && m.userId === currentUserId)

  // ============ RENDER ============

  function renderPage() {
    const container = document.getElementById('main-content');
    container.innerHTML = `
      <div class="placeholder-page">
        <div class="badge-owner">Member 2 — Group Management</div>
        <h2>👥 Groups Page</h2>
        <p>This is where Member 2 builds their feature. See <strong>wireframe Screen 3</strong> and <strong>Team Briefing Section 3</strong>.</p>
        <div class="todo-box">
          <h4>📋 To Build</h4>
          <ul>
            <li>Page header with title + "+ New Group" button</li>
            <li>Tab toggle: All Groups / My Groups</li>
            <li>Grid of group cards (name, module chip, description, meta)</li>
            <li>Modal for creating new group</li>
            <li>Join / Leave button logic per card</li>
          </ul>
        </div>
      </div>
    `;
  }

  // ============ PUBLIC API ============
  return {
    renderPage,
  };
})();
