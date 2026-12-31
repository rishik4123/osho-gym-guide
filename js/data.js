/* Osho Gym Guide: training plan data.
 * Everything here is plain numbers and text so the app never has to parse
 * targets like "10 reps" to decide how long a timer should run. */
'use strict';

/* ---------- Exercise library ----------
 * maxSeconds: the longest hold for a timed exercise, whatever the week asks.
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
    mistakes: ['Elbows flared too wide', 'Hard lockout of elbows', 'Arching the lower back', 'Letting the stack slam'],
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
    mistakes: ['Pulling behind the neck', 'Swinging the body', 'Using too much weight and losing form'],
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
    mistakes: ['Rocking the torso', 'Shrugging shoulders', 'Not squeezing shoulder blades'],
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
    mistakes: ['Knees caving in', 'Heels rising', 'Rounding the back', 'Going too deep too soon'],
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
    mistakes: ['Locking the knees', 'High vibration setting', 'Leaning far forward', 'Holding breath'],
    video: 'videos/pp-squat.mp4',
    swap: 'Wall sit, half depth',
    powerPlate: true
  },
  'pp-bridge': {
    name: 'Power Plate glute bridge',
    equip: 'Power Plate (low setting) and mat',
    kind: 'timed', maxSeconds: 45,
    cues: [
      'Lie on the mat with your heels on the plate.',
      'Lift your hips until knees, hips and shoulders line up; squeeze the glutes.',
      'Keep your spine neutral; do not over-arch.'
    ],
    mistakes: ['Over-arching the lower back', 'Not squeezing glutes', 'Heels slipping'],
    video: 'videos/pp-bridge.mp4',
    swap: 'Glute bridge on the floor',
    powerPlate: true
  },
  'pp-plank': {
    name: 'Power Plate incline plank',
    equip: 'Power Plate (low setting)',
    kind: 'timed', maxSeconds: 45,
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
  'incline-press': {
    name: 'Incline chest press',
    equip: 'TRUE MP Series multi-gym (incline press)',
    kind: 'strength', unit: 'lb',
    cues: [
      'Set the seat so the handles start at upper-chest height.',
      'Press up and forward, keeping shoulders down away from your ears.',
      'Breathe out as you press. Lower slowly over 2–3 seconds.'
    ],
    swap: 'Chest press'
  },
  'leg-extension': {
    name: 'Leg extension',
    equip: 'TRUE MP Series multi-gym',
    kind: 'strength', unit: 'lb',
    cues: [
      'Line your knee up with the machine pivot; pad just above the ankle.',
      'Straighten the legs smoothly, pause one second at the top.',
      'Lower slowly. Use a light weight if your knees ache, or skip it.'
    ],
    swap: 'Extra set of leg press'
  },
  'calf-press': {
    name: 'Calf press',
    equip: 'TRUE MP Series multi-gym (leg press footplate)',
    kind: 'strength', unit: 'lb',
    cues: [
      'On the leg press, place the balls of your feet at the bottom edge of the footplate.',
      'Keep knees softly straight; push through the toes, then lower the heels slowly.',
      'Full range, no bouncing.'
    ],
    swap: 'Standing calf raise holding a rail'
  },
  'biceps-curl': {
    name: 'Cable biceps curl',
    equip: 'TRUE MP Series multi-gym (low pulley)',
    kind: 'strength', unit: 'lb',
    cues: [
      'Stand tall facing the low pulley, elbows tucked at your sides.',
      'Curl the bar up without swinging, lower slowly.',
      'Breathe out as you curl.'
    ],
    swap: 'Dumbbell curl'
  },
  'triceps-pushdown': {
    name: 'Triceps pushdown',
    equip: 'TRUE MP Series multi-gym (high pulley)',
    kind: 'strength', unit: 'lb',
    cues: [
      'Stand close to the high pulley, elbows pinned to your sides.',
      'Push the bar down until your arms are straight, return slowly to chest height.',
      'Only your forearms move.'
    ],
    swap: 'Bench dips with feet on the floor'
  },
  'split-squat': {
    name: 'Supported split squat',
    equip: 'Hex dumbbells (optional) and a rail or machine frame for balance',
    kind: 'strength', unit: 'kg',
    cues: [
      'Long stride stance, one hand on a rail for balance.',
      'Lower the back knee gently towards the floor, front knee over the mid-foot.',
      'Push through the front heel to rise. Do all reps, then switch legs (reps are per leg).',
      'Start with bodyweight (enter 0); add light dumbbells later.'
    ],
    swap: 'Goblet squat'
  },
  'cable-woodchop': {
    name: 'Cable woodchop',
    equip: 'TRUE cable column',
    kind: 'core', perSide: true,
    cues: [
      'Stand side-on to the cable column with the handle set high.',
      'Pull diagonally down across your body to the opposite hip, turning through your hips and feet.',
      'Light weight, controlled return. Do all reps, then switch sides.'
    ],
    swap: 'Cable anti-rotation press'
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
  'suitcase-carry': {
    name: 'Suitcase carry',
    equip: 'One dumbbell',
    kind: 'timed',
    cues: [
      'Carry one dumbbell at your side, like a suitcase. First set right hand, second set left hand.',
      'Walk tall and do not let the weight pull you over to its side.',
      'Start light enough to stand perfectly upright. Bend your knees to set it down.'
    ],
    mistakes: ['Leaning to one side', 'Hiking the shoulder up', 'Rushing the steps'],
    swap: 'Farmer carry with two dumbbells'
  },
  'face-pull': {
    name: 'Cable face pull',
    equip: 'TRUE cable column (rope handle)',
    kind: 'core',
    cues: [
      'Set the pulley at face height and use a light weight.',
      'Pull the rope towards your eyes, elbows high and wide, hands ending beside your ears.',
      'Squeeze your shoulder blades for one second, then return slowly.'
    ],
    mistakes: ['Too much weight', 'Elbows dropping', 'Leaning back to pull'],
    swap: 'Cable outward rotation, elbow at your side'
  },
  'side-leg-raise': {
    name: 'Side-lying leg raise',
    equip: 'Mat',
    kind: 'core', perSide: true,
    cues: [
      'Lie on your side, hips stacked, bottom knee bent if you need balance.',
      'Lift the top leg slowly with toes facing forward, not up.',
      'Lower over 2–3 seconds. You should feel the side of your hip.'
    ],
    mistakes: ['Rolling the hips back', 'Toes pointing up', 'Swinging the leg']
  },
  'side-plank': {
    name: 'Side plank',
    equip: 'Mat',
    kind: 'timed', maxSeconds: 30,
    cues: [
      'Elbow under your shoulder, knees bent and on the mat to start.',
      'Lift your hips until head, hips and knees line up. First set right side, second set left side.',
      'Keep breathing. Stop if your shoulder hurts.'
    ],
    mistakes: ['Hips dropping', 'Chest rolling forward', 'Holding breath']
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
  'light-cardio': {
    name: 'Easy cardio',
    equip: 'AFTON recumbent bike, elliptical or treadmill',
    kind: 'cardio',
    cues: [
      'Easy to moderate effort, RPE 4–5: you can chat comfortably.',
      'This is an active recovery day; keep it gentle.'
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

/* ---------- 3D guides ----------
 * Which 3D movement shows each exercise. 'swap:<id>' is the easier option of that
 * exercise. `note` is a tip shown under the animation; `stretch` marks moves whose
 * muscles are stretched, not worked. Clips named osho-* are ours: tools/3d/osho_moves.py.
 * After a change, run tools/3d/build.mjs (see README). */
