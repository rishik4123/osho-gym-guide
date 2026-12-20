// Full workout data (abbreviated for clarity – expand as needed)
const WEEKS = {
  1: { title: "Foundation", exercises: [
    { name: "Warm-up Walk/Bike", equip: "Treadmill or Recumbent Bike", target: "5 min", rest: 0, tips: "Easy pace, upright posture" },
    { name: "Power Plate Squat", equip: "Power Plate", target: "30 s", rest: 60, tips: "Soft knees, weight mid-foot, low vibration" },
    { name: "TRUE Chest Press", equip: "TRUE MP Series", target: "10 reps", rest: 60, tips: "Lightest pin, elbows ~45°" },
    { name: "TRUE Seated Row", equip: "TRUE MP Series", target: "10 reps", rest: 60, tips: "Squeeze shoulder blades" },
    { name: "TRUE Leg Extension", equip: "TRUE MP Series", target: "10 reps", rest: 60, tips: "Control both ways" },
    { name: "Power Plate Bridge", equip: "Power Plate", target: "30 s", rest: 45, tips: "Squeeze glutes, neutral spine" }
  ]},
  2: { title: "Foundation", exercises: [] }, // same structure – filled dynamically
  3: { title: "Build Volume", exercises: [] },
  4: { title: "Build Volume", exercises: [] },
  5: { title: "Add Variety", exercises: [] },
  6: { title: "Add Variety", exercises: [] },
  7: { title: "Consolidate", exercises: [] },
  8: { title: "Consolidate", exercises: [] }
};

// Populate remaining weeks with progressive versions
for (let w = 2; w <= 8; w++) {
  const base = JSON.parse(JSON.stringify(WEEKS[1].exercises));
  if (w >= 3) base[1].target = "12–15 min"; // cardio longer
  if (w >= 5) base.splice(3, 0, { name: "Dumbbell Goblet Squat", equip: "Dumbbells", target: "8–10 reps", rest: 60, tips: "Light weight, chest up" });
  if (w >= 7) base.forEach(e => { if (e.target.includes("10")) e.target = "10–12 reps"; });
  WEEKS[w].exercises = base;
}

const SWIM = [
  { week: 1, dur: "10–15 min", desc: "Water walking + floating" },
  { week: 3, dur: "15–20 min", desc: "Add short easy freestyle" },
  { week: 5, dur: "20–25 min", desc: "Continuous easy swimming" },
  { week: 7, dur: "25–30 min", desc: "Continuous, relaxed form" }
];

let currentWeek = 1;
let currentExercise = 0;
let currentSet = 1;
let workTimer = null;
let restTimer = null;
let workRemaining = 0;
let restRemaining = 0;

function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  document.querySelectorAll('.tab-bar button').forEach(b => b.classList.remove('active'));
  event?.target?.classList.add('active');
  if (id === 'home') renderHome();
  if (id === 'workouts') renderWeeks();
  if (id === 'swim') renderSwim();
  if (id === 'history') renderHistory();
}

function loadLogs() {
  return JSON.parse(localStorage.getItem('oshoLogs') || '[]');
}
function saveLog(log) {
  const logs = loadLogs();
  logs.push({ ...log, date: new Date().toISOString() });
  localStorage.setItem('oshoLogs', JSON.stringify(logs));
}

function recommendedWeek() {
  const logs = loadLogs();
  if (!logs.length) return 1;
  const recent = logs.slice(-6);
  const avg = recent.reduce((s, l) => s + (l.rpe || 6), 0) / recent.length;
  const maxWeek = Math.max(...logs.map(l => l.week || 1));
  return (avg <= 6 && recent.length >= 2) ? Math.min(maxWeek + 1, 8) : maxWeek;
}

function renderHome() {
  currentWeek = recommendedWeek();
  document.getElementById('rec-week').textContent = currentWeek;
  const logs = loadLogs();
  document.getElementById('streak').textContent = Math.min(logs.length, 7);
  const today = WEEKS[currentWeek];
  document.getElementById('today-card').innerHTML = `
    <strong>Today – Week ${currentWeek}</strong><br>
    ${today.title}<br>
    <button class="primary" onclick="startSession(${currentWeek})">Start Session</button>
  `;
}

