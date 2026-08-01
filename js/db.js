/* ============================================================
   DB.JS — SUPABASE STORAGE LAYER
   ============================================================

   IMPORTANT: All features go through THIS layer for storage.
   Never call supabase directly in your feature file.

   CREDENTIALS:
   Credentials are injected at container start via env vars,
   surfaced on window.CONFIG by /config.js (see index.html).
   For local development (opening index.html directly without
   the container), fallback to hardcoded values so nothing breaks.

   USAGE EXAMPLES:
     const users = await DB.users.all();
     const user  = await DB.users.find(id);
     await DB.users.create({ name: 'Alex', email: 'a@b.c' });
     await DB.users.update(id, { name: 'Alex Tan' });
     await DB.users.remove(id);
     const groupsOfUser = await DB.groups.where(g => g.ownerId === userId);

   ⚠️  Every method is now ASYNC — always use `await`.
   ============================================================ */

// Read credentials from window.CONFIG (populated by /config.js at container
// startup via nginx envsubst). Fallback to hardcoded values for local dev
// convenience — open index.html in a browser directly and it still works.
const SUPABASE_URL = (window.CONFIG && window.CONFIG.SUPABASE_URL) || 'https://ypkvglzqbviwwstimggc.supabase.co';
const SUPABASE_KEY = (window.CONFIG && window.CONFIG.SUPABASE_KEY) || 'sb_publishable_9g4483AMw1SYaacZbUst0Q_C3uOz66U';

const DB = (function () {
  // Initialise the Supabase client
  const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  // ─────────────────────────────────────────────────────────
  // Field naming: our JS code uses camelCase (ownerId, groupId,
  // createdAt), but Postgres uses snake_case (owner_id, group_id,
  // created_at). These helpers convert both ways so feature files
  // don't need to know about the underlying column names.
  // ─────────────────────────────────────────────────────────
  function toSnake(obj) {
    const out = {};
    for (const key in obj) {
      const snake = key.replace(/[A-Z]/g, m => '_' + m.toLowerCase());
      out[snake] = obj[key];
    }
    return out;
  }

  function toCamel(obj) {
    if (!obj) return obj;
    const out = {};
    for (const key in obj) {
      const camel = key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
      out[camel] = obj[key];
    }
    return out;
  }

  function toCamelArray(arr) {
    return (arr || []).map(toCamel);
  }

  // ─────────────────────────────────────────────────────────
  // Generic collection factory — creates async CRUD methods
  // that talk to a specific Supabase table.
  // ─────────────────────────────────────────────────────────
  function collection(tableName) {
    return {
      async all() {
        const { data, error } = await supabase.from(tableName).select('*');
        if (error) { console.error(`DB.${tableName}.all error:`, error); return []; }
        return toCamelArray(data);
      },

      async find(id) {
        const { data, error } = await supabase.from(tableName).select('*').eq('id', id).maybeSingle();
        if (error) { console.error(`DB.${tableName}.find error:`, error); return null; }
        return toCamel(data);
      },

      // Filters happen client-side after fetching — matches Phase 1 behaviour.
      // For a large-scale app you'd translate the predicate into a Supabase
      // query, but that's overkill for our data volumes.
      async where(predicate) {
        const all = await this.all();
        return all.filter(predicate);
      },

      async create(record) {
        const payload = toSnake(record);
        // Remove the id if present — Postgres auto-generates it
        delete payload.id;
        // Remove createdAt — Postgres has a default
        delete payload.created_at;

        const { data, error } = await supabase.from(tableName).insert(payload).select().single();
        if (error) { console.error(`DB.${tableName}.create error:`, error); throw error; }
        return toCamel(data);
      },

      async update(id, patch) {
        const { data, error } = await supabase.from(tableName).update(toSnake(patch)).eq('id', id).select().single();
        if (error) { console.error(`DB.${tableName}.update error:`, error); return null; }
        return toCamel(data);
      },

      async remove(id) {
        const { error } = await supabase.from(tableName).delete().eq('id', id);
        if (error) console.error(`DB.${tableName}.remove error:`, error);
      },

      async removeWhere(predicate) {
        const items = await this.where(predicate);
        for (const item of items) await this.remove(item.id);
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
    // We still use localStorage for "who is currently logged in" because
    // it's local session state, not shared data. Supabase Auth would be
    // the proper answer but that's a bigger migration.
    currentUserId: {
      get() {
        const val = localStorage.getItem('studysync_currentUserId');
        return val === null ? null : JSON.parse(val);
      },
      set(id) { localStorage.setItem('studysync_currentUserId', JSON.stringify(id)); },
      clear() { localStorage.removeItem('studysync_currentUserId'); },
    },

    // Helper: get the currently logged-in user object.
    // Now async because it hits Supabase.
    async currentUser() {
      const id = this.currentUserId.get();
      return id ? await this.users.find(id) : null;
    },

    // ========== FORMATTING HELPERS ==========
    formatDateTime(dateStr, timeStr) {
      if (!dateStr) return '';
      const d = new Date(dateStr + 'T' + (timeStr || '00:00'));
      const weekday = d.toLocaleDateString('en-SG', { weekday: 'short' });
      const day = d.getDate();
      const month = d.toLocaleDateString('en-SG', { month: 'short' });
      if (!timeStr) return `${weekday} ${day} ${month}`;
      let hours = d.getHours();
      const minutes = String(d.getMinutes()).padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      return `${weekday} ${day} ${month} · ${hours}:${minutes} ${ampm}`;
    },

    formatTime(timeStr) {
      if (!timeStr) return '';
      const [h, m] = timeStr.split(':').map(Number);
      const ampm = h >= 12 ? 'PM' : 'AM';
      const hours = h % 12 || 12;
      return `${hours}:${String(m).padStart(2, '0')} ${ampm}`;
    },

    // ========== UTILITIES ==========
    // Wipe everything — useful during testing.
    // WARNING: This deletes ALL data across ALL users. Use carefully.
    async reset() {
      await supabase.from('attendance').delete().neq('id', 0);
      await supabase.from('rsvps').delete().neq('id', 0);
      await supabase.from('sessions').delete().neq('id', 0);
      await supabase.from('memberships').delete().neq('id', 0);
      await supabase.from('groups').delete().neq('id', 0);
      await supabase.from('users').delete().neq('id', 0);
      this.currentUserId.clear();
    },
  };
})();
