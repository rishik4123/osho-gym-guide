/* Osho Gym Guide – app logic.
 * Plain JavaScript, no build step, works fully offline.
 * Data lives in localStorage under STORE_KEY; see DEFAULT_STATE for the shape. */
'use strict';

const APP_VERSION = '2.6.0';
const STORE_KEY = 'oshoGym.v2';
const LEGACY_KEY = 'oshoLogs';
const SESSIONS_PER_WEEK = 3;      // weekly target used for streaks and charts
const GYM_PER_WEEK = 3;           // full gym workouts (A or B) needed to finish a plan week
const GAP_DAYS = 10;              // a longer break steps the plan back one week

/* ================= Utilities ================= */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const mondayOf = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const weekKey = (d) => ymd(mondayOf(d));
const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 86400000);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const fmtClock = (sec) => { const s = Math.max(0, Math.ceil(sec)); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
const fmtDate = (s, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => parseYmd(s).toLocaleDateString(undefined, opts);
const round1 = (n) => Math.round(n * 10) / 10;
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

/* ================= State and storage ================= */
const DEFAULT_STATE = () => ({
  schemaVersion: 2,
  onboarded: false,
  health: { answeredAt: null, anyYes: false, acknowledged: false },
  settings: {
    schedule: { ...DEFAULT_SCHEDULE },
    shakeAm: SHAKES.am.defaultTime,
    shakePm: SHAKES.pm.defaultTime,
    sound: true,
    vibrate: true,
    theme: 'auto',
    skipPowerPlate: false,
    body3d: 'male'
  },
  plan: { week: 1, run: 1, startedAt: ymd(), lastDecision: null, blocksCompleted: 0, gapHandled: null },
  logs: [],
  active: null,
  lastBackupAt: null,
  legacyImported: 0,
  routineVersion: 2,
  days: {}
});

let state = load();
let storageOk = true;

function merge(base, extra) {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return base;
  for (const k of Object.keys(extra)) {
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && typeof extra[k] === 'object' && extra[k] !== null && !Array.isArray(extra[k])) {
      base[k] = merge(base[k], extra[k]);
    } else {
      base[k] = extra[k];
    }
  }
  return base;
}

function load() {
  let s = DEFAULT_STATE();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) s = merge(s, JSON.parse(raw));
  } catch (e) {
    console.warn('Could not read saved data; starting fresh.', e);
  }
  if (!Array.isArray(s.logs)) s.logs = [];
  if (!s.days || typeof s.days !== 'object') s.days = {};
  // v2.2: daily gym + swim routine replaces the old 2 gym + 1 swim week.
  if (s.routineVersion !== 2) { s.settings.schedule = { ...DEFAULT_SCHEDULE }; s.routineVersion = 2; }
  // Keep the daily checklist small: drop entries older than 60 days.
  const cutoff = ymd(new Date(Date.now() - 60 * 86400000));
  for (const k of Object.keys(s.days)) if (k < cutoff) delete s.days[k];
  migrateLegacy(s);
  return s;
}

/* Version 1 stored [{week, rpe, title, date}] under 'oshoLogs'. Its RPE was
 * always 5, so these sessions are kept for history but not used for progression. */
function migrateLegacy(s) {
  let legacy;
  try { legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null'); } catch { legacy = null; }
  if (!Array.isArray(legacy) || !legacy.length || s.legacyImported) return;
  for (const l of legacy) {
    const d = new Date(l.date);
    if (isNaN(d)) continue;
    s.logs.push({ id: uid(), type: 'gym', legacy: true, workout: null, date: ymd(d), startedAt: d.getTime(), planWeek: Number(l.week) || 1, sessionRpe: null, pain: false, note: '', exercises: [] });
  }
  s.logs.sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0));
  s.legacyImported = legacy.length;
  s.onboarded = false;
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
    storageOk = true;
  } catch (e) {
    storageOk = false;
    toast('Could not save. Storage may be full or blocked.');
  }
}

/* ================= Plan building ================= */
function exName(id, useSwap) {
  const ex = EXERCISES[id];
  if (!ex) return id;
  return useSwap && ex.swap ? ex.swap : ex.name;
}

function buildWorkout(letter, week) {
  const W = WEEKS[week];
  const list = WORKOUTS[letter].items
    .filter((it) => (!it.from || week >= it.from) && (!it.until || week <= it.until))
    .map((it) => {
      const ex = EXERCISES[it.id];
      const t = { id: it.id, kind: ex.kind, useSwap: !!(ex.powerPlate && state.settings.skipPowerPlate) };
      switch (ex.kind) {
        case 'strength': Object.assign(t, { setCount: W.sets, repMin: W.reps[0], repMax: W.reps[1], rest: W.rest }); break;
        case 'core': Object.assign(t, { setCount: Math.min(W.sets, 2), reps: W.coreReps, rest: 45 }); break;
        case 'timed': Object.assign(t, { setCount: Math.min(W.sets, 2), seconds: it.id.endsWith('-carry') ? W.carrySec : Math.min(W.timedSec, ex.maxSeconds || Infinity), rest: 60 }); break;
        case 'cardio': t.minutes = it.id === 'warmup' ? W.warmupMin : W.cardioMin; break;
        case 'routine': t.minutes = ex.minutes; break;
      }
      return t;
    });
  // Keep to the time the routine allows: the later lifts give up their third set first.
  for (const t of [...list].reverse()) {
    if (sessionSeconds(list) <= WORKOUTS[letter].maxMinutes * 60) break;
    if (t.kind === 'strength') t.setCount = Math.min(t.setCount, 2);
  }
  return list;
}

function targetText(t) {
  const ex = EXERCISES[t.id];
  switch (t.kind) {
    case 'strength': return `${t.setCount} × ${t.repMin}–${t.repMax} reps · rest ${t.rest} s`;
    case 'core': return `${t.setCount} × ${t.reps}${ex.perSide ? ' each side' : ''} · rest ${t.rest} s`;
    case 'timed': return `${t.setCount} × ${t.seconds} s hold · rest ${t.rest} s`;
    case 'cardio': return `${t.minutes} min easy`;
    case 'routine': return `${t.minutes} min guided`;
    default: return '';
  }
}

function sessionSeconds(items) {
  let sec = 0;
  for (const t of items) {
    if (t.kind === 'strength') sec += t.setCount * (45 + t.rest) + 60;
    else if (t.kind === 'core') sec += t.setCount * (50 + t.rest);
    else if (t.kind === 'timed') sec += t.setCount * (t.seconds + t.rest) + 30;
    else sec += t.minutes * 60;
  }
  return sec;
}
const estimateMinutes = (items) => Math.round(sessionSeconds(items) / 300) * 5;

/* ================= History helpers ================= */
const realLogs = () => state.logs.filter((l) => !l.legacy);

function nextWorkoutLetter() {
  const last = [...state.logs].reverse().find((l) => l.type === 'gym' && (l.workout === 'A' || l.workout === 'B'));
  return last && last.workout === 'A' ? 'B' : 'A';
}

function scheduleFor(date = new Date()) {
  return state.settings.schedule[date.getDay()] || 'rest';
}

function lastPerformances(exId, n = 2) {
  const out = [];
  for (let i = state.logs.length - 1; i >= 0 && out.length < n; i--) {
    const l = state.logs[i];
    if (l.type !== 'gym' || !l.exercises) continue;
    const e = l.exercises.find((x) => x.id === exId && x.sets && x.sets.length);
    if (e) out.push({ date: l.date, ...e });
  }
  return out;
}

const fmtLoad = (unit, v) => `${v} ${unit === 'kg' ? 'kg' : 'lb'}`;
const effortRpe = (key) => (SET_EFFORT.find((e) => e.key === key) || {}).rpe;

function loadStep(unit, load) {
  if (unit === 'kg') return load < 10 ? 1 : 2;
  return 10; // TRUE weight stack plates are 10 lb
}

/* Double progression: hit the top of the range on every set at a comfortable
 * effort → go one step heavier. Miss the bottom of the range two sessions in a
 * row → go one step lighter. Otherwise keep the weight and add reps. */
function suggestionFor(t) {
  const ex = EXERCISES[t.id];
  const perf = lastPerformances(t.id, 2);
  if (!perf.length) {
    return { load: null, tone: 'info', text: `First time: choose a ${ex.unit === 'kg' ? 'dumbbell' : 'weight on the stack'} you could lift about 15 times, then do ${t.repMin}–${t.repMax}.` };
  }
  const last = perf[0];
  const loads = last.sets.map((s) => s.load).filter((x) => x !== null && x !== '' && !isNaN(x));
  const load = loads.length ? Number(loads[loads.length - 1]) : null;
  const repsTxt = last.sets.map((s) => s.reps).join(', ');
  const lastTxt = `Last time (${fmtDate(last.date, { day: 'numeric', month: 'short' })}): ${repsTxt} reps${load !== null ? ` at ${fmtLoad(ex.unit, load)}` : ''}.`;
  if (load === null) return { load: null, tone: 'info', text: lastTxt + ' Note the weight this time so the app can coach you.' };
  const topHit = last.sets.every((s) => s.reps >= (last.repMax || t.repMax)) && last.sets.every((s) => (effortRpe(s.effort) || 7) <= 7);
  const missed = perf.length === 2 && perf.every((p) => p.sets.some((s) => s.reps < (p.repMin || t.repMin)));
  if (topHit) {
    const next = round1(load + loadStep(ex.unit, load));
    return { load: next, tone: 'up', text: `${lastTxt} You hit the top of the range, so try ${fmtLoad(ex.unit, next)} today.` };
  }
  if (missed && load > 1) {
    const next = round1(Math.max(0, load - loadStep(ex.unit, load)));
    return { load: next, tone: 'down', text: `${lastTxt} The last two sessions fell short, so drop to ${fmtLoad(ex.unit, next)} and own the form.` };
  }
  return { load, tone: 'same', text: `${lastTxt} Same weight; aim for ${t.repMax} reps on every set.` };
}

/* ================= Progression ================= */
function currentWeekLogs() {
  return realLogs().filter((l) => l.run === state.plan.run && l.planWeek === state.plan.week);
}

function weekProgress() {
  const ls = currentWeekLogs();
  const gym = ls.filter((l) => l.type === 'gym' && (l.workout === 'A' || l.workout === 'B')).length;
  return { total: ls.length, gym, done: gym >= GYM_PER_WEEK };
}

function setPlanWeek(week, decision) {
  state.plan.week = clamp(week, 1, TOTAL_WEEKS);
  state.plan.run += 1;
  state.plan.startedAt = ymd();
  state.plan.lastDecision = decision ? { ...decision, date: ymd(), seen: false } : null;
}

function evaluateProgression() {
  const p = weekProgress();
  if (!p.done) return null;
  const ls = currentWeekLogs();
  const rpes = ls.map((l) => l.sessionRpe).filter((x) => x);
  const avg = rpes.length ? round1(rpes.reduce((a, b) => a + b, 0) / rpes.length) : 6;
  const pains = ls.filter((l) => l.pain).length;
  const w = state.plan.week;
  let d;
  if (pains >= 2) d = { action: 'back', from: w, to: Math.max(1, w - 1), avg, reason: 'pain' };
  else if (avg > 8) d = { action: 'back', from: w, to: Math.max(1, w - 1), avg, reason: 'effort' };
  else if (avg <= 6) d = w === TOTAL_WEEKS ? { action: 'complete', from: w, to: 9, avg } : { action: 'advance', from: w, to: w + 1, avg };
  else d = { action: 'repeat', from: w, to: w, avg };
  if (d.action === 'complete') state.plan.blocksCompleted += 1;
  setPlanWeek(d.to, d);
  return d;
}

function checkGap() {
  const logs = realLogs();
  if (!logs.length || state.plan.week <= 1 || state.active) return;
  const last = logs[logs.length - 1].date;
  const gap = daysBetween(last, ymd());
  if (gap > GAP_DAYS && state.plan.gapHandled !== last) {
    state.plan.gapHandled = last;
    setPlanWeek(state.plan.week - 1, { action: 'gap', from: state.plan.week, to: state.plan.week - 1, days: gap });
    save();
  }
}

