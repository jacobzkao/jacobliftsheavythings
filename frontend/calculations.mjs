export function defaultDayLabel(day) {
  return 'day ' + String(day).toLowerCase();
}

export function nextDayAfter(dayKeys, day) {
  const index = dayKeys.indexOf(day);
  return dayKeys[(index + 1 + dayKeys.length) % dayKeys.length];
}

export function weeklySetTarget(program, dayKeys) {
  return dayKeys.reduce((total, day) => total + program[day].reduce((sum, exercise) => sum + exercise.sets, 0), 0);
}

export function setComplete(set){ return !!(set && (set.w || set.r)); }
export function sessionSets(x){ return (x.exercises||[]).reduce(function(total,exercise){ return total+(exercise.sets||[]).filter(setComplete).length; },0); }

export function startOfWeek(d){ var x=new Date(d); var g=x.getDay(); x.setDate(x.getDate()+((g===0?-6:1)-g)); x.setHours(0,0,0,0); return x; }

export function weekEnd(s){ var e=new Date(s); e.setDate(e.getDate()+6); return e; }

export function weeklySets(sessions, start, end) {
  const last = new Date(end.getTime() + 86399999);
  return sessions.reduce((total, session) => {
    const date = new Date(session.date);
    return date >= start && date <= last ? total + sessionSets(session) : total;
  }, 0);
}

export function lastTime(sessions, activeWorkout, day, name){
  var cutoff=activeWorkout?new Date(activeWorkout.date).getTime():Infinity, latest=null;
  sessions.forEach(function(session){
    var date=new Date(session.date).getTime();
    if(session.day!==day || session.id===(activeWorkout&&activeWorkout.id) || isNaN(date) || date>=cutoff) return;
    var hit=(session.exercises||[]).filter(function(exercise){ return exercise.name===name && ((exercise.sets||[]).some(setComplete) || exercise.note); })[0];
    if(hit && (!latest || date>latest.time)) latest={time:date,date:session.date,sets:hit.sets,note:hit.note||''};
  });
  return latest;
}

export function exerciseNameKey(name){
  return String(name ?? '').trim().toLowerCase();
}

export function swapHistory(sessions, activeWorkout){
  const cutoff = new Date(activeWorkout.date).getTime();
  const history = new Map();
  for (const session of sessions){
    const time = new Date(session.date).getTime();
    if (session.id === activeWorkout.id || !(time < cutoff)) continue;
    for (const exercise of session.exercises || []){
      if (typeof exercise?.name !== 'string') continue;
      const key = exerciseNameKey(exercise.name);
      const sets = Array.isArray(exercise.sets) ? exercise.sets : [];
      const hasSets = sets.some(setComplete);
      if (!key || (!hasSets && !String(exercise.note ?? '').trim())) continue;

      let weight = 0, reps = 0;
      for (const set of sets){
        const w = progressNumber(set?.w) || 0, r = progressNumber(set?.r) || 0;
        if (w > weight || (w === weight && r > reps)){
          weight = w;
          reps = r;
        }
      }
      // A logged swap takes precedence over the strongest regular session.
      const rank = hasSets ? (exercise.swapped === true ? 2 : 1) : 0;
      const entry = history.get(key) || {};
      const previous = entry.previous;
      const strength = previous && rank === 1 ? weight - previous.weight || reps - previous.reps : 0;
      if (!previous || (rank - previous.rank || strength || time - previous.time) > 0){
        entry.previous = { sets, note: exercise.note, rank, weight, reps, time };
      }
      if (!entry.latest || time > entry.latest.time) entry.latest = { exercise, time };
      if (typeof exercise.repRange === 'string' && (!entry.targets || time > entry.targets.time)){
        entry.targets = { exercise, time };
      }
      history.set(key, entry);
    }
  }
  return history;
}

export function muscleOverlap(exercise, replacement){
  const muscles = new Set([...(exercise.primary || []), ...(exercise.secondary || [])]);
  const candidates = new Set([...(replacement.primary || []), ...(replacement.secondary || [])]);
  const shared = [...candidates].filter(muscle => muscles.has(muscle));
  const primary = shared.filter(muscle => exercise.primary?.includes(muscle) && replacement.primary?.includes(muscle));
  return { count: shared.length, primary: primary.length };
}

export function updateSession(sessions, id, change){
  return sessions.map(function(session){ if(session.id===id) change(session); return session; });
}
export function calendarDateKey(value){
  var date=new Date(value);
  if(isNaN(date.getTime())) return '';
  return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
}
export function calendarSessionGroups(sessions){
  return (sessions||[]).reduce(function(groups,session){
    var key=calendarDateKey(session.date);
    if(key){ if(!groups[key]) groups[key]=[]; groups[key].push(session); }
    return groups;
  },{});
}
export function sessionDateForInput(value, existing){
  var match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value||'');
  if(!match) return '';
  var old=new Date(existing), year=+match[1], month=+match[2]-1, day=+match[3];
  if(isNaN(old.getTime())) old=new Date();
  var date=new Date(year,month,day,old.getHours(),old.getMinutes(),old.getSeconds(),old.getMilliseconds());
  return date.getFullYear()===year && date.getMonth()===month && date.getDate()===day ? date.toISOString() : '';
}

