import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  calendarDateKey, calendarSessionGroups, exerciseProgress, lastTime, latestWeight, muscleOverlap,
  nextDayAfter, overallProgress, progressGroups, sessionDateForInput,
  sessionSets, sortedWeightEntries, startOfWeek, updateSession, updateWeight, weekEnd,
  swapHistory, weeklySets, weeklySetTarget, weightValue
} from './frontend/calculations.mjs';

assert.equal(sessionSets({ exercises: [{ sets: [{}, {}] }, { sets: [{}] }] }), 0);
assert.equal(sessionSets({ exercises: [{ sets: [{ w: '135' }, { r: '8' }, { done: true }] }] }), 2);
assert.equal(sessionSets({}), 0);

const days = ['A', 'B', 'C'];
assert.deepEqual(days.map(day => nextDayAfter(days, day)), ['B', 'C', 'A'], 'finished workouts advance through the program order');
assert.equal(nextDayAfter(['D', 'A'], 'D'), 'A', 'rotation follows custom program order');

const start = startOfWeek(new Date(2026, 0, 8));
assert.equal(calendarDateKey(start), '2026-01-05');
const workoutWithSet = date => ({ date, exercises: [{ sets: [{ w: '135' }, {}] }] });
assert.equal(weeklySets([
  workoutWithSet(new Date(2026, 0, 4, 23, 59)),
  workoutWithSet(new Date(2026, 0, 5, 0, 0)),
  workoutWithSet(new Date(2026, 0, 11, 23, 59)),
  workoutWithSet(new Date(2026, 0, 12, 0, 0))
], start, weekEnd(start)), 2, 'weekly volume counts completed sets from local Monday through Sunday');
assert.equal(weeklySetTarget({ A: [{ sets: 3 }], B: [], C: [{ sets: 4 }] }, days), 7);

assert.equal(weightValue('180.5'), 180.5, 'positive decimal weights are accepted');
assert.equal(weightValue('0'), null, 'zero weights are rejected');
assert.equal(weightValue('-1'), null, 'negative weights are rejected');
assert.equal(weightValue('nope'), null, 'non-numeric weights are rejected');
const entries = sortedWeightEntries([
  { id: 3, date: '2026-01-05', weight: 181 },
  { id: 1, date: '2025-12-20', weight: 185 },
  { id: 2, date: '2026-01-05', weight: 180 }
]);
assert.deepEqual(entries.map(entry => entry.weight), [185, 180, 181], 'historical entries sort by date and retain same-day logs');
assert.equal(latestWeight(entries).weight, 181, 'the latest dated weight supplies the placeholder');
const updatedEntries = updateWeight(entries, 2, entry => { entry.weight = 179.5; entry.date = '2026-01-06'; });
assert.equal(updatedEntries.find(entry => entry.id === 2).weight, 179.5, 'previously logged weights can be updated');

const sessions = [
  { date: '2026-01-12T12:00:00Z', day: 'A', exercises: [{ name: 'Bench Press', sets: [{ w: '80', r: '6' }, { w: '80', r: '5' }, { w: '80', r: '5' }] }] },
  { date: '2026-01-05T12:00:00Z', day: 'A', exercises: [{ name: 'Bench Press', sets: [{ w: '75', r: '8' }, { w: '75', r: '7' }, { w: '75', r: '7' }] }] },
  { date: '2026-01-19T12:00:00Z', day: 'A', exercises: [{ name: 'Bench Press', sets: [{ w: '85', r: '5' }, { w: '', r: '' }, { w: '85', r: '4' }] }] }
];
const bench = exerciseProgress(progressGroups(sessions)[0]);
assert.deepEqual(bench.points.slice(0, 2).map(point => point.average), [75, 80], 'weight, not tonnage or estimated strength, drives the line');
assert.deepEqual(bench.points[0].sets.map(set => set.r), [8, 7, 7], 'reps remain available for point details');
assert.equal(bench.points[2].sets[1].value, 80, 'a missing set carries its prior value');
assert.equal(bench.points[2].sets[1].carried, true, 'carried values are marked');
assert.equal(Math.round(bench.points[2].average * 100) / 100, 83.33, 'carried values count in the average');

const repsOnly = exerciseProgress(progressGroups([
  { date: '2026-01-05T12:00:00Z', exercises: [{ name: 'Pull-ups', sets: [{ w: '', r: '8' }, { r: '7' }] }] },
  { date: '2026-01-12T12:00:00Z', exercises: [{ name: 'pull-ups', sets: [{ r: '9' }, { r: '8' }] }] }
])[0]);
assert.equal(repsOnly.mode, 'reps', 'reps-only exercises fall back to reps');
assert.deepEqual(repsOnly.points.map(point => point.average), [7.5, 8.5]);