function decisionText(d) {
  if (!d) return '';
  switch (d.action) {
    case 'advance': {
      const ph = phaseOf(d.to);
      if (ph.from === d.to) return `Phase complete! Week ${d.from} averaged an effort of ${d.avg}. Welcome to ${ph.name}: ${ph.goal}`;
      return `Week ${d.from} complete with an average effort of ${d.avg}. You're moving up to week ${d.to}.`;
    }
    case 'repeat': return `Week ${d.from} averaged an effort of ${d.avg}, a little high. Repeat week ${d.to} so your body can adapt.`;
    case 'back': return d.reason === 'pain'
      ? `You flagged pain more than once in week ${d.from}, so the plan steps back to week ${d.to}. If pain continues, check with a doctor or physio.`
      : `Week ${d.from} felt very hard (average ${d.avg}). The plan steps back to week ${d.to}.`;
    case 'complete': return `You completed the full year! Year two starts at week 9 (Build strength) with your current weights.`;
    case 'gap': return `Welcome back. It has been ${d.days} days, so the plan eases you back to week ${d.to}.`;
    case 'manual': return `You set the plan to week ${d.to}.`;
    default: return '';
  }
}

/* Weekly streak: consecutive Monday–Sunday weeks with at least SESSIONS_PER_WEEK
 * sessions. The current week counts once it reaches the target. */
function weeklyStreak() {
  const counts = {};
  for (const l of state.logs) { const k = weekKey(parseYmd(l.date)); counts[k] = (counts[k] || 0) + 1; }
  let streak = 0;
  const cursor = mondayOf(new Date());
  if ((counts[ymd(cursor)] || 0) >= SESSIONS_PER_WEEK) streak++;
  cursor.setDate(cursor.getDate() - 7);
  while ((counts[ymd(cursor)] || 0) >= SESSIONS_PER_WEEK) { streak++; cursor.setDate(cursor.getDate() - 7); }
  return streak;
}

function sessionsThisWeek() {
  const k = weekKey(new Date());
  return state.logs.filter((l) => weekKey(parseYmd(l.date)) === k).length;
}

/* ================= Sound, vibration, wake lock ================= */
let audioCtx = null;
function unlockAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!audioCtx) { try { audioCtx = new AC(); } catch { return; } }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
}
function beep(freq = 880, dur = 0.12, delay = 0) {
  if (!state.settings.sound || !audioCtx) return;
  const t = audioCtx.currentTime + delay;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(audioCtx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}
const canVibrate = () => typeof navigator.vibrate === 'function';
function signalDone(message) {
  beep(660, 0.14, 0); beep(880, 0.14, 0.18); beep(1175, 0.3, 0.36);
  if (state.settings.vibrate && canVibrate()) navigator.vibrate([220, 120, 220]);
  document.body.classList.remove('flash');
  void document.body.offsetWidth;
  document.body.classList.add('flash');
  announce(message);
}

let wakeLock = null;
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible' && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch { wakeLock = null; }
}
function releaseWakeLock() { if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; } }

/* ================= Timer =================
 * One timer at a time, driven by timestamps so it stays correct when the phone
 * locks or the app is in the background. */
const timer = { kind: null, total: 0, endAt: 0, remaining: 0, running: false, ctx: null, lastBeep: null };
let tickHandle = null;

function startTimer(kind, seconds, ctx) {
  timer.kind = kind;
  timer.total = seconds;
  timer.remaining = seconds;
  timer.endAt = Date.now() + seconds * 1000;
  timer.running = true;
  timer.ctx = ctx || null;
  timer.lastBeep = null;
  ensureTick();
}
function pauseTimer() {
  if (!timer.running) return;
  timer.remaining = Math.max(0, (timer.endAt - Date.now()) / 1000);
  timer.running = false;
}
function resumeTimer() {
  if (timer.running || !timer.kind) return;
  timer.endAt = Date.now() + timer.remaining * 1000;
  timer.running = true;
  ensureTick();
}
function stopTimer() { timer.kind = null; timer.running = false; timer.ctx = null; }
function addTime(sec) {
  if (!timer.kind) return;
  if (timer.running) timer.endAt += sec * 1000; else timer.remaining += sec;
  timer.total += sec;
}
function timerRemaining() { return timer.running ? Math.max(0, (timer.endAt - Date.now()) / 1000) : timer.remaining; }

function ensureTick() {
  if (!tickHandle) tickHandle = setInterval(tick, 250);
}

function tick() {
  if (timer.kind && timer.running) {
    const rem = timerRemaining();
    const whole = Math.ceil(rem);
    if (whole <= 3 && whole > 0 && timer.lastBeep !== whole) { timer.lastBeep = whole; beep(520, 0.08); }
    if (rem <= 0) {
      const { kind, ctx } = timer;
      stopTimer();
      onTimerDone(kind, ctx);
    }
  }
  updateTimerDom();
  if (!timer.kind && !(state.active && ui.overlay === 'session')) { clearInterval(tickHandle); tickHandle = null; }
}

function updateTimerDom() {
  const rem = timerRemaining();
  for (const el of $$('[data-timer-text]')) {
    if (el.dataset.timerText === timer.kind) el.textContent = fmtClock(rem);
  }
  for (const ring of $$('[data-timer-ring]')) {
    if (ring.dataset.timerRing !== timer.kind) continue;
    const c = Number(ring.dataset.circ);
    const frac = timer.total ? rem / timer.total : 0;
    ring.style.strokeDashoffset = String(c * (1 - frac));
  }
  const a = state.active;
  if (a) {
    const elapsed = a.type === 'swim' ? swimElapsed(a) : (Date.now() - a.startedAt) / 1000;
    for (const el of $$('[data-elapsed]')) el.textContent = fmtClock(elapsed);
  }
  const pauseBtn = $('[data-action="timer-toggle"]');
  if (pauseBtn && timer.kind) pauseBtn.textContent = timer.running ? 'Pause' : 'Resume';
}

function onTimerDone(kind, ctx) {
  const a = state.active;
  if (kind === 'rest') {
    signalDone('Rest over. Next set.');
    renderOverlay();
    return;
  }
  if (!a || !ctx) return;
  const it = a.items[ctx.idx];
  if (!it) return;
  if (kind === 'work-set') {
    it.sets[ctx.set].done = true;
    signalDone('Time. Set complete.');
    save();
    afterSetDone(ctx.idx);
  } else if (kind === 'work-item') {
    it.done = true;
    signalDone(`${exName(it.id, it.useSwap)} complete.`);
    save();
    renderOverlay();
  }
}

/* ================= UI state ================= */
const ui = {
  tab: 'today',
  overlay: null,          // 'onboarding' | 'session' | null
  ob: { step: 0, answers: [], ack: false, pp: null },
  screen: 'run',          // session sub-screen: 'run' | 'finish' | 'summary'
  finish: { rpe: null, pain: false, note: '', minutes: null, meters: '' },
  summary: null,
  planView: null,
  progressFilter: 'all'
};

/* ================= Icons ================= */
const ICON = {
  today: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/></svg>',
  plan: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  progress: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v2.6M12 18.9v2.6M4.6 4.6l1.9 1.9M17.5 17.5l1.9 1.9M2.5 12h2.6M18.9 12h2.6M4.6 19.4l1.9-1.9M17.5 6.5l1.9-1.9"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  chevL: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
  chevR: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>',
  dumbbell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/></svg>',
  wave: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 16c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15M5 19l7-7"/></svg>',
  info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/></svg>',
  alert: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20zM12 10v4.5M12 17.5v.5"/></svg>',
  minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l5.5-3.5z"/></svg>',
  flame: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21c-4 0-6.5-2.7-6.5-6.2 0-3.8 3.2-5.6 3.6-9.8 2.6 1.6 4 3.7 4.3 6 .9-.7 1.5-1.8 1.6-3 2 1.7 3.5 4.1 3.5 6.8 0 3.5-2.5 6.2-6.5 6.2z"/></svg>'
};

