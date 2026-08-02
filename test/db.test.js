'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadDB, makeFakeSupabase, makeFakeLocalStorage } = require('./helpers/load-db');

describe('DB.formatDateTime', () => {
  test('formats a date with a time', () => {
    const DB = loadDB();
    const out = DB.formatDateTime('2026-03-05', '14:30');
    assert.match(out, /^Thu 5 Mar · 2:30 PM$/);
  });

  test('formats a date without a time', () => {
    const DB = loadDB();
    const out = DB.formatDateTime('2026-03-05', '');
    assert.equal(out, 'Thu 5 Mar');
  });

  test('returns empty string for a missing date', () => {
    const DB = loadDB();
    assert.equal(DB.formatDateTime('', '14:30'), '');
  });
});

describe('DB.formatTime', () => {
  test('midnight is 12:00 AM', () => {
    const DB = loadDB();
    assert.equal(DB.formatTime('00:00'), '12:00 AM');
  });

  test('noon is 12:00 PM', () => {
    const DB = loadDB();
    assert.equal(DB.formatTime('12:00'), '12:00 PM');
  });

  test('afternoon converts correctly', () => {
    const DB = loadDB();
    assert.equal(DB.formatTime('15:05'), '3:05 PM');
  });

  test('empty input returns empty string', () => {
    const DB = loadDB();
    assert.equal(DB.formatTime(''), '');
  });
});

describe('DB.currentUserId', () => {
  test('get() returns null when nothing is stored', () => {
    const DB = loadDB({ localStorage: makeFakeLocalStorage() });
    assert.equal(DB.currentUserId.get(), null);
  });

  test('set() then get() round-trips the id', () => {
    const DB = loadDB({ localStorage: makeFakeLocalStorage() });
    DB.currentUserId.set(42);
    assert.equal(DB.currentUserId.get(), 42);
  });

  test('clear() removes the stored id', () => {
    const DB = loadDB({ localStorage: makeFakeLocalStorage() });
    DB.currentUserId.set(7);
    DB.currentUserId.clear();
    assert.equal(DB.currentUserId.get(), null);
  });
});

describe('DB collections — camelCase/snake_case conversion', () => {
  test('create() converts camelCase fields to snake_case before storing', async () => {
    const fake = makeFakeSupabase({ groups: [] });
    const DB = loadDB({ supabase: fake });

    await DB.groups.create({ name: 'Finals Crew', ownerId: 5 });

    const stored = fake.__tables.groups[0];
    assert.equal(stored.name, 'Finals Crew');
    assert.equal(stored.owner_id, 5);
    assert.equal('ownerId' in stored, false);
  });

  test('create() strips id and created_at from the payload', async () => {
    const fake = makeFakeSupabase({ groups: [] });
    const DB = loadDB({ supabase: fake });

    await DB.groups.create({ id: 999, createdAt: 'should-be-ignored', name: 'X', ownerId: 1 });

    const stored = fake.__tables.groups[0];
    assert.notEqual(stored.id, 999); // real id comes from the "database", not the caller
    assert.equal('created_at' in stored && stored.created_at === 'should-be-ignored', false);
  });

  test('create() returns the record converted back to camelCase', async () => {
    const fake = makeFakeSupabase({ groups: [] });
    const DB = loadDB({ supabase: fake });

    const result = await DB.groups.create({ name: 'Finals Crew', ownerId: 5 });

    assert.equal(result.name, 'Finals Crew');
    assert.equal(result.ownerId, 5);
    assert.equal('owner_id' in result, false);
  });

  test('find() returns a camelCase record when found', async () => {
    const fake = makeFakeSupabase({ groups: [{ id: 1, name: 'A', owner_id: 9 }] });
    const DB = loadDB({ supabase: fake });

    const result = await DB.groups.find(1);
    assert.deepEqual(result, { id: 1, name: 'A', ownerId: 9 });
  });

  test('find() returns null when the row does not exist', async () => {
    const fake = makeFakeSupabase({ groups: [] });
    const DB = loadDB({ supabase: fake });

    assert.equal(await DB.groups.find(404), null);
  });

  test('all() returns every row converted to camelCase', async () => {
    const fake = makeFakeSupabase({
      groups: [
        { id: 1, name: 'A', owner_id: 1 },
        { id: 2, name: 'B', owner_id: 2 },
      ],
    });
    const DB = loadDB({ supabase: fake });

    const result = await DB.groups.all();
    assert.equal(result.length, 2);
    assert.equal(result[0].ownerId, 1);
    assert.equal(result[1].ownerId, 2);
  });

  test('update() merges the patch and returns the updated camelCase record', async () => {
    const fake = makeFakeSupabase({ groups: [{ id: 1, name: 'Old Name', owner_id: 1 }] });
    const DB = loadDB({ supabase: fake });

    const result = await DB.groups.update(1, { name: 'New Name' });
    assert.equal(result.name, 'New Name');
    assert.equal(result.ownerId, 1);
  });

  test('remove() deletes the matching row', async () => {
    const fake = makeFakeSupabase({ groups: [{ id: 1, name: 'A', owner_id: 1 }] });
    const DB = loadDB({ supabase: fake });

    await DB.groups.remove(1);
    assert.equal(fake.__tables.groups.length, 0);
  });

  test('where() filters over all() results client-side', async () => {
    const fake = makeFakeSupabase({
      groups: [
        { id: 1, name: 'A', owner_id: 1 },
        { id: 2, name: 'B', owner_id: 2 },
      ],
    });
    const DB = loadDB({ supabase: fake });

    const mine = await DB.groups.where((g) => g.ownerId === 2);
    assert.equal(mine.length, 1);
    assert.equal(mine[0].name, 'B');
  });
});

describe('DB.currentUser', () => {
  test('returns null when no user is logged in', async () => {
    const DB = loadDB({ localStorage: makeFakeLocalStorage() });
    assert.equal(await DB.currentUser(), null);
  });

  test('looks up the logged-in user by stored id', async () => {
    const fake = makeFakeSupabase({ users: [{ id: 3, name: 'Alex', email: 'a@b.c' }] });
    const DB = loadDB({ supabase: fake, localStorage: makeFakeLocalStorage() });

    DB.currentUserId.set(3);
    const user = await DB.currentUser();
    assert.equal(user.name, 'Alex');
  });
});