function renderWeeks() {
  const el = document.getElementById('week-list');
  el.innerHTML = Object.keys(WEEKS).map(w => `
    <div class="card">
      <strong>Week ${w}</strong> – ${WEEKS[w].title}
      <button class="secondary" onclick="startSession(${w})">Start</button>
    </div>
  `).join('');
}

function startSession(week) {
  currentWeek = week;
  currentExercise = 0;
  currentSet = 1;
  showPage('session');
  renderExercise();
}

function renderExercise() {
  const ex = WEEKS[currentWeek].exercises[currentExercise];
  if (!ex) { finishSession(); return; }
  document.getElementById('session-title').textContent = `Week ${currentWeek} – ${WEEKS[currentWeek].title}`;
  document.getElementById('exercise-container').innerHTML = `
    <div class="card">
      <h2>${ex.name}</h2>
      <p style="color:var(--secondary)">${ex.equip}</p>
      <p>${ex.tips}</p>
      <p>Target: <strong>${ex.target}</strong> • Set ${currentSet}</p>
      <div class="timer" id="timer-display">--</div>
      <button class="primary" onclick="startWorkTimer()">Start Work Timer</button>
      ${ex.rest ? `<button class="secondary" onclick="startRestTimer(${ex.rest})">Start Rest (${ex.rest}s)</button>` : ''}
      <p>RPE (1–10): <input type="range" id="rpe" min="1" max="10" value="5"></p>
      <button class="primary" onclick="logSet()">Log Set</button>
    </div>
  `;
}

function startWorkTimer() {
  const ex = WEEKS[currentWeek].exercises[currentExercise];
  workRemaining = parseTime(ex.target);
  clearInterval(workTimer);
  workTimer = setInterval(() => {
    workRemaining--;
    document.getElementById('timer-display').textContent = workRemaining + 's';
    if (workRemaining <= 0) { clearInterval(workTimer); navigator.vibrate?.(200); }
  }, 1000);
}

function startRestTimer(sec) {
  restRemaining = sec;
  clearInterval(restTimer);
  restTimer = setInterval(() => {
    restRemaining--;
    document.getElementById('timer-display').textContent = 'Rest ' + restRemaining + 's';
    if (restRemaining <= 0) { clearInterval(restTimer); navigator.vibrate?.(300); }
  }, 1000);
}

function parseTime(t) {
  if (t.includes('min')) return parseInt(t) * 60 || 300;
  if (t.includes('s')) return parseInt(t) || 30;
  return 30;
}

function logSet() {
  const rpe = document.getElementById('rpe').value;
  const ex = WEEKS[currentWeek].exercises[currentExercise];
  // simple: after logging one set, move on (expand for multi-set if desired)
  currentExercise++;
  currentSet = 1;
  renderExercise();
}

function finishSession() {
  const rpe = 5; // could prompt
  saveLog({ week: currentWeek, rpe: parseInt(rpe), title: WEEKS[currentWeek].title });
  alert('Session saved!');
  showPage('home');
}

function renderSwim() {
  document.getElementById('swim-list').innerHTML = SWIM.map(s => `
    <div class="card"><strong>Week ${s.week}</strong><br>${s.dur}<br><span style="color:var(--secondary)">${s.desc}</span></div>
  `).join('');
}

function renderHistory() {
  const logs = loadLogs();
  const el = document.getElementById('history-list');
  el.innerHTML = logs.slice().reverse().map(l => `
    <div class="card">${new Date(l.date).toLocaleDateString()} – Week ${l.week} • RPE ${l.rpe || '-'}</div>
  `).join('') || '<p>No sessions yet</p>';

  // Simple offline chart (no external library)
  const canvas = document.getElementById('chart');
  if (logs.length > 1) {
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.parentElement.clientWidth || 300;
    canvas.height = 200;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#0a84ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    logs.forEach((l, i) => {
      const x = (i / (logs.length - 1)) * (canvas.width - 20) + 10;
      const y = canvas.height - ((l.rpe || 5) / 10) * (canvas.height - 20) - 10;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.fillStyle = '#aaa';
    ctx.font = '12px sans-serif';
    ctx.fillText('RPE 1–10', 10, 20);
  } else {
    canvas.style.display = 'none';
  }
}

function exportData() {
  const data = JSON.stringify(loadLogs(), null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'osho-gym-history.json';
  a.click();
}

// Service worker registration
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}

renderHome();
