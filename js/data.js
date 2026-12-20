/* Osho Gym Guide: training plan data.
 * Everything here is plain numbers and text so the app never has to parse
 * targets like "10 reps" to decide how long a timer should run. */
'use strict';

/* ---------- Exercise library ----------
 * kind:
 *   'strength' – sets × reps with a load (lb on the TRUE stack, kg for dumbbells)
 *   'core'     – sets × reps per side, bodyweight, no load
 *   'timed'    – sets × seconds (Power Plate, carries)
 *   'cardio'   – one continuous block of minutes
 *   'routine'  – a guided list of steps for a fixed number of minutes
 */
const EXERCISES = {
  'warmup': {
    name: 'Warm-up walk or bike',
    equip: 'AFTON recumbent bike or Spirit treadmill',
    kind: 'cardio',
    cues: [
      'Easy pace: you should be able to chat in full sentences.',
      'Treadmill: walk upright, hold the rails only for balance, 0–1% incline.',
      'Bike: seat so your knee is slightly bent at the furthest pedal point.'
    ]
  },
  'mobility': {
    name: 'Joint mobility',
    equip: 'Open floor or mat',
    kind: 'routine',
    minutes: 4,
    steps: [
      'Neck: slow turns left and right × 5',
      'Arm circles forwards and backwards × 10',
      'Hip circles, hands on hips × 8 each way',
      'Hip hinge: hands on thighs, push hips back, stand tall × 10',
      'Sit-to-stand from a bench, slow × 8',
      'Ankle rocks: knee over toes against a wall × 10 each side'
    ],
    cues: ['Move gently through a comfortable range. Nothing should hurt.']
  },
  'chest-press': {
    name: 'Chest press',
    equip: 'TRUE MP Series multi-gym',
    kind: 'strength', unit: 'lb',
    cues: [
      'Set the seat so the handles line up with the middle of your chest.',
      'Keep elbows about 45° from your body, not flared out.',
      'Breathe out as you push, in as you return. Do not hold your breath.',
      'Two seconds out, two seconds back. Do not let the stack slam.'
    ],
    swap: 'Push-ups against a bench'
  },
  'lat-pulldown': {
    name: 'Lat pulldown',
    equip: 'TRUE MP Series multi-gym (high pulley)',
    kind: 'strength', unit: 'lb',
    cues: [
      'Wide grip, thighs locked under the pad.',
      'Lean back very slightly, pull the bar to your upper chest.',
      'Lead with the elbows down and back; do not pull behind the neck.',
      'Breathe out as you pull.'
    ],
    swap: 'Seated row'
  },
  'seated-row': {
    name: 'Seated row',
    equip: 'TRUE MP Series multi-gym (low pulley)',
    kind: 'strength', unit: 'lb',
    cues: [
      'Sit tall, slight bend in the knees, chest up.',
      'Pull the handle to your lower ribs and squeeze your shoulder blades together.',
      'Do not rock your back to move the weight.',
      'Breathe out as you pull.'
    ],
    swap: 'One-arm dumbbell row with a hand on a bench'
  },
  'shoulder-press': {
    name: 'Shoulder press',
    equip: 'TRUE MP Series multi-gym or dumbbells',
    kind: 'strength', unit: 'lb',
    cues: [
      'Sit with your back against the pad, core gently braced.',
      'Press up and slightly forward; stop just short of locking the elbows.',
      'Skip this if you have shoulder pain and do an extra set of rows instead.'
    ],
    swap: 'Extra set of seated row'
  },
  'leg-press': {
    name: 'Seated leg press',
    equip: 'TRUE MP Series multi-gym (leg press station)',
    kind: 'strength', unit: 'lb',
    cues: [
      'Set the seat so your knees bend to about 90° at the start.',
      'Feet flat, hip-width, in the middle of the footplate.',
      'Push through your whole foot; stop just before the knees lock.',
      'Return slowly. Keep your lower back against the pad. Breathe out as you push.'
    ],
    swap: 'Sit-to-stand from a bench'
  },
  'leg-curl': {
    name: 'Leg curl',
    equip: 'TRUE MP Series multi-gym',
    kind: 'strength', unit: 'lb',
    cues: [
      'Pad on the back of the lower leg, just above the heel.',
      'Curl the heels towards you, pause, return slowly.',
      'Keep hips down on the seat or bench.'
    ],
    swap: 'Bridge on the floor'
  },
  'cable-rotation': {
    name: 'Cable anti-rotation press',
    equip: 'TRUE cable column (handle at chest height)',
    kind: 'core', perSide: true,
    cues: [
      'Stand side-on to the cable column, handle held at your chest, feet hip-width.',
      'Press the handle straight out, hold 2 seconds, bring it back. Do not let the cable twist you.',
      'Use a light weight (20–30 lb). Do all reps, then turn around for the other side.'
    ],
    swap: 'Side plank on knees'
  },
  'sit-to-stand': {
    name: 'Sit-to-stand',
    equip: 'Flat bench',
    kind: 'core', perSide: false,
    cues: [
      'Feet hip-width, arms crossed or reaching forward.',
      'Stand up by pushing the floor away; sit back down slowly in 3 seconds.',
      'Knees track over toes. Use a higher seat if this is hard.'
    ]
  },
  'goblet-squat': {
    name: 'Dumbbell goblet squat',
    equip: 'Dumbbells and a bench behind you',
    kind: 'strength', unit: 'kg',
    cues: [
      'Hold one light dumbbell vertically against your chest.',
      'Sit back and down to touch the bench lightly, then stand.',
      'Chest up, knees over toes, heels down. Breathe out as you stand.'
    ],
    swap: 'Sit-to-stand from a bench'
  },
  'db-rdl': {
    name: 'Dumbbell Romanian deadlift',
    equip: 'Dumbbells',
    kind: 'strength', unit: 'kg',
    cues: [
      'Soft knees, push your hips back like closing a car door with your bum.',
      'Dumbbells slide down the front of your thighs to just below the knee.',
      'Back stays flat. Stand up by squeezing your glutes.',
      'Start very light. Stop if you feel it in your lower back rather than hamstrings.'
    ],
    swap: 'Leg curl'
  },
  'pp-squat': {
    name: 'Power Plate squat hold',
    equip: 'Power Plate (low setting)',
    kind: 'timed',
    cues: [
      'Lowest frequency and amplitude setting.',
      'Feet hip-width, knees softly bent so vibration does not travel to your head.',
      'Weight through mid-foot. Keep breathing normally.',
      'Step off at once if you feel dizzy or unwell.'
    ],
    swap: 'Wall sit, half depth',
    powerPlate: true
  },
  'pp-bridge': {
    name: 'Power Plate glute bridge',
    equip: 'Power Plate (low setting) and mat',
    kind: 'timed',
    cues: [
      'Lie on the mat with your heels on the plate.',
      'Lift your hips until knees, hips and shoulders line up; squeeze the glutes.',
      'Keep your spine neutral; do not over-arch.'
    ],
    swap: 'Glute bridge on the floor',
    powerPlate: true
  },
  'pp-plank': {
    name: 'Power Plate incline plank',
    equip: 'Power Plate (low setting)',
    kind: 'timed',
    cues: [
      'Forearms on the plate platform, knees on a mat to start.',
      'Body in a straight line from head to knees; gently brace your stomach.',
      'Breathe steadily. Lift the knees only when knee-down feels easy.'
    ],
    swap: 'Plank with hands on a bench',
    powerPlate: true
  },
  'dead-bug': {
    name: 'Dead bug',
    equip: 'Mat',
    kind: 'core', perSide: true,
    cues: [
      'Lie on your back, arms up, knees bent at 90° above the hips.',
      'Press your lower back gently into the mat.',
      'Slowly lower the opposite arm and leg, breathe out, return. Alternate.'
    ]
  },
  'bird-dog': {
    name: 'Bird dog',
    equip: 'Mat',
    kind: 'core', perSide: true,
    cues: [
      'On hands and knees, hands under shoulders, knees under hips.',
      'Reach one arm forward and the opposite leg back, hold 2 seconds.',
      'Keep hips level, as if balancing a cup of tea on your lower back.'
    ]
  },
  'farmer-carry': {
    name: 'Farmer carry',
    equip: 'Dumbbells',
    kind: 'timed',
    cues: [
      'Pick up two dumbbells with a flat back, like a deadlift.',
      'Walk tall with shoulders down and back, slow even steps.',
      'Set them down carefully by bending your knees.'
    ],
    swap: 'Hold the dumbbells standing still'
  },
  'cardio': {
    name: 'Steady cardio',
    equip: 'Elliptical, AFTON recumbent bike or treadmill',
    kind: 'cardio',
    cues: [
      'Steady effort around RPE 5–6: you can talk in short sentences.',
      'Pick the elliptical, bike or treadmill, whichever feels best on your joints today.',
      'Slow down if you cannot speak a sentence.'
    ]
  },
  'cooldown': {
    name: 'Cool-down and stretch',
    equip: 'Bike, then mat',
    kind: 'routine',
    minutes: 6,
    steps: [
      'Easy cycling or walking, 2 minutes',
      'Calf stretch against a wall, 30 s each side',
      'Standing quad stretch holding a rail, 30 s each side',
      'Seated hamstring stretch, 30 s each side',
      'Chest stretch in a doorway or machine frame, 30 s',
      'Slow breathing: in for 4, out for 6, five times'
    ],
    cues: ['Stretch to mild tension only. Never bounce.']
  }
};

