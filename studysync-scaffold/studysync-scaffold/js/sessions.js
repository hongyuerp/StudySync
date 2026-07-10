/* ============================================================
   SESSIONS.JS — MEMBER 3'S FEATURE
   ============================================================
   Screen: Sessions (Screen 4 in wireframes)
   Owner: Member 3
   👉 Follows the same IIFE + public API pattern as auth.js.

   RULES (per team decision):
     - Only the GROUP LEADER (the group's ownerId) can schedule
       a session for that group. The "+ Schedule Session" modal
       only lists groups the current user leads.
     - Any group member can RSVP "Going" / cancel their RSVP on
       an upcoming session.
     - Only the GROUP LEADER can mark attendance — for every
       member of the group, not just themselves. This is a
       roll-call the leader takes after/during the session.
     - Only the GROUP LEADER can delete a session they created.

   DATA MODEL:
     DB.sessions   → { id, groupId, title, description, location, date, time, createdBy, createdAt }
     DB.rsvps      → { id, sessionId, userId, status }              status: 'going'
     DB.attendance → { id, sessionId, userId, present, markedBy, markedAt }

   Deleting a session also removes its rsvps and attendance records.

   Public API (called from app.js):
     - Sessions.renderPage()
   ============================================================ */

const Sessions = (function () {

  // ============ INTERNAL STATE ============
  let modalOpen = false;              // schedule-session modal
  let formError = '';
  let attendanceSessionId = null;     // id of session whose attendance modal is open
  let attendanceDraft = {};           // userId -> boolean, local edits before Save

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

  function _todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function _isLeader(groupId) {
    const g = DB.groups.find(groupId);
    return !!g && g.ownerId === _currentUserId();
  }

  // Groups the current user leads (owns) — the only groups they may schedule for
  function _myLeaderGroups() {
    const uid = _currentUserId();
    return DB.groups.where(g => g.ownerId === uid);
  }

  // Groups the current user belongs to at all (leader or regular member)
  function _myGroupIds() {
    const uid = _currentUserId();
    return DB.memberships.where(m => m.userId === uid).map(m => m.groupId);
  }

  function _groupMembers(groupId) {
    return DB.memberships.where(m => m.groupId === groupId)
      .map(m => DB.users.find(m.userId))
      .filter(Boolean);
  }

  function _myRsvp(sessionId) {
    const uid = _currentUserId();
    return DB.rsvps.where(r => r.sessionId === sessionId && r.userId === uid)[0] || null;
  }

  function _goingCount(sessionId) {
    return DB.rsvps.where(r => r.sessionId === sessionId && r.status === 'going').length;
  }

  function _attendanceFor(sessionId) {
    return DB.attendance.where(a => a.sessionId === sessionId);
  }

  // ============ ACTIONS ============

  function createSession(groupId, title, description, location, date, time) {
    if (!_isLeader(groupId)) {
      throw new Error('Only the group leader can schedule sessions for this group');
    }
    if (!title || !title.trim()) throw new Error('Session title is required');
    if (!date || !time) throw new Error('Date and time are required');

    const uid = _currentUserId();
    const session = DB.sessions.create({
      groupId,
      title: title.trim(),
      description: (description || '').trim(),
      location: (location || '').trim(),
      date,
      time,
      createdBy: uid,
    });
    // Auto-RSVP the leader as going
    DB.rsvps.create({ sessionId: session.id, userId: uid, status: 'going' });
    return session;
  }

  function deleteSession(id) {
    const session = DB.sessions.find(id);
    if (!session) return;
    if (!_isLeader(session.groupId)) {
      throw new Error('Only the group leader can delete this session');
    }
    DB.sessions.removeWhere(s => s.id === id);
    DB.rsvps.removeWhere(r => r.sessionId === id);
    DB.attendance.removeWhere(a => a.sessionId === id);
  }

  // Member-facing: toggle own "Going" RSVP
  function toggleRsvp(sessionId) {
    const uid = _currentUserId();
    const existing = _myRsvp(sessionId);
    if (existing) {
      DB.rsvps.removeWhere(r => r.id === existing.id);
    } else {
      DB.rsvps.create({ sessionId, userId: uid, status: 'going' });
    }
  }

  // Leader-only: mark a single member present/absent for a session
  function setAttendance(sessionId, userId, present) {
    const session = DB.sessions.find(sessionId);
    if (!session) return;
    if (!_isLeader(session.groupId)) {
      throw new Error('Only the group leader can mark attendance');
    }
    const uid = _currentUserId();
    const existing = DB.attendance.where(a => a.sessionId === sessionId && a.userId === userId)[0];
    if (existing) {
      DB.attendance.update(existing.id, { present, markedBy: uid, markedAt: new Date().toISOString() });
    } else {
      DB.attendance.create({ sessionId, userId, present, markedBy: uid, markedAt: new Date().toISOString() });
    }
  }

  // ============ RENDER ============

  function renderPage() {
    const container = document.getElementById('main-content');
    const uid = _currentUserId();
    const myGroupIds = _myGroupIds();
    const leaderGroups = _myLeaderGroups();
    const canSchedule = leaderGroups.length > 0;

    const mySessions = DB.sessions.where(s => myGroupIds.includes(s.groupId));
    const today = _todayStr();
    const upcoming = mySessions
      .filter(s => s.date >= today)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const past = mySessions
      .filter(s => s.date < today)
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

    container.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div>
            <h3>Sessions</h3>
            <p style="color:var(--muted);font-size:13px;margin-top:2px;">${upcoming.length} upcoming · ${past.length} past</p>
          </div>
          <button class="btn btn-primary" id="new-session-btn" ${canSchedule ? '' : 'disabled'} title="${canSchedule ? '' : 'Only a group leader can schedule sessions'}">+ Schedule Session</button>
        </div>

        ${!canSchedule ? `
          <div class="card" style="margin-bottom:18px;background:#FEF3C7;border-color:#FCD34D;color:#78350F;">
            ⓘ Only a group's leader can schedule its sessions. Lead your own group, or ask your group leader to schedule one.
          </div>
        ` : ''}

        <div class="card" style="margin-bottom:20px;">
          <div class="section-title">Upcoming sessions</div>
          ${upcoming.length === 0
        ? '<div class="empty"><div class="icon">📅</div><p>No upcoming sessions</p></div>'
        : upcoming.map(s => _renderSessionItem(s, uid, true)).join('')}
        </div>

        ${past.length > 0 ? `
          <div class="card">
            <div class="section-title">Past sessions</div>
            ${past.map(s => _renderSessionItem(s, uid, false)).join('')}
          </div>
        ` : ''}
      </div>

      ${modalOpen ? _renderScheduleModal(leaderGroups) : ''}
      ${attendanceSessionId ? _renderAttendanceModal(attendanceSessionId) : ''}
    `;

    _wireEvents();
  }

  function _renderSessionItem(s, uid, isUpcoming) {
    const g = DB.groups.find(s.groupId);
    const leader = _isLeader(s.groupId);
    const rsvp = _myRsvp(s.id);
    const going = !!rsvp;
    const goingCount = _goingCount(s.id);
    const attendance = _attendanceFor(s.id);
    const presentCount = attendance.filter(a => a.present).length;
    const iAttended = attendance.some(a => a.userId === uid && a.present);
    const d = new Date(s.date + 'T00:00');

    return `
      <div class="session-item">
        <div class="session-date-box">
          <div class="day">${d.getDate()}</div>
          <div class="mon">${d.toLocaleString('en', { month: 'short' })}</div>
        </div>
        <div class="session-info">
          <h4>${_escape(s.title)}
            ${going && isUpcoming ? '<span class="badge badge-green">Going</span>' : ''}
            ${!isUpcoming && iAttended ? '<span class="badge badge-green">Attended</span>' : ''}
          </h4>
          <p><strong>${_escape(g ? g.name : '')}</strong> · ${s.time}</p>
          ${s.location ? `<p>📍 ${_escape(s.location)}</p>` : ''}
          ${s.description ? `<p style="font-style:italic;margin-top:2px;">${_escape(s.description)}</p>` : ''}
          <p style="font-size:11px;color:var(--muted);margin-top:4px;">
            ${goingCount} going${!isUpcoming ? ` · ${presentCount} attended` : ''}
          </p>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end;">
          ${isUpcoming ? `
            <button class="btn btn-sm ${going ? 'btn-secondary' : 'btn-primary'}" data-rsvp="${s.id}">
              ${going ? 'Cancel RSVP' : 'Going'}
            </button>
          ` : ''}
          ${leader ? `<button class="btn btn-sm btn-outline" data-attendance="${s.id}">Mark attendance</button>` : ''}
          ${leader ? `<button class="btn btn-sm btn-secondary" data-delete="${s.id}" title="Delete">🗑</button>` : ''}
        </div>
      </div>
    `;
  }

  function _renderScheduleModal(leaderGroups) {
    return `
      <div class="modal-backdrop" id="session-modal-backdrop">
        <div class="modal">
          <h3>Schedule a Session</h3>
          ${formError ? `<div class="error-msg">${_escape(formError)}</div>` : ''}
          <form id="session-form">
            <div class="form-group">
              <label>Group (you lead)</label>
              <select id="s-group" required>
                ${leaderGroups.map(g => `<option value="${g.id}">${_escape(g.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label>Session title</label>
              <input id="s-title" placeholder="e.g. Midterm revision" required />
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Date</label>
                <input id="s-date" type="date" value="${_todayStr()}" required />
              </div>
              <div class="form-group">
                <label>Time</label>
                <input id="s-time" type="time" value="14:00" required />
              </div>
            </div>
            <div class="form-group">
              <label>Location</label>
              <input id="s-location" placeholder="Library Level 3 / Zoom link" />
            </div>
            <div class="form-group">
              <label>Description</label>
              <textarea id="s-description" placeholder="What will you cover?"></textarea>
            </div>
            <div style="display:flex;gap:10px;">
              <button type="submit" class="btn btn-primary">Create session</button>
              <button type="button" class="btn btn-secondary" id="s-cancel">Cancel</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function _renderAttendanceModal(sessionId) {
    const session = DB.sessions.find(sessionId);
    if (!session) return '';
    const group = DB.groups.find(session.groupId);
    const members = _groupMembers(session.groupId);
    const existing = _attendanceFor(sessionId);

    return `
      <div class="modal-backdrop" id="attendance-modal-backdrop">
        <div class="modal">
          <h3>Mark Attendance</h3>
          <p style="font-size:13px;color:var(--muted);margin-bottom:16px;">
            ${_escape(session.title)} · ${_escape(group ? group.name : '')}
          </p>
          <div style="display:flex;flex-direction:column;gap:2px;max-height:320px;overflow-y:auto;">
            ${members.map(m => {
      const existingRecord = existing.find(a => a.userId === m.id);
      const checked = attendanceDraft.hasOwnProperty(m.id)
        ? attendanceDraft[m.id]
        : !!(existingRecord && existingRecord.present);
      return `
                <label style="display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid var(--border);cursor:pointer;">
                  <input type="checkbox" data-attend-member="${m.id}" ${checked ? 'checked' : ''} style="width:16px;height:16px;" />
                  <div class="avatar">${_initials(m.name)}</div>
                  <span style="font-size:13px;">${_escape(m.name)}${m.id === session.createdBy ? ' <span class="badge badge-gray">Leader</span>' : ''}</span>
                </label>
              `;
    }).join('')}
          </div>
          <div style="display:flex;gap:10px;margin-top:18px;">
            <button class="btn btn-primary" id="attendance-save">Save attendance</button>
            <button class="btn btn-secondary" id="attendance-cancel">Cancel</button>
          </div>
        </div>
      </div>
    `;
  }

  // ============ EVENTS ============

  function _wireEvents() {
    const newBtn = document.getElementById('new-session-btn');
    if (newBtn && !newBtn.disabled) {
      newBtn.onclick = () => { formError = ''; modalOpen = true; renderPage(); };
    }

    document.querySelectorAll('[data-rsvp]').forEach(btn => {
      btn.onclick = () => { toggleRsvp(Number(btn.dataset.rsvp)); renderPage(); };
    });

    document.querySelectorAll('[data-delete]').forEach(btn => {
      btn.onclick = () => {
        if (window.confirm('Delete this session? This also clears its RSVPs and attendance.')) {
          deleteSession(Number(btn.dataset.delete));
          renderPage();
        }
      };
    });

    document.querySelectorAll('[data-attendance]').forEach(btn => {
      btn.onclick = () => {
        attendanceSessionId = Number(btn.dataset.attendance);
        attendanceDraft = {};
        renderPage();
      };
    });

    // ---- Schedule modal ----
    if (modalOpen) {
      const backdrop = document.getElementById('session-modal-backdrop');
      backdrop.onclick = e => { if (e.target === backdrop) { modalOpen = false; renderPage(); } };
      document.getElementById('s-cancel').onclick = () => { modalOpen = false; renderPage(); };

      document.getElementById('session-form').onsubmit = e => {
        e.preventDefault();
        try {
          createSession(
            Number(document.getElementById('s-group').value),
            document.getElementById('s-title').value,
            document.getElementById('s-description').value,
            document.getElementById('s-location').value,
            document.getElementById('s-date').value,
            document.getElementById('s-time').value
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

      document.getElementById('attendance-save').onclick = () => {
        const sid = attendanceSessionId;
        const session = DB.sessions.find(sid);
        const members = _groupMembers(session.groupId);
        try {
          members.forEach(m => {
            const existingRecord = _attendanceFor(sid).find(a => a.userId === m.id);
            const present = attendanceDraft.hasOwnProperty(m.id)
              ? attendanceDraft[m.id]
              : !!(existingRecord && existingRecord.present);
            setAttendance(sid, m.id, present);
          });
          attendanceSessionId = null;
          attendanceDraft = {};
          renderPage();
        } catch (err) {
          window.alert(err.message);
        }
      };
    }
  }

  // ============ PUBLIC API ============
  return {
    renderPage,
  };
})();