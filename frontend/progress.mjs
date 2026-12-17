import { exerciseProgress, latestWeight, overallProgress, progressGroups, progressKey, sortedWeightEntries, updateWeight, weightDate, weightToday, weightValue } from './calculations.mjs';
import { esc } from './html.mjs';

export function mountProgress(logbook) {
  /* ---------- progress charts ---------- */
  var progressPage=document.getElementById('progressPage'), weightPage=document.getElementById('weightPage'), weightEditPage=document.getElementById('weightEditPage'), weightEditingId=null, progressChoice='__overall__', progressPoint=0;
  const strengthWindow = mountChartWindow('progressDates', 'progressRanges', renderProgress);
  const weightWindow = mountChartWindow('weightDates', 'weightRanges', renderWeight);
  function progressFormat(value){ return Math.round(value*10)/10; }
  function progressDate(date){ return new Date(date).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}); }
  function mountChartWindow(datesId, rangesId, render){
    const group = document.getElementById(datesId);
    const ranges = document.getElementById(rangesId);
    const [from, to] = group.querySelectorAll('select');
    let preset = '12w';
    let start, end;
    group.addEventListener('change', () => {
      start = from.value === '' ? undefined : Number(from.value);
      end = to.value === '' ? undefined : Number(to.value);
      preset = null;
      render();
    });
    ranges.addEventListener('click', event => {
      if (!event.target.dataset.range) return;
      preset = event.target.dataset.range;
      render();
    });

    return function(points){
      const days = points.map(point => new Date(point.date).setHours(0,0,0,0));
      const dates = [...new Set(days)];
      group.hidden = !dates.length;
      ranges.querySelectorAll('button').forEach(button => {
        const active = button.dataset.range === preset;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', active);
      });
      const presetPoints = preset ? rangeProgressPoints(points, preset) : null;
      if (presetPoints) {
        start = days[points.length-presetPoints.length];
        end = presetPoints.length ? dates[dates.length-1] : undefined;
      } else {
        if (!dates.includes(start)) start = dates[0];
        if (!dates.includes(end)) end = dates[dates.length-1];
      }
      function setOptions(select, choices, selected){
        select.replaceChildren(...choices.map(date => new Option(progressDate(date), date)));
        if (selected === undefined && choices.length) {
          const placeholder = new Option('Select date', '');
          placeholder.disabled = true;
          select.prepend(placeholder);
        }
        select.value = selected ?? '';
        select.disabled = choices.length === 0 || (choices.length === 1 && selected !== undefined);
      }
      setOptions(from, end === undefined ? dates : dates.filter(date => date <= end), start);
      setOptions(to, start === undefined ? dates : dates.filter(date => date >= start), end);
      return presetPoints ?? points.filter((point, i) => days[i] >= start && days[i] <= end);
    };
  }
  function allProgressGroups(){
    var groups=progressGroups(logbook.loadSessions()), seen={};
    groups.forEach(function(group){ seen[group.key]=1; });
    logbook.dayKeys.forEach(function(day){ logbook.program[day].forEach(function(ex){
      var key=progressKey(day, ex.name);
      if(key && !seen[key]){ groups.push({key:key,day:day,name:ex.name,sessions:[]}); seen[key]=1; }
    }); });
    return groups.sort(function(a,b){ return a.name.localeCompare(b.name); });
  }
  function rangeProgressPoints(points,range){
    if(range==='all') return points;
    var days=range==='12w'?84:183, cutoff=Date.now()-days*86400000;
    return points.filter(function(point){ return new Date(point.date).getTime()>=cutoff; });
  }
  function progressPath(values,x,y){
    var path='', open=false;
    values.forEach(function(point,i){
      if(!point){ open=false; return; }
      path+=(open?' L':'M')+x(i).toFixed(1)+' '+y(point.value).toFixed(1); open=true;
    });
    return path;
  }
  function drawProgressChart(el,points,series,unit,compact,summaryLabel,selection){
    var values=[];
    series.forEach(function(line){ line.values.forEach(function(point){ if(point) values.push(point.value); }); });
    if(!points.length || !values.length){ el.innerHTML='<div class="chart-empty">not enough data in this range</div>'; return; }
    var width=500, height=compact?105:250, left=compact?6:43, right=10, top=9, bottom=compact?20:28;
    var min=Math.min.apply(null,values), max=Math.max.apply(null,values), pad=min===max?Math.max(1,Math.abs(min)*.04):(max-min)*.12;
    min=Math.max(0,min-pad); max=max+pad;
    var times=points.map(function(point){ return new Date(point.date).getTime(); }), first=times[0], span=times[times.length-1]-first;
    function x(i){ return span ? left+(times[i]-first)/span*(width-left-right) : points.length>1 ? left+i/(points.length-1)*(width-left-right) : (left+width-right)/2; }
    function y(value){ return top+(max-value)/(max-min)*(height-top-bottom); }
    var summary=(summaryLabel || (unit==='index'?'Overall weight index':'Exercise '+unit))+' from '+progressDate(points[0].date)+' to '+progressDate(points[points.length-1].date);
    var svg='<svg viewBox="0 0 '+width+' '+height+'" role="'+(selection?'group':'img')+'" aria-label="'+esc(summary)+'">';
    if(!compact){
      for(var tick=0;tick<4;tick++){
        var value=max-(max-min)*tick/3, yy=y(value);
        svg+='<line class="chart-grid" x1="'+left+'" x2="'+(width-right)+'" y1="'+yy+'" y2="'+yy+'"/>';
        svg+='<text class="chart-axis" x="'+(left-5)+'" y="'+(yy+3)+'" text-anchor="end">'+progressFormat(value)+'</text>';
      }
    }
    series.forEach(function(line,i){
      var dash=line.average?'':(' stroke-dasharray="'+(3+i%4*2)+' '+(2+i%3*2)+'"');
      svg+='<path class="chart-line'+(line.average?' avg':'')+'"'+dash+' d="'+progressPath(line.values,x,y)+'"/>';
      if(!line.average) line.values.forEach(function(point,j){ if(point && point.carried) svg+='<circle class="chart-carry" aria-hidden="true" cx="'+x(j)+'" cy="'+y(point.value)+'" r="3"/>'; });
      if(line.average && selection) line.values.forEach(function(point,j){
        if(!point) return;
        var label=progressDate(points[j].date)+', '+progressFormat(point.value)+' '+unit;
        var selected=j===selection.index;
        svg+='<circle class="chart-dot'+(selected?' selected':'')+'" role="button" tabindex="0" aria-pressed="'+selected+'" aria-label="'+esc(label)+'" data-point="'+j+'" cx="'+x(j)+'" cy="'+y(point.value)+'" r="13"/><circle class="chart-mark" aria-hidden="true" cx="'+x(j)+'" cy="'+y(point.value)+'" r="4"/>';
      });
      if(compact && line.average && points.length===1 && line.values[0]) svg+='<circle class="chart-mark" aria-hidden="true" cx="'+x(0)+'" cy="'+y(line.values[0].value)+'" r="4"/>';
    });
    var labels=points.length===1?[0]:[0,points.length-1];
    labels.forEach(function(i){ svg+='<text class="chart-axis" x="'+x(i)+'" y="'+(height-3)+'" text-anchor="'+(points.length===1?'middle':i===0?'start':'end')+'">'+new Date(points[i].date).toLocaleDateString(undefined,{month:'short',day:'numeric'})+'</text>'; });
    svg+='</svg>';
    el.innerHTML=svg;
    if(!selection) return;
    const dots = el.querySelectorAll('.chart-dot');
    dots.forEach(function(dot){
      function pick(){
        dots.forEach(function(candidate){
          candidate.classList.toggle('selected',candidate===dot);
          candidate.setAttribute('aria-pressed',candidate===dot);
        });
        selection.onSelect(+dot.dataset.point);
      }
      dot.addEventListener('click',pick);
      dot.addEventListener('keydown',function(event){ if(event.key==='Enter' || event.key===' '){ event.preventDefault(); pick(); } });
    });
  }
  function renderProgressPreview(){
    var overall=overallProgress(progressGroups(logbook.loadSessions())), score=document.getElementById('progressScore'), change=document.getElementById('progressChange');
    const points = overall.points.slice(-12);
    if(!points.length){ score.textContent='—'; change.textContent='log weighted sets to begin'; document.getElementById('progressPreviewChart').innerHTML='<div class="chart-empty">your trend will appear here</div>'; return; }
    var current=overall.points[overall.points.length-1].value, delta=current-100;
    score.textContent=progressFormat(current)+' index';
    change.textContent=(delta>=0?'+':'')+progressFormat(delta)+'% from baseline';
    drawProgressChart(document.getElementById('progressPreviewChart'),points,[{average:true,values:points.map(function(point){ return {value:point.value}; })}],'index',true);
  }
  function renderWeight(){
    var entries=sortedWeightEntries(logbook.loadWeights()), latest=entries[entries.length-1], chart=document.getElementById('weightChart');
    document.getElementById('weightCurrent').textContent=latest ? progressFormat(latest.weight)+' lb' : '—';
    const daily = new Map(entries.map(entry => [entry.date, {date:weightDate(entry.date), value:entry.weight}]));
    const points = Array.from(daily.values());
    drawProgressChart(chart,points,[{average:true,values:points}],'lb',true,'Body weight');
    if (!weightPage.hidden) renderWeightChart(entries, points);
  }
  function renderWeightChart(entries, points){
    const visible = weightWindow(points);
    const latest = entries[entries.length-1];
    const detail = document.getElementById('weightPointDetail');
    function signed(value){
      const rounded = progressFormat(value);
      return (rounded>0?'+':'')+rounded;
    }
    function showPoint(index){
      const point = visible[index];
      detail.hidden = !point;
      detail.innerHTML = point ? '<div class="point-date">'+progressDate(point.date)+'</div><div class="point-row"><span>body weight</span><strong>'+progressFormat(point.value)+' lb</strong></div>' : '';
    }
    const trend = visible.length>1 ? signed(visible[visible.length-1].value-visible[0].value)+' lb' : '—';
    const baseline = latest ? signed((latest.weight-entries[0].weight)/entries[0].weight*100)+'%' : '—';
    document.getElementById('weightStats').innerHTML =
      '<div class="progress-stat"><strong>'+(latest?progressFormat(latest.weight)+' lb':'—')+'</strong><span>current weight</span></div>'+
      '<div class="progress-stat"><strong>'+baseline+'</strong><span>from first weigh-in</span></div>'+
      '<div class="progress-stat"><strong>'+trend+'</strong><span>change in range</span></div>';
    const index = visible.length-1;
    drawProgressChart(document.getElementById('weightDetailChart'),visible,[{average:true,values:visible}],'lb',false,'Body weight',{index,onSelect:showPoint});
    showPoint(index);
  }
  function renderWeightModule(){
    var entries=sortedWeightEntries(logbook.loadWeights()), latest=latestWeight(entries), input=document.getElementById('weightInput'), date=document.getElementById('weightDate'), list=document.getElementById('weightList');
    input.placeholder=latest ? progressFormat(latest.weight)+' lb' : 'lb';
    if(!date.value) date.value=weightToday();
    list.innerHTML=entries.length ? entries.slice().reverse().map(function(entry){ return '<button type="button" class="weight-log" data-weight-id="'+esc(entry.id)+'"><span>'+esc(weightDate(entry.date).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}))+'</span><strong>'+progressFormat(entry.weight)+' lb</strong><span class="chev" aria-hidden="true">›</span></button>'; }).join('') : '<div class="hist-empty">no weights logged yet</div>';
    list.querySelectorAll('.weight-log').forEach(function(log){ log.addEventListener('click',function(){ openWeightEditor(log.dataset.weightId); }); });
  }
  function openWeightEditor(id){
    var entry=sortedWeightEntries(logbook.loadWeights()).filter(function(item){ return String(item.id)===String(id); })[0];
    if(!entry) return;
    weightEditingId=entry.id;
    document.getElementById('weightEditInput').value=progressFormat(entry.weight);
    document.getElementById('weightEditDate').value=entry.date;
    document.getElementById('weightEditNote').textContent='';
    weightEditPage.hidden=false;
    document.getElementById('closeWeightEdit').focus();
  }
  document.getElementById('weightAddForm').addEventListener('submit',function(event){
    event.preventDefault();
    var input=document.getElementById('weightInput'), date=document.getElementById('weightDate'), note=document.getElementById('weightNote'), weight=weightValue(input.value);
    if(weight===null || !weightDate(date.value)){ note.textContent='Enter a positive weight and valid date.'; return; }
    logbook.saveWeights(logbook.loadWeights().concat({id:Date.now(),date:date.value,weight:weight}));
    input.value=''; date.value=weightToday(); note.textContent='Weight logged.'; renderWeight(); renderWeightModule();
  });
  document.getElementById('weightEditForm').addEventListener('submit',function(event){
    event.preventDefault();
    var date=document.getElementById('weightEditDate').value, weight=weightValue(document.getElementById('weightEditInput').value), note=document.getElementById('weightEditNote');
    if(weight===null || !weightDate(date)){ note.textContent='Enter a positive weight and valid date.'; return; }
    logbook.saveWeights(updateWeight(logbook.loadWeights(),weightEditingId,function(entry){ entry.date=date; entry.weight=weight; }));
    weightEditPage.hidden=true; weightEditingId=null;
    document.getElementById('weightNote').textContent='Weight updated.'; renderWeight(); renderWeightModule();
  });
  function exerciseChartSeries(model,points){
    var count=points.reduce(function(max,point){ return Math.max(max,point.sets.length); },0), series=[];
    for(var i=0;i<count;i++){
      (function(index){ series.push({name:'set '+(index+1),average:false,values:points.map(function(point){ return point.sets[index]; })}); })(i);
    }
    series.push({name:'average',average:true,values:points.map(function(point){ return {value:point.average}; })});
    return series;
  }
  function selectProgressPoint(index){
    progressPoint=index;
    renderProgressPointDetail();
  }
  var visibleProgressModel=null, visibleProgressPoints=[];
  function renderProgressPointDetail(){
    var el=document.getElementById('progressPointDetail'), point=visibleProgressPoints[progressPoint];
    if(!point){ el.innerHTML=''; return; }
    var html='<div class="point-date">'+progressDate(point.date)+'</div>';
    if(progressChoice==='__overall__'){
      html+='<div class="point-row"><span>overall weight index</span><strong>'+progressFormat(point.value)+'</strong></div>';
      html+='<div class="point-row"><span>weighted exercises</span><strong>'+point.count+'</strong></div>';
    } else {
      point.sets.forEach(function(set,i){
        if(!set) return;
        var value=visibleProgressModel.mode==='weight' ? progressFormat(set.w)+' lb × '+progressFormat(set.r)+' reps' : progressFormat(set.r)+' reps';
        var carried=set.carried?' <small>carried'+(set.date?' from '+progressDate(set.date):'')+'</small>':'';
        html+='<div class="point-row"><span>set '+(i+1)+carried+'</span><strong>'+value+'</strong></div>';
      });
      html+='<div class="point-row"><span>average</span><strong>'+progressFormat(point.average)+' '+(visibleProgressModel.mode==='weight'?'lb':'reps')+'</strong></div>';
    }
    el.innerHTML=html;
  }
  function renderProgress(){
    var groups=allProgressGroups(), select=document.getElementById('progressExercise');
    if(progressChoice!=='__overall__' && !groups.some(function(group){return group.key===progressChoice;})) progressChoice='__overall__';
    select.innerHTML='<option value="__overall__">Overall</option>'+groups.map(function(group){
      var label=group.name+' · '+(group.day ? logbook.dayLabel(group.day) : 'Unassigned day');
      return '<option value="'+esc(group.key)+'"'+(group.key===progressChoice?' selected':'')+'>'+esc(label)+'</option>';
    }).join('');
    var stats=document.getElementById('progressStats'), chart=document.getElementById('progressChart'), legend=document.getElementById('progressLegend');
    if(progressChoice==='__overall__'){
      visibleProgressModel=overallProgress(groups); visibleProgressPoints=strengthWindow(visibleProgressModel.points);
      var current=visibleProgressPoints[visibleProgressPoints.length-1], delta=current?current.value-100:0;
      stats.innerHTML=current?'<div class="progress-stat"><strong>'+progressFormat(current.value)+'</strong><span>weight index</span></div><div class="progress-stat"><strong>'+(delta>=0?'+':'')+progressFormat(delta)+'%</strong><span>from baseline</span></div><div class="progress-stat"><strong>'+current.count+'</strong><span>exercises</span></div>':'';
      progressPoint=Math.max(0,visibleProgressPoints.length-1);
      drawProgressChart(chart,visibleProgressPoints,[{name:'overall',average:true,values:visibleProgressPoints}],'index',false,null,{index:progressPoint,onSelect:selectProgressPoint});
      legend.innerHTML='<span class="avg"><i></i>overall weight index</span>';
    } else {
      var group=groups.filter(function(item){ return item.key===progressChoice; })[0];
      visibleProgressModel=exerciseProgress(group); visibleProgressPoints=strengthWindow(visibleProgressModel.points);
      var latest=visibleProgressPoints[visibleProgressPoints.length-1], first=visibleProgressModel.points[0], unit=visibleProgressModel.mode==='reps'?'reps':'lb';
      stats.innerHTML=latest?'<div class="progress-stat"><strong>'+progressFormat(latest.average)+' '+unit+'</strong><span>current average</span></div><div class="progress-stat"><strong>'+(latest.average-first.average>=0?'+':'')+progressFormat(latest.average-first.average)+' '+unit+'</strong><span>from first log</span></div><div class="progress-stat"><strong>'+visibleProgressModel.points.length+'</strong><span>sessions</span></div>':'';
      var series=visibleProgressPoints.length?exerciseChartSeries(visibleProgressModel,visibleProgressPoints):[];
      progressPoint=Math.max(0,visibleProgressPoints.length-1);
      drawProgressChart(chart,visibleProgressPoints,series,unit,false,null,{index:progressPoint,onSelect:selectProgressPoint});
      legend.innerHTML=series.map(function(line){ return '<span'+(line.average?' class="avg"':'')+'><i></i>'+line.name+'</span>'; }).join('');
      if(visibleProgressPoints.some(function(point){ return point.sets.some(function(set){ return set && set.carried; }); })) legend.innerHTML+='<span>&#9675; carried value</span>';
    }
    renderProgressPointDetail();
  }
  document.getElementById('openProgress').addEventListener('click',function(){ progressPage.hidden=false; document.body.style.overflow='hidden'; renderProgress(); document.getElementById('closeProgress').focus(); });
  document.getElementById('closeProgress').addEventListener('click',function(){ progressPage.hidden=true; document.body.style.overflow=''; document.getElementById('openProgress').focus(); });
  document.getElementById('progressExercise').addEventListener('change',function(event){ progressChoice=event.target.value; renderProgress(); });
  document.addEventListener('keydown',function(event){ if(event.key==='Escape' && !progressPage.hidden) document.getElementById('closeProgress').click(); });
  document.getElementById('openWeight').addEventListener('click',function(){ weightPage.hidden=false; document.body.style.overflow='hidden'; renderWeight(); renderWeightModule(); document.getElementById('closeWeight').focus(); });
  document.getElementById('closeWeight').addEventListener('click',function(){ weightPage.hidden=true; document.body.style.overflow=''; document.getElementById('openWeight').focus(); logbook.flushPendingRemote(); });
  document.addEventListener('keydown',function(event){ if(event.key==='Escape' && !weightPage.hidden && weightEditPage.hidden) document.getElementById('closeWeight').click(); });
  document.getElementById('closeWeightEdit').addEventListener('click',function(){ weightEditPage.hidden=true; weightEditingId=null; });
  document.addEventListener('keydown',function(event){ if(event.key==='Escape' && !weightEditPage.hidden) document.getElementById('closeWeightEdit').click(); });

  return {
    renderProgressPreview,
    renderWeight,
    refreshOpenProgress() { if (!progressPage.hidden) renderProgress(); },
    isEditing: () => !weightPage.hidden
  };
}