const GENERIC_MACHINE = 'The machine shown is a generic one. Set the seat and weight on the TRUE machine as in the steps.';
const TREADMILL_3D = { clip: 'osho-flat-treadmill-walk', label: 'Treadmill walk', note: 'Keep the belt flat, 0–1% incline.' };
const BIKE_3D = { clip: 'osho-recumbent-bike', label: 'Recumbent bike', note: 'Set the seat so your knee stays slightly bent when the pedal is furthest away.' };
const ELLIPTICAL_3D = { clip: 'elliptical', label: 'Elliptical' };
const GUIDES_3D = {
  'warmup': [BIKE_3D, TREADMILL_3D],
  'mobility': [
    { clip: 'osho-neck-turns', label: 'Neck turns' },
    { clip: 'arm-circles-front-back', label: 'Arm circles' },
    { clip: 'osho-hip-circles', label: 'Hip circles' },
    { clip: 'hip-hinge-drill', label: 'Hip hinge' },
    { clip: 'bodyweight-box-squat', label: 'Sit-to-stand' },
    { clip: 'osho-ankle-rocks', label: 'Ankle rocks', stretch: true, note: 'The front leg does the work. Do 10, then change legs.' }
  ],
  'chest-press': [{ clip: 'machine-chest-press', label: 'Chest press', note: GENERIC_MACHINE }],
  'lat-pulldown': [{ clip: 'wide-grip-lat-pulldown', label: 'Lat pulldown', note: GENERIC_MACHINE }],
  'seated-row': [{ clip: 'machine-seated-cable-row', label: 'Seated row', note: GENERIC_MACHINE }],
  'shoulder-press': [
    { clip: 'selectorized-overhead-press-machine', label: 'Machine', note: GENERIC_MACHINE },
    { clip: 'dumbbell-seated-overhead-press', label: 'Dumbbells' }
  ],
  'leg-press': [{ clip: 'machine-horizontal-leg-press', label: 'Seated leg press', note: GENERIC_MACHINE }],
  'leg-curl': [{ clip: 'seated-leg-curl', label: 'Leg curl', note: GENERIC_MACHINE }],
  'cable-rotation': [{ clip: 'osho-cable-pallof-press', label: 'Anti-rotation press' }],
  'sit-to-stand': [{ clip: 'bodyweight-box-squat', label: 'Sit-to-stand' }],
  'goblet-squat': [{ clip: 'osho-goblet-squat-to-bench', label: 'Goblet squat' }],
  'db-rdl': [{ clip: 'osho-dumbbell-rdl', label: 'Romanian deadlift' }],
  'pp-squat': [{ clip: 'osho-power-plate-squat', label: 'Squat hold', note: 'Hold the position and let the plate do the moving.' }],
  'pp-bridge': [{ clip: 'osho-power-plate-bridge', label: 'Glute bridge', note: 'Hold the top position for the whole time.' }],
  'pp-plank': [{ clip: 'osho-power-plate-plank', label: 'Knees down' }],
  'dead-bug': [{ clip: 'dead-bug', label: 'Dead bug' }],
  'bird-dog': [{ clip: 'osho-bird-dog', label: 'Bird dog' }],
  'incline-press': [{ clip: 'osho-incline-machine-chest-press', label: 'Incline press', note: GENERIC_MACHINE }],
  'leg-extension': [{ clip: 'machine-leg-extension', label: 'Leg extension', note: GENERIC_MACHINE }],
  'calf-press': [{ clip: 'osho-seated-calf-press', label: 'Calf press', note: GENERIC_MACHINE }],
  'biceps-curl': [{ clip: 'cable-bar-curl', label: 'Cable curl' }],
  'triceps-pushdown': [{ clip: 'cable-bar-pushdown', label: 'Triceps pushdown' }],
  'split-squat': [{ clip: 'osho-split-squat-rail', label: 'Split squat' }],
  'cable-woodchop': [{ clip: 'standing-high-to-low-cable-chop', label: 'Woodchop' }],
  'farmer-carry': [{ clip: 'dumbbell-farmer-carry', label: 'Farmer carry' }],
  'suitcase-carry': [{ clip: 'dumbbell-suitcase-carry', label: 'Suitcase carry' }],
  'face-pull': [{ clip: 'cable-rope-face-pulls', label: 'Face pull' }],
  'side-leg-raise': [{ clip: 'bodyweight-hip-abduction', label: 'Side leg raise', note: 'Knee height is high enough. Stop before your hips start to roll.' }],
  'side-plank': [
    { clip: 'osho-side-plank-knees', label: 'Knees down', note: 'Start here. Your top hand can rest on your hip.' },
    { clip: 'elbow-side-plank', label: 'Legs straight', note: 'Move on to this when 30 seconds with knees down feels easy.' }
  ],
  'cardio': [ELLIPTICAL_3D, BIKE_3D, TREADMILL_3D],
  'light-cardio': [BIKE_3D, ELLIPTICAL_3D, TREADMILL_3D],
  'cooldown': [
    { clip: 'osho-wall-calf-stretch', label: 'Calf stretch', stretch: true, note: 'You should feel it in the back leg. Hold 30 seconds, then change legs.' },
    { clip: 'osho-standing-quad-stretch', label: 'Quad stretch', stretch: true, note: 'You should feel it in the front of the bent leg. Hold 30 seconds, then change legs.' },
    { clip: 'osho-seated-hamstring-stretch', label: 'Hamstring stretch', stretch: true, note: 'You should feel it behind the straight leg. Hold 30 seconds, then change legs.' },
    { clip: 'osho-doorway-chest-stretch', label: 'Chest stretch', stretch: true, note: 'Lean through slowly and hold 30 seconds.' }
  ],
  'swim': [
    { clip: 'osho-freestyle-swim', label: 'Freestyle' },
    { clip: 'osho-breaststroke-swim', label: 'Breaststroke' },
    { clip: 'backstroke-swim', label: 'Backstroke' },
    { clip: 'swim-kick-drill', label: 'Kick with float' }
  ],
  'swap:chest-press': [{ clip: 'incline-push-up', label: 'Bench push-up' }],
  'swap:seated-row': [{ clip: 'dumbbell-single-arm-row', label: 'One-arm row' }],
  'swap:leg-curl': [{ clip: 'osho-glute-bridge', label: 'Floor bridge' }],
  'swap:biceps-curl': [{ clip: 'dumbbell-curl', label: 'Dumbbell curl' }],
  'swap:triceps-pushdown': [{ clip: 'osho-bent-knee-dips', label: 'Bench dips' }],
  'swap:calf-press': [{ clip: 'osho-standing-calf-raise', label: 'Standing calf raise' }],
  'swap:face-pull': [{ clip: 'cable-external-rotation', label: 'Outward rotation' }],
  'swap:pp-squat': [{ clip: 'osho-half-wall-sit', label: 'Wall sit' }],
  'swap:pp-bridge': [{ clip: 'osho-glute-bridge', label: 'Floor bridge', note: 'Hold the top position for the whole time.' }],
  'swap:pp-plank': [{ clip: 'osho-bench-plank', label: 'Bench plank' }]
};
Object.assign(GUIDES_3D, {
  'swap:lat-pulldown': GUIDES_3D['seated-row'],
  'swap:shoulder-press': GUIDES_3D['seated-row'],
  'swap:suitcase-carry': GUIDES_3D['farmer-carry'],
  'swap:leg-press': GUIDES_3D['sit-to-stand'],
  'swap:goblet-squat': GUIDES_3D['sit-to-stand'],
  'swap:db-rdl': GUIDES_3D['leg-curl'],
  'swap:incline-press': GUIDES_3D['chest-press'],
  'swap:leg-extension': GUIDES_3D['leg-press'],
  'swap:split-squat': GUIDES_3D['goblet-squat'],
  'swap:cable-woodchop': GUIDES_3D['cable-rotation']
});

