'use strict';
/*
 * db.js is written for the browser (bare `window` / `localStorage`
 * references, no module.exports). To unit test it in Node without adding
 * a browser-emulation dependency, we compile its source into a function
 * whose parameters shadow `window` and `localStorage`, then call it with
 * fakes. No real network calls, no real Supabase project touched.
 */
const fs = require('node:fs');
const path = require('node:path');

const DB_SOURCE_PATH = path.join(__dirname, '..', '..', 'js', 'db.js');

function makeFakeLocalStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    __store: store,
  };
}

/**
 * A minimal in-memory stand-in for the subset of the Supabase JS client
 * that db.js actually calls: from().select()/.insert()/.update()/.delete(),
 * .eq(), .maybeSingle(), .single(), and awaiting the builder directly
 * (Supabase's real builders are thenable).
 */
function makeFakeSupabase(seed = {}) {
  const tables = {};
  for (const [name, rows] of Object.entries(seed)) {
    tables[name] = rows.map((r) => ({ ...r }));
  }
  let nextId = 1;

  function from(table) {
    if (!tables[table]) tables[table] = [];
    let filter = null;
    let insertPayload = null;
    let updatePayload = null;
    let isDelete = false;
    let isSelect = false;

    const builder = {
      select() {
        isSelect = true;
        return builder;
      },
      insert(payload) {
        insertPayload = payload;
        return builder;
      },
      update(payload) {
        updatePayload = payload;
        return builder;
      },
      delete() {
        isDelete = true;
        return builder;
      },
      eq(field, value) {
        filter = (row) => row[field] === value;
        return builder;
      },
      neq() {
        return builder;
      },
      async maybeSingle() {
        const rows = tables[table].filter(filter || (() => true));
        return { data: rows[0] ? { ...rows[0] } : null, error: null };
      },
      async single() {
        if (insertPayload) {
          const record = { id: nextId++, created_at: new Date().toISOString(), ...insertPayload };
          tables[table].push(record);
          return { data: { ...record }, error: null };
        }
        if (updatePayload) {
          const idx = tables[table].findIndex(filter || (() => false));
          if (idx === -1) return { data: null, error: { message: 'row not found' } };
          tables[table][idx] = { ...tables[table][idx], ...updatePayload };
          return { data: { ...tables[table][idx] }, error: null };
        }
        return { data: null, error: { message: 'unsupported single() call in fake' } };
      },
      // Supabase's real query builders are PromiseLike, so `await
      // supabase.from(t).select('*')` resolves without an explicit
      // terminal call — db.js's all()/remove() rely on exactly this.
      then(resolve, reject) {
        try {
          if (isDelete) {
            tables[table] = tables[table].filter((row) => !(filter && filter(row)));
            return resolve({ error: null });
          }
          if (isSelect) {
            const rows = tables[table].filter(filter || (() => true));
            return resolve({ data: rows.map((r) => ({ ...r })), error: null });
          }
          return resolve({ data: null, error: null });
        } catch (err) {
          return reject ? reject(err) : Promise.reject(err);
        }
      },
    };
    return builder;
  }

  return { createClient: () => ({ from }), __tables: tables };
}

/**
 * Loads a fresh instance of DB.js against the given fake Supabase client
 * and localStorage. Each call re-evaluates the source, so tests don't
 * leak state into one another.
 */
function loadDB({ supabase, localStorage } = {}) {
  const source = fs.readFileSync(DB_SOURCE_PATH, 'utf8');
  const factory = new Function(
    'window',
    'localStorage',
    `${source}\nreturn DB;`
  );
  const fakeWindow = { CONFIG: null, supabase: supabase || makeFakeSupabase() };
  return factory(fakeWindow, localStorage || makeFakeLocalStorage());
}

module.exports = { loadDB, makeFakeSupabase, makeFakeLocalStorage };
