import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLogbook } from './frontend/logbook.mjs';

test('a stale write retries at the server revision and retains local-only logs', { timeout: 5000 }, async () => {
  const localOnly = { id: 2, day: 'A', exercises: [] };
  const remoteSession = { id: 1, day: 'A', label: 'Remote update', exercises: [] };
  const removedDay = { name: 'Legs', exercises: [] };
  const storage = new Map([
    ['chestlog_sessions_v1', JSON.stringify([{ ...remoteSession, label: 'Local update' }, localOnly])],
    ['chestlog_remote_v1', 'true'],
    ['chestlog_rest_timer_v1', 'false']
  ]);
  const browserStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) };
  const calls = [];
  let finish;
  const retried = new Promise(resolve => { finish = resolve; });
  const logbook = createLogbook({
    storage: browserStorage,
    async request(path, options) {
      calls.push({ path, options });
      if (options.method !== 'PUT') {
        return Response.json({ revision: 4, state: null });
      }

      if (calls.length === 2) {
        return Response.json({
          revision: 5,
          state: { program: { A: [], B: [] }, nextDay: 'B', sessions: [remoteSession], removedDays: { C: removedDay } }
        }, { status: 409 });
      }
      finish();
      return Response.json({ revision: 6 });
    }
  });

  await logbook.connect();
  await retried;
  assert.deepEqual(calls.map(call => call.path), ['/api/state', '/api/state', '/api/state']);
  assert.deepEqual(calls[0].options, { cache: 'no-store' });
  const firstWrite = JSON.parse(calls[1].options.body);
  const retry = JSON.parse(calls[2].options.body);
  assert.equal(firstWrite.revision, 4);
  assert.equal(retry.revision, 5);
  assert.equal(retry.state.nextDay, 'B');
  assert.deepEqual(retry.state.sessions, [remoteSession, localOnly]);
  assert.deepEqual(retry.state.removedDays, { C: removedDay });
  assert.deepEqual(logbook.loadSessions(), [remoteSession, localOnly]);
  assert.equal(logbook.restTimerEnabled, false);
  assert.equal(Object.hasOwn(retry.state, 'restTimerEnabled'), false);
});

test('removed templates survive reload, restore with the same ID, and stay deleted', () => {
  const exercise = { id: 'B-custom', name: 'Squat', sets: 4, repRange: '5–7', rest: 120, primary: ['quad'], secondary: ['glute'] };
  const session = { id: 1, day: 'C', date: '2026-03-01', label: 'Old pull day', exercises: [{ name: 'Row', sets: [{ r: '8' }] }] };
  const older = { ...session, id: 2, date: '2026-02-01', label: 'Older name' };
  const data = new Map([
    ['chestlog_program_v3', JSON.stringify({ A: [], B: [exercise] })],
    ['chestlog_day_names_v1', JSON.stringify({ B: 'Leg day' })],
    ['chestlog_next_day_v1', JSON.stringify('B')],
    ['chestlog_sessions_v1', JSON.stringify([older, session])]
  ]);
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  let logbook = createLogbook({ storage });
  assert.equal(logbook.removedDays.C.name, session.label);
  assert.equal(logbook.removedDays.C.exercises[0].sets, 1);
  assert.equal(logbook.removedDays.C.recovered, true);
  assert.equal(logbook.removeDay('B'), 'A');
  assert.deepEqual(logbook.dayKeys, ['A']);
  assert.equal(logbook.nextDay, 'A');
  assert.equal(logbook.removeDay('A'), undefined);

  logbook = createLogbook({ storage });
  assert.deepEqual(logbook.removedDays.B, { name: 'Leg day', exercises: [exercise] });
  assert.equal(logbook.restoreDay('B'), true);
  assert.deepEqual(logbook.program.B, [exercise]);
  assert.equal(logbook.dayLabel('B'), 'Leg day');
  assert.equal(logbook.removedDays.B, undefined);
  logbook.deleteRemovedDay('C');

  logbook = createLogbook({ storage });
  assert.equal(logbook.removedDays.C, undefined);
  assert.deepEqual(logbook.dayKeys, ['A', 'B']);
  assert.deepEqual(logbook.loadSessions(), [older, session]);
});