/* ---------- The year: phases and weekly parameters ----------
 * 52 weeks in seven phases. Each 8-week phase builds for seven weeks and ends
 * with a lighter "recovery week" so the body can absorb the work. */
const PHASES = [
  { name: 'Foundation', from: 1, to: 8, goal: 'Learn the machines, build the habit, and get your joints used to training.' },
  { name: 'Build strength', from: 9, to: 16, goal: 'Up to three sets on the first lifts and steady weight increases.' },
  { name: 'Stamina', from: 17, to: 24, goal: 'Higher reps, shorter rests and longer swims for heart and lung fitness.' },
  { name: 'Strength II', from: 25, to: 32, goal: 'Heavier weights for fewer reps, with full rests. New moves: split squat and cable woodchop.' },
  { name: 'Conditioning', from: 33, to: 40, goal: 'Shorter rests, and gentle cardio intervals on light days, to improve fitness and burn more energy.' },
  { name: 'Peak', from: 41, to: 48, goal: 'Your strongest weeks: consolidate the best weights you have reached.' },
  { name: 'Test and maintain', from: 49, to: 52, goal: 'Re-test your lifts and a 1 km swim, then settle into a maintenance routine.' }
];

const weekDef = (phase, focus, sets, reps, rest, coreReps, timedSec, carrySec, cardioMin, rpeTarget, extra) =>
  ({ phase, focus, sets, reps, rest, coreReps, timedSec, carrySec, warmupMin: 5, cardioMin, rpeTarget, deload: false, ...(extra || {}) });