/* ---------- Weekly parameters ---------- */
const WEEKS = [
  null,
  { phase: 'Foundation', focus: 'Learn each machine with light weight and good form.', sets: 1, reps: [10, 12], rest: 60, coreReps: 6, timedSec: 30, carrySec: 0, warmupMin: 5, cardioMin: 5, rpeTarget: '4–5' },
  { phase: 'Foundation', focus: 'Same exercises; make each rep smooth and controlled.', sets: 1, reps: [10, 12], rest: 60, coreReps: 8, timedSec: 30, carrySec: 0, warmupMin: 5, cardioMin: 8, rpeTarget: '5' },
  { phase: 'Build volume', focus: 'Two sets of everything. Keep the same weights.', sets: 2, reps: [10, 12], rest: 75, coreReps: 8, timedSec: 40, carrySec: 0, warmupMin: 5, cardioMin: 10, rpeTarget: '5–6' },
  { phase: 'Build volume', focus: 'Reach the top of the rep range, then go one plate heavier.', sets: 2, reps: [10, 15], rest: 75, coreReps: 10, timedSec: 45, carrySec: 0, warmupMin: 5, cardioMin: 12, rpeTarget: '5–6' },
  { phase: 'Add variety', focus: 'New moves: goblet squat, Romanian deadlift, carries and plank.', sets: 2, reps: [8, 12], rest: 75, coreReps: 10, timedSec: 45, carrySec: 30, warmupMin: 5, cardioMin: 12, rpeTarget: '6' },
  { phase: 'Add variety', focus: 'Settle into the new moves and build confidence.', sets: 2, reps: [10, 12], rest: 75, coreReps: 10, timedSec: 60, carrySec: 40, warmupMin: 5, cardioMin: 15, rpeTarget: '6' },
  { phase: 'Consolidate', focus: 'Three sets on the main lifts. Your strongest week.', sets: 3, reps: [10, 12], rest: 90, coreReps: 12, timedSec: 60, carrySec: 40, warmupMin: 5, cardioMin: 15, rpeTarget: '6–7' },
  { phase: 'Consolidate', focus: 'Lighter week: two sets at your best weights, then re-test.', sets: 2, reps: [10, 12], rest: 75, coreReps: 12, timedSec: 60, carrySec: 40, warmupMin: 5, cardioMin: 15, rpeTarget: '5–6' }
];

