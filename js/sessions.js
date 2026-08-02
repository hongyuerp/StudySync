/* ============================================================
   SESSIONS.JS — MEMBER 3'S FEATURE
   ============================================================
   Screen: Sessions (Screen 4 in wireframes)
   Owner: Member 3

   Phase 2: All DB operations are async. Every DB.* call needs
   `await`, and every function that calls them is marked `async`.
   ============================================================ */

const Sessions = (function () {

  // ============ INTERNAL STATE ============
  let modalOpen = false;              // schedule/edit-session modal
  let editingSession = null;          // session being edited, or null when creating
  let formError = '';
  let attendanceSessionId = null;     // id of session whose attendance modal is open
  let attendanceDraft = {};           // userId -> boolean, local edits before Save
  let openMenuSessionId = null;       // id of session whose ⋮ options menu is open
  let confirmDeleteId = null;         // id of session pending delete confirmation
  let pageMessage = null;             // { type: 'error' | 'success', text } — replaces window.alert

  // ============ HELPERS ============

  function _escape(str) {
    return String(str || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function _currentUserId() {
    return DB.currentUserId.get();
  }

  function _todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  // Fixed "11 Aug 2026" style formatting, independent of browser locale.
  function _formatDateLong(dateStr) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const [y, m, d] = dateStr.split('-').map(Number);
    return `${d} ${months[m - 1]} ${y}`;
  }

  // Minutes from now until the session's start. Negative once it has started.
  function _minutesUntil(session) {
    const start = new Date(session.date + 'T' + session.time);
    return (start.getTime() - Date.now()) / 60000;
  }

  async function _isLeader(groupId) {
    const g = await DB.groups.find(groupId);
    return !!g && g.ownerId === _currentUserId();
  }

  async function _myLeaderGroups() {
    const uid = _currentUserId();
    return await DB.groups.where(g => g.ownerId === uid);
  }

  async function _myGroupIds() {
    const uid = _currentUserId();
    const rows = await DB.memberships.where(m => m.userId === uid);
    return rows.map(m => m.groupId);
  }

  async function _groupMembers(groupId) {
    const rows = await DB.memberships.where(m => m.groupId === groupId);
    const members = [];
    for (const m of rows) {
      const u = await DB.users.find(m.userId);
      if (u) members.push(u);
    }
    return members;
  }

  async function _myRsvp(sessionId) {
    const uid = _currentUserId();
    const rows = await DB.rsvps.where(r => r.sessionId === sessionId && r.userId === uid);
    return rows[0] || null;
  }

  async function _goingCount(sessionId) {
    const rows = await DB.rsvps.where(r => r.sessionId === sessionId && r.status === 'going');
    return rows.length;
  }

  async function _attendanceFor(sessionId) {
    return await DB.attendance.where(a => a.sessionId === sessionId);
  }

  // ============ ACTIONS ============

  async function createSession(groupId, title, description, location, date, time) {
    if (!(await _isLeader(groupId))) {
      throw new Error('Only the group leader can schedule sessions for this group');
    }
    if (!title || !title.trim()) throw new Error('Session title is required');
    if (!date || !time) throw new Error('Date and time are required');
    if (date < _todayStr()) throw new Error('Sessions cannot be scheduled in the past');

    const uid = _currentUserId();
    const session = await DB.sessions.create({
      groupId,
      title: title.trim(),
      description: (description || '').trim(),
      location: (location || '').trim(),
      date,
      time,
      createdBy: uid,
    });
    // Auto-RSVP the leader as going
    await DB.rsvps.create({ sessionId: session.id, userId: uid, status: 'going' });
    return session;
  }

  async function updateSession(id, { title, description, location, date, time }) {
    const session = await DB.sessions.find(id);
    if (!session) throw new Error('Session not found');
    if (!(await _isLeader(session.groupId))) {
      throw new Error('Only the group leader can edit this session');
    }
    if (!title || !title.trim()) throw new Error('Session title is required');
    if (!date || !time) throw new Error('Date and time are required');
    if (date < _todayStr()) throw new Error('Sessions cannot be scheduled in the past');

    await DB.sessions.update(id, {
      title: title.trim(),
      description: (description || '').trim(),
      location: (location || '').trim(),
      date,
      time,
    });
  }

  async function deleteSession(id) {
    const session = await DB.sessions.find(id);
    if (!session) return;
    if (!(await _isLeader(session.groupId))) {
      throw new Error('Only the group leader can delete this session');
    }
    await DB.sessions.removeWhere(s => s.id === id);
    await DB.rsvps.removeWhere(r => r.sessionId === id);
    await DB.attendance.removeWhere(a => a.sessionId === id);
  }

  async function toggleRsvp(sessionId) {
    const uid = _currentUserId();
    const session = await DB.sessions.find(sessionId);
    if (!session) return;
    const existing = await _myRsvp(sessionId);

    if (existing) {
      // Cancelling — not allowed within 1 hour of the session starting.
      if (_minutesUntil(session) < 60) {
        throw new Error("You can't cancel an RSVP within 1 hour of the session starting.");
      }
      await DB.rsvps.removeWhere(r => r.id === existing.id);
    } else {
      // Joining — block if it clashes with another session the user is already going to.
      const myGoing = await DB.rsvps.where(r => r.userId === uid && r.status === 'going');
      for (const r of myGoing) {
        if (r.sessionId === sessionId) continue;
        const other = await DB.sessions.find(r.sessionId);
        if (other && other.date === session.date && other.time === session.time) {
          throw new Error("You already have another session at the same time. So, you can't join this session or you need to cancel for other session");
        }
      }
      await DB.rsvps.create({ sessionId, userId: uid, status: 'going' });
    }
  }

  async function setAttendance(sessionId, userId, present) {
    const session = await DB.sessions.find(sessionId);
    if (!session) return;
    const uid = _currentUserId();
    const isLeader = await _isLeader(session.groupId);

    if (isLeader) {
      // Leaders manage everyone else's attendance, but can't self-mark —
      // someone else has to confirm the leader actually attended.
      if (userId === session.createdBy) {
        throw new Error("Leaders can't mark their own attendance — ask another member to confirm it.");
      }
    } else {
      // Non-leaders may only confirm the session leader's own attendance.
      if (userId !== session.createdBy) {
        throw new Error('Only the group leader can mark attendance for other members.');
      }
      const members = await _groupMembers(session.groupId);
      if (!members.some(m => m.id === uid)) {
        throw new Error('Only group members can verify attendance.');
      }
    }

    const existing = (await DB.attendance.where(a => a.sessionId === sessionId && a.userId === userId))[0];
    if (existing) {
      await DB.attendance.update(existing.id, { present, markedBy: uid, markedAt: new Date().toISOString() });
    } else {
      await DB.attendance.create({ sessionId, userId, present, markedBy: uid, markedAt: new Date().toISOString() });
    }
  }

  // ============ RENDER ============

  async function renderPage() {
    const container = document.getElementById('main-content');
    const uid = _currentUserId();
    const myGroupIds = await _myGroupIds();
    const leaderGroups = await _myLeaderGroups();
    const canSchedule = leaderGroups.length > 0;

    const mySessions = await DB.sessions.where(s => myGroupIds.includes(s.groupId));
    const today = _todayStr();
    const upcoming = mySessions
      .filter(s => s.date >= today)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const past = mySessions
      .filter(s => s.date < today)
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

    // Pre-render each session card
    const upcomingCards = [];
    for (const s of upcoming) upcomingCards.push(await _renderSessionCard(s, uid, true));
    const pastCards = [];
    for (const s of past) pastCards.push(await _renderSessionCard(s, uid, false));

    // Edit modal needs the session's group name for display
    const editingGroupName = editingSession
      ? (await DB.groups.find(editingSession.groupId) || {}).name || ''
      : '';

    // Attendance modal needs async data
    const attendanceModalHtml = attendanceSessionId
      ? await _renderAttendanceModal(attendanceSessionId)
      : '';

    // Delete-confirm modal needs the session's title
    const confirmDeleteSession = confirmDeleteId ? await DB.sessions.find(confirmDeleteId) : null;

    container.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div>
            <h3>Sessions</h3>
            <p style="color:var(--muted);font-size:13px;margin-top:2px;">${upcoming.length} upcoming · ${past.length} past</p>
          </div>
          <button class="btn btn-primary" id="new-session-btn" ${canSchedule ? '' : 'disabled'} title="${canSchedule ? '' : 'Only a group leader can schedule sessions'}">+ Schedule Session</button>
        </div>

        ${pageMessage ? `
          <div class="${pageMessage.type === 'error' ? 'error-msg' : 'success-msg'}" style="margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <span>${_escape(pageMessage.text)}</span>
            <button type="button" id="dismiss-message" style="background:none;color:inherit;font-size:16px;line-height:1;flex-shrink:0;">×</button>
          </div>
        ` : ''}

        ${!canSchedule ? `
          <div class="card" style="margin-bottom:18px;background:#FEF3C7;border-color:#FCD34D;color:#78350F;">
            ⓘ Only a group's leader can schedule its sessions. Lead your own group, or ask your group leader to schedule one.
          </div>
        ` : ''}

        <div style="margin-bottom:24px;">
          <div class="section-title">Upcoming sessions</div>
          ${upcoming.length === 0
            ? '<div class="empty"><div class="icon">📅</div><p>No upcoming sessions</p></div>'
            : `<div class="card-grid">${upcomingCards.join('')}</div>`}
        </div>

        ${past.length > 0 ? `
          <div>
            <div class="section-title">Past sessions</div>
            <div class="card-grid">${pastCards.join('')}</div>
          </div>
        ` : ''}
      </div>

      ${modalOpen ? _renderScheduleModal(leaderGroups, editingSession, editingGroupName) : ''}
      ${attendanceModalHtml}
      ${confirmDeleteSession ? _renderDeleteConfirmModal(confirmDeleteSession) : ''}
    `;

    _wireEvents();
  }

  function _renderDeleteConfirmModal(session) {
    return `
      <div class="modal-backdrop" id="delete-confirm-backdrop">
        <div class="modal" style="max-width:380px;">
          <h3>Delete session?</h3>
          <p style="font-size:13px;color:var(--muted);margin-bottom:20px;">
            "${_escape(session.title)}" will be permanently deleted, along with its RSVPs and attendance records. This can't be undone.
          </p>
          <div style="display:flex;gap:10px;">
            <button type="button" class="btn btn-danger" id="confirm-delete-yes">Delete</button>
            <button type="button" class="btn btn-secondary" id="confirm-delete-cancel">Cancel</button>
          </div>
        </div>
      </div>
    `;
  }

  async function _renderSessionCard(s, uid, isUpcoming) {
    const g = await DB.groups.find(s.groupId);
    const leader = await _isLeader(s.groupId);
    const rsvp = await _myRsvp(s.id);
    const going = !!rsvp;
    const goingCount = await _goingCount(s.id);
    const attendance = await _attendanceFor(s.id);
    const presentCount = attendance.filter(a => a.present).length;
    const iAttended = attendance.some(a => a.userId === uid && a.present);
    const withinCancelWindow = going && isUpcoming && _minutesUntil(s) < 60;

    return `
      <div class="card session-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <h4 style="font-size:16px;">${_escape(s.title)}
            ${going && isUpcoming ? '<span class="badge badge-green">Going</span>' : ''}
            ${!isUpcoming && iAttended ? '<span class="badge badge-green">Attended</span>' : ''}
          </h4>
          ${leader ? `
            <div class="menu-wrapper">
              <button type="button" class="btn-icon" data-menu-toggle="${s.id}" title="Session options">⋮</button>
              ${openMenuSessionId === s.id ? `
                <div class="dropdown-menu">
                  ${isUpcoming ? `<button type="button" data-edit="${s.id}">Edit session</button>` : ''}
                  <button type="button" data-attendance="${s.id}">Mark attendance</button>
                  <button type="button" class="danger" data-delete="${s.id}">Delete session</button>
                </div>
              ` : ''}
            </div>
          ` : `
            <button type="button" class="btn btn-sm btn-outline" data-attendance="${s.id}">Verify leader attendance</button>
          `}
        </div>
        <p class="session-meta">${_escape(g ? g.name : '')} · ${_formatDateLong(s.date)} · ${DB.formatTime(s.time)}</p>
        ${s.location ? `<p class="session-meta">📍 ${_escape(s.location)}</p>` : ''}
        ${s.description ? `<p style="font-size:13px;color:var(--muted);font-style:italic;margin-top:4px;">${_escape(s.description)}</p>` : ''}
        <p style="font-size:11px;color:var(--muted);margin-top:10px;">
          ${goingCount} going${!isUpcoming ? ` · ${presentCount} attended` : ''}
        </p>
        ${isUpcoming ? `
          <div class="session-actions">
            <button class="btn btn-sm ${going ? 'btn-secondary' : 'btn-primary'}" data-rsvp="${s.id}" ${withinCancelWindow ? 'disabled' : ''} title="${withinCancelWindow ? "Can't cancel within 1 hour of the session starting" : ''}">
              ${going ? 'Cancel RSVP' : 'Going'}
            </button>
          </div>
        ` : ''}
      </div>
    `;
  }

  function _renderScheduleModal(leaderGroups, editingSession, editingGroupName) {
    const isEdit = !!editingSession;
    return `
      <div class="modal-backdrop" id="session-modal-backdrop">
        <div class="modal">
          <h3>${isEdit ? 'Edit Session' : 'Schedule a Session'}</h3>
          ${formError ? `<div class="error-msg">${_escape(formError)}</div>` : ''}
          <form id="session-form">
            ${isEdit ? `
              <div class="form-group">
                <label>Group</label>
                <input value="${_escape(editingGroupName)}" disabled />
              </div>
            ` : `
              <div class="form-group">
                <label>Group (you lead)</label>
                <select id="s-group" required>
                  ${leaderGroups.map(g => `<option value="${g.id}">${_escape(g.name)}</option>`).join('')}
                </select>
              </div>
            `}
            <div class="form-group">
              <label>Session title</label>
              <input id="s-title" placeholder="e.g. Midterm revision" value="${isEdit ? _escape(editingSession.title) : ''}" required />
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Date</label>
                <input id="s-date" type="date" value="${isEdit ? editingSession.date : _todayStr()}" min="${_todayStr()}" required />
              </div>
              <div class="form-group">
                <label>Time</label>
                <input id="s-time" type="time" value="${isEdit ? editingSession.time : '14:00'}" required />
              </div>
            </div>
            <div class="form-group">
              <label>Location</label>
              <input id="s-location" placeholder="Library Level 3 / Zoom link" value="${isEdit ? _escape(editingSession.location) : ''}" />
            </div>
            <div class="form-group">
              <label>Description</label>
              <textarea id="s-description" placeholder="What will you cover?">${isEdit ? _escape(editingSession.description) : ''}</textarea>
            </div>
            <div style="display:flex;gap:10px;">
              <button type="submit" class="btn btn-primary">${isEdit ? 'Save changes' : 'Create session'}</button>
              <button type="button" class="btn btn-secondary" id="s-cancel">Cancel</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  async function _renderAttendanceModal(sessionId) {
    const session = await DB.sessions.find(sessionId);
    if (!session) return '';
    const group = await DB.groups.find(session.groupId);
    const members = await _groupMembers(session.groupId);
    const existing = await _attendanceFor(sessionId);
    const uid = _currentUserId();
    const isLeader = uid === session.createdBy;

    // Leaders manage everyone except themselves; a leader's own attendance
    // can only be confirmed by another member, not by the leader.
    const rosterMembers = isLeader
      ? members.filter(m => m.id !== session.createdBy)
      : members.filter(m => m.id === session.createdBy);
    const leaderUser = await DB.users.find(session.createdBy);
    const leaderName = leaderUser ? leaderUser.name : 'the leader';

    const rowsHtml = rosterMembers.map(m => {
      const existingRecord = existing.find(a => a.userId === m.id);
      const checked = attendanceDraft.hasOwnProperty(m.id)
        ? attendanceDraft[m.id]
        : !!(existingRecord && existingRecord.present);
      return `
        <label style="display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid var(--border);cursor:pointer;">
          <input type="checkbox" data-attend-member="${m.id}" ${checked ? 'checked' : ''} style="width:16px;height:16px;" />
          <div class="avatar">${(m.name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}</div>
          <span style="font-size:13px;">${_escape(m.name)}${m.id === session.createdBy ? ' <span class="badge badge-gray">Leader</span>' : ''}</span>
        </label>
      `;
    }).join('');

    return `
      <div class="modal-backdrop" id="attendance-modal-backdrop">
        <div class="modal">
          <h3>${isLeader ? 'Mark Attendance' : 'Verify Leader Attendance'}</h3>
          <p style="font-size:13px;color:var(--muted);margin-bottom:10px;">
            ${_escape(session.title)} · ${_escape(group ? group.name : '')}
          </p>
          <p style="font-size:12px;color:var(--muted);margin-bottom:16px;">
            ${isLeader
              ? "Your own attendance can't be self-marked — another member needs to confirm it."
              : `Confirm whether ${_escape(leaderName)} actually attended this session.`}
          </p>
          <div style="display:flex;flex-direction:column;gap:2px;max-height:320px;overflow-y:auto;">
            ${rowsHtml || '<p style="font-size:13px;color:var(--muted);">Nothing to mark here.</p>'}
          </div>
          <div style="display:flex;gap:10px;margin-top:18px;">
            <button class="btn btn-primary" id="attendance-save">Save</button>
            <button class="btn btn-secondary" id="attendance-cancel">Cancel</button>
          </div>
        </div>
      </div>
    `;
  }

  // ============ EVENTS ============

  function _wireEvents() {
    const container = document.getElementById('main-content');

    const newBtn = document.getElementById('new-session-btn');
    if (newBtn && !newBtn.disabled) {
      newBtn.onclick = () => { formError = ''; editingSession = null; modalOpen = true; renderPage(); };
    }

    const dismissBtn = document.getElementById('dismiss-message');
    if (dismissBtn) dismissBtn.onclick = () => { pageMessage = null; renderPage(); };

    document.querySelectorAll('[data-rsvp]').forEach(btn => {
      btn.onclick = async () => {
        try {
          await toggleRsvp(Number(btn.dataset.rsvp));
          pageMessage = null;
        } catch (err) {
          pageMessage = { type: 'error', text: err.message };
        }
        renderPage();
      };
    });

    // ---- ⋮ options menu (leader only) ----
    document.querySelectorAll('[data-menu-toggle]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        const id = Number(btn.dataset.menuToggle);
        openMenuSessionId = openMenuSessionId === id ? null : id;
        renderPage();
      };
    });

    // Close the menu on any other click within the page.
    container.onclick = e => {
      if (openMenuSessionId !== null && !e.target.closest('.menu-wrapper')) {
        openMenuSessionId = null;
        renderPage();
      }
    };

    document.querySelectorAll('[data-edit]').forEach(btn => {
      btn.onclick = async e => {
        e.stopPropagation();
        const session = await DB.sessions.find(Number(btn.dataset.edit));
        if (!session) return;
        editingSession = session;
        formError = '';
        openMenuSessionId = null;
        modalOpen = true;
        renderPage();
      };
    });

    document.querySelectorAll('[data-delete]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        confirmDeleteId = Number(btn.dataset.delete);
        openMenuSessionId = null;
        renderPage();
      };
    });

    document.querySelectorAll('[data-attendance]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        attendanceSessionId = Number(btn.dataset.attendance);
        attendanceDraft = {};
        openMenuSessionId = null;
        renderPage();
      };
    });

    // ---- Schedule / edit modal ----
    if (modalOpen) {
      const backdrop = document.getElementById('session-modal-backdrop');
      backdrop.onclick = e => { if (e.target === backdrop) { modalOpen = false; editingSession = null; renderPage(); } };
      document.getElementById('s-cancel').onclick = () => { modalOpen = false; editingSession = null; renderPage(); };

      document.getElementById('session-form').onsubmit = async e => {
        e.preventDefault();
        const title = document.getElementById('s-title').value;
        const description = document.getElementById('s-description').value;
        const location = document.getElementById('s-location').value;
        const date = document.getElementById('s-date').value;
        const time = document.getElementById('s-time').value;
        try {
          if (editingSession) {
            await updateSession(editingSession.id, { title, description, location, date, time });
          } else {
            await createSession(
              Number(document.getElementById('s-group').value),
              title, description, location, date, time
            );
          }
          modalOpen = false;
          editingSession = null;
          formError = '';
          renderPage();
        } catch (err) {
          formError = err.message;
          renderPage();
        }
      };
    }

    // ---- Delete confirmation modal ----
    if (confirmDeleteId) {
      const backdrop = document.getElementById('delete-confirm-backdrop');
      backdrop.onclick = e => { if (e.target === backdrop) { confirmDeleteId = null; renderPage(); } };
      document.getElementById('confirm-delete-cancel').onclick = () => { confirmDeleteId = null; renderPage(); };
      document.getElementById('confirm-delete-yes').onclick = async () => {
        const id = confirmDeleteId;
        try {
          await deleteSession(id);
          pageMessage = { type: 'success', text: 'Session deleted.' };
        } catch (err) {
          pageMessage = { type: 'error', text: err.message };
        }
        confirmDeleteId = null;
        renderPage();
      };
    }

    // ---- Attendance modal ----
    if (attendanceSessionId) {
      const backdrop = document.getElementById('attendance-modal-backdrop');
      backdrop.onclick = e => { if (e.target === backdrop) { attendanceSessionId = null; attendanceDraft = {}; renderPage(); } };
      document.getElementById('attendance-cancel').onclick = () => {
        attendanceSessionId = null; attendanceDraft = {}; renderPage();
      };

      document.querySelectorAll('[data-attend-member]').forEach(cb => {
        cb.onchange = () => { attendanceDraft[Number(cb.dataset.attendMember)] = cb.checked; };
      });

      document.getElementById('attendance-save').onclick = async () => {
        const sid = attendanceSessionId;
        const session = await DB.sessions.find(sid);
        const uid = _currentUserId();
        const isLeader = uid === session.createdBy;
        const members = await _groupMembers(session.groupId);
        const rosterMembers = isLeader
          ? members.filter(m => m.id !== session.createdBy)
          : members.filter(m => m.id === session.createdBy);
        const existingRecords = await _attendanceFor(sid);
        try {
          for (const m of rosterMembers) {
            const existingRecord = existingRecords.find(a => a.userId === m.id);
            const present = attendanceDraft.hasOwnProperty(m.id)
              ? attendanceDraft[m.id]
              : !!(existingRecord && existingRecord.present);
            await setAttendance(sid, m.id, present);
          }
          attendanceSessionId = null;
          attendanceDraft = {};
          pageMessage = { type: 'success', text: 'Attendance saved.' };
          renderPage();
        } catch (err) {
          pageMessage = { type: 'error', text: err.message };
          renderPage();
        }
      };
    }
  }

  // ============ PUBLIC API ============
  return {
    renderPage,
  };
})();
