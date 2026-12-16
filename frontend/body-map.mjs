/* ---------- figure geometry (original line-art body map) ---------- */
var OUTLINE = [
  'M60,9 C68,9 74,15 74,23 C74,31 68,37 60,37 C52,37 46,31 46,23 C46,15 52,9 60,9 Z',
  'M54,36 C55,41 55,44 53,46', 'M66,36 C65,41 65,44 67,46',
  'M53,46 C43,48 33,52 30,60 C27,70 33,90 36,112 C37,128 35,142 35,152 L85,152 C85,142 83,128 84,112 C87,90 93,70 90,60 C87,52 77,48 67,46 Z',
  'M32,52 C24,57 19,72 17,90 C15,108 13,126 12,142 C12,147 21,148 22,143 C23,127 25,110 27,93 C29,78 33,62 37,55',
  'M88,52 C96,57 101,72 103,90 C105,108 107,126 108,142 C108,147 99,148 98,143 C97,127 95,110 93,93 C91,78 87,62 83,55',
  'M35,152 C33,168 32,186 33,202 C32,218 32,234 34,245 C35,248 45,248 46,245 C48,234 47,218 47,202 C49,186 52,168 54,152',
  'M85,152 C87,168 88,186 87,202 C88,218 88,234 86,245 C85,248 75,248 74,245 C72,234 73,218 73,202 C71,186 68,168 66,152'
];

var ARM_UPPER = ['M32,62 C25,68 22,80 20,96 C23,99 28,98 29,93 C31,80 34,70 36,64 Z',
                 'M88,62 C95,68 98,80 100,96 C97,99 92,98 91,93 C89,80 86,70 84,64 Z'];
var ARM_LOWER = ['M19,101 C16,116 14,130 13,142 C17,145 22,143 22,139 C23,127 25,113 27,101 Z',
                 'M101,101 C104,116 106,130 107,142 C103,145 98,143 98,139 C97,127 95,113 93,101 Z'];
var DELTS = ['M26,60 a7,8 0 1,0 14,0 a7,8 0 1,0 -14,0',
             'M80,60 a7,8 0 1,0 14,0 a7,8 0 1,0 -14,0'];
var CALVES = ['M37,211 C35,224 35,234 36,242 C40,244 44,243 45,239 C46,230 46,220 46,211 Z',
              'M83,211 C85,224 85,234 84,242 C80,244 76,243 75,239 C74,230 74,220 74,211 Z'];

var FRONT_REGIONS = {
  chest: ['M34,65 C42,61 52,61 58,65 C58,77 54,86 45,87 C37,86 35,76 34,65 Z',
          'M86,65 C78,61 68,61 62,65 C62,77 66,86 75,87 C83,86 85,76 86,65 Z'],
  shoulder: DELTS,
  abs: ['M50,88 C56,86 64,86 70,88 C70,102 69,116 67,126 C60,129 53,128 52,126 C51,114 50,100 50,88 Z'],
  biceps: ARM_UPPER,
  forearm: ARM_LOWER,
  quad: ['M39,157 C36,172 35,188 36,200 C41,203 46,201 47,196 C48,183 50,169 52,157 Z',
         'M81,157 C84,172 85,188 84,200 C79,203 74,201 73,196 C72,183 70,169 68,157 Z'],
  calf: CALVES
};

var BACK_REGIONS = {
  trap: ['M46,47 C53,43 67,43 74,47 C72,57 67,63 60,64 C53,63 48,57 46,47 Z'],
  rearDelt: DELTS,
  lat: ['M36,68 C32,84 34,99 42,111 C47,107 49,95 49,84 C49,76 47,70 45,67 Z',
        'M84,68 C88,84 86,99 78,111 C73,107 71,95 71,84 C71,76 73,70 75,67 Z'],
  midBack: ['M52,66 C57,64 63,64 68,66 C68,80 67,92 66,98 C60,100 54,99 54,97 C53,90 52,78 52,66 Z'],
  lowBack: ['M53,104 C58,102 62,102 67,104 C67,116 66,126 65,132 C60,134 55,133 55,131 C54,124 53,112 53,104 Z'],
  triceps: ARM_UPPER,
  forearm: ARM_LOWER,
  glute: ['M38,151 C48,147 72,147 82,151 C82,162 78,172 70,175 C62,178 54,177 48,174 C40,170 37,161 38,151 Z'],
  ham: ['M40,178 C37,191 36,201 37,209 C42,212 47,210 48,205 C50,195 51,186 52,178 Z',
        'M80,178 C83,191 84,201 83,209 C78,212 73,210 72,205 C70,195 69,186 68,178 Z'],
  calf: CALVES
};

export const MUSCLE_LABELS = {
  chest:'chest', shoulder:'shoulders', rearDelt:'rear delts', trap:'traps', lat:'lats',
  midBack:'mid back', lowBack:'lower back', biceps:'biceps', triceps:'triceps',
  forearm:'forearms', abs:'abs', glute:'glutes', quad:'quads', ham:'hamstrings', calf:'calves'
};

function figureSVG(view, active){
  var regions = view === 'front' ? FRONT_REGIONS : BACK_REGIONS;
  var s = '<svg class="figure" viewBox="0 0 120 258" role="img" aria-label="' + view + ' body map">';
  s += '<g filter="url(#roughFig)">';
  Object.keys(regions).forEach(function(key){
    var state = active[key];
    var cls = 'region' + (state ? ' ' + state : '');
    s += '<g class="' + cls + '" style="color:var(--ink)">';
    regions[key].forEach(function(d){ s += '<path d="' + d + '"/>'; });
    s += '</g>';
  });
  OUTLINE.forEach(function(d){ s += '<path class="stroke" d="' + d + '"/>'; });
  if(view === 'front'){
    s += '<circle cx="55" cy="22" r="1.7" style="fill:var(--ink);stroke:none"/>';
    s += '<circle cx="65" cy="22" r="1.7" style="fill:var(--ink);stroke:none"/>';
    s += '<path class="stroke" d="M54,30 C57,33 63,33 66,30"/>';
  }
  s += '</g></svg>';
  return s;
}

export function figurePair(active, capFront, capBack){
  return '<div class="figs">' +
    '<div class="fig-holder">' + figureSVG('front', active) + '<div class="fig-cap">' + (capFront||'front') + '</div></div>' +
    '<div class="fig-holder">' + figureSVG('back', active) + '<div class="fig-cap">' + (capBack||'back') + '</div></div>' +
    '</div>';
}

export function activeMap(primary, secondary){
  var m = {};
  (secondary||[]).forEach(function(r){ m[r] = 'secondary'; });
  (primary||[]).forEach(function(r){ m[r] = 'primary'; });
  return m;
}