/* Workouts alternate A, B, A, B… Each list item is an exercise id plus the
 * first week it appears in and, optionally, the last week. */
const WORKOUTS = {
  A: {
    name: 'Workout A',
    subtitle: 'Chest press, pulldown, leg press, core',
    items: [
      { id: 'warmup' },
      { id: 'mobility' },
      { id: 'chest-press' },
      { id: 'lat-pulldown' },
      { id: 'leg-press' },
      { id: 'pp-squat' },
      { id: 'dead-bug' },
      { id: 'cable-rotation', from: 3 },
      { id: 'farmer-carry', from: 5 },
      { id: 'cardio' },
      { id: 'cooldown' }
    ]
  },
  B: {
    name: 'Workout B',
    subtitle: 'Row, shoulder press, squat, hips, balance',
    items: [
      { id: 'warmup' },
      { id: 'mobility' },
      { id: 'seated-row' },
      { id: 'shoulder-press', from: 3 },
      { id: 'sit-to-stand', until: 4 },
      { id: 'goblet-squat', from: 5 },
      { id: 'leg-curl', until: 4 },
      { id: 'db-rdl', from: 5 },
      { id: 'pp-bridge' },
      { id: 'bird-dog' },
      { id: 'pp-plank', from: 5 },
      { id: 'cardio' },
      { id: 'cooldown' }
    ]
  }
};