/* ---------- progress data ---------- */
function progressNumber(value){ var n=Number(value); return isFinite(n) && n>0 ? n : null; }
export function progressKey(day, name){
  var normalized=exerciseNameKey(name || '');
  return normalized ? JSON.stringify([day||null,normalized]) : '';
}
export function progressGroups(sessions){
  var groups={};
  (sessions||[]).slice().sort(function(a,b){ return new Date(a.date)-new Date(b.date); }).forEach(function(session){
    var date=new Date(session.date);
    if(isNaN(date.getTime())) return;
    (session.exercises||[]).forEach(function(ex){
      var key=progressKey(session.day, ex.name);
      if(!key) return;
      if(!groups[key]) groups[key]={key:key,day:session.day,sessions:[]};
      groups[key].name=String(ex.name).trim();
      groups[key].sessions.push({date:date.toISOString(),sets:Array.isArray(ex.sets)?ex.sets:[]});
    });
  });
  return Object.keys(groups).map(function(key){ return groups[key]; }).sort(function(a,b){ return a.name.localeCompare(b.name); });
}
export function exerciseProgress(group){
  var weighted=(group.sessions||[]).some(function(session){ return session.sets.some(function(set){ return progressNumber(set.w)!==null && progressNumber(set.r)!==null; }); });
  var mode=weighted?'weight':'reps', last=[], points=[];
  (group.sessions||[]).forEach(function(session){
    var actual=session.sets.some(function(set){ return mode==='weight' ? progressNumber(set.w)!==null && progressNumber(set.r)!==null : progressNumber(set.r)!==null; });
    if(!actual) return;
    last=last.slice(0,session.sets.length);
    var values=session.sets.map(function(set,i){
      var w=progressNumber(set.w), r=progressNumber(set.r), valid=mode==='weight' ? w!==null && r!==null : r!==null;
      if(valid){ last[i]={value:mode==='weight'?w:r,w:w,r:r,date:session.date}; return {value:last[i].value,w:w,r:r,carried:false}; }
      return last[i] ? {value:last[i].value,w:last[i].w,r:last[i].r,carried:true,date:last[i].date} : null;
    });
    var present=values.filter(function(value){ return value!==null; });
    if(present.length) points.push({date:session.date,sets:values,average:present.reduce(function(sum,value){ return sum+value.value; },0)/present.length});
  });
  return {key:group.key,name:group.name,mode:points.length?mode:'empty',points:points};
}
function progressWeek(date){ var d=new Date(date); var day=d.getDay(); d.setDate(d.getDate()+((day===0?-6:1)-day)); d.setHours(0,0,0,0); return d.getTime(); }
export function overallProgress(groups){
  var exercises=(groups||[]).map(exerciseProgress), weighted=exercises.filter(function(ex){ return ex.mode==='weight' && ex.points.length; });
  var weeks={};
  exercises.forEach(function(ex){ ex.points.forEach(function(point){ weeks[progressWeek(point.date)]=1; }); });
  // ponytail: localStorage history is small; use indexed cursors only if thousands of sessions make this scan slow.
  var points=Object.keys(weeks).map(Number).sort(function(a,b){return a-b;}).map(function(week){
    var end=week+7*86400000-1, indexes=[];
    weighted.forEach(function(ex){
      var current=null;
      ex.points.forEach(function(point){ if(new Date(point.date).getTime()<=end) current=point; });
      if(current) indexes.push(current.average/ex.points[0].average*100);
    });
    return indexes.length ? {date:new Date(week).toISOString(),value:indexes.reduce(function(a,b){return a+b;},0)/indexes.length,count:indexes.length} : null;
  }).filter(Boolean);
  return {points:points,exercises:weighted.length};
}
/* ---------- body weight data ---------- */
export function weightValue(value){ var n=Number(value); return isFinite(n) && n>0 ? n : null; }
export function weightDate(date){
  if(typeof date!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  var d=new Date(date+'T12:00:00');
  return isNaN(d.getTime()) || d.getFullYear()!==+date.slice(0,4) || d.getMonth()!==+date.slice(5,7)-1 || d.getDate()!==+date.slice(8,10) ? null : d;
}
function validWeightEntry(entry){ return !!(entry && entry.id!==undefined && entry.id!==null && weightDate(entry.date) && weightValue(entry.weight)!==null); }
export function sortedWeightEntries(entries){
  return (entries||[]).filter(validWeightEntry).map(function(entry){ return {id:entry.id,date:entry.date,weight:weightValue(entry.weight)}; }).sort(function(a,b){ return a.date.localeCompare(b.date) || (a.id>b.id?1:a.id<b.id?-1:0); });
}
export function latestWeight(entries){ var sorted=sortedWeightEntries(entries); return sorted[sorted.length-1] || null; }
export function updateWeight(entries,id,change){ return (entries||[]).map(function(entry){ if(String(entry.id)===String(id)) change(entry); return entry; }); }
export function weightToday(){ var d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
