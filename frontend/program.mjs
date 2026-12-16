export const DAY_LABELS = { A:"day a", B:"day b", C:"day c" };

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export const DEFAULT_PROGRAM = {
  A: [
    { id:"A0", name:"Barbell Bench Press", chest:true, sets:4, repRange:"6–8", rest:150, primary:["chest"], secondary:["shoulder","triceps"] },
    { id:"A1", name:"Incline DB Press", chest:true, sets:2, repRange:"10–12", rest:120, primary:["chest","shoulder"], secondary:["triceps"] },
    { id:"A2", name:"Pull-ups / Lat Pulldown", chest:false, sets:4, repRange:"8–10", rest:120, primary:["lat"], secondary:["biceps","midBack","rearDelt"] },
    { id:"A3", name:"Romanian Deadlift", chest:false, sets:3, repRange:"8–10", rest:150, primary:["ham","glute"], secondary:["lowBack"] },
    { id:"A4", name:"Rear Delt Fly", chest:false, sets:2, repRange:"12–15", rest:60, primary:["rearDelt"], secondary:["trap","midBack"] },
    { id:"A5", name:"Standing Calf Raise", chest:false, sets:3, repRange:"10–12", rest:60, primary:["calf"], secondary:[] }
  ],
  B: [
    { id:"B0", name:"Flat DB Press", chest:true, sets:3, repRange:"8–10", rest:120, primary:["chest"], secondary:["shoulder","triceps"] },
    { id:"B1", name:"Cable Fly (low-to-high)", chest:true, sets:2, repRange:"12–15", rest:60, primary:["chest"], secondary:[] },
    { id:"B2", name:"Chest-Supported Row", chest:false, sets:4, repRange:"8–10", rest:120, primary:["midBack","lat"], secondary:["biceps","rearDelt"] },
    { id:"B3", name:"Back Squat or Leg Press", chest:false, sets:4, repRange:"8–10", rest:150, primary:["quad","glute"], secondary:["ham","lowBack"] },
    { id:"B4", name:"Lateral Raise", chest:false, sets:3, repRange:"12–15", rest:60, primary:["shoulder"], secondary:["trap"] },
    { id:"B5", name:"Seated Calf Raise", chest:false, sets:3, repRange:"12–15", rest:60, primary:["calf"], secondary:[] }
  ],
  C: [
    { id:"C0", name:"Incline Barbell or DB Press", chest:true, sets:3, repRange:"8–10", rest:120, primary:["chest","shoulder"], secondary:["triceps"] },
    { id:"C1", name:"DB Flies", chest:true, sets:2, repRange:"10–12", rest:60, primary:["chest"], secondary:[] },
    { id:"C2", name:"Single-Arm DB Row or Seated Row", chest:false, sets:4, repRange:"8–10", rest:120, primary:["lat","midBack"], secondary:["biceps"] },
    { id:"C3", name:"Quad Extension", chest:false, sets:3, repRange:"10–12", rest:75, primary:["quad"], secondary:[] },
    { id:"C4", name:"Leg Curl", chest:false, sets:2, repRange:"12–15", rest:60, primary:["ham"], secondary:[] },
    { id:"C5", name:"Face Pull or Rear Delt Fly", chest:false, sets:2, repRange:"12–15", rest:60, primary:["rearDelt"], secondary:["trap","midBack"] },
    { id:"C6", name:"Standing Calf Raise", chest:false, sets:3, repRange:"10–12", rest:60, primary:["calf"], secondary:[] }
  ]
};

export const ALTS = {
  "Barbell Bench Press": ["Machine Chest Press", "Smith Machine Bench Press", "DB Bench Press"],
  "Incline DB Press": ["Incline Barbell Press", "Incline Machine Press", "Incline Smith Press"],
  "Pull-ups / Lat Pulldown": ["Assisted Pull-up Machine", "Straight-Arm Pulldown", "Neutral-Grip Pulldown"],
  "Romanian Deadlift": ["Good Morning", "Hip Thrust", "Back Extension"],
  "Rear Delt Fly": ["Reverse Pec Deck", "Cable Rear Delt Fly", "Face Pull"],
  "Standing Calf Raise": ["Leg Press Calf Raise", "Seated Calf Raise", "Smith Machine Calf Raise"],
  "Flat DB Press": ["Flat Barbell Press", "Machine Chest Press", "Smith Machine Flat Press"],
  "Cable Fly (low-to-high)": ["Pec Deck Fly", "Incline DB Fly", "Resistance Band Fly"],
  "Chest-Supported Row": ["Seated Cable Row", "T-Bar Row", "Machine Row"],
  "Back Squat or Leg Press": ["Hack Squat", "Goblet Squat", "Leg Press"],
  "Lateral Raise": ["Cable Lateral Raise", "Machine Lateral Raise", "Lean-Away DB Raise"],
  "Seated Calf Raise": ["Standing Calf Raise", "Leg Press Calf Raise", "Donkey Calf Raise"],
  "Incline Barbell or DB Press": ["Incline Machine Press", "Low-to-High Cable Press", "Incline Smith Press"],
  "DB Flies": ["Cable Fly", "Pec Deck Fly", "Incline Cable Fly"],
  "Single-Arm DB Row or Seated Row": ["Chest-Supported Row", "T-Bar Row", "Machine Row"],
  "Quad Extension": ["Walking Lunges", "Bulgarian Split Squat", "Leg Press"],
  "Leg Curl": ["Nordic Curl", "Stability Ball Curl", "Glute-Ham Raise"],
  "Face Pull or Rear Delt Fly": ["Reverse Pec Deck", "Cable Rear Delt Fly", "Band Pull-Apart"]
};

export function defaultFor(id){
  var defaultDays=Object.keys(DEFAULT_PROGRAM);
  for(var i=0;i<defaultDays.length;i++){
    var arr = DEFAULT_PROGRAM[defaultDays[i]];
    for(var j=0;j<arr.length;j++){ if(arr[j].id === id) return arr[j]; }
  }
  return null;
}