/* ================= Rendering: shell ================= */
function render() {
  applyTheme();
  for (const b of $$('.tabbar [data-tab]')) {
    const on = b.dataset.tab === ui.tab;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  const view = $('#view');
  const fn = { today: renderToday, plan: renderPlan, food: renderFood, progress: renderProgress, settings: renderSettings }[ui.tab];
  view.innerHTML = fn();
  renderOverlay();
}

let lastOverlayKey = '';
function renderOverlay() {
  const root = $('#overlay');
  if (!ui.overlay) {
    root.hidden = true;
    root.innerHTML = '';
    document.body.classList.remove('overlay-open');
    return;
  }
  root.hidden = false;
  document.body.classList.add('overlay-open');
  root.innerHTML = ui.overlay === 'onboarding' ? renderOnboarding() : renderSession();
  // Start each new screen (step, exercise, finish) at the top.
  const key = [ui.overlay, ui.ob.step, ui.screen, state.active && state.active.idx].join('|');
  if (key !== lastOverlayKey) { root.scrollTop = 0; lastOverlayKey = key; }
  updateTimerDom();
}

function applyTheme() {
  const t = state.settings.theme;
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
}

function pageHeader(title, sub) {
  return `<header class="page-head"><h1>${esc(title)}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</header>`;
}

/* ================= Today ================= */
function renderToday() {
  const now = new Date();
  const hour = now.getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const p = weekProgress();
  const W = WEEKS[state.plan.week];
  const todayType = scheduleFor(now);
  const doneToday = state.logs.filter((l) => l.date === ymd() && !l.legacy);
  let html = `<header class="page-head">
      <p class="eyebrow">${esc(now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
      <h1>${greet}</h1>
    </header>`;

  if (state.plan.lastDecision && !state.plan.lastDecision.seen) {
    const d = state.plan.lastDecision;
    const tone = d.action === 'advance' || d.action === 'complete' ? 'good' : 'warn';
    html += `<div class="banner ${tone}" role="status">${tone === 'good' ? ICON.flame : ICON.info}<p>${esc(decisionText(d))}</p>
      <button class="icon-btn" data-action="dismiss-decision" aria-label="Dismiss">${ICON.close}</button></div>`;
  }

  if (state.active) {
    const a = state.active;
    const label = a.type === 'swim' ? 'Swim session' : `${WORKOUTS[a.workout].name}`;
    html += `<section class="card hero resume">
      <p class="eyebrow">In progress</p>
      <h2>${esc(label)} · Week ${a.planWeek}</h2>
      <p class="muted">Started ${new Date(a.startedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</p>
      <button class="btn primary block" data-action="resume">Resume session</button>
    </section>`;
  } else {
    html += todayHero(todayType, doneToday);
  }
  html += shakesCard();
  html += mealsCard(now);

  // Week progress
  const dots = Array.from({ length: GYM_PER_WEEK }, (_, i) => `<span class="dot ${i < p.gym ? 'on' : ''}"></span>`).join('');
  html += `<section class="card">
    <div class="row between">
      <div><p class="eyebrow">Week ${state.plan.week} of ${TOTAL_WEEKS}${W.deload ? ' · Recovery week' : ''}</p><h3>${esc(W.phase)}</h3></div>
      <div class="dots" role="img" aria-label="${p.gym} of ${GYM_PER_WEEK} gym workouts done this plan week">${dots}</div>
    </div>
    <p class="muted">${esc(W.focus)}</p>
    <div class="meter" aria-hidden="true"><span style="width:${(state.plan.week - 1 + Math.min(p.gym, GYM_PER_WEEK) / GYM_PER_WEEK) / TOTAL_WEEKS * 100}%"></span></div>
    <p class="small muted">${Math.max(0, GYM_PER_WEEK - p.gym)} more gym workout${GYM_PER_WEEK - p.gym === 1 ? '' : 's'} to finish this plan week. Swims and light days count towards your effort average. Target effort: ${esc(W.rpeTarget)} out of 10.</p>
  </section>`;

  // Stats
  html += `<section class="stats">
    <div class="stat"><span class="stat-num">${sessionsThisWeek()}</span><span class="stat-label">This week</span></div>
    <div class="stat"><span class="stat-num">${weeklyStreak()}</span><span class="stat-label">Week streak</span></div>
    <div class="stat"><span class="stat-num">${state.logs.length}</span><span class="stat-label">Sessions</span></div>
  </section>`;

  // Upcoming
  html += `<section class="card"><h3>This week</h3><ul class="week-strip">${DAY_ORDER.map((d) => {
    const date = mondayOf(now); date.setDate(date.getDate() + ((d + 6) % 7));
    const type = state.settings.schedule[d] || 'rest';
    const logged = state.logs.some((l) => l.date === ymd(date));
    const isToday = ymd(date) === ymd();
    return `<li class="${isToday ? 'today' : ''} ${logged ? 'logged' : ''} t-${type}"><span>${DAY_SHORT[d].slice(0, 1)}</span><i aria-hidden="true">${logged ? ICON.check : type === 'gym' ? ICON.dumbbell : type === 'light' ? ICON.wave : ''}</i><span class="sr-only">${DAY_LONG[d]}: ${(DAY_TYPES[type] || DAY_TYPES.rest).label}${logged ? ', done' : ''}</span></li>`;
  }).join('')}</ul></section>`;

  // Backup reminder
  if (needsBackup()) {
    html += `<section class="card subtle"><div class="row gap">${ICON.info}<div><h3>Back up your progress</h3><p class="muted small">Your history only lives on this phone. Save a copy to Files or iCloud every few weeks.</p></div></div>
      <button class="btn secondary block" data-action="export-json">Save a backup</button></section>`;
  }

  html += `<p class="footnote">${ICON.alert}<span>${esc(STOP_SIGNS)}</span></p>`;
  return html;
}

const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const fmtTime = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
function dayState(date = ymd()) { if (!state.days[date]) state.days[date] = {}; return state.days[date]; }

/* Today's 4:00–5:15 PM routine as a timeline. Workout and swim steps open a
 * guided session; jacuzzi and shower are simple check-offs. */
function todayHero(type, doneToday) {
  const week = state.plan.week;
  const letter = nextWorkoutLetter();
  if (type === 'rest' || !ROUTINE[type]) {
    return `<section class="card hero rest">
      <div class="hero-icon">${ICON.leaf}</div>
      <p class="eyebrow">Today</p>
      <h2>Rest day</h2>
      <p class="muted">Recovery is when you get stronger. An easy 20 minute walk or a gentle swim is fine. Keep both protein shakes and normal meals.</p>
      <div class="row gap wrap">
        <button class="btn secondary" data-action="start-swim" data-week="${week}" data-short="1">Gentle swim</button>
        <button class="btn secondary" data-action="start-gym" data-letter="${letter}" data-week="${week}">Do ${WORKOUTS[letter].name}</button>
      </div>
    </section>`;
  }
  const today = ymd();
  const day = state.days[today] || {};
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const gymDone = doneToday.some((l) => l.type === 'gym' && (l.workout === 'A' || l.workout === 'B'));
  const lightDone = doneToday.some((l) => l.type === 'gym' && l.workout === 'L');
  const swimDone = doneToday.some((l) => l.type === 'swim');
  const swimW = SWIM_WEEKS[week];
  const rows = ROUTINE[type].map((r) => {
    let done = false, action = '', title = r.title, sub = r.sub;
    if (r.key === 'gym') {
      done = gymDone;
      title = `${WORKOUTS[letter].name}`;
      sub = `${WORKOUTS[letter].subtitle} · about ${estimateMinutes(buildWorkout(letter, week))} min`;
      action = done ? '' : `<button class="btn primary small" data-action="start-gym" data-letter="${letter}" data-week="${week}">Start</button>`;
    } else if (r.key === 'light') {
      done = lightDone;
      action = done ? '' : `<button class="btn primary small" data-action="start-gym" data-letter="L" data-week="${week}">Start</button>`;
    } else if (r.key === 'swim') {
      done = swimDone;
      if (type === 'light') { title = `Swim: ${swimW.title}`; sub = `About ${swimW.minutes} min · this week's swim plan`; }
      action = done ? '' : `<button class="btn primary swim-btn small" data-action="start-swim" data-week="${week}" ${type === 'gym' ? 'data-short="1"' : ''}>Start</button>`;
    } else {
      done = !!day[r.key];
      action = `<input type="checkbox" class="tick" data-day-check="${r.key}" ${done ? 'checked' : ''} aria-label="${esc(r.title)} done">`;
    }
    const isNow = !done && nowMin >= toMin(r.start) && nowMin < toMin(r.end);
    return `<li class="tl-row ${done ? 'done' : ''} ${isNow ? 'now' : ''} k-${r.key}">
      <span class="tl-time">${fmtTime(r.start)}</span>
      <span class="tl-dot" aria-hidden="true">${done ? ICON.check : ''}</span>
      <span class="tl-main"><strong>${esc(title)}${isNow ? ' <em class="now-tag">Now</em>' : ''}</strong><span class="muted small">${esc(sub)}</span></span>
      <span class="tl-act">${done && !action.startsWith('<input') ? `<span class="done-tag">${ICON.check}</span>` : action}</span>
    </li>`;
  }).join('');
  const allDone = ROUTINE[type].every((r) => (r.key === 'gym' ? gymDone : r.key === 'light' ? lightDone : r.key === 'swim' ? swimDone : day[r.key]));
  return `<section class="card hero ${type === 'light' ? 'swim' : ''} ${allDone ? 'done' : ''}">
    <div class="hero-icon">${allDone ? ICON.check : type === 'gym' ? ICON.dumbbell : ICON.wave}</div>
    <p class="eyebrow">Today · ${fmtTime('16:00')} – ${fmtTime('17:15')}</p>
    <h2>${allDone ? 'Routine complete' : esc(DAY_TYPES[type].label)}</h2>
    <ol class="timeline">${rows}</ol>
    <p class="small muted">${esc(JACUZZI_SAFETY)}</p>
  </section>`;
}

function shakesCard() {
  const day = state.days[ymd()] || {};
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const row = (k) => {
    const t = state.settings[k === 'am' ? 'shakeAm' : 'shakePm'];
    const done = !!day['shake_' + k];
    const due = !done && nowMin >= toMin(t);
    return `<li class="shake ${done ? 'done' : ''} ${due ? 'due' : ''}">
      <label class="check"><input type="checkbox" data-day-check="shake_${k}" ${done ? 'checked' : ''}>
      <span><strong>${esc(SHAKES[k].title)}</strong> <span class="muted small">${fmtTime(t)}${due ? ' · due' : ''}</span><br><span class="small muted">${esc(SHAKES[k].what)}</span></span></label></li>`;
  };
  return `<section class="card"><div class="row between"><h3>Protein shakes</h3><button class="btn text small" data-action="tab" data-tab="settings">Reminder times</button></div><ul class="shakes">${row('am')}${row('pm')}</ul></section>`;
}

function mealsCard(now) {
  const m = DIET_WEEK[now.getDay()];
  return `<section class="card"><div class="row between"><h3>Today's meals</h3><button class="btn text small" data-action="tab" data-tab="food">Full plan</button></div>
    <dl class="meals">
      <div><dt>Breakfast</dt><dd>${esc(m.breakfast)}</dd></div>
      <div><dt>Lunch</dt><dd>${esc(m.lunch)}</dd></div>
      <div><dt>${fmtTime(SNACK_TIME)} snack</dt><dd>${esc(m.snack)}</dd></div>
      <div><dt>Dinner</dt><dd>${esc(m.dinner)}</dd></div>
    </dl></section>`;
}

/* ================= Food ================= */
function renderFood() {
  const todayIdx = new Date().getDay();
  let html = pageHeader('Food plan', 'Simple Indian meals, mostly vegetarian, built around your 4:00 PM sessions.');
  html += `<section class="card"><h3>Your day</h3><ol class="day-flow">
    <li><span>${fmtTime(state.settings.shakeAm)}</span>Breakfast and morning shake</li>
    <li><span>${fmtTime('13:00')}</span>Lunch</li>
    <li><span>${fmtTime(SNACK_TIME)}</span>Light pre-workout snack</li>
    <li><span>${fmtTime('16:00')}</span>Gym, swim, jacuzzi, shower</li>
    <li><span>${fmtTime(state.settings.shakePm)}</span>Evening shake</li>
    <li><span>${fmtTime('20:00')}</span>Dinner, at least 2 hours before bed</li>
  </ol></section>`;
  html += `<section class="card"><h3>Protein shakes</h3><ul class="bullets small">
    <li><strong>Morning:</strong> ${esc(SHAKES.am.what)}.</li>
    <li><strong>Evening:</strong> ${esc(SHAKES.pm.what)}.</li>
    <li><strong>Rest days:</strong> keep taking both. Your muscles repair on rest days too.</li></ul></section>`;
  html += `<h2 class="section-title">7-day menu</h2>`;
  for (const i of [1, 2, 3, 4, 5, 6, 0]) {
    const m = DIET_WEEK[i];
    html += `<details class="log menu" ${i === todayIdx ? 'open' : ''}><summary><span class="log-main"><strong>${esc(m.day)}</strong>${i === todayIdx ? '<span class="muted small">Today</span>' : ''}</span></summary>
      <div class="log-body"><dl class="meals">
        <div><dt>Breakfast</dt><dd>${esc(m.breakfast)}</dd></div>
        <div><dt>Lunch</dt><dd>${esc(m.lunch)}</dd></div>
        <div><dt>Snack</dt><dd>${esc(m.snack)}</dd></div>
        <div><dt>Dinner</dt><dd>${esc(m.dinner)}</dd></div></dl></div></details>`;
  }
  html += `<section class="card subtle"><h3>Simple rules</h3><ul class="bullets small">${DIET_TIPS.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    <p class="small muted">General guidance, not medical or dietary advice. If you have diabetes, kidney problems or high blood pressure, check portions and protein with your doctor.</p></section>`;
  return html;
}

/* ================= Calendar reminders (.ics) =================
 * An iPhone web app cannot schedule its own notifications without a server,
 * so reminders are added to the phone's Calendar, which alerts reliably. */
function buildIcs() {
  const days = Object.keys(state.settings.schedule).map(Number).filter((d) => state.settings.schedule[d] !== 'rest');
  const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const start = new Date();
  const dt = (hhmm) => `${start.getFullYear()}${pad(start.getMonth() + 1)}${pad(start.getDate())}T${hhmm.replace(':', '')}00`;
  const addMin = (hhmm, m) => { const t = toMin(hhmm) + m; return `${pad(Math.floor(t / 60) % 24)}:${pad(t % 60)}`; };
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const ev = (uidKey, summary, desc, from, to, rrule) => [
    'BEGIN:VEVENT', `UID:osho-gym-${uidKey}@rishik4123.github.io`, `DTSTAMP:${stamp}`,
    `DTSTART:${dt(from)}`, `DTEND:${dt(to)}`, `RRULE:${rrule}`, `SUMMARY:${summary}`, `DESCRIPTION:${desc}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${summary}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'
  ].join('\r\n');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Osho Gym Guide//EN', 'CALSCALE:GREGORIAN',
    ev('shake-am', 'Morning protein shake', SHAKES.am.what.replace(/,/g, '\\,'), state.settings.shakeAm, addMin(state.settings.shakeAm, 10), 'FREQ=DAILY'),
    ev('shake-pm', 'Evening protein shake', SHAKES.pm.what.replace(/,/g, '\\,'), state.settings.shakePm, addMin(state.settings.shakePm, 10), 'FREQ=DAILY')];
  if (days.length) lines.push(ev('session', 'Gym + swim at Osho', 'Workout\\, swim\\, jacuzzi\\, shower. Open Osho Gym Guide.', '16:00', '17:15', `FREQ=WEEKLY;BYDAY=${days.map((d) => BY[d]).join(',')}`));
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

function needsBackup() {
  const logs = realLogs();
  if (logs.length < 3) return false;
  const since = state.lastBackupAt ? logs.filter((l) => (l.startedAt || 0) > state.lastBackupAt).length : logs.length;
  const ageDays = state.lastBackupAt ? (Date.now() - state.lastBackupAt) / 86400000 : Infinity;
  return since >= 8 || (since > 0 && ageDays > 28);
}

function logTitle(l) {
  if (l.type === 'swim') return l.short ? 'Easy swim' : 'Swim';
  if (l.workout) return WORKOUTS[l.workout].name;
  return `Week ${l.planWeek} session`;
}

/* ================= Plan ================= */
function renderPlan() {
  const wk = ui.planView || state.plan.week;
  const W = WEEKS[wk];
  const ph = phaseOf(wk);
  let html = pageHeader('Your 1-year plan', `${TOTAL_WEEKS} weeks in ${PHASES.length} phases. Two alternating gym workouts and one swim each week.`);
  html += `<div class="phase-track" role="tablist" aria-label="Phases">${PHASES.map((p, i) => {
    const cur = state.plan.week >= p.from && state.plan.week <= p.to;
    const done = state.plan.week > p.to;
    return `<button role="tab" aria-selected="${p === ph}" class="phase ${p === ph ? 'selected' : ''} ${cur ? 'current' : ''} ${done ? 'done' : ''}" data-action="plan-week" data-week="${cur ? state.plan.week : p.from}">
      <span class="phase-num">${done ? ICON.check : i + 1}</span><span class="phase-name">${esc(p.name)}</span><span class="phase-weeks">Wk ${p.from}–${p.to}</span></button>`;
  }).join('')}</div>`;
  html += `<section class="card subtle phase-goal"><p class="eyebrow">Phase ${PHASES.indexOf(ph) + 1} · ${esc(ph.name)}</p><p>${esc(ph.goal)}</p></section>`;
  const weeksInPhase = [];
  for (let w = ph.from; w <= ph.to; w++) weeksInPhase.push(w);
  html += `<div class="chips scroll" role="tablist" aria-label="Weeks in this phase">${weeksInPhase.map((w) => `
    <button role="tab" aria-selected="${w === wk}" class="chip ${w === wk ? 'selected' : ''} ${w === state.plan.week ? 'current' : ''} ${w < state.plan.week ? 'past' : ''}" data-action="plan-week" data-week="${w}">Wk ${w}${WEEKS[w].deload ? ' ·R' : ''}</button>`).join('')}</div>`;
  const liftSets = ['A', 'B'].flatMap((l) => buildWorkout(l, wk)).filter((t) => t.kind === 'strength').map((t) => t.setCount);
  const setRange = [...new Set([Math.min(...liftSets), Math.max(...liftSets)])].join('–');
  html += `<section class="card">
    <p class="eyebrow">Week ${wk} of ${TOTAL_WEEKS}${wk === state.plan.week ? ' · You are here' : ''}${W.deload ? ' · Recovery week' : ''}</p>
    <h2>${esc(W.phase)}</h2>
    <p>${esc(W.focus)}</p>
    <dl class="facts">
      <div><dt>Sets</dt><dd>${setRange}</dd></div>
      <div><dt>Reps</dt><dd>${W.reps[0]}–${W.reps[1]}</dd></div>
      <div><dt>Rest</dt><dd>${W.rest} s</dd></div>
      <div><dt>Effort</dt><dd>${esc(W.rpeTarget)}/10</dd></div>
    </dl>
  </section>`;
  for (const letter of ['A', 'B']) {
    const items = buildWorkout(letter, wk);
    html += `<section class="card">
      <div class="row between"><div><h3>${WORKOUTS[letter].name}</h3><p class="muted small">${esc(WORKOUTS[letter].subtitle)} · about ${estimateMinutes(items)} min</p></div>
      <button class="btn small secondary" data-action="start-gym" data-letter="${letter}" data-week="${wk}">Start</button></div>
      <ol class="ex-list">${items.map((t) => `<li><button class="ex-row" data-action="ex-info" data-id="${t.id}" data-swap="${t.useSwap ? 1 : 0}">
        <span class="ex-name">${esc(exName(t.id, t.useSwap))}</span><span class="ex-target">${esc(targetText(t))}</span></button></li>`).join('')}</ol>
    </section>`;
  }
  const S = SWIM_WEEKS[wk];
  html += `<section class="card swim-card">
    <div class="row between"><div><h3>Swim: ${esc(S.title)}</h3><p class="muted small">About ${S.minutes} min</p></div>
    <button class="btn small secondary" data-action="start-swim" data-week="${wk}">Start</button></div>
    <ol class="steps">${S.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    ${guideButton('swim', 'Swimming')}
    <p class="small muted">Swim only when a lifeguard is on duty. Stay in your depth until you are confident.</p>
  </section>`;
  html += `<section class="card subtle"><h3>How the plan moves forward</h3>
    <ul class="bullets small">
      <li>Finish ${GYM_PER_WEEK} gym workouts (A or B) in a plan week. Swims and light days count towards your effort average.</li>
      <li>Average effort 6 or less: move up a week. 7 to 8: repeat the week. Above 8: step back.</li>
      <li>Pain flagged twice in a week, or a break of more than ${GAP_DAYS} days, steps the plan back one week.</li>
      <li>Every 8th week is a lighter recovery week (marked R), so your body can absorb the work before the next phase.</li>
      <li>On each machine, once you reach the top of the rep range on every set, the app suggests the next plate (10 lb on the TRUE stack).</li>
    </ul></section>`;
  return html;
}

/* ================= Progress ================= */
function renderProgress() {
  const logs = state.logs;
  let html = pageHeader('Progress', logs.length ? `${logs.length} session${logs.length === 1 ? '' : 's'} logged` : 'Your sessions will appear here');
  if (!logs.length) {
    return html + `<section class="card empty">${ICON.progress}<h3>No sessions yet</h3><p class="muted">Finish your first workout and your effort, weights and streak will show up here.</p>
      <button class="btn primary" data-action="tab" data-tab="today">Go to Today</button></section>`;
  }
  const real = realLogs();
  const minutes = real.reduce((s, l) => s + (l.durationMin || 0), 0);
  html += `<section class="stats four">
    <div class="stat"><span class="stat-num">${sessionsThisWeek()}</span><span class="stat-label">This week</span></div>
    <div class="stat"><span class="stat-num">${weeklyStreak()}</span><span class="stat-label">Week streak</span></div>
    <div class="stat"><span class="stat-num">${real.filter((l) => l.type === 'swim').length}</span><span class="stat-label">Swims</span></div>
    <div class="stat"><span class="stat-num">${minutes >= 120 ? Math.round(minutes / 60) + 'h' : minutes}</span><span class="stat-label">${minutes >= 120 ? 'Hours' : 'Minutes'}</span></div>
  </section>`;
  html += `<section class="card"><h3>Sessions per week</h3>${weeklyChart()}</section>`;
  html += `<section class="card"><h3>Session effort</h3>${rpeChart()}</section>`;
  html += strengthTable();
  html += `<section><h2 class="section-title">History</h2>${historyList()}</section>`;
  return html;
}

function weeklyChart() {
  const weeks = [];
  const start = mondayOf(new Date());
  for (let i = 7; i >= 0; i--) { const d = new Date(start); d.setDate(d.getDate() - i * 7); weeks.push(ymd(d)); }
  const counts = weeks.map((k) => state.logs.filter((l) => weekKey(parseYmd(l.date)) === k).length);
  const max = Math.max(SESSIONS_PER_WEEK + 1, ...counts);
  const W = 320, H = 150, padL = 22, padB = 22, padT = 10;
  const bw = (W - padL) / weeks.length;
  const y = (v) => padT + (H - padT - padB) * (1 - v / max);
  const bars = counts.map((c, i) => {
    const x = padL + i * bw + bw * 0.2;
    const h = (H - padT - padB) - (y(c) - padT);
    return `<rect class="${c >= SESSIONS_PER_WEEK ? 'bar hit' : 'bar'}" x="${x}" y="${y(c)}" width="${bw * 0.6}" height="${Math.max(h, c ? 2 : 0)}" rx="3"><title>Week of ${fmtDate(weeks[i], { day: 'numeric', month: 'short' })}: ${c} sessions</title></rect>
      <text class="axis" x="${x + bw * 0.3}" y="${H - 6}" text-anchor="middle">${parseYmd(weeks[i]).getDate()}/${parseYmd(weeks[i]).getMonth() + 1}</text>`;
  }).join('');
  const ty = y(SESSIONS_PER_WEEK);
  const hits = counts.filter((c) => c >= SESSIONS_PER_WEEK).length;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sessions per week for the last 8 weeks: ${counts.join(', ')}. Target ${SESSIONS_PER_WEEK}.">
    <line class="target" x1="${padL}" x2="${W}" y1="${ty}" y2="${ty}"/><text class="axis" x="0" y="${ty + 4}">${SESSIONS_PER_WEEK}</text>${bars}</svg>
    <p class="small muted">${hits} of the last 8 weeks reached the target of ${SESSIONS_PER_WEEK} sessions.</p>`;
}

function rpeChart() {
  const pts = realLogs().filter((l) => l.sessionRpe).slice(-20);
  if (pts.length < 2) return `<p class="muted small">Log at least two sessions to see your effort trend. Aim to stay in the shaded band (5–6) most of the time.</p>`;
  const W = 320, H = 160, padL = 22, padR = 8, padT = 10, padB = 18;
  const x = (i) => padL + (W - padL - padR) * (i / (pts.length - 1));
  const y = (v) => padT + (H - padT - padB) * (1 - (v - 1) / 9);
  const path = pts.map((l, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(l.sessionRpe).toFixed(1)}`).join(' ');
  const dots = pts.map((l, i) => `<circle class="${l.type === 'swim' ? 'pt swim' : 'pt'}" cx="${x(i).toFixed(1)}" cy="${y(l.sessionRpe).toFixed(1)}" r="3.5"><title>${fmtDate(l.date)}: ${logTitle(l)}, effort ${l.sessionRpe}</title></circle>`).join('');
  const recent = pts.slice(-6);
  const avg = round1(recent.reduce((s, l) => s + l.sessionRpe, 0) / recent.length);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Session effort for the last ${pts.length} sessions, from ${pts[0].sessionRpe} to ${pts[pts.length - 1].sessionRpe}. Recent average ${avg}.">
    <rect class="band" x="${padL}" y="${y(6)}" width="${W - padL - padR}" height="${y(5) - y(6)}"/>
    ${[1, 4, 7, 10].map((v) => `<text class="axis" x="0" y="${y(v) + 4}">${v}</text><line class="grid" x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}
    <path class="line" d="${path}"/>${dots}</svg>
    <p class="small muted">Average of your last ${recent.length}: <strong>${avg}</strong> out of 10. <span class="legend"><i class="lg gym"></i>Gym <i class="lg swim"></i>Swim</span></p>`;
}

function strengthTable() {
  const rows = [];
  for (const [id, ex] of Object.entries(EXERCISES)) {
    if (ex.kind !== 'strength') continue;
    const perf = [];
    for (const l of realLogs()) {
      const e = (l.exercises || []).find((x) => x.id === id && x.sets && x.sets.length);
      if (!e) continue;
      const loads = e.sets.map((s) => Number(s.load)).filter((v) => !isNaN(v) && v > 0);
      if (loads.length) perf.push({ date: l.date, load: Math.max(...loads), reps: Math.max(...e.sets.map((s) => s.reps || 0)) });
    }
    if (!perf.length) continue;
    const first = perf[0], last = perf[perf.length - 1];
    const best = Math.max(...perf.map((p) => p.load));
    const unit = ex.unit === 'kg' ? ' kg' : ' lb';
    const pre = '';
    const delta = last.load - first.load;
    rows.push(`<tr><th scope="row">${esc(ex.name)}</th><td>${pre}${first.load}${unit}</td><td>${pre}${last.load}${unit}${delta > 0 ? ` <span class="up">+${round1(delta)}</span>` : ''}</td><td>${pre}${best}${unit}</td></tr>`);
  }
  if (!rows.length) return `<section class="card"><h3>Strength</h3><p class="muted small">Enter the weight for each set and your strength gains will show here.</p></section>`;
  return `<section class="card"><h3>Strength</h3><div class="table-wrap"><table class="table"><thead><tr><th scope="col">Exercise</th><th scope="col">First</th><th scope="col">Latest</th><th scope="col">Best</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></section>`;
}

function historyList() {
  const logs = [...state.logs].reverse();
  let lastMonth = '';
  return logs.map((l) => {
    const m = parseYmd(l.date).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const head = m !== lastMonth ? `<h3 class="month">${esc(m)}</h3>` : '';
    lastMonth = m;
    const ex = (l.exercises || []).filter((e) => e.sets && e.sets.length || e.done);
    const detail = l.type === 'swim'
      ? `<p>${l.swim && l.swim.meters ? `${esc(l.swim.meters)} m · ` : ''}${l.durationMin || '–'} min</p>`
      : ex.length ? `<ul class="detail">${ex.map((e) => `<li><span>${esc(exName(e.id, e.useSwap))}${e.pain ? ' <em class="pain">pain</em>' : ''}</span><span class="muted">${esc(setSummary(e))}</span></li>`).join('')}</ul>` : '<p class="muted small">No exercise detail for this session.</p>';
    return `${head}<details class="log">
      <summary><span class="log-icon ${l.type}">${l.type === 'swim' ? ICON.wave : ICON.dumbbell}</span>
        <span class="log-main"><strong>${esc(logTitle(l))}</strong><span class="muted small">${esc(fmtDate(l.date))} · Week ${l.planWeek}${l.durationMin ? ` · ${l.durationMin} min` : ''}${l.legacy ? ' · from old version' : ''}</span></span>
        ${l.sessionRpe ? `<span class="rpe-pill r${Math.min(10, l.sessionRpe)}" aria-label="Effort ${l.sessionRpe} out of 10">${l.sessionRpe}</span>` : ''}</summary>
      <div class="log-body">${detail}${l.note ? `<p class="note">“${esc(l.note)}”</p>` : ''}
        <button class="btn text danger small" data-action="delete-log" data-id="${esc(l.id)}">Delete this session</button></div>
    </details>`;
  }).join('');
}

function setSummary(e) {
  const ex = EXERCISES[e.id];
  if (!e.sets || !e.sets.length) return e.done ? 'Done' : '';
  if (!ex) return `${e.sets.length} sets`;
  if (ex.kind === 'timed') return e.sets.map((s) => `${s.seconds || ''} s`).join(', ');
  if (ex.kind === 'core') return e.sets.map((s) => s.reps).join(', ') + (ex.perSide ? ' each side' : ' reps');
  const loads = e.sets.map((s) => s.load).filter((v) => v !== null && v !== '');
  const load = loads.length ? ` @ ${fmtLoad(ex.unit, loads[loads.length - 1])}` : '';
  return e.sets.map((s) => s.reps).join(', ') + ' reps' + load;
}

/* ================= Settings ================= */
function renderSettings() {
  const s = state.settings;
  let html = pageHeader('Settings');
  html += `<section class="card"><h3>Training days</h3><p class="muted small">Tap a day to switch between gym + swim, light + swim and rest. Avoid two gym days in a row so your muscles can recover.</p>
    <div class="schedule">${DAY_ORDER.map((d) => scheduleBtn(d)).join('')}</div></section>`;
  html += `<section class="card list">
    ${toggleRow('sound', 'Timer sounds', 'Beeps for the last 3 seconds and when time is up.', s.sound)}
    ${toggleRow('vibrate', 'Vibration', canVibrate() ? 'Buzz when a timer ends.' : 'Not supported by this browser (iPhone uses sound and a screen flash instead).', s.vibrate && canVibrate(), !canVibrate())}
    ${toggleRow('skipPowerPlate', 'Skip the Power Plate', 'Use floor versions instead of vibration exercises.', s.skipPowerPlate)}
    <div class="setting"><label for="theme-select"><strong>Appearance</strong><span class="muted small">Match the phone, or force dark or light.</span></label>
      <select id="theme-select" data-setting="theme"><option value="auto"${s.theme === 'auto' ? ' selected' : ''}>Automatic</option><option value="dark"${s.theme === 'dark' ? ' selected' : ''}>Dark</option><option value="light"${s.theme === 'light' ? ' selected' : ''}>Light</option></select></div>
  </section>`;
  html += `<section class="card"><h3>Plan week</h3><p class="muted small">The app moves you through the weeks automatically. Change it only if it feels wrong.</p>
    <div class="stepper big" role="group" aria-label="Plan week">
      <button class="icon-btn" data-action="week-adjust" data-delta="-1" aria-label="Previous week" ${state.plan.week <= 1 ? 'disabled' : ''}>${ICON.minus}</button>
      <output aria-live="polite">Week ${state.plan.week}</output>
      <button class="icon-btn" data-action="week-adjust" data-delta="1" aria-label="Next week" ${state.plan.week >= TOTAL_WEEKS ? 'disabled' : ''}>${ICON.plus}</button>
    </div></section>`;
  html += `<section class="card"><h3>Reminders</h3>
    <div class="grid2">
      <label class="field"><span class="label">Morning shake</span><input type="time" value="${esc(state.settings.shakeAm)}" data-setting="shakeAm"></label>
      <label class="field"><span class="label">Evening shake</span><input type="time" value="${esc(state.settings.shakePm)}" data-setting="shakePm"></label>
    </div>
    <p class="muted small">A web app on iPhone can't send its own alerts when it is closed. Tap below to add daily shake reminders and your 4:00 PM session to the iPhone Calendar, which will alert you. Add them again if you change the times or days.</p>
    <button class="btn primary block" data-action="add-calendar">Add reminders to Calendar</button></section>`;
  html += `<section class="card"><h3>Backup</h3><p class="muted small">${state.lastBackupAt ? `Last backup ${new Date(state.lastBackupAt).toLocaleDateString()}.` : 'No backup yet.'} Data is stored only on this phone${storageOk ? '' : ' (saving is currently failing)'}.</p>
    <div class="btn-grid">
      <button class="btn secondary" data-action="export-json">Save backup</button>
      <button class="btn secondary" data-action="import">Restore backup</button>
      <button class="btn secondary" data-action="export-csv">Export CSV</button>
    </div></section>`;
  html += `<section class="card"><h3>3D guides</h3><p class="muted small" id="offline3d">${esc(offline3dText())}</p>
    <button class="btn secondary block" data-action="save-3d">Check and save for offline</button></section>`;
  html += `<section class="card"><h3>Safety</h3>
    <p class="small">${esc(STOP_SIGNS)}</p>
    <details class="plain"><summary>Power Plate: who should not use it</summary><ul class="bullets small">${POWER_PLATE_CAUTIONS.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></details>
    <button class="btn secondary block" data-action="redo-health">Review health check</button></section>`;
  html += `<section class="card"><h3>Equipment at Osho Gymnasium</h3><ul class="equip">${EQUIPMENT.map((e) => `<li><strong>${esc(e.name)}</strong><span class="muted small">${esc(e.use)}</span></li>`).join('')}</ul></section>`;
  html += `<section class="card subtle"><h3>About</h3><p class="small muted">Osho Gym Guide ${APP_VERSION}. Works offline. All data stays on this device. This app gives general fitness guidance and is not medical advice.</p>
    <details class="plain"><summary>3D guide credits</summary><p class="small muted">3D exercises and bodies © 2026 Mustafa Cihat Aykaş. Gym machines © 2026 devteamdrew (gym3d). three.js © its authors. All used under the MIT License: <a href="models/LICENSES.txt" target="_blank" rel="noopener">full text</a>.</p></details>
    <button class="btn text danger small" data-action="reset">Erase all data</button></section>`;
  return html;
}

function scheduleBtn(d) {
  const t = state.settings.schedule[d] || 'rest';
  const info = DAY_TYPES[t] || DAY_TYPES.rest;
  return `<button class="day t-${t}" data-action="cycle-day" data-day="${d}" aria-label="${DAY_LONG[d]}: ${info.label}. Tap to change."><span>${DAY_SHORT[d]}</span><i aria-hidden="true">${t === 'gym' ? ICON.dumbbell : t === 'light' ? ICON.wave : ''}</i><small>${info.short}</small></button>`;
}

function toggleRow(key, title, sub, on, disabled) {
  return `<div class="setting"><label for="t-${key}"><strong>${esc(title)}</strong><span class="muted small">${esc(sub)}</span></label>
    <input type="checkbox" role="switch" class="switch" id="t-${key}" data-setting="${key}" ${on ? 'checked' : ''} ${disabled ? 'disabled' : ''}></div>`;
}

/* ================= Onboarding ================= */
function renderOnboarding() {
  const ob = ui.ob;
  const step = ob.step;
  const total = 4;
  const progress = `<div class="ob-progress" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<span class="${i <= step ? 'on' : ''}"></span>`).join('')}</div>`;
  let body = '';
  let footer = '';
  if (step === 0) {
    body = `<div class="ob-hero"><img src="icons/icon-192.png" alt="" width="88" height="88"><h1>Osho Gym Guide</h1>
      <p class="lead">A gentle one-year plan to get stronger, fitter and more confident, built around the equipment at Osho Gymnasium.</p></div>
      <ul class="feature-list">
        <li>${ICON.dumbbell}<span><strong>Two simple gym workouts</strong> on the TRUE multi-gym, Power Plate and cardio machines.</span></li>
        <li>${ICON.wave}<span><strong>A weekly swim</strong> that starts with water walking.</span></li>
        <li>${ICON.flame}<span><strong>Coaching that adapts</strong> to how hard each session felt.</span></li>
      </ul>
      ${state.legacyImported ? `<p class="banner good small">${ICON.check}<span>We kept ${state.legacyImported} session${state.legacyImported === 1 ? '' : 's'} from the previous version in your history.</span></p>` : ''}`;
    footer = `<button class="btn primary block" data-action="ob-next">Get started</button>`;
  } else if (step === 1) {
    body = `<h2>Quick health check</h2><p class="muted">Answer honestly. This stays on your phone.</p>
      <ol class="questions">${HEALTH_QUESTIONS.map((q, i) => `<li><p>${esc(q)}</p><div class="seg" role="radiogroup" aria-label="Question ${i + 1}">
        <button role="radio" aria-checked="${ob.answers[i] === false}" class="${ob.answers[i] === false ? 'on' : ''}" data-action="ob-answer" data-i="${i}" data-v="0">No</button>
        <button role="radio" aria-checked="${ob.answers[i] === true}" class="${ob.answers[i] === true ? 'on' : ''}" data-action="ob-answer" data-i="${i}" data-v="1">Yes</button></div></li>`).join('')}</ol>`;
    const all = HEALTH_QUESTIONS.every((_, i) => typeof ob.answers[i] === 'boolean');
    const anyYes = ob.answers.some((a) => a === true);
    if (anyYes) {
      body += `<div class="banner warn">${ICON.alert}<div><p><strong>Please talk to your doctor before starting.</strong> Show them this plan: light strength training, Power Plate holds and easy swimming, 3 times a week.</p>
        <label class="check"><input type="checkbox" data-action="ob-ack" ${ob.ack ? 'checked' : ''}> I have medical clearance, or I will check before my first session.</label></div></div>`;
    }
    footer = `<button class="btn primary block" data-action="ob-next" ${all && (!anyYes || ob.ack) ? '' : 'disabled'}>Continue</button>`;
  } else if (step === 2) {
    body = `<h2>Power Plate check</h2><p class="muted">Whole-body vibration is not advised if any of these apply to you:</p>
      <ul class="bullets">${POWER_PLATE_CAUTIONS.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      <div class="choice-list">
        <button class="choice ${ob.pp === false ? 'on' : ''}" data-action="ob-pp" data-v="0" aria-pressed="${ob.pp === false}"><strong>None of these apply</strong><span class="muted small">Include Power Plate exercises on the lowest setting.</span></button>
        <button class="choice ${ob.pp === true ? 'on' : ''}" data-action="ob-pp" data-v="1" aria-pressed="${ob.pp === true}"><strong>One or more apply, or I'm not sure</strong><span class="muted small">Use floor versions instead. You can change this later.</span></button>
      </div>`;
    footer = `<button class="btn primary block" data-action="ob-next" ${ob.pp === null ? 'disabled' : ''}>Continue</button>`;
  } else {
    body = `<h2>Your training days</h2><p class="muted">Each training day runs 4:00 to 5:15 PM. Gym days: workout, short swim, jacuzzi, shower. Light days: easy cardio and core, a longer swim, jacuzzi, shower. Tap a day to change it.</p>
      <div class="schedule">${DAY_ORDER.map((d) => scheduleBtn(d)).join('')}</div>
      <div class="card subtle"><p class="small"><strong>Before every session:</strong> ${esc(STOP_SIGNS)}</p></div>`;
    footer = `<button class="btn primary block" data-action="ob-finish">Start my plan</button>`;
  }
  return `<div class="ob" role="dialog" aria-modal="true" aria-label="Welcome">
    <div class="ob-top">${step > 0 ? `<button class="icon-btn" data-action="ob-back" aria-label="Back">${ICON.chevL}</button>` : '<span></span>'}${progress}<span></span></div>
    <div class="ob-body">${body}</div>
    <div class="ob-foot">${footer}</div></div>`;
}

/* ================= Session ================= */
function makeSets(t) {
  if (t.kind === 'strength') {
    const sug = suggestionFor(t);
    return Array.from({ length: t.setCount }, () => ({ reps: t.repMin, load: sug.load, effort: null, done: false }));
  }
  if (t.kind === 'core') return Array.from({ length: t.setCount }, () => ({ reps: t.reps, done: false }));
  if (t.kind === 'timed') return Array.from({ length: t.setCount }, () => ({ seconds: t.seconds, done: false }));
  return [];
}

function startGym(letter, week) {
  if (state.active) { toast('Finish or end the current session first.'); openSession(); return; }
  const items = buildWorkout(letter, week).map((t) => ({ ...t, done: false, skipped: false, pain: false, sets: makeSets(t), suggestion: t.kind === 'strength' ? suggestionFor(t) : null }));
  state.active = { id: uid(), type: 'gym', workout: letter, planWeek: week, run: state.plan.run, startedAt: Date.now(), idx: 0, items };
  save();
  openSession();
}

function startSwim(week, short) {
  if (state.active) { toast('Finish or end the current session first.'); openSession(); return; }
  const S = short ? SHORT_SWIM : SWIM_WEEKS[week];
  state.active = { id: uid(), type: 'swim', short: !!short, planWeek: week, run: state.plan.run, startedAt: Date.now(), steps: S.steps.map(() => false), sw: { running: false, acc: 0, since: null } };
  save();
  openSession();
}

function openSession() {
  ui.overlay = 'session';
  ui.screen = 'run';
  ui.finish = { rpe: null, pain: false, note: '', minutes: null, meters: '' };
  unlockAudio();
  requestWakeLock();
  renderOverlay();
  ensureTick();
  setTimeout(() => $('#overlay h2')?.focus(), 50);
}

function closeSession() {
  stopTimer();
  releaseWakeLock();
  ui.overlay = null;
  render();
}

function itemDone(it) {
  if (it.kind === 'cardio' || it.kind === 'routine') return !!it.done;
  return it.sets.length > 0 && it.sets.every((s) => s.done);
}

function renderSession() {
  const a = state.active;
  if (ui.screen === 'summary') return renderSummary();
  if (!a) return '';
  if (ui.screen === 'finish') return renderFinish();
  return a.type === 'swim' ? renderSwimRun(a) : renderGymRun(a);
}

function sessionHeader(title) {
  return `<header class="s-head">
    <button class="icon-btn" data-action="session-menu" aria-label="Session options">${ICON.close}</button>
    <div class="s-title"><strong>${esc(title)}</strong><span class="muted small"><span data-elapsed>0:00</span> elapsed</span></div>
    <span class="s-spacer"></span></header>`;
}

function ring(kind, label, sub) {
  const r = 70, c = 2 * Math.PI * r;
  const active = timer.kind === kind;
  return `<div class="ring-wrap">
    <svg class="ring" viewBox="0 0 160 160" aria-hidden="true"><circle class="ring-bg" cx="80" cy="80" r="${r}"/>
      <circle class="ring-fg" cx="80" cy="80" r="${r}" stroke-dasharray="${c.toFixed(1)}" style="stroke-dashoffset:${active ? '' : c.toFixed(1)}" data-timer-ring="${kind}" data-circ="${c.toFixed(1)}"/></svg>
    <div class="ring-label"><span class="ring-time" role="timer" data-timer-text="${kind}">${esc(label)}</span><span class="small muted">${esc(sub)}</span></div></div>`;
}

function renderGymRun(a) {
  const it = a.items[a.idx];
  const ex = EXERCISES[it.id];
  const n = a.items.length;
  const name = exName(it.id, it.useSwap);
  const isLast = a.idx === n - 1;
  const done = itemDone(it);
  const nav = `<div class="s-steps" role="list">${a.items.map((x, i) => `<button role="listitem" class="s-step ${i === a.idx ? 'cur' : ''} ${itemDone(x) ? 'done' : ''} ${x.skipped ? 'skip' : ''}" data-action="goto" data-idx="${i}" aria-label="${esc(exName(x.id, x.useSwap))}${itemDone(x) ? ', done' : ''}${i === a.idx ? ', current' : ''}"></button>`).join('')}</div>`;

  let body = '';
  if (it.kind === 'strength') body = strengthBody(it, ex);
  else if (it.kind === 'core') body = coreBody(it, ex);
  else if (it.kind === 'timed') body = timedBody(it, a.idx);
  else body = continuousBody(it, ex, a.idx);

  const cues = it.useSwap
    ? [`Floor version instead of the Power Plate: ${ex.swap}.`, 'Same time and sets. Keep breathing steadily.']
    : ex.cues;
  const first = !lastPerformances(it.id, 1).length;

  const rest = timer.kind === 'rest' ? `<div class="rest-sheet" role="region" aria-label="Rest timer">
      <div><p class="eyebrow">Rest</p><span class="rest-time" role="timer" data-timer-text="rest">${fmtClock(timerRemaining())}</span></div>
      <div class="row gap"><button class="btn secondary small" data-action="rest-add">+15 s</button><button class="btn primary small" data-action="rest-skip">Skip</button></div></div>` : '';

  return `<div class="session">
    ${sessionHeader(`${WORKOUTS[a.workout].name} · Week ${a.planWeek}`)}
    ${nav}
    <main class="s-body">
      <p class="eyebrow">Step ${a.idx + 1} of ${n} · ${esc(it.useSwap ? 'Floor' : ex.equip)}</p>
      <h2 tabindex="-1">${esc(name)}</h2>
      <p class="target">${esc(targetText(it))}</p>
      ${ex.kind === 'routine' ? '' : muscleLine(it.useSwap ? `swap:${it.id}` : it.id)}
      ${it.suggestion ? weightBanner(it.suggestion, ex) : ''}
      ${guideButton(it.useSwap ? `swap:${it.id}` : it.id, name)}
      ${!it.useSwap && ex.video ? watchFormButton(ex.video, name) : ''}
      <details class="howto" ${first ? 'open' : ''}><summary>How to do it</summary><ul>${cues.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
        ${!it.useSwap ? mistakesBlock(ex) : ''}
        ${ex.swap && !it.useSwap ? `<p class="small muted">Machine busy or uncomfortable? Do: ${esc(ex.swap)}.</p>${guideButton(`swap:${it.id}`, ex.swap, 'See it in 3D')}` : ''}</details>
      ${body}
      <button class="btn text small ${it.pain ? 'danger' : ''}" data-action="toggle-pain" aria-pressed="${it.pain}">${it.pain ? 'Pain noted. Stop this exercise or switch to the easier option.' : 'Something hurt?'}</button>
      ${it.pain && ex.swap ? `<p class="small muted">Try instead: ${esc(ex.swap)}, or skip it today.</p>` : ''}
    </main>
    <footer class="s-foot">
      <button class="btn secondary" data-action="prev" ${a.idx === 0 ? 'disabled' : ''} aria-label="Previous exercise">${ICON.chevL}</button>
      ${done ? '' : `<button class="btn secondary" data-action="skip">Skip</button>`}
      <button class="btn ${done ? 'primary' : 'secondary'} grow" data-action="${isLast ? 'to-finish' : 'next'}">${isLast ? 'Finish workout' : 'Next exercise'} ${isLast ? '' : ICON.chevR}</button>
    </footer>
    ${rest}
  </div>`;
}

function strengthBody(it, ex) {
  const unit = ex.unit === 'kg' ? 'kg' : 'lb';
  return `<div class="sets">${it.sets.map((s, i) => {
    const active = !s.done && it.sets.findIndex((x) => !x.done) === i;
    return `<div class="set ${s.done ? 'done' : ''} ${active ? 'active' : ''}">
      <div class="set-head"><strong>Set ${i + 1}</strong>${s.done ? `<span class="done-tag">${ICON.check} Done</span>` : ''}</div>
      <div class="set-grid">
        <div class="field"><span class="label" id="r-${i}">Reps</span>
          <div class="stepper" role="group" aria-labelledby="r-${i}">
            <button class="icon-btn" data-action="reps" data-set="${i}" data-delta="-1" aria-label="Fewer reps">${ICON.minus}</button>
            <output>${s.reps}</output>
            <button class="icon-btn" data-action="reps" data-set="${i}" data-delta="1" aria-label="More reps">${ICON.plus}</button></div></div>
        <div class="field"><label class="label" for="load-${i}">${unit}</label>
          <input id="load-${i}" class="load" type="number" inputmode="decimal" step="${ex.unit === 'kg' ? '0.5' : '5'}" min="0" placeholder="–" value="${s.load ?? ''}" data-load="${i}"></div>
      </div>
      <div class="effort" role="radiogroup" aria-label="How did set ${i + 1} feel?">${SET_EFFORT.map((e) => `<button role="radio" aria-checked="${s.effort === e.key}" class="chip ${s.effort === e.key ? 'selected' : ''} e-${e.key}" data-action="effort" data-set="${i}" data-v="${e.key}">${e.label}</button>`).join('')}</div>
      <button class="btn ${s.done ? 'secondary' : 'primary'} block" data-action="set-done" data-set="${i}">${s.done ? 'Undo' : `Log set ${i + 1}`}</button>
    </div>`;
  }).join('')}</div>`;
}

function coreBody(it, ex) {
  return `<div class="sets">${it.sets.map((s, i) => `<div class="set compact ${s.done ? 'done' : ''}">
      <strong>Set ${i + 1}</strong>
      <div class="stepper" role="group" aria-label="Reps for set ${i + 1}">
        <button class="icon-btn" data-action="reps" data-set="${i}" data-delta="-1" aria-label="Fewer reps">${ICON.minus}</button>
        <output>${s.reps}${ex.perSide ? '<small>/side</small>' : ''}</output>
        <button class="icon-btn" data-action="reps" data-set="${i}" data-delta="1" aria-label="More reps">${ICON.plus}</button></div>
      <button class="btn ${s.done ? 'secondary' : 'primary'} small" data-action="set-done" data-set="${i}" aria-label="${s.done ? 'Undo' : 'Log'} set ${i + 1}">${s.done ? 'Undo' : ICON.check}</button>
    </div>`).join('')}</div>`;
}

function timedBody(it, idx) {
  const next = it.sets.findIndex((s) => !s.done);
  const running = timer.kind === 'work-set' && timer.ctx && timer.ctx.idx === idx;
  const label = running ? fmtClock(timerRemaining()) : next === -1 ? 'Done' : fmtClock(it.sets[next].seconds);
  return `${ring('work-set', label, next === -1 ? 'All sets done' : `Set ${next + 1} of ${it.sets.length}`)}
    <div class="row center gap">
      ${running ? `<button class="btn secondary" data-action="timer-toggle">${timer.running ? 'Pause' : 'Resume'}</button><button class="btn text" data-action="timer-cancel">Cancel</button>`
      : next === -1 ? '' : `<button class="btn primary big" data-action="timed-start" data-set="${next}">Start ${it.sets[next].seconds} s</button>`}
    </div>
    <div class="set-pills">${it.sets.map((s, i) => `<button class="pill ${s.done ? 'done' : ''}" data-action="set-done" data-set="${i}" aria-pressed="${s.done}">Set ${i + 1}${s.done ? ' ✓' : ''}</button>`).join('')}</div>
    <p class="small muted center">Tap a set to mark it done without the timer.</p>`;
}

function continuousBody(it, ex, idx) {
  const running = timer.kind === 'work-item' && timer.ctx && timer.ctx.idx === idx;
  const label = running ? fmtClock(timerRemaining()) : it.done ? 'Done' : fmtClock(it.minutes * 60);
  return `${ring('work-item', label, it.done ? 'Complete' : `${it.minutes} minutes`)}
    <div class="row center gap">
      ${running ? `<button class="btn secondary" data-action="timer-toggle">${timer.running ? 'Pause' : 'Resume'}</button>`
      : it.done ? `<button class="btn text" data-action="item-undo">Undo</button>` : `<button class="btn primary big" data-action="item-start">Start timer</button>`}
      ${it.done ? '' : `<button class="btn secondary" data-action="item-done">Mark done</button>`}
    </div>
    ${ex.steps ? `<ol class="steps">${ex.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}`;
}

function afterSetDone(idx) {
  const a = state.active;
  const it = a.items[idx];
  const remaining = it.sets.some((s) => !s.done);
  if (remaining && it.rest) startTimer('rest', it.rest);
  renderOverlay();
}

/* ----- Swim run ----- */
function swimElapsed(a) {
  const sw = a.sw;
  return (sw.acc + (sw.running ? Date.now() - sw.since : 0)) / 1000;
}

function renderSwimRun(a) {
  const S = a.short ? SHORT_SWIM : SWIM_WEEKS[a.planWeek];
  const sw = a.sw;
  return `<div class="session swim">
    ${sessionHeader(`Swim · Week ${a.planWeek}`)}
    <main class="s-body">
      <p class="eyebrow">Olympic pool · about ${S.minutes} min</p>
      <h2 tabindex="-1">${esc(S.title)}</h2>
      <div class="stopwatch"><span class="big-time" role="timer" data-elapsed>${fmtClock(swimElapsed(a))}</span>
        <button class="btn ${sw.running ? 'secondary' : 'primary swim-btn'} big" data-action="swim-toggle">${sw.running ? 'Pause' : sw.acc ? 'Resume' : 'Start stopwatch'}</button></div>
      ${guideButton('swim', 'Swimming')}
      <ol class="checklist">${S.steps.map((s, i) => `<li><label class="check"><input type="checkbox" data-swim-step="${i}" ${a.steps[i] ? 'checked' : ''}><span>${esc(s)}</span></label></li>`).join('')}</ol>
      <div class="banner warn small">${ICON.alert}<p>Swim only with a lifeguard on duty. Stand up and rest at any time. Breathlessness in the water is a signal to stop.</p></div>
    </main>
    <footer class="s-foot"><button class="btn primary grow" data-action="to-finish">Finish swim</button></footer>
  </div>`;
}

/* ----- Finish and summary ----- */
function renderFinish() {
  const a = state.active;
  const f = ui.finish;
  const autoMin = Math.max(1, Math.round((a.type === 'swim' ? swimElapsed(a) : (Date.now() - a.startedAt) / 1000) / 60));
  if (f.minutes === null) f.minutes = autoMin;
  return `<div class="session finish">
    <header class="s-head"><button class="icon-btn" data-action="back-to-run" aria-label="Back to session">${ICON.chevL}</button><div class="s-title"><strong>How did it go?</strong></div><span class="s-spacer"></span></header>
    <main class="s-body">
      <h2 tabindex="-1">Rate the whole session</h2>
      <p class="muted small">Use the talk test. This number drives your progression.</p>
      <div class="rpe-grid" role="radiogroup" aria-label="Session effort from 1 to 10">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => `<button role="radio" aria-checked="${f.rpe === v}" class="rpe r${v} ${f.rpe === v ? 'selected' : ''}" data-action="rpe" data-v="${v}">${v}</button>`).join('')}</div>
      <p class="rpe-label" aria-live="polite">${f.rpe ? `<strong>${f.rpe}</strong> · ${esc(RPE_LABELS[f.rpe])}` : 'Tap a number'}</p>
      <div class="field-row">
        <span><strong>Any pain or discomfort?</strong></span>
        <div class="seg" role="radiogroup" aria-label="Any pain or discomfort">
          <button role="radio" aria-checked="${!f.pain}" class="${!f.pain ? 'on' : ''}" data-action="finish-pain" data-v="0">No</button>
          <button role="radio" aria-checked="${f.pain}" class="${f.pain ? 'on' : ''}" data-action="finish-pain" data-v="1">Yes</button></div>
      </div>
      <div class="grid2">
        <label class="field"><span class="label">Minutes</span><input type="number" inputmode="numeric" min="1" max="300" value="${f.minutes}" data-finish="minutes"></label>
        ${a.type === 'swim' ? `<label class="field"><span class="label">Distance (m, optional)</span><input type="number" inputmode="numeric" min="0" step="25" value="${esc(f.meters)}" data-finish="meters"></label>` : ''}
      </div>
      <label class="field"><span class="label">Notes (optional)</span><textarea rows="3" maxlength="500" placeholder="Energy, sleep, which machines were busy…" data-finish="note">${esc(f.note)}</textarea></label>
    </main>
    <footer class="s-foot"><button class="btn primary grow" data-action="save-session" ${f.rpe ? '' : 'disabled'}>Save session</button></footer>
  </div>`;
}

function renderSummary() {
  const s = ui.summary;
  if (!s) return '';
  return `<div class="session summary">
    <main class="s-body center">
      <div class="burst">${ICON.check}</div>
      <h2 tabindex="-1">Session saved</h2>
      <p class="muted">${esc(s.title)} · ${esc(fmtDate(s.date))}</p>
      <section class="stats">
        <div class="stat"><span class="stat-num">${s.minutes}</span><span class="stat-label">Minutes</span></div>
        <div class="stat"><span class="stat-num">${s.sets}</span><span class="stat-label">${s.type === 'swim' ? 'Steps' : 'Sets'}</span></div>
        <div class="stat"><span class="stat-num">${s.rpe}</span><span class="stat-label">Effort</span></div>
      </section>
      ${s.decision ? `<div class="banner ${s.decision.action === 'advance' || s.decision.action === 'complete' ? 'good' : 'warn'}">${ICON.flame}<p>${esc(decisionText(s.decision))}</p></div>`
      : s.counted ? `<p>Plan week ${state.plan.week}: <strong>${s.progress.total} of ${SESSIONS_PER_WEEK}</strong> sessions done.</p>`
      : `<p class="small muted">This session was from a different week than your current plan week, so it is saved in history but does not move the plan.</p>`}
      ${s.pain ? `<p class="small muted">You noted some pain. Rest, and if it is still there next session, swap or skip that exercise and consider seeing a physio.</p>` : ''}
    </main>
    <footer class="s-foot"><button class="btn primary grow" data-action="summary-done">Done</button></footer>
  </div>`;
}

function saveSession() {
  const a = state.active;
  const f = ui.finish;
  if (!a || !f.rpe) return;
  const minutes = clamp(parseInt(f.minutes, 10) || 1, 1, 300);
  const log = {
    id: a.id, type: a.type, workout: a.workout || null,
    date: ymd(new Date(a.startedAt)), startedAt: a.startedAt, endedAt: Date.now(),
    durationMin: minutes, planWeek: a.planWeek, run: a.run,
    sessionRpe: f.rpe, pain: !!(f.pain || (a.items && a.items.some((i) => i.pain))),
    note: String(f.note || '').trim().slice(0, 500)
  };
  let setsDone = 0;
  if (a.type === 'gym') {
    log.exercises = a.items.map((i) => {
      const sets = (i.sets || []).filter((s) => s.done).map((s) => {
        const o = {};
        if ('reps' in s) o.reps = s.reps;
        if ('load' in s) o.load = s.load === '' || s.load === null || isNaN(s.load) ? null : Number(s.load);
        if ('effort' in s) o.effort = s.effort;
        if ('seconds' in s) o.seconds = s.seconds;
        return o;
      });
      setsDone += sets.length;
      return { id: i.id, kind: i.kind, useSwap: i.useSwap, done: itemDone(i), skipped: i.skipped, pain: i.pain, repMin: i.repMin, repMax: i.repMax, sets };
    });
  } else {
    setsDone = a.steps.filter(Boolean).length;
    log.short = !!a.short;
    log.swim = { meters: f.meters ? Number(f.meters) : null, stepsDone: setsDone, stepsTotal: a.steps.length };
  }
  state.logs.push(log);
  state.active = null;
  const counted = log.planWeek === state.plan.week && log.run === state.plan.run;
  const decision = counted ? evaluateProgression() : null;
  if (decision) decision.seen = true;
  if (state.plan.lastDecision && decision) state.plan.lastDecision.seen = true;
  save();
  stopTimer();
  releaseWakeLock();
  ui.summary = { title: logTitle(log), date: log.date, minutes, sets: setsDone, rpe: log.sessionRpe, decision, counted, progress: weekProgress(), pain: log.pain, type: log.type };
  ui.screen = 'summary';
  renderOverlay();
  setTimeout(() => $('#overlay h2')?.focus(), 50);
}

/* ================= Form guidance: weight banner, mistakes, video modal ================= */
function weightBanner(sug, ex) {
  const labels = { up: 'Go up: next weight', down: 'Go lighter', same: 'Suggested weight', info: 'Weight guide' };
  const unit = ex.unit === 'kg' ? 'kg' : 'lb';
  const big = sug.load !== null && sug.load !== undefined
    ? `<span class="weight-big">${esc(String(sug.load))}<small>${unit}</small></span>` : '';
  return `<div class="weight-banner ${esc(sug.tone)}" role="note" aria-label="Weight suggestion">
      <span class="weight-icon">${sug.tone === 'up' ? ICON.flame : ICON.info}</span>
      <div class="weight-text"><p class="eyebrow">${esc(labels[sug.tone] || 'Weight suggestion')}</p>${big}<p>${esc(sug.text)}</p></div></div>`;
}

function mistakesBlock(ex) {
  if (!Array.isArray(ex.mistakes) || !ex.mistakes.length) return '';
  return `<div class="mistakes"><p class="mistakes-title">${ICON.alert} Common mistakes</p><ul>${ex.mistakes.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></div>`;
}

function watchFormButton(src, title) {
  return `<button type="button" class="btn secondary small watch-form" data-action="watch-form" data-src="${esc(src)}" data-title="${esc(title || 'Exercise')}">${ICON.play} Watch form</button>`;
}

let videoReturnFocus = null;
function videoDialog() {
  let dlg = $('#video-modal');
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.id = 'video-modal';
  dlg.setAttribute('aria-labelledby', 'video-title');
  document.body.appendChild(dlg);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeVideo(); }); // backdrop
  dlg.addEventListener('close', resetVideo);
  return dlg;
}

function resetVideo() {
  const v = $('#video-modal video');
  if (v) { v.pause(); try { v.currentTime = 0; } catch (_) { /* not loaded yet */ } }
  if (videoReturnFocus && document.contains(videoReturnFocus)) { try { videoReturnFocus.focus({ preventScroll: true }); } catch (_) { /* ignore */ } }
  videoReturnFocus = null;
}

function openVideo(src, title) {
  if (!src || !/^(\.\/)?videos\/[\w-]+\.mp4$/.test(src)) return;
  const dlg = videoDialog();
  videoReturnFocus = document.activeElement;
  dlg.innerHTML = `<div class="video-inner">
      <div class="video-head"><h2 id="video-title">${esc(title || 'Exercise')} · form</h2>
        <button type="button" class="icon-btn" data-action="close-video" aria-label="Close video">${ICON.close}</button></div>
      <video src="${esc(src)}" controls playsinline webkit-playsinline preload="metadata" muted loop></video>
      <p class="small muted video-note">Watch the movement, then match your own pace. Close to go back to your session.</p></div>`;
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  const v = dlg.querySelector('video');
  const p = v && v.play();
  if (p && p.catch) p.catch(() => { /* autoplay blocked: the user taps play */ });
}

function closeVideo() {
  const dlg = $('#video-modal');
  if (!dlg) return;
  resetVideo();
  if (dlg.open) { if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open'); }
}

/* ================= Sheet (modal dialog) ================= */
let sheetActions = [];
function openSheet({ title, text, actions }) {
  const dlg = $('#sheet');
  sheetActions = actions;
  dlg.innerHTML = `<form method="dialog" class="sheet-inner"><h2 id="sheet-title">${esc(title)}</h2>${text ? `<p class="muted">${esc(text)}</p>` : ''}
    <div class="sheet-actions">${actions.map((a, i) => `<button type="button" class="btn ${a.kind || 'secondary'} block" data-sheet="${i}">${esc(a.label)}</button>`).join('')}</div></form>`;
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
}
function closeSheet() {
  const dlg = $('#sheet');
  if (dlg.open) { if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open'); }
}

function showExerciseInfo(id, useSwap) {
  const ex = EXERCISES[id];
  if (!ex) return;
  const dlg = $('#sheet');
  sheetActions = [{ label: 'Close', kind: 'primary', run: () => {} }];
  const cues = useSwap ? [`Floor version: ${ex.swap}.`] : ex.cues;
  dlg.innerHTML = `<div class="sheet-inner"><p class="eyebrow">${esc(useSwap ? 'Floor' : ex.equip)}</p><h2 id="sheet-title">${esc(exName(id, useSwap))}</h2>
    ${ex.kind === 'routine' ? '' : muscleLine(useSwap ? `swap:${id}` : id)}
    <ul class="bullets">${cues.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
    ${ex.steps ? `<ol class="steps">${ex.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    ${!useSwap ? mistakesBlock(ex) : ''}
    ${guideButton(useSwap ? `swap:${id}` : id, exName(id, useSwap))}
    ${!useSwap && ex.video ? watchFormButton(ex.video, exName(id, useSwap)) : ''}
    ${ex.swap && !useSwap ? `<p class="small muted">Alternative: ${esc(ex.swap)}</p>${guideButton(`swap:${id}`, ex.swap, 'See it in 3D')}` : ''}
    <div class="sheet-actions"><button type="button" class="btn primary block" data-sheet="0">Close</button></div></div>`;
  dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
}

/* ================= Toast and announcements ================= */
let toastTimer = null;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}
function announce(msg) {
  const el = $('#sr-live');
  el.textContent = '';
  setTimeout(() => { el.textContent = msg; }, 30);
}

/* ================= Backup ================= */
async function shareOrDownload(filename, text, mime, noShare) {
  const blob = new Blob([text], { type: mime });
  if (!noShare) try {
    const file = new File([blob], filename, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: filename });
      return true;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return false;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}

async function exportJson() {
  const payload = { app: 'osho-gym-guide', version: APP_VERSION, exportedAt: new Date().toISOString(), state: { ...state, active: null } };
  const ok = await shareOrDownload(`osho-gym-backup-${ymd()}.json`, JSON.stringify(payload, null, 2), 'application/json');
  if (ok) { state.lastBackupAt = Date.now(); save(); toast('Backup saved'); render(); }
}

async function exportCsv() {
  const rows = [['date', 'type', 'workout', 'plan_week', 'minutes', 'session_rpe', 'pain', 'exercise', 'set', 'reps', 'load', 'seconds', 'effort', 'note']];
  for (const l of state.logs) {
    const base = [l.date, l.type, l.workout || '', l.planWeek, l.durationMin || '', l.sessionRpe || '', l.pain ? 'yes' : 'no'];
    const ex = (l.exercises || []).filter((e) => e.sets && e.sets.length);
    if (!ex.length) rows.push([...base, '', '', '', '', '', '', l.note || '']);
    for (const e of ex) e.sets.forEach((s, i) => rows.push([...base, exName(e.id, e.useSwap), i + 1, s.reps ?? '', s.load ?? '', s.seconds ?? '', s.effort ?? '', i === 0 ? l.note || '' : '']));
  }
  const csv = rows.map((r) => r.map((v) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n');
  await shareOrDownload(`osho-gym-history-${ymd()}.csv`, csv, 'text/csv');
}

function importFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let data;
    try { data = JSON.parse(reader.result); } catch { toast('That file is not a valid backup.'); return; }
    if (!data || data.app !== 'osho-gym-guide' || !data.state || !Array.isArray(data.state.logs)) { toast('That file is not an Osho Gym Guide backup.'); return; }
    const when = data.exportedAt ? new Date(data.exportedAt).toLocaleDateString() : 'an unknown date';
    openSheet({
      title: 'Restore this backup?',
      text: `It has ${data.state.logs.length} sessions, saved on ${when}. This replaces everything on this phone.`,
      actions: [
        { label: 'Restore', kind: 'primary', run: () => { state = merge(DEFAULT_STATE(), data.state); state.active = null; state.onboarded = true; save(); render(); toast('Backup restored'); } },
        { label: 'Cancel', run: () => {} }
      ]
    });
  };
  reader.readAsText(file);
}

/* ================= Actions ================= */
const actions = {
  'tab': (el) => { ui.tab = el.dataset.tab; render(); window.scrollTo(0, 0); $('#view').focus({ preventScroll: true }); },
  'dismiss-decision': () => { if (state.plan.lastDecision) state.plan.lastDecision.seen = true; save(); render(); },
  'resume': () => openSession(),
  'start-gym': (el) => startGym(el.dataset.letter, Number(el.dataset.week)),
  'start-swim': (el) => startSwim(Number(el.dataset.week), el.dataset.short === '1'),
  'add-calendar': async () => { await shareOrDownload('osho-gym-reminders.ics', buildIcs(), 'text/calendar', true); toast('Open the file and tap Add All to add the reminders to Calendar'); },
  'plan-week': (el) => { ui.planView = Number(el.dataset.week); render(); },
  'ex-info': (el) => showExerciseInfo(el.dataset.id, el.dataset.swap === '1'),
  'watch-form': (el) => openVideo(el.dataset.src, el.dataset.title),
  'close-video': () => closeVideo(),
  ...guideActions,

  // Session navigation
  'goto': (el) => { const a = state.active; if (timer.kind && timer.kind !== 'rest') stopTimer(); a.idx = Number(el.dataset.idx); save(); renderOverlay(); },
  'prev': () => { const a = state.active; if (a.idx > 0) { if (timer.kind !== 'rest') stopTimer(); a.idx--; save(); renderOverlay(); } },
  'next': () => { const a = state.active; if (timer.kind !== 'rest') stopTimer(); if (a.idx < a.items.length - 1) a.idx++; save(); renderOverlay(); $('#overlay h2')?.focus(); },
  'skip': () => { const a = state.active; a.items[a.idx].skipped = true; if (timer.kind !== 'rest') stopTimer(); if (a.idx < a.items.length - 1) { a.idx++; save(); renderOverlay(); } else { save(); actions['to-finish'](); } },
  'to-finish': () => { stopTimer(); if (state.active && state.active.type === 'swim') pauseSwim(); ui.screen = 'finish'; renderOverlay(); $('#overlay h2')?.focus(); },
  'back-to-run': () => { ui.screen = 'run'; renderOverlay(); },
  'session-menu': () => openSheet({
    title: 'Leave this session?',
    text: 'Your progress so far is kept until you finish or discard it.',
    actions: [
      { label: 'Keep going', kind: 'primary', run: () => {} },
      { label: 'Finish now and log it', run: () => actions['to-finish']() },
      { label: 'Pause and go back', run: () => { if (state.active && state.active.type === 'swim') pauseSwim(); closeSession(); } },
      { label: 'Discard session', kind: 'danger', run: () => { state.active = null; save(); closeSession(); toast('Session discarded'); } }
    ]
  }),

  // Sets
  'reps': (el) => { const it = curItem(); const s = it.sets[Number(el.dataset.set)]; s.reps = clamp((s.reps || 0) + Number(el.dataset.delta), 0, 50); save(); renderOverlay(); },
  'effort': (el) => { const s = curItem().sets[Number(el.dataset.set)]; s.effort = s.effort === el.dataset.v ? null : el.dataset.v; save(); renderOverlay(); },
  'set-done': (el) => {
    const it = curItem();
    const i = Number(el.dataset.set);
    const s = it.sets[i];
    s.done = !s.done;
    if (timer.kind === 'work-set') stopTimer();
    save();
    if (s.done) { unlockAudio(); afterSetDone(state.active.idx); } else renderOverlay();
  },
  'toggle-pain': () => { const it = curItem(); it.pain = !it.pain; save(); renderOverlay(); },
  'timed-start': (el) => { unlockAudio(); const it = curItem(); const i = Number(el.dataset.set); startTimer('work-set', it.sets[i].seconds, { idx: state.active.idx, set: i }); renderOverlay(); },
  'item-start': () => { unlockAudio(); const it = curItem(); startTimer('work-item', it.minutes * 60, { idx: state.active.idx }); renderOverlay(); },
  'item-done': () => { const it = curItem(); it.done = true; if (timer.kind === 'work-item') stopTimer(); save(); renderOverlay(); },
  'item-undo': () => { const it = curItem(); it.done = false; save(); renderOverlay(); },
  'timer-toggle': () => { if (timer.running) pauseTimer(); else resumeTimer(); updateTimerDom(); },
  'timer-cancel': () => { stopTimer(); renderOverlay(); },
  'rest-add': () => { addTime(15); updateTimerDom(); },
  'rest-skip': () => { stopTimer(); renderOverlay(); },

  // Swim
  'swim-toggle': () => { unlockAudio(); const sw = state.active.sw; if (sw.running) pauseSwim(); else { sw.running = true; sw.since = Date.now(); } save(); renderOverlay(); },

  // Finish
  'rpe': (el) => { ui.finish.rpe = Number(el.dataset.v); renderOverlay(); },
  'finish-pain': (el) => { ui.finish.pain = el.dataset.v === '1'; renderOverlay(); },
  'save-session': () => saveSession(),
  'summary-done': () => { ui.summary = null; ui.tab = 'today'; closeSession(); },

  // Onboarding
  'ob-next': () => { ui.ob.step++; renderOverlay(); $('#overlay .ob-body')?.scrollTo(0, 0); },
  'ob-back': () => { ui.ob.step = Math.max(0, ui.ob.step - 1); renderOverlay(); },
  'ob-answer': (el) => { ui.ob.answers[Number(el.dataset.i)] = el.dataset.v === '1'; renderOverlay(); },
  'ob-pp': (el) => { ui.ob.pp = el.dataset.v === '1'; renderOverlay(); },
  'ob-finish': () => {
    state.onboarded = true;
    state.health = { answeredAt: Date.now(), anyYes: ui.ob.answers.some((x) => x === true), acknowledged: ui.ob.ack };
    state.settings.skipPowerPlate = !!ui.ob.pp;
    save();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    ui.overlay = null;
    render();
    toast('Your plan is ready');
  },
  'redo-health': () => { ui.ob = { step: 1, answers: [], ack: false, pp: null }; ui.overlay = 'onboarding'; renderOverlay(); },

  // Settings
  'cycle-day': (el) => {
    const d = Number(el.dataset.day);
    const order = ['rest', 'gym', 'light'];
    const cur = state.settings.schedule[d] || 'rest';
    const nxt = order[(order.indexOf(cur) + 1) % order.length];
    if (nxt === 'rest') delete state.settings.schedule[d]; else state.settings.schedule[d] = nxt;
    save();
    if (ui.overlay === 'onboarding') renderOverlay(); else render();
    $(`[data-action="cycle-day"][data-day="${d}"]`)?.focus();
  },
  'week-adjust': (el) => {
    const to = clamp(state.plan.week + Number(el.dataset.delta), 1, TOTAL_WEEKS);
    openSheet({
      title: `Move to week ${to}?`,
      text: 'Sessions already logged in the current week will not count towards the new week.',
      actions: [
        { label: `Move to week ${to}`, kind: 'primary', run: () => { setPlanWeek(to, { action: 'manual', from: state.plan.week, to }); state.plan.lastDecision.seen = true; save(); render(); toast(`Plan set to week ${to}`); } },
        { label: 'Cancel', run: () => {} }
      ]
    });
  },
  'export-json': () => exportJson(),
  'export-csv': () => exportCsv(),
  'import': () => $('#import-file').click(),
  'delete-log': (el) => openSheet({
    title: 'Delete this session?',
    text: 'This cannot be undone.',
    actions: [
      { label: 'Delete', kind: 'danger', run: () => { state.logs = state.logs.filter((l) => l.id !== el.dataset.id); save(); render(); toast('Session deleted'); } },
      { label: 'Cancel', run: () => {} }
    ]
  }),
  'reset': () => openSheet({
    title: 'Erase all data?',
    text: 'This deletes your history, settings and progress from this phone. Save a backup first if you might want it later.',
    actions: [
      { label: 'Save a backup first', kind: 'primary', run: () => exportJson() },
      { label: 'Erase everything', kind: 'danger', run: () => { localStorage.removeItem(STORE_KEY); localStorage.removeItem(LEGACY_KEY); state = DEFAULT_STATE(); state.legacyImported = 0; ui.ob = { step: 0, answers: [], ack: false, pp: null }; ui.overlay = 'onboarding'; ui.tab = 'today'; render(); } },
      { label: 'Cancel', run: () => {} }
    ]
  })
};

function curItem() { return state.active.items[state.active.idx]; }
function pauseSwim() { const sw = state.active.sw; if (sw.running) { sw.acc += Date.now() - sw.since; sw.running = false; sw.since = null; save(); } }

/* ================= Event wiring ================= */
document.addEventListener('click', (e) => {
  const sheetBtn = e.target.closest('[data-sheet]');
  if (sheetBtn) {
    const act = sheetActions[Number(sheetBtn.dataset.sheet)];
    closeSheet();
    if (act && act.run) act.run();
    return;
  }
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.action];
  if (fn) { if (el.tagName !== 'INPUT') e.preventDefault(); fn(el, e); }
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.matches('[data-setting]')) {
    const key = t.dataset.setting;
    if (t.type === 'time' && !/^\d\d:\d\d$/.test(t.value)) { t.value = state.settings[key]; return; }
    state.settings[key] = t.type === 'checkbox' ? t.checked : t.value;
    save();
    if (key === 'theme') applyTheme();
    if (key === 'sound' && t.checked) { unlockAudio(); beep(880, 0.1); }
    if (key === 'vibrate' && t.checked && canVibrate()) navigator.vibrate(120);
    return;
  }
  if (t.matches('[data-load]') && state.active) {
    const s = curItem().sets[Number(t.dataset.load)];
    s.load = t.value === '' ? null : Number(t.value);
    save();
    return;
  }
  if (t.matches('[data-day-check]')) {
    dayState()[t.dataset.dayCheck] = t.checked;
    save();
    if (t.checked) toast('Nice, ticked off');
    render();
    return;
  }
  if (t.matches('[data-swim-step]') && state.active) {
    state.active.steps[Number(t.dataset.swimStep)] = t.checked;
    save();
    return;
  }
  if (t.matches('[data-action="ob-ack"]')) { ui.ob.ack = t.checked; renderOverlay(); return; }
  if (t.id === 'import-file' && t.files && t.files[0]) { importFile(t.files[0]); t.value = ''; }
});

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.matches('[data-finish]')) ui.finish[t.dataset.finish] = t.value;
  if (t.matches('[data-load]') && state.active) {
    const s = curItem().sets[Number(t.dataset.load)];
    s.load = t.value === '' ? null : Number(t.value);
  }
});

$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    tick();
    if (state.active && ui.overlay === 'session') requestWakeLock();
  }
});

document.addEventListener('pointerdown', unlockAudio, { passive: true });

/* ================= Service worker and updates ================= */
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (refreshing) return; refreshing = true; location.reload(); });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const offer = (worker) => {
      const b = $('#update-banner');
      b.hidden = false;
      $('#update-btn').onclick = () => worker.postMessage({ type: 'SKIP_WAITING' });
    };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      if (!w) return;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
    setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
  }).catch((err) => console.warn('Service worker registration failed', err));
}

/* ================= Boot ================= */
function boot() {
  checkGap();
  if (!state.onboarded) { ui.overlay = 'onboarding'; ui.ob = { step: 0, answers: [], ack: false, pp: null }; }
  render();
  if (state.active && state.onboarded) {
    // A session was in progress when the app closed; offer to resume from Today.
    toast('You have a session in progress');
  }
  registerSW();
  setTimeout(saveModels, 4000); // after the first screen is up
}

boot();