const RECOVERY = (phase, sets, reps, cardioMin) => weekDef(phase, 'Recovery week: same exercises, fewer sets and lighter effort. Let your body catch up.', sets, reps, 75, 10, 45, 30, cardioMin, '4–5', { deload: true });

const WEEKS = [
  null,
  // Phase 1 – Foundation (weeks 1–8)
  weekDef('Foundation', 'Learn each machine with light weight and good form.', 1, [10, 12], 60, 6, 30, 0, 5, '4–5'),
  weekDef('Foundation', 'Same exercises; make each rep smooth and controlled.', 1, [10, 12], 60, 8, 30, 0, 8, '5'),
  weekDef('Foundation', 'Two sets of everything. Keep the same weights.', 2, [10, 12], 75, 8, 40, 0, 10, '5–6'),
  weekDef('Foundation', 'Reach the top of the rep range, then go one plate heavier.', 2, [10, 15], 75, 10, 45, 0, 10, '5–6'),
  weekDef('Foundation', 'New moves: goblet squat, Romanian deadlift, cable anti-rotation press and plank.', 2, [8, 12], 75, 10, 45, 30, 10, '6'),
  weekDef('Foundation', 'Settle into the new moves and build confidence.', 2, [10, 12], 75, 10, 60, 40, 10, '6'),
  weekDef('Foundation', 'A third set on your first lifts. Your strongest week so far.', 3, [10, 12], 90, 12, 60, 40, 10, '6–7'),
  RECOVERY('Foundation', 2, [10, 12], 10),
  // Phase 2 – Build strength (weeks 9–16)
  weekDef('Build strength', 'Sets of 8–12, with a third set on your first lifts. Light days add side leg raises and face pulls.', 3, [8, 12], 90, 12, 45, 40, 10, '6'),
  weekDef('Build strength', 'Add a plate on any lift where you hit 12 reps on every set.', 3, [8, 12], 90, 12, 45, 40, 10, '6–7'),
  weekDef('Build strength', 'Slow lowering: three seconds down on every rep.', 3, [8, 12], 90, 12, 60, 45, 10, '6–7'),
  weekDef('Build strength', 'Keep adding weight where the reps allow.', 3, [8, 12], 90, 12, 60, 45, 10, '7'),
  weekDef('Build strength', 'Focus on posture and breathing as the weights get heavier.', 3, [8, 10], 90, 12, 60, 45, 10, '7'),
  weekDef('Build strength', 'Top of the range on every set before adding weight.', 3, [8, 10], 90, 12, 60, 50, 10, '7'),
  weekDef('Build strength', 'Strongest week of the phase.', 3, [8, 10], 90, 12, 60, 50, 10, '7'),
  RECOVERY('Build strength', 2, [10, 12], 10),
  // Phase 3 – Stamina (weeks 17–24)
  weekDef('Stamina', 'Lighter weights, 12–15 reps and shorter rests. The incline press comes in, and side planks on light days.', 2, [12, 15], 60, 12, 45, 45, 10, '6'),
  weekDef('Stamina', 'Keep rests to 60 seconds. Breathe steadily.', 2, [12, 15], 60, 14, 45, 45, 10, '6'),
  weekDef('Stamina', 'A third set comes back on some lifts. Steady pace, no rushing.', 3, [12, 15], 60, 14, 60, 50, 10, '6'),
  weekDef('Stamina', 'Try the elliptical on a light day for variety.', 3, [12, 15], 60, 14, 60, 50, 10, '6–7'),
  weekDef('Stamina', 'Light-day cardio with pickups: 1 minute slightly faster every 3 minutes.', 3, [12, 15], 50, 15, 60, 50, 10, '6–7'),
  weekDef('Stamina', 'Same pickups; aim to talk in short sentences during them.', 3, [12, 15], 50, 15, 60, 60, 10, '7'),
  weekDef('Stamina', 'Last push before the recovery week.', 3, [12, 15], 50, 15, 60, 60, 10, '7'),
  RECOVERY('Stamina', 2, [12, 15], 10),
  // Phase 4 – Strength II (weeks 25–32)
  weekDef('Strength II', 'Heavier: 8–10 reps with 90 second rests. Split squat and woodchop join.', 3, [8, 10], 90, 12, 45, 45, 10, '6–7'),
  weekDef('Strength II', 'Add weight where you reached 10 reps on every set.', 3, [8, 10], 90, 12, 45, 45, 10, '7'),
  weekDef('Strength II', 'Fewer reps, heavier weight. Never sacrifice form.', 3, [6, 10], 90, 12, 60, 50, 10, '7'),
  weekDef('Strength II', 'Steady progress. Rest fully between sets.', 3, [6, 10], 90, 12, 60, 50, 10, '7'),
  weekDef('Strength II', 'Push the main lifts; keep core work crisp.', 3, [6, 8], 90, 12, 60, 50, 10, '7–8'),
  weekDef('Strength II', 'Heaviest weights of the year so far.', 3, [6, 8], 90, 12, 60, 60, 10, '7–8'),
  weekDef('Strength II', 'Hold your best weights with perfect form.', 3, [6, 8], 90, 12, 60, 60, 10, '7–8'),
  RECOVERY('Strength II', 2, [10, 12], 10),
  // Phase 5 – Conditioning (weeks 33–40)
  weekDef('Conditioning', 'Back to chest press, shorter rests and gentle intervals on light days. The suitcase carry joins.', 3, [10, 12], 45, 12, 45, 45, 10, '6–7'),
  weekDef('Conditioning', 'Light-day intervals: 1 minute brisk, 2 minutes easy, repeated.', 3, [10, 12], 45, 12, 45, 50, 10, '6–7'),
  weekDef('Conditioning', 'Keep rests short. Water between exercises.', 3, [10, 12], 45, 14, 60, 50, 10, '7'),
  weekDef('Conditioning', 'Light-day intervals: 1 minute brisk, 1 minute 30 easy.', 3, [10, 12], 45, 14, 60, 50, 10, '7'),
  weekDef('Conditioning', 'Add a plate where rests feel easy.', 3, [10, 12], 45, 15, 60, 60, 10, '7'),
  weekDef('Conditioning', 'Longest light-day intervals: 2 minutes brisk, 2 minutes easy.', 3, [10, 12], 45, 15, 60, 60, 10, '7'),
  weekDef('Conditioning', 'Fittest week of the phase.', 3, [10, 12], 45, 15, 60, 60, 10, '7–8'),
  RECOVERY('Conditioning', 2, [10, 12], 10),
  // Phase 6 – Peak (weeks 41–48)
  weekDef('Peak', 'Strength and stamina together: 8–10 reps on every lift.', 3, [8, 10], 90, 15, 60, 60, 10, '7'),
  weekDef('Peak', 'Match or beat your Strength II weights.', 3, [8, 10], 90, 15, 60, 60, 10, '7'),
  weekDef('Peak', 'Add weight where you can, with good form.', 3, [8, 10], 90, 15, 60, 60, 10, '7'),
  weekDef('Peak', 'Smooth, strong reps on every lift.', 3, [8, 10], 90, 15, 60, 60, 10, '7'),
  weekDef('Peak', 'Push the main lifts one more time.', 3, [6, 10], 90, 15, 60, 60, 10, '7–8'),
  weekDef('Peak', 'Personal bests week: note your best weights.', 3, [6, 10], 90, 15, 60, 60, 10, '7–8'),
  weekDef('Peak', 'Hold your bests with clean technique.', 3, [6, 10], 90, 15, 60, 60, 10, '7–8'),
  RECOVERY('Peak', 2, [10, 12], 10),
  // Phase 7 – Test and maintain (weeks 49–52)
  weekDef('Test and maintain', 'Re-test week: compare your weights with week 1.', 3, [8, 10], 90, 15, 60, 60, 10, '7'),
  weekDef('Test and maintain', 'Maintenance: two sets at your best weights.', 2, [8, 12], 90, 15, 60, 60, 10, '6'),
  weekDef('Test and maintain', 'Maintenance: keep the habit, enjoy the strength.', 2, [8, 12], 90, 15, 60, 60, 10, '6'),
  weekDef('Test and maintain', 'Final week: swim test and a celebration. Plan your next year.', 2, [8, 12], 75, 12, 60, 60, 10, '5–6', { deload: true })
];

