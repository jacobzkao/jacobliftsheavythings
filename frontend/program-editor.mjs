import { MUSCLE_LABELS as LABELS } from './body-map.mjs';
import { defaultDayLabel } from './calculations.mjs';
import { esc } from './html.mjs';
import { ALTS, clone, DEFAULT_PROGRAM, defaultFor } from './program.mjs';
import { buildDayTabs } from './workouts.mjs';

export function mountProgramEditor(logbook, workouts) {
  var editor=document.getElementById('editor'), edTabs=document.getElementById('edTabs'), edList=document.getElementById('edList');
  var dayNameInput=document.getElementById('dayName');
  const removedDays=document.getElementById('removedDays'), removedDayList=document.getElementById('removedDayList');
  var edDay="A", swapOpen=null;

  document.getElementById('openEdit').addEventListener('click', function(){
    const {activeDay}=workouts;
    edDay=logbook.dayKeys.indexOf(activeDay)>=0 ? activeDay : logbook.dayKeys[0]; swapOpen=null; editor.hidden=false; document.body.style.overflow='hidden';
    document.getElementById('defaultRest').hidden=!workouts.restTimerEnabled;
    var rest=logbook.program[logbook.dayKeys[0]][0] ? logbook.program[logbook.dayKeys[0]][0].rest : 90;
    document.getElementById('defaultRestMinutes').value=Math.floor(rest/60);
    document.getElementById('defaultRestSeconds').value=rest%60;
    renderEdDay();
    renderRemovedDays();
  });
  function closeEditor(){
    saveDayName();
    editor.hidden=true;
    document.body.style.overflow=''; workouts.activeDay=edDay;
    workouts.renderTabs(); workouts.renderDay(); workouts.renderBodyPanel(); workouts.renderVolume();
    logbook.flushPendingRemote();
  }
  document.getElementById('closeEdit').addEventListener('click', closeEditor);
  document.getElementById('doneEdit').addEventListener('click', closeEditor);

  function renderEdTabs(){
    buildDayTabs(edTabs, logbook, edDay, function(k){ saveDayName(); edDay=k; swapOpen=null; renderEdDay(); });
  }
  function renderEdDay(){
    dayNameInput.value=logbook.dayLabel(edDay);
    renderEdTabs(); renderEdList();
  }
  function saveDayName(){
    var name=dayNameInput.value.trim();
    if(name===defaultDayLabel(edDay)) name='';
    if(name!==(logbook.dayNames[edDay]||'')){
      if(name) logbook.dayNames[edDay]=name;
      else delete logbook.dayNames[edDay];
      logbook.saveProgram();
    }
    dayNameInput.value=logbook.dayLabel(edDay);
    edTabs.querySelector('.active span').textContent=dayNameInput.value;
  }
  dayNameInput.addEventListener('blur', saveDayName);
  dayNameInput.addEventListener('keydown', function(event){ if(event.key==='Enter' && !event.isComposing) dayNameInput.blur(); });

  function renderRemovedDays(){
    const expanded = new Set(Array.from(removedDayList.querySelectorAll('details[open]'), item => item.dataset.day));
    removedDayList.innerHTML = Object.entries(logbook.removedDays).map(([day, {name, exercises, recovered}]) => `
      <details class="muscle-pick ed-card" data-day="${esc(day)}"${expanded.has(day) ? ' open' : ''}>
        <summary>${esc(name)}</summary>
        ${recovered ? '<p>Recovered from the last logged workout. Rep ranges, rest times, and muscle targets use defaults.</p>' : ''}
        ${exercises.length ? `<ul>${exercises.map(ex => `<li>${esc(ex.name)} · ${esc(ex.sets)} × ${esc(ex.repRange)}</li>`).join('')}</ul>` : '<p>No exercises</p>'}
        <div class="ed-acts">
          <button type="button" class="txt-btn" data-restore aria-label="Restore ${esc(name)}">restore</button>
          <button type="button" class="txt-btn accent" data-delete aria-label="Permanently delete ${esc(name)}">delete permanently</button>
        </div>
      </details>`).join('') || '<p>No removed days</p>';
  }
  removedDayList.addEventListener('click', function(event){
    const button = event.target.closest('button');
    if (!button) return;
    const day = button.closest('[data-day]').dataset.day;
    const removed = logbook.removedDays[day];
    if (!removed) return;
    if (button.hasAttribute('data-restore')) {
      saveDayName();
      if (!logbook.restoreDay(day)) return;
      edDay = day; workouts.activeDay = day; swapOpen = null;
      renderEdDay();
      dayNameInput.focus();
    } else {
      if (!window.confirm('Permanently delete the template “'+removed.name+'”? Logged workouts will stay in History.')) return;
      logbook.deleteRemovedDay(day);
      removedDays.querySelector('summary').focus();
    }
    renderRemovedDays();
  });

  function musclePicker(role, selected, i){
    var html='<details class="muscle-pick"><summary>'+role+' muscles</summary><div class="muscle-options">';
    Object.keys(LABELS).forEach(function(m){ html += '<label><input type="checkbox" data-a="muscle" data-role="'+role+'" data-muscle="'+m+'" data-i="'+i+'"'+(selected.indexOf(m)>=0?' checked':'')+'> '+LABELS[m]+'</label>'; });
    return html+'</div></details>';
  }

  function renderEdList(){
    var list=logbook.program[edDay], html='';
    list.forEach(function(ex,i){
      var def=defaultFor(ex.id), defName=def?def.name:ex.name;
      var alts=ALTS[defName]||[];
      var swapped = ex.name!==defName;
      var custom = swapped && alts.indexOf(ex.name)===-1;
      html += '<div class="sketch'+(i%2?' b':'')+' ed-card"><div class="ed-row">';
      html += '<div class="ord">';
      html += '<button type="button" data-a="up" data-i="'+i+'"'+(i===0?' disabled':'')+' aria-label="Move up">&uarr;</button>';
      html += '<button type="button" data-a="dn" data-i="'+i+'"'+(i===list.length-1?' disabled':'')+' aria-label="Move down">&darr;</button>';
      html += '</div><div class="ed-main">';
      html += '<input class="ed-input ed-name" type="text" data-a="name" data-i="'+i+'" aria-label="Exercise name" value="'+esc(ex.name)+'">';
      html += '<div class="ed-sub"><input class="ed-input ed-reps" type="text" data-a="reps" data-i="'+i+'" aria-label="Rep range" value="'+esc(ex.repRange)+'"> reps'+(swapped?' &middot; default: '+esc(defName):'')+'</div>';
      html += '<div class="ed-acts"><button type="button" class="txt-btn" data-a="swap" data-i="'+i+'">swap</button>';
      if(swapped){ html += '<button type="button" class="txt-btn accent" data-a="rst" data-i="'+i+'">reset name</button>'; }
      html += '<button type="button" class="txt-btn accent" data-a="del" data-i="'+i+'">delete</button>';
      html += '<span class="stepper"><button type="button" data-a="minus" data-i="'+i+'"'+(ex.sets<=1?' disabled':'')+'>&minus;</button>';
      html += '<span class="v">'+ex.sets+'</span>';
      html += '<button type="button" data-a="plus" data-i="'+i+'"'+(ex.sets>=8?' disabled':'')+'>+</button><span class="l">sets</span></span></div>';
      html += '<div class="swapbox"'+(swapOpen===ex.id?'':' hidden')+'>';
      html += '<select data-a="sel" data-i="'+i+'"><option value="">'+esc(defName)+' (default)</option>';
      alts.forEach(function(a){ html += '<option value="'+esc(a)+'"'+(ex.name===a?' selected':'')+'>'+esc(a)+'</option>'; });
      html += '<option value="__c__"'+(custom?' selected':'')+'>custom…</option></select>';
      html += '<input type="text" data-a="cust" data-i="'+i+'" placeholder="type exercise name" value="'+(custom?esc(ex.name):'')+'"'+(custom?'':' hidden')+'>';
      html += '</div>'+musclePicker('primary', ex.primary||[], i)+musclePicker('secondary', ex.secondary||[], i)+'</div></div></div>';
    });
    edList.innerHTML=html;

    edList.querySelectorAll('[data-a]').forEach(function(el){
      var a=el.dataset.a, i=+el.dataset.i;
      if(a==='name' || a==='reps'){
        el.addEventListener('input', function(){
          logbook.program[edDay][i][a==='name' ? 'name' : 'repRange'] = el.value;
          logbook.saveProgram();
        });
        el.addEventListener('blur', function(){
          var ex=logbook.program[edDay][i];
          if(a==='name' && !ex.name.trim()) ex.name='New exercise';
          if(a==='reps' && !ex.repRange.trim()) ex.repRange='8–12';
          logbook.saveProgram(); renderEdList();
        });
      } else if(a==='sel'){
        el.addEventListener('change', function(){
          var ex=logbook.program[edDay][i];
          if(el.value==='__c__'){
            var inp=edList.querySelector('input[data-a="cust"][data-i="'+i+'"]');
            if(inp){ inp.hidden=false; inp.focus(); }
            return;
          }
          var def=defaultFor(ex.id);
          ex.name = el.value==='' ? (def?def.name:ex.name) : el.value;
          logbook.saveProgram(); renderEdList();
        });
      } else if(a==='cust'){
        el.addEventListener('input', function(){
          var ex=logbook.program[edDay][i], def=defaultFor(ex.id), v=el.value.trim();
          ex.name = v || (def?def.name:ex.name);
          logbook.saveProgram();
          var n=edList.querySelectorAll('.ed-name')[i];
          if(n && v){ n.value=v; }
        });
      } else if(a==='muscle'){
        el.addEventListener('change', function(){
          var ex=logbook.program[edDay][i], picked=ex[el.dataset.role], other=ex[el.dataset.role==='primary'?'secondary':'primary'], muscle=el.dataset.muscle;
          if(el.checked){ if(picked.indexOf(muscle)<0) picked.push(muscle); var otherIndex=other.indexOf(muscle); if(otherIndex>=0) other.splice(otherIndex,1); var otherBox=edList.querySelector('input[data-a="muscle"][data-i="'+i+'"][data-role="'+(el.dataset.role==='primary'?'secondary':'primary')+'"][data-muscle="'+muscle+'"]'); if(otherBox) otherBox.checked=false; }
          else { var index=picked.indexOf(muscle); if(index>=0) picked.splice(index,1); }
          logbook.saveProgram(); workouts.renderBodyPanel();
        });
      } else {
        el.addEventListener('click', function(){
          var arr=logbook.program[edDay], ex=arr[i];
          if(a==='up' || a==='dn'){
            var j = a==='up' ? i-1 : i+1;
            if(j<0||j>=arr.length) return;
            var t=arr[i]; arr[i]=arr[j]; arr[j]=t;
          } else if(a==='minus'){ ex.sets=Math.max(1, ex.sets-1); }
          else if(a==='plus'){ ex.sets=Math.min(8, ex.sets+1); }
          else if(a==='rst'){ var def=defaultFor(ex.id); if(def) ex.name=def.name; }
          else if(a==='del'){ arr.splice(i,1); swapOpen=null; }
          else if(a==='swap'){ swapOpen = swapOpen===ex.id ? null : ex.id; }
          logbook.saveProgram(); renderEdList(); renderEdTabs();
        });
      }
    });
  }

  document.getElementById('resetDay').addEventListener('click', function(){
    if(!Object.hasOwn(DEFAULT_PROGRAM, edDay)) return;
    logbook.program[edDay]=clone(DEFAULT_PROGRAM[edDay]); logbook.saveProgram(); swapOpen=null; renderEdList(); renderEdTabs();
  });
  document.getElementById('addDay').addEventListener('click', function(){
    saveDayName();
    var usedDays=logbook.dayKeys.concat(Object.keys(logbook.removedDays), logbook.loadSessions().map(function(session){ return session.day; }));
    if(logbook.activeWorkout) usedDays.push(logbook.activeWorkout.day);
    var code=65;
    usedDays.forEach(function(day){ if(typeof day==='string' && day) code=Math.max(code,day.charCodeAt(0)+1); });
    var key=String.fromCharCode(code);
    while(usedDays.indexOf(key)>=0 || logbook.program[key]) key+='1';
    logbook.program[key]=[]; logbook.dayKeys.push(key); edDay=key; workouts.activeDay=key;
    logbook.saveProgram(); logbook.saveNextDay(key); renderEdDay();
    dayNameInput.focus(); dayNameInput.select();
  });
  document.getElementById('removeDay').addEventListener('click', function(){
    if(logbook.dayKeys.length===1) return;
    saveDayName();
    if(!window.confirm('Move “'+logbook.dayLabel(edDay)+'” to Removed days?')) return;
    edDay=logbook.removeDay(edDay); workouts.activeDay=edDay;
    swapOpen=null; renderEdDay(); renderRemovedDays();
  });
  document.getElementById('addExercise').addEventListener('click', function(){
    logbook.program[edDay].push({id:edDay+'-'+Date.now(), name:'New exercise', chest:false, sets:3, repRange:'8–12', rest:logbook.program[logbook.dayKeys[0]][0] ? logbook.program[logbook.dayKeys[0]][0].rest : 90, primary:[], secondary:[]});
    logbook.saveProgram(); renderEdList(); renderEdTabs();
  });
  function applyDefaultRest(){
    var minutes=document.getElementById('defaultRestMinutes').value, seconds=document.getElementById('defaultRestSeconds').value;
    if(minutes==='' || seconds==='') return;
    minutes=+minutes; seconds=+seconds;
    if(!isFinite(minutes) || !isFinite(seconds) || minutes<0 || seconds<0 || seconds>59 || minutes!==Math.floor(minutes) || seconds!==Math.floor(seconds)) return;
    var rest=minutes*60+seconds;
    if(rest>3600) return;
    logbook.dayKeys.forEach(function(day){ logbook.program[day].forEach(function(ex){ ex.rest=rest; }); });
    logbook.saveProgram();
  }
  document.getElementById('defaultRestMinutes').addEventListener('input', applyDefaultRest);
  document.getElementById('defaultRestSeconds').addEventListener('input', applyDefaultRest);

  return {
    isEditing: () => !editor.hidden,
    refreshOpenEditor() {
      if (editor.hidden) return;
      if (!logbook.dayKeys.includes(edDay)) edDay = logbook.dayKeys[0];
      renderEdDay();
      renderRemovedDays();
    }
  };
}
