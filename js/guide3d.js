/* Osho Gym Guide – 3D exercise guides.
 * The viewer dialog, and saving the 3D files on the phone for offline use.
 * Movements are chosen in GUIDES_3D (data.js); js/clips.js and js/player3d.js are
 * built by tools/3d/build.mjs. Uses the helpers in app.js, so nothing runs on load. */
'use strict';

const MODELS_CACHE = 'osho3d-1';   // same name in sw.js
const SPEEDS_3D = [[1, '1×'], [0.5, '½×'], [0.25, '¼×']];
const MUSCLE_NAMES = {
  'Front Delts': 'Front shoulders', 'Side Delts': 'Side shoulders', 'Rear Delts': 'Rear shoulders',
  'Lats': 'Side back (lats)', 'Upper Back': 'Upper back', 'Lower Back': 'Lower back', 'Traps': 'Upper shoulders (traps)',
  'Core': 'Abs and core', 'Obliques': 'Side waist (obliques)', 'Glutes': 'Glutes', 'Abductors': 'Outer hips', 'Adductors': 'Inner thighs',
  'Quads': 'Front thighs (quads)', 'Hamstrings': 'Back thighs (hamstrings)', 'Hip Flexors': 'Front of the hips', 'Tibialis': 'Shins'
};
const MAIN_SHARE = 0.75;   // a muscle that does at least this much of the work is a main one
const muscleName = (m) => MUSCLE_NAMES[m] || m;

function guideButton(key, title, label) {
  if (!GUIDES_3D[key]) return '';
  return `<button type="button" class="btn secondary small watch-form" data-action="guide-3d" data-guide="${esc(key)}" data-title="${esc(title)}">${ICON.play} ${esc(label || '3D guide')}</button>`;
}

/* One line for the exercise card: "Works: glutes. Helped by: abs and core." */
function muscleLine(key) {
  const g = (GUIDES_3D[key] || [])[0];
  if (!g) return '';
  const { muscles } = CLIPS_3D.clips[g.clip];
  const names = (list) => list.map((m) => muscleName(m[0]).toLowerCase()).join(', ');
  const main = muscles.filter((m) => m[1] >= MAIN_SHARE);
  const rest = muscles.filter((m) => m[1] < MAIN_SHARE);
  return `<p class="small muscle-line"><strong>Works:</strong> ${esc(names(main))}.${rest.length ? ` <strong>Helped by:</strong> ${esc(names(rest))}.` : ''}</p>`;
}

/* ================= Viewer ================= */
const g3 = { player: null, making: null, list: [], idx: 0, title: '', mistake: -1, wrong: true, muscle: 0, speed: 1, request: 0, returnFocus: null };

function guideDialog() {
  let dlg = $('#guide-modal');
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.id = 'guide-modal';
  dlg.setAttribute('aria-labelledby', 'guide-title');
  // The canvas stays in the page: iPhone allows only a few 3D canvases at once.
  dlg.innerHTML = `<div class="video-inner">
    <div class="video-head"><h2 id="guide-title"></h2>
      <button type="button" class="icon-btn" data-action="guide-close" aria-label="Close 3D guide">${ICON.close}</button></div>
    <div id="guide-tabs"></div>
    <div class="guide-stage"><canvas id="guide-canvas" role="img"></canvas><p id="guide-status" role="status"></p></div>
    <input type="range" id="guide-seek" min="0" max="100" value="0" aria-label="Position in the movement">
    <div id="guide-controls"></div></div>`;
  document.body.appendChild(dlg);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeGuide(); });
  dlg.addEventListener('close', guideClosed);
  $('#guide-seek').addEventListener('input', (e) => {
    if (!g3.player) return;
    if (g3.player.playing) { g3.player.pause(); renderGuideControls(); }
    g3.player.seek(Number(e.target.value));
  });
  $('#guide-canvas').addEventListener('webglcontextrestored', () => { if (g3.player) g3.player.seek(g3.player.frame); });
  return dlg;
}

function openGuide(key, title) {
  if (!GUIDES_3D[key]) return;
  const dlg = guideDialog();
  g3.returnFocus = document.activeElement;
  g3.list = GUIDES_3D[key];
  g3.title = title;
  if (!dlg.open) dlg.showModal();
  showGuide(0);
}

async function guidePlayer() {
  if (g3.player) return g3.player;
  g3.making ||= import('./player3d.js').then(({ ExercisePlayer }) => {
    const seek = $('#guide-seek');
    g3.player = new ExercisePlayer($('#guide-canvas'), { data: 'models', onFrame: (f) => { seek.value = f; } });
    return g3.player;
  });
  try { return await g3.making; } catch (e) { g3.making = null; throw e; }
}

