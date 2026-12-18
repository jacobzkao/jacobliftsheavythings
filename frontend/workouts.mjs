import { activeMap, figurePair, MUSCLE_LABELS as LABELS } from './body-map.mjs';
import { exerciseNameKey, lastTime, muscleOverlap, nextDayAfter, setComplete, startOfWeek, swapHistory, weekEnd, weeklySets, weeklySetTarget } from './calculations.mjs';
import { esc } from './html.mjs';
import { clone, DEFAULT_PROGRAM } from './program.mjs';

export function buildDayTabs(el, logbook, selectedDay, onPick){
  el.innerHTML='';
  logbook.dayKeys.forEach(function(k){
    var b=document.createElement('button');
    b.className='tab'+(k===selectedDay?' active':'');
    b.innerHTML = '<span>'+esc(logbook.dayLabel(k))+'</span>'+(k===logbook.nextDay?' <small>next</small>':'');
    b.addEventListener('click', function(){ onPick(k); });
    el.appendChild(b);
  });
}

function fmtD(date) {
  return date.toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
}

function hasWorkoutData(exercises = []){
  return exercises.some(({note, sets}) => String(note ?? '').trim() || sets?.some(set =>
    String(set?.w ?? '').trim() || String(set?.r ?? '').trim()));
}

function emptyRows(exercise){
  return Array.from({length:exercise.sets}, () => ({w:'', r:''}));
}