const overallGroups = progressGroups([
  { date: '2026-01-05T12:00:00Z', exercises: [{ name: 'Bench', sets: [{ w: 75, r: 8 }] }, { name: 'Row', sets: [{ w: 100, r: 8 }] }, { name: 'Pull-ups', sets: [{ r: 8 }] }] },
  { date: '2026-01-12T12:00:00Z', exercises: [{ name: 'bench', sets: [{ w: 80, r: 5 }] }, { name: 'Row', sets: [{ w: 110, r: 5 }] }, { name: 'Pull-ups', sets: [{ r: 9 }] }] }
]);
assert.equal(overallGroups.length, 3, 'legacy sessions without a day still group by normalized name');
const overall = overallProgress(overallGroups);
assert.equal(overall.exercises, 2, 'reps-only exercises are excluded from the overall weight index');
assert.equal(overall.points[0].value, 100, 'overall index begins at 100');
assert.equal(Math.round(overall.points[1].value * 100) / 100, 108.33, 'overall index averages normalized exercise weight changes');

const dayGroups = progressGroups([
  { day: 'A', date: '2026-01-05T12:00:00Z', exercises: [{ name: 'Bench', sets: [{ w: 100, r: 8 }, { w: 95, r: 8 }] }] },
  { day: 'B', date: '2026-01-06T12:00:00Z', exercises: [{ name: 'Bench', sets: [{ w: 60, r: 8 }, {}] }] },
  { day: 'A', date: '2026-01-12T12:00:00Z', exercises: [{ name: 'bench', sets: [{ w: 110, r: 8 }, {}] }] }
]);
assert.equal(dayGroups.length, 2, 'same exercise on different program days gets separate progress');
const dayA = exerciseProgress(dayGroups.find(group => group.day === 'A'));
const dayB = exerciseProgress(dayGroups.find(group => group.day === 'B'));
assert.equal(dayA.points[1].sets[1].value, 95, 'missing sets carry forward from the same day');
assert.deepEqual(dayB.points.map(point => [point.average, point.sets[1]]), [[60, null]], 'sets never carry over from another day');
assert.equal(overallProgress(dayGroups).points[0].value, 100, 'each program day has its own baseline');

const edgeGroups = progressGroups([
  { date: 'bad date', exercises: [{ name: 'Ignored', sets: [{ w: 50, r: 5 }] }] },
  { date: '2026-01-05T12:00:00Z', exercises: [{ name: 'Legacy', sets: [{ w: '50', r: '8' }, { w: 'nope', r: '7' }] }, { name: 'Renamed', sets: [] }] },
  { date: '2026-01-12T12:00:00Z', exercises: [{ name: 'Legacy', sets: [{ w: '', r: '' }, { w: '', r: '' }] }, { name: 'Different name', sets: [{ w: 60, r: 6 }] }] }
]);
const legacy = exerciseProgress(edgeGroups.find(group => group.name === 'Legacy'));
assert.equal(legacy.points.length, 1, 'fully blank and invalid sessions do not fabricate progress points');
assert.equal(legacy.points[0].sets.length, 2, 'legacy compact arrays remain readable as contiguous set positions');
assert.notEqual(edgeGroups.find(group => group.name === 'Renamed'), edgeGroups.find(group => group.name === 'Different name'), 'renamed exercises remain separate trends');

const activeWorkout = { id: 3, day: 'A', date: '2026-01-20T12:00:00Z' };
const priorSessions = [
  {id:1,day:'A',date:'2026-01-05T12:00:00Z',exercises:[{name:'Bench',sets:[{w:'100'}],note:'first cue'}]},
  {id:3,day:'A',date:'2026-01-20T12:00:00Z',exercises:[{name:'Bench',sets:[{w:'110'}],note:'current cue'}]},
  {id:2,day:'A',date:'2026-01-12T12:00:00Z',exercises:[{name:'Bench',sets:[{}],note:'latest cue'}]},
  {id:4,day:'B',date:'2026-01-19T12:00:00Z',exercises:[{name:'Bench',sets:[{w:'65'}],note:'day B cue'}]}
];
assert.equal(lastTime(priorSessions, activeWorkout, 'A', 'Bench').note, 'latest cue', 'previous notes use the latest earlier session on the same day');
assert.deepEqual(lastTime(priorSessions, activeWorkout, 'B', 'Bench').sets, [{w:'65'}], 'prior sets use the selected program day');
assert.equal(lastTime(priorSessions, activeWorkout, 'C', 'Bench'), null, 'no prior entry is shown for an unlogged day');