const phaseOf = (week) => PHASES.find((p) => week >= p.from && week <= p.to) || PHASES[0];
const TOTAL_WEEKS = WEEKS.length - 1;

/* Workouts alternate A, B, A, B… Each list item is an exercise id plus the
 * first week it appears in and, optionally, the last week. `maxMinutes` is the time
 * the daily routine allows: buildWorkout() drops the third set of the later lifts
 * when a session would run over. Exercises in no list stay for history and swaps. */
const WORKOUTS = {
  A: {
    name: 'Workout A',
    subtitle: 'Chest, back, legs, core',
    maxMinutes: 45,
    items: [
      { id: 'warmup' },
      { id: 'mobility' },
      { id: 'chest-press', until: 16 },
      { id: 'incline-press', from: 17, until: 32 },
      { id: 'chest-press', from: 33 },
      { id: 'lat-pulldown' },
      { id: 'leg-press' },
      { id: 'pp-squat' },
      { id: 'dead-bug', until: 4 },
      { id: 'cable-rotation', from: 5, until: 24 },
      { id: 'cable-woodchop', from: 25, until: 32 },
      { id: 'suitcase-carry', from: 33, until: 40 },
      { id: 'cable-woodchop', from: 41 },
      { id: 'cardio', until: 2 },
      { id: 'cooldown' }
    ]
  },
  B: {
    name: 'Workout B',
    subtitle: 'Row, shoulders, squat, hips, core',
    maxMinutes: 45,
    items: [
      { id: 'warmup' },
      { id: 'mobility' },
      { id: 'seated-row' },
      { id: 'shoulder-press', from: 3 },
      { id: 'sit-to-stand', until: 4 },
      { id: 'goblet-squat', from: 5, until: 24 },
      { id: 'split-squat', from: 25 },
      { id: 'leg-curl', until: 4 },
      { id: 'db-rdl', from: 5 },
      { id: 'pp-bridge' },
      { id: 'bird-dog', until: 4 },
      { id: 'pp-plank', from: 5 },
      { id: 'cardio', until: 2 },
      { id: 'cooldown' }
    ]
  }
};