/* ---------- Swimming ---------- */
const SWIM_WEEKS = [
  null,
  { minutes: 12, title: 'Get comfortable', steps: ['Water walking in the shallow end, 5 min', 'Hold the wall and practise floating on your front and back, 3 min', 'Breathing: blow bubbles with your face in the water × 10', 'Easy water walking, 3 min'] },
  { minutes: 15, title: 'Kick and glide', steps: ['Water walking, 4 min', 'Push-and-glide from the wall × 6', 'Kick with a float board across the width × 4, rest 30–60 s between', 'Easy water walking, 4 min'] },
  { minutes: 18, title: 'First lengths', steps: ['Water walking, 4 min', 'Kick with a float board × 4 widths', 'Easy freestyle or breaststroke 4 × 25 m, rest 60 s between (stand up whenever you need)', 'Easy water walking, 3 min'] },
  { minutes: 20, title: 'More lengths', steps: ['Water walking, 3 min', '6 × 25 m easy swimming, rest 45–60 s between', 'Kick with float 2 × 25 m', 'Easy water walking or floating, 3 min'] },
  { minutes: 22, title: 'Longer swims', steps: ['Easy 25 m warm-up × 2', '4 × 50 m easy, rest 60 s between', 'Easy water walking, 3 min'] },
  { minutes: 25, title: 'Building stamina', steps: ['Easy 50 m warm-up', '3 × 100 m easy (stop at each end if needed), rest 60–90 s', 'Kick with float 2 × 25 m', 'Floating and slow breathing, 2 min'] },
  { minutes: 25, title: 'Near-continuous', steps: ['Easy 50 m warm-up', '2 × 150 m easy, rest 90 s', 'Easy water walking, 3 min'] },
  { minutes: 30, title: 'Continuous easy swim', steps: ['Easy 50 m warm-up', '20 minutes of continuous easy swimming, any stroke, resting at the wall when needed', 'Floating and slow breathing, 2 min'] }
];

/* ---------- Effort scale (RPE) ---------- */
const RPE_LABELS = {
  1: 'Very easy, barely moving',
  2: 'Easy, could do this all day',
  3: 'Light, easy chat',
  4: 'Light to moderate',
  5: 'Moderate, can talk in sentences',
  6: 'Somewhat hard, still talking',
  7: 'Hard, only short phrases',
  8: 'Very hard, a few words',
  9: 'Near max, cannot talk',
  10: 'Maximum effort'
};

/* Set effort chips map to RPE values for progression maths. */
const SET_EFFORT = [
  { key: 'easy', label: 'Easy', rpe: 5 },
  { key: 'good', label: 'Good', rpe: 7 },
  { key: 'hard', label: 'Hard', rpe: 9 }
];

/* ---------- Safety ---------- */
const HEALTH_QUESTIONS = [
  'Has a doctor ever said you have a heart condition or high blood pressure?',
  'Do you feel pain in your chest at rest, during daily activities, or when you exercise?',
  'Do you lose balance because of dizziness, or have you lost consciousness in the last 12 months?',
  'Have you been diagnosed with another chronic condition, such as diabetes, asthma or kidney disease?',
  'Do you take prescribed medication for a chronic condition?',
  'Do you have a bone, joint or soft-tissue problem (knee, hip, back, shoulder) that could get worse with activity?',
  'Has a doctor ever said you should only do medically supervised activity?'
];

const POWER_PLATE_CAUTIONS = [
  'Pacemaker or other implanted electronic device',
  'Recent surgery, or a joint replacement or metal implant less than 12 months old',
  'Blood clots (DVT) or serious heart or circulation problems',
  'Retinal problems, recent eye surgery, or severe migraines',
  'Epilepsy',
  'Hernia, kidney or gall stones',
  'Acute back problems or a recent disc injury'
];

const STOP_SIGNS = 'Stop and rest if you feel chest pain or tightness, unusual breathlessness, dizziness, or sharp joint pain.';

const EQUIPMENT = [
  { name: 'Power Plate', use: 'Short vibration holds for legs, glutes and core (30–60 s, lowest setting). Not for the warm-up.' },
  { name: 'TRUE MP Series multi-gym', use: 'Chest press, lat pulldown, seated row, shoulder press, leg press and leg curl. Weight stack 20–170 lb.' },
  { name: 'TRUE cable column', use: 'Anti-rotation press for core from week 3.' },
  { name: 'Spirit treadmill', use: 'Warm-up walks and steady cardio.' },
  { name: 'AFTON recumbent bike', use: 'Back-friendly warm-up, cardio and cool-down.' },
  { name: 'Elliptical', use: 'Low-impact steady cardio.' },
  { name: 'Hex dumbbells', use: 'Goblet squat, Romanian deadlift and carries from week 5.' },
  { name: 'Olympic-sized pool', use: 'Weekly swim session, from water walking to continuous swimming.' }
];