const olderSwaps = [
  {id:11,day:'A',date:'2026-01-05',exercises:[{name:'Extensions',sets:[{w:'50',r:'8'},{w:'40',r:'12'}]}, {name:'Dips',sets:[{r:'12'}]}]},
  {id:12,day:'B',date:'2026-01-10',exercises:[{name:' extensions ',sets:[{w:'45',r:'15'}]}, {name:'Dips',sets:[{r:'8'}]}]},
  {id:13,day:'C',date:'2026-01-12',exercises:[{name:'Extensions',sets:[{w:'50',r:'9'},{w:'40',r:'10'}]}, {name:'Never logged',sets:[{}]}]},
  {id:3,day:'A',date:'2026-01-19',exercises:[{name:'Extensions',sets:[{w:'99',r:'9'}],swapped:true}]}
];
let swaps = swapHistory(olderSwaps, activeWorkout);
assert.deepEqual(swaps.get('extensions').previous.sets, [{w:'50',r:'9'},{w:'40',r:'10'}]);
assert.deepEqual(swaps.get('dips').previous.sets, [{r:'12'}]);
assert.equal(swaps.has('never logged'), false);
swaps = swapHistory(olderSwaps.concat(
  {id:14,day:'A',date:'2026-01-14',exercises:[{name:'Extensions',sets:[{w:'45',r:'10'}],swapped:true}]},
  {id:15,day:'B',date:'2026-01-16',exercises:[{name:'Extensions',sets:[{w:'35',r:'8'}],swapped:true}]},
  {id:16,day:'A',date:'2026-01-18',exercises:[{name:'Extensions',sets:[{}],note:'No sets',swapped:true}]}
), activeWorkout);
assert.deepEqual(swaps.get('extensions').previous.sets, [{w:'35',r:'8'}]);
const pushdown = {primary:['triceps'],secondary:[]};
assert.deepEqual(muscleOverlap(pushdown, {primary:['triceps'],secondary:['triceps']}), {count:1,primary:1});
assert.deepEqual(muscleOverlap(pushdown, {primary:['chest'],secondary:['triceps']}), {count:1,primary:0});

const calendarSessions = calendarSessionGroups([
  { id: 1, date: '2026-01-05T12:00:00' },
  { id: 2, date: '2026-01-05T18:00:00' },
  { id: 3, date: '2026-02-01T12:00:00' },
  { id: 4, date: 'not a date' }
]);
assert.deepEqual(Object.keys(calendarSessions).sort(), ['2026-01-05', '2026-02-01'], 'calendar groups sessions by local date and ignores invalid dates');
assert.equal(calendarSessions['2026-01-05'].length, 2, 'calendar retains multiple sessions on a date');
const redated = sessionDateForInput('2026-02-03', '2026-01-05T12:34:56.789Z');
assert.equal(calendarDateKey(redated), '2026-02-03', 'historical date edits use the selected calendar day');
assert.equal(new Date(redated).getHours(), new Date('2026-01-05T12:34:56.789Z').getHours(), 'historical date edits preserve the local time of day');
assert.equal(sessionDateForInput('2026-02-31', '2026-01-05T12:00:00Z'), '', 'invalid date changes are rejected');

const savedLogs = [{ id: 1, day: 'A', date: '2026-01-01T12:00:00Z', exercises: [{ name: 'Bench', sets: [{ w: '100', r: '5' }] }] }];
const editedLogs = updateSession(savedLogs, 1, session => { session.exercises[0].name = 'Paused Bench'; session.exercises[0].sets[0].r = '6'; });
assert.equal(editedLogs[0].exercises[0].name, 'Paused Bench', 'historical exercise names persist');
assert.equal(editedLogs[0].exercises[0].sets[0].r, '6', 'historical set values persist');
assert.equal(editedLogs[0].day, 'A', 'historical day remains unchanged');
assert.equal(editedLogs[0].date, '2026-01-01T12:00:00Z', 'historical date remains unchanged');

const shell = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
assert.match(shell, /id="mainNav"/);
for (const view of ['home', 'workouts', 'history', 'settings']) {
  assert.match(shell, new RegExp('data-view="' + view + '"'), 'navigation includes the ' + view + ' tab');
}

const styles = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
assert.doesNotMatch(styles, /@keyframes|animation:|transition:/, 'the interface has no CSS animations');