async function showGuide(idx) {
  const g = g3.list[idx];
  const request = ++g3.request;
  Object.assign(g3, { idx, mistake: -1, wrong: true, muscle: 0 });
  $('#guide-title').textContent = g3.title;
  $('#guide-tabs').innerHTML = g3.list.length < 2 ? '' : `<div class="chips scroll">${g3.list.map((x, i) => guideChip('guide-tab', i, x.label, i === idx)).join('')}</div>`;
  $('#guide-canvas').setAttribute('aria-label', `${g.label}: 3D animation. Drag to turn, pinch to zoom.`);
  $('#guide-canvas').style.visibility = 'hidden';
  $('#guide-seek').disabled = true;
  $('#guide-status').textContent = 'Loading 3D guide…';
  $('#guide-controls').innerHTML = '';
  try {
    const player = await guidePlayer();
    if (request !== g3.request) return;
    const shown = await player.load(g.clip, state.settings.body3d, CLIPS_3D.clips[g.clip].muscles.map((m) => m[1]));
    if (!shown || request !== g3.request) return;
    player.speed = g3.speed;
    $('#guide-canvas').style.visibility = '';
    $('#guide-status').textContent = '';
    $('#guide-seek').max = player.frames - 1;
    $('#guide-seek').disabled = false;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) player.pause(); else player.play();
  } catch (e) {
    if (request !== g3.request) return;
    console.warn('3D guide failed', e);
    $('#guide-status').textContent = navigator.onLine
      ? 'The 3D guide could not be shown on this phone. Follow the written steps instead.'
      : 'This 3D guide is not saved on your phone yet. Open the app once with internet to save it.';
  }
  renderGuideControls();
}

const guideChip = (action, v, label, on) => `<button type="button" class="chip ${on ? 'selected' : ''}" data-action="${action}" data-v="${v}" aria-pressed="${on}">${esc(label)}</button>`;

function muscleChips(muscles, stretch) {
  const chips = (keep) => muscles.map((m, i) => (keep(m) ? guideChip('guide-muscle', i + 1, muscleName(m[0]), g3.muscle === i + 1) : '')).join('');
  const all = guideChip('guide-muscle', 0, 'All', g3.muscle === 0);
  const helpers = chips((m) => m[1] < MAIN_SHARE);
  return `<p class="label">${stretch ? 'Muscles stretched' : 'Main muscles'}</p>
    <div class="chips wrap">${all}${chips((m) => stretch || m[1] >= MAIN_SHARE)}</div>
    ${helpers && !stretch ? `<p class="label">Helping muscles</p><div class="chips wrap">${helpers}</div>` : ''}`;
}

function renderGuideControls() {
  const g = g3.list[g3.idx];
  const { muscles, mistakes } = CLIPS_3D.clips[g.clip];
  const body = state.settings.body3d;
  const ready = !$('#guide-seek').disabled;
  $('#guide-controls').innerHTML = `${ready ? `
    <div class="guide-row"><button type="button" class="btn primary small" data-action="guide-play">${g3.player.playing ? 'Pause' : 'Play'}</button>
      <div class="chips" role="group" aria-label="Speed">${SPEEDS_3D.map(([v, l]) => guideChip('guide-speed', v, l, g3.speed === v)).join('')}</div></div>
    ${g3.mistake < 0 ? (g.note ? `<p class="small guide-note">${esc(g.note)}</p>` : '') : `<div class="guide-verdict ${g3.wrong ? 'bad' : 'good'}"><p>${g3.wrong ? `Mistake: ${esc(mistakes[g3.mistake][2])}` : 'Done right'}</p>
      <button type="button" class="btn secondary small" data-action="guide-wrong">${g3.wrong ? 'See it done right' : 'See the mistake'}</button></div>`}
    <p class="label">Form</p>
    <div class="chips wrap">${guideChip('guide-mistake', -1, 'Correct', g3.mistake < 0)}${mistakes.map((m, i) => guideChip('guide-mistake', i, m[2], g3.mistake === i)).join('')}</div>
    ${muscleChips(muscles, g.stretch)}` : ''}
    <div class="guide-row"><span class="label">Body</span><div class="chips" role="group" aria-label="Body">${guideChip('guide-body', 'male', 'Male', body === 'male')}${guideChip('guide-body', 'female', 'Female', body === 'female')}</div></div>
    <p class="small muted">Drag to turn, pinch to zoom.</p>`;
}