/* Light day (Tue, Thu, Sat): easy cardio and core before a longer swim. */
WORKOUTS.L = {
  name: 'Light day',
  subtitle: 'Easy cardio and core, then a longer swim',
  maxMinutes: 20,
  items: [
    { id: 'light-cardio' },
    { id: 'dead-bug', until: 8 },
    { id: 'side-leg-raise', from: 9 },
    { id: 'bird-dog', until: 16 },
    { id: 'cable-rotation', from: 3, until: 8 },
    { id: 'face-pull', from: 9 },
    { id: 'side-plank', from: 17 }
  ]
};

/* ---------- Daily 4:00–5:15 PM routine ---------- */
const DAY_TYPES = {
  gym: { label: 'Gym + swim', short: 'Gym' },
  light: { label: 'Light + swim', short: 'Light' },
  rest: { label: 'Rest', short: 'Rest' }
};
const DEFAULT_SCHEDULE = { 1: 'gym', 2: 'light', 3: 'gym', 4: 'light', 5: 'gym', 6: 'light' };
const ROUTINE = {
  gym: [
    { key: 'gym', start: '16:00', end: '16:45', title: 'Gym workout', sub: 'Warm-up, strength, Power Plate, core, stretch' },
    { key: 'swim', start: '16:45', end: '17:00', title: 'Easy swim', sub: '10–15 minutes, relaxed lengths' },
    { key: 'jacuzzi', start: '17:00', end: '17:08', title: 'Hot-water jacuzzi', sub: '8–10 minutes maximum, sip water' },
    { key: 'shower', start: '17:08', end: '17:15', title: 'Shower and change', sub: 'Finish lukewarm or cool' }
  ],
  light: [
    { key: 'light', start: '16:00', end: '16:20', title: 'Light cardio and core', sub: 'Easy bike or elliptical, then core moves' },
    { key: 'swim', start: '16:20', end: '16:50', title: 'Swim', sub: 'This week\'s swim session' },
    { key: 'jacuzzi', start: '16:50', end: '17:00', title: 'Hot-water jacuzzi', sub: '8–10 minutes maximum, sip water' },
    { key: 'shower', start: '17:00', end: '17:15', title: 'Shower and change', sub: 'Finish lukewarm or cool' }
  ]
};
const SHORT_SWIM = { minutes: 12, title: 'Easy swim', steps: ['Easy lengths, any stroke, 10–15 minutes', 'Rest at the wall whenever you like', 'Finish with 1 minute of floating and slow breathing'] };
const JACUZZI_SAFETY = 'Jacuzzi: 8–10 minutes maximum, drink water, get out slowly. Skip it if you feel dizzy, have uncontrolled blood pressure or a heart condition, or have had alcohol.';

