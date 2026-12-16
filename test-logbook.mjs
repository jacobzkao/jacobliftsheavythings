import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLogbook } from './frontend/logbook.mjs';

test('a stale write retries at the server revision and retains local-only logs', { timeout: 5000 }, async () => {
  const localOnly = { id: 2, day: 'A', exercises: [] };
  const remoteSession = { id: 1, day: 'A', label: 'Remote update', exercises: [] };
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
          state: { program: { A: [], B: [] }, nextDay: 'B', sessions: [remoteSession] }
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
  assert.deepEqual(logbook.loadSessions(), [remoteSession, localOnly]);
  assert.equal(logbook.restTimerEnabled, false);
  assert.equal(Object.hasOwn(retry.state, 'restTimerEnabled'), false);
});
