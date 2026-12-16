import { defaultDayLabel } from './calculations.mjs';
import { clone, DEFAULT_PROGRAM, defaultFor } from './program.mjs';

const SESSIONS_KEY = 'chestlog_sessions_v1';
const PROGRAM_KEY = 'chestlog_program_v3';
const DAY_NAMES_KEY = 'chestlog_day_names_v1';
const THEME_KEY = 'chestlog_theme';
const ACTIVE_KEY = 'chestlog_active_v1';
const NEXT_DAY_KEY = 'chestlog_next_day_v1';
const WEIGHT_KEY = 'chestlog_weights_v1';
const REMOTE_READY_KEY = 'chestlog_remote_v1';
const REST_TIMER_KEY = 'chestlog_rest_timer_v1';

function mergeSessions(preferred, fallback) {
  const seen = {};
  return (preferred || []).concat(fallback || []).filter(session => {
    const key = session && (session.id || (session.day + '|' + session.date));
    if (!key || seen[key]) return false;
    return seen[key] = true;
  });
}

function mergeWeights(preferred, fallback) {
  const seen = {};
  return (preferred || []).concat(fallback || []).filter(entry => {
    if (!entry || entry.id === undefined || entry.id === null || seen[entry.id]) return false;
    return seen[entry.id] = true;
  });
}

export function createLogbook({
  storage,
  request = (...args) => fetch(...args),
  isEditing = () => false,
  onRemoteApplied = () => {}
} = {}) {
  function read(key) {
    try {
      const value = (storage ?? globalThis.localStorage).getItem(key);
      return value ? JSON.parse(value) : null;
    } catch {
      return null;
    }
  }

  function write(key, value) {
    try {
      (storage ?? globalThis.localStorage).setItem(key, JSON.stringify(value));
    } catch {
      // Storage may be unavailable or full.
    }
  }

  let program = read(PROGRAM_KEY);
  if (!program || !Object.values(program).some(Array.isArray)) program = clone(DEFAULT_PROGRAM);
  let dayKeys = Object.keys(program).filter(key => Array.isArray(program[key]));
  for (const key of dayKeys) {
    for (const exercise of program[key]) {
      delete exercise.rir;
      const defaults = defaultFor(exercise.id);
      if (!exercise.primary) exercise.primary = defaults ? defaults.primary.slice() : [];
      if (!exercise.secondary) exercise.secondary = defaults ? defaults.secondary.slice() : [];
    }
  }

  let dayNames = Object.assign(Object.create(null), read(DAY_NAMES_KEY));
  let activeWorkout = read(ACTIVE_KEY);
  let nextDay = read(NEXT_DAY_KEY);
  if (!dayKeys.includes(nextDay)) nextDay = dayKeys[0];
  let remoteRevision = null;
  let syncTimer = null;
  let syncing = false;
  let syncQueued = false;
  let pendingRemoteData = null;

  function loadSessions() { return read(SESSIONS_KEY) || []; }
  function loadWeights() { return read(WEIGHT_KEY) || []; }
  function snapshot() {
    return { program, dayNames, nextDay, sessions: loadSessions(), weights: loadWeights(), theme: read(THEME_KEY) || null, activeWorkout: activeWorkout || null };
  }

  function save(key, value) {
    write(key, value);
    scheduleSync();
  }

  function scheduleSync() {
    if (remoteRevision === null) return;
    if (syncing) {
      syncQueued = true;
      return;
    }
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncRemote, 600);
  }

  async function syncRemote() {
    if (syncing || remoteRevision === null) return;
    syncing = true;
    let retry = false;
    try {
      const response = await request('/api/state', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ revision: remoteRevision, state: snapshot() })
      });
      const data = await response.json();
      if (response.status === 409) {
        remoteRevision = data.revision;
        applyRemoteState(data.state);
        retry = true;
      } else if (response.ok) {
        remoteRevision = data.revision;
      }
    } catch {
      // The local cache keeps logging usable offline.
    }
    syncing = false;
    if (retry || syncQueued) {
      syncQueued = false;
      scheduleSync();
    }
  }

  function applyRemoteState(data) {
    if (!data) return;
    const remoteDays = Object.keys(data.program || {});
    if (remoteDays.length && remoteDays.every(key => Array.isArray(data.program[key]))) {
      program = data.program;
      dayKeys = remoteDays;
      dayNames = Object.assign(Object.create(null), data.dayNames);
      write(PROGRAM_KEY, program);
      write(DAY_NAMES_KEY, dayNames);
    }
    if (dayKeys.includes(data.nextDay)) {
      nextDay = data.nextDay;
      write(NEXT_DAY_KEY, nextDay);
    } else if (!dayKeys.includes(nextDay)) {
      nextDay = dayKeys[0];
      write(NEXT_DAY_KEY, nextDay);
    }
    if (Array.isArray(data.sessions)) write(SESSIONS_KEY, mergeSessions(data.sessions, loadSessions()));
    if (Array.isArray(data.weights)) write(WEIGHT_KEY, mergeWeights(data.weights, loadWeights()));
    if (data.theme === 'dark' || data.theme === 'light') write(THEME_KEY, data.theme);
    if (data.activeWorkout === null || data.activeWorkout?.id) {
      activeWorkout = data.activeWorkout;
      write(ACTIVE_KEY, activeWorkout);
    }
    onRemoteApplied();
  }

  function flushPendingRemote() {
    if (!pendingRemoteData) return;
    const data = pendingRemoteData;
    pendingRemoteData = null;
    applyRemoteState(data);
  }

  async function connect() {
    try {
      const response = await request('/api/state', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) return;
      remoteRevision = data.revision;
      if (data.state) {
        if (isEditing()) pendingRemoteData = data.state;
        else applyRemoteState(data.state);
      } else if (!read(REMOTE_READY_KEY)) {
        program = clone(DEFAULT_PROGRAM);
        dayNames = Object.create(null);
        activeWorkout = null;
        dayKeys = Object.keys(program);
        nextDay = dayKeys[0];
        write(PROGRAM_KEY, program);
        write(SESSIONS_KEY, []);
        write(WEIGHT_KEY, []);
        write(ACTIVE_KEY, null);
        write(NEXT_DAY_KEY, nextDay);
        applyRemoteState(snapshot());
      }
      write(REMOTE_READY_KEY, true);
      scheduleSync();
    } catch {
      // A failed connection leaves the browser cache in use.
    }
  }

  return {
    get program() { return program; },
    get dayKeys() { return dayKeys; },
    get dayNames() { return dayNames; },
    get nextDay() { return nextDay; },
    get activeWorkout() { return activeWorkout; },
    get theme() { return read(THEME_KEY); },
    get restTimerEnabled() { return read(REST_TIMER_KEY) !== false; },
    dayLabel: day => dayNames[day] || defaultDayLabel(day),
    loadSessions,
    loadWeights,
    saveSessions: sessions => save(SESSIONS_KEY, sessions),
    saveWeights: weights => save(WEIGHT_KEY, weights),
    saveProgram: () => save(PROGRAM_KEY, program),
    saveDayNames: () => save(DAY_NAMES_KEY, dayNames),
    saveTheme: theme => save(THEME_KEY, theme),
    saveRestTimer: enabled => write(REST_TIMER_KEY, enabled),
    saveActiveWorkout(workout) {
      activeWorkout = workout;
      save(ACTIVE_KEY, activeWorkout);
    },
    saveNextDay(day) {
      nextDay = day;
      save(NEXT_DAY_KEY, nextDay);
    },
    connect,
    flushPendingRemote
  };
}
