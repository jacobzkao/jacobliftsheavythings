import { mountHistory } from './history.mjs';
import { createLogbook } from './logbook.mjs';
import { mountProgramEditor } from './program-editor.mjs';
import { mountProgress } from './progress.mjs';
import { mountWorkouts } from './workouts.mjs';

const logbook = createLogbook({
  isEditing: () => workouts.isEditing() || editor.isEditing() || history.isEditing() || progress.isEditing(),
  onRemoteApplied() {
    workouts.applyRemoteSelection();
    applyTheme();
    renderLogbook();
    progress.refreshOpenProgress();
    editor.refreshOpenEditor();
  }
});
const workouts = mountWorkouts(logbook, renderSessionChanges);
const history = mountHistory(logbook, renderSessionChanges);
const progress = mountProgress(logbook);
const editor = mountProgramEditor(logbook, workouts);

function renderSessionChanges() {
  workouts.renderVolume();
  history.renderHistory();
  progress.renderProgressPreview();
  progress.refreshOpenProgress();
}

function renderLogbook() {
  workouts.renderTabs();
  workouts.renderBodyPanel();
  workouts.renderDay();
  workouts.renderVolume();
  history.renderHistory();
  progress.renderProgressPreview();
  progress.renderWeight();
}

var activeView='home', mainNav=document.getElementById('mainNav');
function showView(view){
  if(view===activeView) return;
  var previous=document.getElementById(activeView+'View');
  activeView=view;
  ['home','workouts','history','settings'].forEach(function(name){
    if(name===view) document.getElementById(name+'View').hidden=false;
    var tab=mainNav.querySelector('[data-view="'+name+'"]');
    tab.classList.toggle('active', name===view);
    if(name===view) tab.setAttribute('aria-current','page'); else tab.removeAttribute('aria-current');
  });
  previous.hidden=true;
}
mainNav.addEventListener('click',function(event){ if(event.target.dataset.view) showView(event.target.dataset.view); });

var themeBtn = document.getElementById('themeToggle');
function systemPrefersDark(){
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
}
function effectiveTheme(stored){
  return stored || (systemPrefersDark() ? 'dark' : 'light');
}
var SUN_ICON = '<svg class="theme-icon" viewBox="0 0 32 32"><g filter="url(#roughFig)">'
  + '<circle class="stroke" cx="16" cy="16" r="6.5"/>'
  + '<path class="stroke" d="M16,3 L16,7"/><path class="stroke" d="M16,25 L16,29"/>'
  + '<path class="stroke" d="M3,16 L7,16"/><path class="stroke" d="M25,16 L29,16"/>'
  + '<path class="stroke" d="M6.5,6.5 L9.3,9.3"/><path class="stroke" d="M22.7,22.7 L25.5,25.5"/>'
  + '<path class="stroke" d="M25.5,6.5 L22.7,9.3"/><path class="stroke" d="M9.3,22.7 L6.5,25.5"/>'
  + '</g></svg>';
var MOON_ICON = '<svg class="theme-icon" viewBox="0 0 32 32"><g filter="url(#roughFig)">'
  + '<path class="stroke" d="M21,4 C15,5 11,10 11,16 C11,22 15,27 21,28 C13,29 6,23 6,16 C6,9 13,3 21,4 Z"/>'
  + '</g></svg>';
function paintThemeBtn(stored){
  themeBtn.innerHTML = effectiveTheme(stored) === 'dark' ? SUN_ICON : MOON_ICON;
}
function applyTheme(){
  var stored = logbook.theme;
  if(stored === 'dark' || stored === 'light'){
    document.documentElement.setAttribute('data-theme', stored);
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  paintThemeBtn(stored);
}
themeBtn.addEventListener('click', function(){
  var stored = logbook.theme;
  var next = effectiveTheme(stored) === 'dark' ? 'light' : 'dark';
  logbook.saveTheme(next);
  applyTheme();
});

applyTheme();
renderLogbook();
window.addEventListener('online', logbook.connect);
logbook.connect();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
