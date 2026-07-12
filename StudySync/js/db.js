/* ============================================================
   DB.JS — STORAGE ABSTRACTION LAYER
   ============================================================

   IMPORTANT: All features go through THIS layer for storage.
   Never call localStorage directly in your feature file.

   Why? So we can swap to Supabase later without touching feature code.

   USAGE EXAMPLES:
     const users = DB.users.all();
     const user = DB.users.find(id);
     DB.users.create({ name: 'Alex', email: 'a@b.c' });
     DB.users.update(id, { name: 'Alex Tan' });
     DB.users.remove(id);

     const groupsOfUser = DB.groups.where(g => g.ownerId === userId);
   ============================================================ */

const DB = (function () {

  // Internal storage helpers
  const store = {
    load(key, fallback) {
      try {
        const val = localStorage.getItem('studysync_' + key);
        return val === null ? fallback : JSON.parse(val);
      } catch { return fallback; }
    },
    save(key, val) {
      localStorage.setItem('studysync_' + key, JSON.stringify(val));
    },
  };

  // Generic collection factory — creates .all/.find/.where/.create/.update/.remove
  function collection(name) {
    return {
      all() {
        return store.load(name, []);
      },
      find(id) {
        return this.all().find(x => x.id === id) || null;
      },
      where(predicate) {
        return this.all().filter(predicate);
      },
      create(record) {
        const items = this.all();
        const newItem = { id: Date.now() + Math.floor(Math.random() * 1000), ...record, createdAt: new Date().toISOString() };
        items.push(newItem);
        store.save(name, items);
        return newItem;
      },
      update(id, patch) {
        const items = this.all().map(x => x.id === id ? { ...x, ...patch } : x);
        store.save(name, items);
        return items.find(x => x.id === id) || null;
      },
      remove(id) {
        const items = this.all().filter(x => x.id !== id);
        store.save(name, items);
      },
      removeWhere(predicate) {
        const items = this.all().filter(x => !predicate(x));
        store.save(name, items);
      },
    };
  }

  return {
    // ========== COLLECTIONS ==========
    users:       collection('users'),
    groups:      collection('groups'),
    memberships: collection('memberships'),
    sessions:    collection('sessions'),
    rsvps:       collection('rsvps'),
    attendance:  collection('attendance'),

    // ========== SESSION MANAGEMENT ==========
    // Who is currently logged in?
    currentUserId: {
      get() { return store.load('currentUserId', null); },
      set(id) { store.save('currentUserId', id); },
      clear() { localStorage.removeItem('studysync_currentUserId'); },
    },

    // Helper: get the currently logged-in user object
    currentUser() {
      const id = this.currentUserId.get();
      return id ? this.users.find(id) : null;
    },

    // ========== UTILITIES ==========
    // Wipe everything (useful during testing)
    reset() {
      ['users', 'groups', 'memberships', 'sessions', 'rsvps', 'attendance', 'currentUserId'].forEach(k => {
        localStorage.removeItem('studysync_' + k);
      });
    },
  };
})();
