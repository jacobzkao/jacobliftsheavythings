import { calendarDateKey, calendarSessionGroups, sessionDateForInput, sessionSets, updateSession } from './calculations.mjs';
import { esc } from './html.mjs';
import { DAY_LABELS } from './program.mjs';

export function mountHistory(logbook, onSessionsChanged) {
  const historyList = document.getElementById('historyList');
  const deleteWorkout = document.getElementById('deleteWorkout');
  const deleteWorkoutDetails = document.getElementById('deleteWorkoutDetails');
  let workoutToDelete;

  function historyDate(date) {
    return new Date(date).toLocaleDateString(undefined, {weekday:'short', month:'short', day:'numeric'});
  }

  function requestWorkoutDelete(session){
    if(!session) return;
    workoutToDelete = session.id;
    deleteWorkoutDetails.textContent = (session.label || 'Workout') + ' · ' + historyDate(session.date);
    deleteWorkout.showModal();
  }

  document.getElementById('confirmWorkoutDelete').addEventListener('click', function(){
    if(!deleteWorkout.open) return;
    const id = workoutToDelete;
    deleteWorkout.close();
    if(!logEditor.hidden) closeLogEditor();
    const sessions = logbook.loadSessions();
    const remaining = sessions.filter(session => session.id !== id);
    if(remaining.length === sessions.length) return;
    logbook.saveSessions(remaining);
    onSessionsChanged();
    (historyList.querySelector('.hist-main') || document.querySelector('[data-view="history"]')).focus();
  });

  var calendarMonth=(function(){ var now=new Date(); return new Date(now.getFullYear(),now.getMonth(),1); })(), calendarSelection='';
  function renderCalendar(){
    var el=document.getElementById('consistencyCalendar'), groups=calendarSessionGroups(logbook.loadSessions()), year=calendarMonth.getFullYear(), month=calendarMonth.getMonth();
    var first=(new Date(year,month,1).getDay()+6)%7, days=new Date(year,month+1,0).getDate(), html='';
    html+='<div class="calendar-top"><div class="calendar-month">'+calendarMonth.toLocaleDateString(undefined,{month:'long',year:'numeric'})+'</div><div class="calendar-nav"><button type="button" data-calendar-month="-1" aria-label="Previous month">&larr;</button><button type="button" data-calendar-month="1" aria-label="Next month">&rarr;</button></div></div>';
    html+='<div class="calendar-weekdays"><span>m</span><span>t</span><span>w</span><span>t</span><span>f</span><span>s</span><span>s</span></div><div class="calendar-days">';
    for(var blank=0;blank<first;blank++) html+='<span></span>';
    for(var day=1;day<=days;day++){
      var key=year+'-'+String(month+1).padStart(2,'0')+'-'+String(day).padStart(2,'0'), logged=groups[key], selected=key===calendarSelection;
      if(logged) html+='<button type="button" class="calendar-day logged'+(selected?' selected':'')+'" data-calendar-date="'+key+'" aria-pressed="'+selected+'" aria-label="'+key+', '+logged.length+' workout'+(logged.length===1?'':'s')+' logged">'+day+'</button>';
      else html+='<span class="calendar-day">'+day+'</span>';
    }
    html+='</div>';
    var selectedSessions=groups[calendarSelection];
    if(selectedSessions){
      var displayDate=new Date(calendarSelection+'T12:00:00');
      html+='<div class="calendar-detail"><div class="calendar-detail-title">'+displayDate.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})+'</div>';
      selectedSessions.forEach(function(session){
        html+='<div class="calendar-session"><div class="calendar-session-main"><div class="hist-day">'+esc(session.label||DAY_LABELS[session.day]||'workout')+'</div><div class="calendar-session-meta">'+sessionSets(session)+' sets</div></div><button type="button" class="txt-btn" data-calendar-edit="'+session.id+'">edit</button></div>';
      });
      html+='</div>';
    }
    el.innerHTML=html;
    el.querySelectorAll('[data-calendar-month]').forEach(function(button){ button.addEventListener('click',function(){ calendarMonth=new Date(year,month+(+button.dataset.calendarMonth),1); calendarSelection=''; renderCalendar(); }); });
    el.querySelectorAll('[data-calendar-date]').forEach(function(button){ button.addEventListener('click',function(){
      const date = button.dataset.calendarDate;
      calendarSelection = calendarSelection === date ? '' : date;
      renderCalendar();
      el.querySelector('[data-calendar-date="'+date+'"]')?.focus({preventScroll:true});
    }); });
    el.querySelectorAll('[data-calendar-edit]').forEach(function(button){ button.addEventListener('click',function(){ openLogEditor(+button.dataset.calendarEdit); }); });
  }
  function renderHistory(){
    var all=logbook.loadSessions(), el=historyList;
    renderCalendar();
    if(!all.length){ el.innerHTML='<div class="hist-empty">nothing logged yet</div>'; return; }
    var html='';
    all.forEach(function(x,i){
      if(i) html += '<hr class="hr">';
      html += '<div class="hist-row"><button type="button" class="hist-main" data-id="'+x.id+'" aria-label="Edit '+esc(x.label)+'"><div class="hist-day">'+esc(x.label)+'</div>';
      html += '<div class="hist-date">'+historyDate(x.date)+'</div></button>';
      html += '<button type="button" class="hist-del" data-id="'+x.id+'" aria-label="Delete '+esc(x.label||'workout')+'">&times;</button></div>';
    });
    el.innerHTML=html;
    el.querySelectorAll('.hist-del').forEach(function(b){
      b.addEventListener('click', function(){
        requestWorkoutDelete(all.find(entry => String(entry.id) === b.dataset.id));
      });
    });
    el.querySelectorAll('.hist-main').forEach(function(b){ b.addEventListener('click', function(){ openLogEditor(+b.dataset.id); }); });
  }

  /* ---------- historical log editor ---------- */
  var logEditor=document.getElementById('logEditor'), logEditorInner=document.getElementById('logEditorInner'), logSessionId=null;
  function logSession(){ return logbook.loadSessions().filter(function(session){ return session.id===logSessionId; })[0]; }
  document.getElementById('deleteFromLogEditor').addEventListener('click', function(){ requestWorkoutDelete(logSession()); });
  function saveLogChange(change){
    var sessions=updateSession(logbook.loadSessions(), logSessionId, change);
    logbook.saveSessions(sessions); onSessionsChanged();
  }
  function openLogEditor(id){
    logSessionId=id; renderLogEditor(); logEditor.hidden=false; document.body.style.overflow='hidden'; logEditor.scrollTop=0;
  }
  function closeLogEditor(){
    logEditor.hidden=true;
    logSessionId=null; document.body.style.overflow=''; renderHistory();
    logbook.flushPendingRemote();
  }
  function renderLogEditor(){
    var session=logSession();
    if(!session){ closeLogEditor(); return; }
    var html='<div class="ed-top"><h1 id="logEditorTitle" style="font-size:20px">edit '+esc(session.label||DAY_LABELS[session.day]||'workout')+'</h1><button class="icon-btn" id="closeLogEditor" aria-label="Close editor">&times;</button></div>';
    html+='<label class="ed-hint">date <input class="log-date" id="logDate" type="date" value="'+calendarDateKey(session.date)+'"></label>';
    (session.exercises||[]).forEach(function(ex,i){
      html+='<div class="sketch'+(i%2?' b':'')+' ed-card"><input class="ed-input ed-name" type="text" data-log-ex="'+i+'" aria-label="Exercise name" value="'+esc(ex.name)+'"><div class="col-head"><span>n</span><span>weight</span><span>reps</span></div><div class="set-rows">';
      (ex.sets||[]).forEach(function(set,j){ html+='<div class="set-row"><span class="set-n">'+(j+1)+'</span><input type="text" inputmode="decimal" data-log-ex="'+i+'" data-log-set="'+j+'" data-log-field="w" aria-label="Set '+(j+1)+' weight" value="'+esc(set&&set.w||'')+'"><input type="text" inputmode="numeric" data-log-ex="'+i+'" data-log-set="'+j+'" data-log-field="r" aria-label="Set '+(j+1)+' reps" value="'+esc(set&&set.r||'')+'"></div>'; });
      html+='</div><label class="note-label"><span class="vol-label">exercise note</span><textarea class="exercise-note" data-log-note="'+i+'" placeholder="form cues, equipment, pain…">'+esc(ex.note||'')+'</textarea></label></div>';
    });
    logEditorInner.innerHTML=html;
    document.getElementById('closeLogEditor').addEventListener('click', closeLogEditor);
    document.getElementById('logDate').addEventListener('change', function(event){
      var next=sessionDateForInput(event.target.value, session.date);
      if(!next) return;
      saveLogChange(function(saved){ saved.date=next; });
      renderLogEditor();
    });
    logEditorInner.querySelectorAll('[data-log-ex]').forEach(function(input){ input.addEventListener('input', function(){
      var exercise=+input.dataset.logEx, set=input.dataset.logSet, field=input.dataset.logField;
      saveLogChange(function(session){
        if(field){ session.exercises[exercise].sets[+set][field]=input.value; }
        else { session.exercises[exercise].name=input.value; }
      });
    }); });
    logEditorInner.querySelectorAll('[data-log-note]').forEach(function(input){ input.addEventListener('input', function(){
      var exercise=+input.dataset.logNote;
      saveLogChange(function(session){ session.exercises[exercise].note=input.value; });
    }); });
  }

  return { renderHistory, isEditing: () => !logEditor.hidden };
}