function closeGuide() { const dlg = $('#guide-modal'); if (dlg && dlg.open) dlg.close(); }
function guideClosed() {
  g3.request++;
  if (g3.player) g3.player.pause();
  if (g3.returnFocus && document.contains(g3.returnFocus)) g3.returnFocus.focus({ preventScroll: true });
  g3.returnFocus = null;
}

function compareGuide() {
  const m = CLIPS_3D.clips[g3.list[g3.idx].clip].mistakes[g3.mistake];
  g3.player.compare(m ? { id: m[0], region: m[1] } : null, g3.wrong);
  renderGuideControls();
}

const guideActions = {
  'guide-3d': (el) => openGuide(el.dataset.guide, el.dataset.title),
  'guide-close': () => closeGuide(),
  'guide-tab': (el) => showGuide(Number(el.dataset.v)),
  'guide-play': () => { if (g3.player.playing) g3.player.pause(); else g3.player.play(); renderGuideControls(); },
  'guide-speed': (el) => { g3.speed = g3.player.speed = Number(el.dataset.v); renderGuideControls(); },
  'guide-mistake': (el) => { g3.mistake = Number(el.dataset.v); g3.wrong = true; compareGuide(); },
  'guide-wrong': () => { g3.wrong = !g3.wrong; compareGuide(); },
  'guide-muscle': (el) => {
    g3.muscle = Number(el.dataset.v);
    if (g3.mistake >= 0) { g3.mistake = -1; g3.player.compare(null); }
    g3.player.select(g3.muscle);
    renderGuideControls();
  },
  'guide-body': (el) => { state.settings.body3d = el.dataset.v; save(); showGuide(g3.idx); saveModels(); },
  'save-3d': () => saveModels()
};

/* ================= Offline copies ================= */
const offline3d = { running: false, again: false, done: 0, total: 0, state: 'idle' };

function offline3dText() {
  const { done, total } = offline3d;
  const size = CLIPS_3D.megabytes[state.settings.body3d];
  if (offline3d.state === 'saved') return `All 3D guides are saved on this phone and work offline (${size} MB).`;
  if (offline3d.state === 'saving') return `Saving 3D guides for offline use: ${done} of ${total} files.`;
  if (offline3d.state === 'partial') return `${done} of ${total} 3D files are saved. Connect to the internet and tap below to get the rest.`;
  if (offline3d.state === 'none') return 'This browser cannot save the 3D guides, so they need internet.';
  return `3D guides are saved on this phone the first time you open the app with internet (${size} MB).`;
}

function show3dStatus(next) {
  offline3d.state = next;
  const el = $('#offline3d');
  if (el) el.textContent = offline3dText();
}

/* Fetches whatever is missing for the chosen body, so a broken download carries on next time. */
async function saveModels() {
  if (offline3d.running) { offline3d.again = true; return; }
  if (!('caches' in window)) { show3dStatus('none'); return; }
  offline3d.running = true;
  try {
    const cache = await caches.open(MODELS_CACHE);
    const have = new Set((await cache.keys()).map((r) => r.url));
    const urls = CLIPS_3D.files[state.settings.body3d].map((f) => new URL(`models/${f}`, location.href).href);
    const missing = urls.filter((u) => !have.has(u));
    offline3d.total = urls.length;
    offline3d.done = urls.length - missing.length;
    if (missing.length) show3dStatus('saving');
    let failed = false;
    await Promise.all([0, 1, 2, 3].map(async () => {
      while (missing.length && !failed) {
        const url = missing.shift();
        try {
          const res = await fetch(url);
          if (!res.ok) throw new Error(`${res.status} for ${url}`);
          await cache.put(url, res);
          offline3d.done++;
          show3dStatus('saving');
        } catch (e) { failed = true; console.warn('3D file not saved', e); }
      }
    }));
    if (!failed) {   // files that an update no longer uses
      const used = new Set([...CLIPS_3D.files.male, ...CLIPS_3D.files.female].map((f) => new URL(`models/${f}`, location.href).href));
      await Promise.all([...have].filter((u) => !used.has(u)).map((u) => cache.delete(u)));
    }
    show3dStatus(failed ? 'partial' : 'saved');
  } catch (e) {
    console.warn('3D guides not saved', e);
    show3dStatus('partial');
  }
  offline3d.running = false;
  if (offline3d.again) { offline3d.again = false; saveModels(); }
}