/* ---------- Protein shakes ---------- */
const SHAKES = {
  am: { title: 'Morning shake', what: '1 scoop yeast protein with milk, Amul malt chocolate drink and coffee powder', defaultTime: '08:00' },
  pm: { title: 'Evening shake', what: '1 scoop pea protein with milk, after your shower', defaultTime: '17:30' }
};

/* ---------- Diet: simple Indian, mostly vegetarian ---------- */
const DIET_TIPS = [
  'Plate rule for lunch and dinner: half vegetables or salad, a quarter protein (dal, paneer, chana, rajma, curd, tofu, soya, eggs), a quarter grains (phulka, rice, millet).',
  'Aim for roughly 1.2–1.6 g of protein per kg of body weight a day (about 85–110 g at 70 kg). Your two shakes give about 40–50 g of it.',
  'Drink 2.5–3 litres of water a day, more on gym days. A glass of buttermilk is a good post-jacuzzi drink.',
  'Eat the 3:15 PM snack so you are fuelled for the 4:00 PM session, not stuffed.',
  'Keep fried snacks, sweets and sugary drinks to once or twice a week. The malt chocolate drink adds sugar, so keep it to one serving.',
  'On rest days keep both shakes and normal meals: muscles rebuild on rest days too.'
];
const SNACK_TIME = '15:15';
const DIET_WEEK = [
  // index by Date.getDay(): 0 = Sunday
  { day: 'Sunday', breakfast: 'Masala oats with vegetables, a bowl of curd', lunch: 'Home-style thali: 2 phulka, dal, sabzi, rice (small), salad, curd', snack: 'Fruit and a handful of nuts', dinner: 'Vegetable soup and paneer tikka (no butter), salad' },
  { day: 'Monday', breakfast: 'Moong dal chilla (2) with paneer filling and mint chutney', lunch: '2 phulka, rajma, cucumber raita, salad', snack: 'Banana and a handful of roasted chana', dinner: 'Palak paneer, 1–2 phulka, salad' },
  { day: 'Tuesday', breakfast: 'Vegetable poha with peanuts, a bowl of curd', lunch: '1 cup rice, dal tadka, bhindi sabzi, salad', snack: 'Apple and a glass of buttermilk', dinner: 'Chana dal with mixed vegetables, 2 phulka' },
  { day: 'Wednesday', breakfast: 'Besan chilla (2) or a 2-egg omelette with 1 slice wholewheat toast', lunch: '2 phulka, chole, salad, curd', snack: 'Sprouts chaat with lemon and onion', dinner: 'Vegetable moong dal khichdi with curd' },
  { day: 'Thursday', breakfast: '3 idli with sambar and coconut chutney (small)', lunch: '1 cup rice, sambar, cabbage poriyal, curd', snack: 'Banana and a few peanuts', dinner: 'Paneer or tofu bhurji, 2 phulka, salad' },
  { day: 'Friday', breakfast: 'Vegetable upma with a bowl of curd', lunch: '2 phulka, mixed dal, lauki sabzi, salad', snack: 'Roasted makhana and a glass of buttermilk', dinner: 'Soya chunk curry with a small bowl of rice, salad' },
  { day: 'Saturday', breakfast: '1 paneer paratha (little oil) with curd', lunch: 'Rajma or chole with a small bowl of rice, salad', snack: 'Seasonal fruit and a few almonds', dinner: 'Moong dal, seasonal vegetable, 2 phulka' }
];