export function mountWorkouts(logbook, onSessionsChanged) {
  let activeDay = logbook.dayKeys.includes('A') ? 'A' : logbook.dayKeys[0];
  let openIdx = null;
  let weekOffset = 0;

  /* ---------- rest timer ---------- */
  var restTimerToggle=document.getElementById('restTimerToggle');
  var restTimerEnabled=logbook.restTimerEnabled;
  var restBar=document.getElementById('restBar'), restEx=document.getElementById('restEx'),
      restTimeEl=document.getElementById('restTime'), restPauseBtn=document.getElementById('restPause');
  var restInt=null, restLeft=0, restPaused=false, restAudio=null;

  function beep(){
    try{
      var ctx = restAudio || (restAudio=new (window.AudioContext||window.webkitAudioContext)());
      [0,0.18].forEach(function(t){
        var o=ctx.createOscillator(), g=ctx.createGain();
        o.type='sine'; o.frequency.value=840;
        g.gain.setValueAtTime(0.0001, ctx.currentTime+t);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime+t+0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime+t+0.15);
        o.connect(g); g.connect(ctx.destination);
        o.start(ctx.currentTime+t); o.stop(ctx.currentTime+t+0.16);
      });
    }catch(e){}
  }
  function fmtT(s){ var n=s<0, a=Math.abs(s); return (n?'+':'')+Math.floor(a/60)+':'+(a%60<10?'0':'')+(a%60); }
  function paintRest(){ restTimeEl.textContent = fmtT(restLeft); }
  function startRest(name, secs){
    if(!restTimerEnabled) return;
    restLeft=secs; restPaused=false; restPauseBtn.textContent='pause';
    restEx.textContent='rest — '+name; restBar.hidden=false; paintRest();
    if(restInt) clearInterval(restInt);
    restInt=setInterval(function(){ if(restPaused) return; restLeft--; paintRest(); if(restLeft===0) beep(); },1000);
  }
  function stopRest(){
    clearInterval(restInt); restInt=null; restBar.hidden=true;
    if(restAudio){ restAudio.close().catch(function(){}); restAudio=null; }
  }
  restTimerToggle.checked=restTimerEnabled;
  restTimerToggle.addEventListener('change',function(){
    restTimerEnabled=restTimerToggle.checked;
    logbook.saveRestTimer(restTimerEnabled);
    if(!restTimerEnabled) stopRest();
  });
  document.getElementById('restMinus').addEventListener('click',function(){ restLeft-=15; paintRest(); });
  document.getElementById('restPlus').addEventListener('click',function(){ restLeft+=15; paintRest(); });
  document.getElementById('restClose').addEventListener('click',stopRest);
  restPauseBtn.addEventListener('click',function(){ restPaused=!restPaused; restPauseBtn.textContent=restPaused?'resume':'pause'; });

  var tabsEl=document.getElementById('tabs');
  function renderTabs(){
    tabsEl.hidden=!!logbook.activeWorkout;
    if(!logbook.activeWorkout) buildDayTabs(tabsEl, logbook, activeDay, function(k){ activeDay=k; renderTabs(); renderDay(); renderBodyPanel(); });
  }

  /* ---------- day body panel ---------- */
  function dayMuscles(exercises){
    var prim={}, sec={};
    exercises.forEach(function(ex){
      (ex.secondary||[]).forEach(function(r){ sec[r]=1; });
      (ex.primary||[]).forEach(function(r){ prim[r]=1; });
    });
    Object.keys(prim).forEach(function(r){ delete sec[r]; });
    return { primary:Object.keys(prim), secondary:Object.keys(sec) };
  }
  function renderBodyPanel(){
    var prim={}, sec={};
    logbook.dayKeys.forEach(function(day){
      var m=dayMuscles(logbook.program[day]);
      m.primary.forEach(function(muscle){ prim[muscle]=1; });
      m.secondary.forEach(function(muscle){ sec[muscle]=1; });
    });
    Object.keys(prim).forEach(function(muscle){ delete sec[muscle]; });
    var m = {primary:Object.keys(prim), secondary:Object.keys(sec)};
    var html = figurePair(activeMap(m.primary, m.secondary));
    html += '<div class="legend"><span><i class="p"></i>primary</span><span><i class="s"></i>secondary</span></div>';
    document.getElementById('bodyPanel').innerHTML = html;
  }

  /* ---------- day list ---------- */
  var dayView=document.getElementById('dayView');

  function renderDay(){
    const { activeWorkout, program, nextDay } = logbook;
    if(!activeWorkout){
      var planned=program[activeDay]||[], total=planned.reduce(function(n,ex){return n+ex.sets;},0);
      var html='<div class="sketch sketch-pad"><div class="vol-label">'+esc(logbook.dayLabel(activeDay))+'</div><div class="sheet-reps">'+planned.length+' exercises · '+total+' sets</div><div class="workout-overview">';
      if(activeDay===nextDay) html+='<div class="vol-label">next workout</div>';
      planned.forEach(function(ex){ html+='<div class="workout-overview-row"><span>'+esc(ex.name)+'</span><span>'+ex.sets+' × '+esc(ex.repRange)+'</span></div>'; });
      dayView.innerHTML=html+'</div><button class="pill" id="startWorkout">start workout</button></div>';
      document.getElementById('startWorkout').addEventListener('click',startWorkout);
      return;
    }
    var list=activeWorkout.exercises, d=activeWorkout.rows;
    var html='<div class="ex-list">';
    html='<div class="workout-top"><div><div class="vol-label">active workout</div><div class="workout-name">'+esc(activeWorkout.label)+'</div></div><button class="txt-btn" id="finishWorkout">finish</button></div>'+html;
    list.forEach(function(ex,i){
      var doneCount = d[i].filter(setComplete).length;
      html += '<button class="sketch ex-row'+(i%2?' b':'')+'" data-idx="'+i+'">';
      html += '<div class="ex-row-main">';
      html += '<div class="ex-row-name">'+esc(ex.name)+'</div>';
      html += '<div class="ex-row-meta">'+ex.sets+' × '+esc(ex.repRange)+(ex.chest?' &middot; <span class="tagchest">chest</span>':'')+'</div>';
      html += '<div class="dots">';
      for(var s=0;s<ex.sets;s++){ html += '<span class="dot'+(s<doneCount?' on':'')+'"></span>'; }
      html += '</div></div>';
      html += '<span class="chev">&rsaquo;</span>';
      html += '</button>';
    });
    html += '</div>';
    dayView.innerHTML = html;

    dayView.querySelectorAll('.ex-row').forEach(function(b){
      b.addEventListener('click', function(){ openSheet(+b.dataset.idx); });
    });
    document.getElementById('finishWorkout').addEventListener('click',finishWorkout);
  }

  function startWorkout(){
    var list=clone(logbook.program[activeDay]);
    logbook.saveActiveWorkout({id:Date.now(),day:activeDay,label:logbook.dayLabel(activeDay),date:new Date().toISOString(),exercises:list,rows:list.map(emptyRows),notes:list.map(function(){ return ''; })});
    renderTabs(); renderDay();
  }
  function finishWorkout(){
    const { activeWorkout } = logbook;
    const nextDay = nextDayAfter(logbook.dayKeys, activeWorkout.day);
    const sessions = logbook.loadSessions();
    const remaining = sessions.filter(session => session.id !== activeWorkout.id || hasWorkoutData(session.exercises));
    if(remaining.length !== sessions.length){
      logbook.saveSessions(remaining);
      onSessionsChanged();
    }
    logbook.saveActiveWorkout(null);
    logbook.saveNextDay(nextDay);
    renderTabs();
    renderDay();
  }

  function saveSession(){
    const { activeWorkout } = logbook;
    if(!activeWorkout) return;
    const { id, day, label, date, rows, notes } = activeWorkout;
    const exercises = activeWorkout.exercises.map((ex, i) => ({
      name: ex.name, chest: ex.chest, sets: rows[i].map(({w, r}) => ({w, r})), note: notes?.[i] || '',
      repRange: ex.repRange, rest: ex.rest, primary: ex.primary, secondary: ex.secondary,
      ...(ex.swapped && {swapped: true})
    }));
    const sessions = logbook.loadSessions();
    const index = sessions.findIndex(session => session.id === id);
    const hasData = hasWorkoutData(exercises);
    if(hasData){
      if(index < 0) sessions.unshift({id, day, label, date, exercises});
      else sessions[index].exercises = exercises;
    } else if(index >= 0){
      sessions.splice(index, 1);
    }
    if(hasData || index >= 0) logbook.saveSessions(sessions);
    logbook.saveActiveWorkout(activeWorkout);
    if(hasData || index >= 0) onSessionsChanged();
  }

  /* ---------- sheet ---------- */
  var sheet=document.getElementById('sheet'), sheetInner=document.getElementById('sheetInner');

  function openSheet(idx){
    openIdx=idx;
    renderSheet();
    sheet.hidden=false;
    document.body.style.overflow='hidden';
    sheet.scrollTop=0;
  }
  function closeSheet(){
    sheet.hidden=true;
    openIdx=null; document.body.style.overflow=''; renderDay();
    logbook.flushPendingRemote();
  }

  function canSwap(workout, index){
    return !hasWorkoutData([{sets: workout.rows[index], note: workout.notes?.[index]}]);
  }

  function openSwapPicker(dialog, workout, index){
    const current = workout.exercises[index];
    const inWorkout = new Set(workout.exercises.map(ex => exerciseNameKey(ex.name)));
    const templates = [
      ...(logbook.program[workout.day] || []),
      ...Object.values(logbook.program).flat(),
      ...Object.values(logbook.removedDays).filter(day => !day.recovered).flatMap(day => day.exercises)
    ];
    const defaults = Object.values(DEFAULT_PROGRAM).flat();
    function replacementFor(name, logged, targets){
      const key = exerciseNameKey(name);
      const template = templates.find(ex => exerciseNameKey(ex.name) === key)
        || targets || defaults.find(ex => exerciseNameKey(ex.name) === key);
      const plannedSets = template?.sets ?? logged?.sets?.length;
      const sets = Array.isArray(plannedSets) ? plannedSets.length : plannedSets;
      return {
        id: current.id, name: template?.name || name, chest: Boolean(template?.chest ?? logged?.chest),
        sets: Number.isInteger(sets) && sets > 0 ? sets : current.sets,
        repRange: template?.repRange ?? current.repRange,
        rest: Number.isFinite(template?.rest) ? template.rest : current.rest,
        primary: Array.isArray(template?.primary) ? template.primary : [],
        secondary: Array.isArray(template?.secondary) ? template.secondary : [], swapped: true
      };
    }
    const choices = [];
    for (const [key, {latest, targets}] of swapHistory(logbook.loadSessions(), workout)){
      if (inWorkout.has(key)) continue;
      const logged = latest.exercise;
      const replacement = replacementFor(logged.name.trim(), logged, targets?.exercise);
      choices.push({key, replacement, ...muscleOverlap(current, replacement)});
    }
    choices.sort((a, b) => b.count - a.count || b.primary - a.primary || a.replacement.name.localeCompare(b.replacement.name));

    const searchForm = dialog.querySelector('.swap-search');
    const search = searchForm.querySelector('input');
    const addButton = searchForm.querySelector('button');
    const results = dialog.querySelector('.swap-results');
    const status = dialog.querySelector('[role="status"]');
    function applyReplacement(replacement){
      if (logbook.activeWorkout !== workout || index !== openIdx || !canSwap(workout, index)){
        dialog.close();
        return;
      }
      workout.exercises[index] = replacement;
      workout.rows[index] = emptyRows(replacement);
      workout.notes[index] = '';
      saveSession();
      dialog.close();
      renderSheet();
      document.getElementById('sheetTitle').focus();
    }
    function renderResults(){
      const queryKey = exerciseNameKey(search.value);
      const query = queryKey.split(/\s+/);
      results.replaceChildren();
      for (const {key, replacement, count} of choices){
        if (!query.every(word => key.includes(word))) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'hist-main swap-choice';
        button.textContent = replacement.name;
        if (count){
          const match = document.createElement('span');
          match.textContent = `${count} shared muscle ${count === 1 ? 'group' : 'groups'}`;
          button.append(match);
        }
        button.addEventListener('click', () => applyReplacement(replacement));
        results.append(button);
      }
      const matches = results.childElementCount;
      const alreadyInWorkout = inWorkout.has(queryKey);
      addButton.hidden = Boolean(matches || !queryKey || alreadyInWorkout);
      status.textContent = matches ? `${matches} ${matches === 1 ? 'exercise' : 'exercises'}`
        : alreadyInWorkout ? 'This exercise is already in the workout.'
        : queryKey ? 'No exercises match your search.' : 'Type a name to add an exercise for this workout.';
    }
    search.value = '';
    search.oninput = renderResults;
    searchForm.onsubmit = event => {
      event.preventDefault();
      renderResults();
      if (!addButton.hidden) applyReplacement(replacementFor(search.value.trim()));
    };
    renderResults();
    dialog.showModal();
  }

  function renderSheet(){
    const { activeWorkout } = logbook;
    var day=activeWorkout.day, list=activeWorkout.exercises, ex=list[openIdx], d=activeWorkout.rows[openIdx], notes=activeWorkout.notes||(activeWorkout.notes=[]), note=notes[openIdx]||'';
    var html='';
    html += '<div class="sheet-top"><button class="icon-btn" id="sheetBack" aria-label="Back">&larr;</button>';
    html += '<div class="sheet-title" id="sheetTitle" tabindex="-1">'+esc(ex.name)+'</div>';
    html += '<button type="button" class="txt-btn" id="swapExercise">Swap exercise</button></div>';
    html += '<dialog class="exercise-swap" aria-labelledby="swapTitle"><div class="sheet-top">';
    html += '<h2 id="swapTitle">Swap exercise</h2><form method="dialog"><button class="txt-btn">Cancel</button></form></div>';
    html += '<form class="swap-search"><label class="swapbox"><span class="vol-label">Search or enter an exercise name</span><input type="text" autofocus></label>';
    html += '<div class="swap-status" role="status"></div><button type="submit" class="pill" hidden>Add exercise</button></form>';
    html += '<div class="swap-results"></div></dialog>';
    html += '<div class="sheet-figs">'+figurePair(activeMap(ex.primary, ex.secondary))+'</div>';

    html += '<div class="chips">';
    (ex.primary||[]).forEach(function(r){ html += '<span class="chip solid">'+esc(LABELS[r]||r)+'</span>'; });
    (ex.secondary||[]).forEach(function(r){ html += '<span class="chip">'+esc(LABELS[r]||r)+'</span>'; });
    html += '</div>';
    const sessions = logbook.loadSessions();
    var lt = ex.swapped ? swapHistory(sessions, activeWorkout).get(exerciseNameKey(ex.name))?.previous
      : lastTime(sessions, activeWorkout, day, ex.name);
    html += '<div class="sheet-reps">'+esc(ex.repRange)+' reps</div>';
    html += '<div class="sketch sketch-pad">';
    html += '<div class="col-head"><span>n</span><span>weight</span><span>reps</span></div>';
    html += '<div class="set-rows">';
    for(var s=0;s<ex.sets;s++){
      var prevSet = lt && lt.sets[s] ? lt.sets[s] : null;
      var wPlaceholder = prevSet && prevSet.w ? prevSet.w : 'lb';
      var rPlaceholder = prevSet && prevSet.r ? prevSet.r : 'reps';
      html += '<div class="set-row">';
      html += '<span class="set-n">'+(s+1)+'</span>';
      html += '<input type="text" inputmode="decimal" placeholder="'+esc(wPlaceholder)+'" value="'+esc(d[s].w)+'" data-set="'+s+'" data-f="w" data-prev="'+esc(prevSet?prevSet.w:'')+'">';
      html += '<input type="text" inputmode="numeric" placeholder="'+esc(rPlaceholder)+'" value="'+esc(d[s].r)+'" data-set="'+s+'" data-f="r" data-prev="'+esc(prevSet?prevSet.r:'')+'">';
      html += '</div>';
    }
    html += '</div></div>';
    html += '<label class="note-label"><span class="vol-label">exercise note</span><textarea class="exercise-note" id="sheetNote" placeholder="form cues, equipment, pain…">'+esc(note)+'</textarea></label>';
    if(lt && lt.note) html += '<div class="previous-note"><strong>previous note</strong><br>'+esc(lt.note)+'</div>';

    var hasPrev = openIdx > 0, hasNext = openIdx < list.length - 1;
    if(hasPrev || hasNext || restTimerEnabled){
      html += '<div class="rest-row">';
      if(hasPrev) html += '<button class="sheet-nav" id="sheetPrev"><span class="arrow">&larr;</span> prev</button>';
      if(restTimerEnabled) html += '<button class="pill ghost" id="sheetRest">start rest &nbsp;'+fmtT(ex.rest)+'</button>';
      if(hasNext) html += '<button class="sheet-nav" id="sheetNext">next <span class="arrow">&rarr;</span></button>';
      html += '</div>';
    }
    sheetInner.innerHTML=html;

    const swapButton = document.getElementById('swapExercise');
    function updateSwapButton(){
      swapButton.disabled = !canSwap(activeWorkout, openIdx);
      swapButton.textContent = swapButton.disabled ? 'Swap before logging' : 'Swap exercise';
    }
    updateSwapButton();
    swapButton.addEventListener('click', () => {
      swapButton.focus();
      openSwapPicker(sheetInner.querySelector('.exercise-swap'), activeWorkout, openIdx);
    });
    sheetInner.querySelectorAll('.set-row input').forEach(function(inp){
      inp.addEventListener('input', function(){
        var s=+inp.dataset.set, f=inp.dataset.f;
        logbook.activeWorkout.rows[openIdx][s][f] = inp.value;
        saveSession();
        updateSwapButton();
      });
    });
    document.getElementById('sheetNote').addEventListener('input', function(event){
      logbook.activeWorkout.notes[openIdx]=event.target.value;
      saveSession();
      updateSwapButton();
    });
    var restBtn=document.getElementById('sheetRest');
    if(restBtn) restBtn.addEventListener('click', function(){ startRest(ex.name, ex.rest); });
    document.getElementById('sheetBack').addEventListener('click', closeSheet);
    var prevBtn = document.getElementById('sheetPrev');
    if(prevBtn){
      prevBtn.addEventListener('click', function(){
        openIdx = openIdx - 1;
        renderSheet();
        sheet.scrollTop = 0;
      });
    }
    var nextBtn = document.getElementById('sheetNext');
    if(nextBtn){
      nextBtn.addEventListener('click', function(){
        openIdx = openIdx + 1;
        renderSheet();
        sheet.scrollTop = 0;
      });
    }
  }

  function renderVolume(){
    var s=startOfWeek(new Date());
    s.setDate(s.getDate()+weekOffset*7);
    var e=weekEnd(s);
    document.getElementById('weekLab').textContent = fmtD(s)+' – '+fmtD(e);
    var target=weeklySetTarget(logbook.program, logbook.dayKeys);
    var total=weeklySets(logbook.loadSessions(), s, e);
    document.getElementById('volCount').innerHTML = total+' <small>/ '+target+' sets</small>';
    document.getElementById('volFill').style.width = 'calc('+Math.min(100, target?(total/target)*100:0)+'% - 6px)';
  }
  function changeWeek(amount){
    weekOffset += amount;
    renderVolume();
    renderDay();
  }
  document.getElementById('prevWeek').addEventListener('click',function(){ changeWeek(-1); });
  document.getElementById('nextWeek').addEventListener('click',function(){ changeWeek(1); });

  return {
    renderTabs,
    renderDay,
    renderBodyPanel,
    renderVolume,
    get activeDay() { return activeDay; },
    set activeDay(day) { activeDay = day; },
    get restTimerEnabled() { return restTimerEnabled; },
    isEditing: () => !sheet.hidden,
    applyRemoteSelection() {
      if (!logbook.dayKeys.includes(activeDay)) activeDay = logbook.dayKeys[0];
      if (logbook.activeWorkout) activeDay = logbook.activeWorkout.day;
    }
  };
}