/* ---------- Swimming (52 weeks) ---------- */
const swimDef = (minutes, title, steps) => ({ minutes, title, steps });
const SWIM_WEEKS = [
  null,
  swimDef(12, 'Get comfortable', ['Water walking in the shallow end, 5 min', 'Hold the wall and practise floating on your front and back, 3 min', 'Breathing: blow bubbles with your face in the water × 10', 'Easy water walking, 3 min']),
  swimDef(15, 'Kick and glide', ['Water walking, 4 min', 'Push-and-glide from the wall × 6', 'Kick with a float board across the width × 4, rest 30–60 s between', 'Easy water walking, 4 min']),
  swimDef(18, 'First lengths', ['Water walking, 4 min', 'Kick with a float board × 4 widths', 'Easy freestyle or breaststroke 4 × 25 m, rest 60 s between (stand up whenever you need)', 'Easy water walking, 3 min']),
  swimDef(20, 'More lengths', ['Water walking, 3 min', '6 × 25 m easy swimming, rest 45–60 s between', 'Kick with float 2 × 25 m', 'Easy water walking or floating, 3 min']),
  swimDef(22, 'Longer swims', ['Easy 25 m warm-up × 2', '4 × 50 m easy, rest 60 s between', 'Easy water walking, 3 min']),
  swimDef(25, 'Building stamina', ['Easy 50 m warm-up', '3 × 100 m easy (stop at each end if needed), rest 60–90 s', 'Kick with float 2 × 25 m', 'Floating and slow breathing, 2 min']),
  swimDef(25, 'Near-continuous', ['Easy 50 m warm-up', '2 × 150 m easy, rest 90 s', 'Easy water walking, 3 min']),
  swimDef(20, 'Recovery swim', ['Easy 50 m warm-up', '4 × 50 m relaxed, rest 45 s', 'Floating and slow breathing, 3 min'])
];
(function buildSwimYear() {
  const plan = [
    // [weeks, minutes, title, main set, extra]
    [[9, 10], 30, 'Continuous easy swim', '15 minutes continuous easy swimming, any stroke', 'Kick with float 4 × 25 m'],
    [[11, 12], 30, 'Steady 400', '2 × 200 m easy, rest 90 s', 'Kick with float 4 × 25 m'],
    [[13, 15], 32, 'Building distance', '3 × 200 m steady, rest 60 s', 'Easy backstroke or breaststroke 2 × 50 m'],
    [[17, 19], 35, 'Stamina swim', '4 × 100 m steady, rest 30 s, then 200 m easy', 'Kick with float 4 × 25 m'],
    [[20, 23], 35, 'Longer steady swim', '2 × 300 m steady, rest 60 s', '4 × 25 m slightly faster, rest 30 s'],
    [[25, 27], 35, 'Technique and pace', '6 × 50 m focusing on long, smooth strokes, rest 30 s, then 300 m easy', 'Kick with float 4 × 25 m'],
    [[28, 31], 38, 'Steady 600', '600 m continuous at an easy, even pace', '4 × 25 m slightly faster, rest 30 s'],
    [[33, 35], 40, 'Swim intervals', '8 × 50 m brisk, rest 30 s, then 200 m easy', 'Kick with float 4 × 25 m'],
    [[36, 39], 40, 'Steady 800', '800 m continuous, easy and relaxed', '4 × 25 m slightly faster, rest 30 s'],
    [[41, 43], 42, 'Building to 1 km', '2 × 400 m steady, rest 60 s', '4 × 50 m mixed strokes'],
    [[44, 47], 45, 'Steady 1 km', '1000 m continuous at an easy pace, any stroke', 'Floating and slow breathing, 2 min'],
    [[49, 51], 40, 'Maintenance swim', '600–800 m steady, any stroke', '4 × 25 m relaxed backstroke'],
    [[52, 52], 45, '1 km swim test', 'Swim 1 km (40 lengths of 25 m, or 20 of 50 m) at a comfortable pace and note your time', 'Easy water walking, 3 min']
  ];
  for (const [[a, b], minutes, title, main, extra] of plan) {
    for (let w = a; w <= b; w++) SWIM_WEEKS[w] = swimDef(minutes, title, ['Easy 100 m warm-up, any stroke', main, extra, 'Cool-down: easy 50 m and floating, 2 min']);
  }
  for (const w of [16, 24, 32, 40, 48]) SWIM_WEEKS[w] = swimDef(25, 'Recovery swim', ['Easy 100 m warm-up', '6 × 50 m relaxed, rest 30 s', 'Kick with float 2 × 25 m', 'Floating and slow breathing, 3 min']);
})();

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
  { name: 'TRUE MP Series multi-gym', use: 'Chest and incline press, lat pulldown, seated row, shoulder press, leg press and leg curl. Weight stack 20–170 lb.' },
  { name: 'TRUE cable column', use: 'Anti-rotation press from week 3 (light days), face pulls from week 9 and woodchops from week 25.' },
  { name: 'Spirit treadmill', use: 'Warm-up walks and steady cardio.' },
  { name: 'AFTON recumbent bike', use: 'Back-friendly warm-up, cardio and cool-down.' },
  { name: 'Elliptical', use: 'Low-impact steady cardio.' },
  { name: 'Hex dumbbells', use: 'Goblet squat, Romanian deadlift, suitcase carry and split squats.' },
  { name: 'Olympic-sized pool', use: 'Weekly swim, from water walking in week 1 to a 1 km swim test in week 52.' }
];

