(function () {
'use strict';
const PT = window.PT = { views: {} };

/* ---------- dates ---------- */
const pad = n => String(n).padStart(2, '0');
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
PT.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
PT.dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
PT.today = () => PT.dstr(new Date());
PT.parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
PT.addDays = (s, n) => { const d = PT.parse(s); d.setDate(d.getDate() + n); return PT.dstr(d); };
PT.weekStart = s => { const d = PT.parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return PT.dstr(d); };
PT.dayName = s => DAYS[PT.parse(s).getDay()];
PT.niceDate = s => { const d = PT.parse(s); return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; };
PT.daysBetween = (a, b) => Math.round((PT.parse(b) - PT.parse(a)) / 86400000);

/* ---------- state ---------- */
const KEY = 'pt.v1';
function defaults() {
  return {
    v: 1, seeded: false,
    settings: { minPct: 60, maxPct: 110, poolM: 18, photoDay: 0, heightCm: '', age: '', bodyFat: '', shiftPresets: [], maxTargets: { kcal: '', p: '', c: '', f: '' }, bodyKg: '', targets: { kcal: '', p: '', c: '', f: '' }, hardKcal: '', ownOnly: false },
    sessions: [], plan: {}, logs: [], goals: [], customStretches: [], routines: [], recoveryLog: {},
    foods: [], meals: [], foodLog: {}, fuelActual: {}, journal: {}, journalLog: {}, journalDraft: '', photos: {}, regular: [], weekly: [], weeklyLog: {}, goalAreas: [], sleep: {}, mind: {}, exercises: [], quotes: [], principles: ''
  };
}
function merge(d, o) {
  const s = Object.assign({}, d.settings, o.settings || {});
  s.targets = Object.assign({}, d.settings.targets, (o.settings || {}).targets || {});
  return Object.assign(d, o, { settings: s });
}
function load() {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return merge(d, JSON.parse(raw));
  } catch (e) { console.warn('load failed', e); }
  return d;
}
PT.state = load();
PT.save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(PT.state)); return true; }
  catch (e) { alert('Could not save. Storage may be full or blocked in this browser.'); return false; }
};
PT.replaceState = obj => { PT.state = merge(defaults(), obj); PT.save(); if (PT.migrate) PT.migrate(); if (PT.migrate3) PT.migrate3(); if (PT.migrate4) PT.migrate4(); if (PT.migrate5) PT.migrate5(); if (PT.migrate6) PT.migrate6(); if (PT.migrate7) PT.migrate7(); if (PT.migrate8) PT.migrate8(); };
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }

/* ---------- tiny DOM helper (text is always inserted as text, never HTML) ---------- */
const PROPS = new Set(['value', 'checked', 'selected', 'disabled']);
PT.h = function (tag, props, ...kids) {
  const el = document.createElement(tag);
  const later = [];
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (PROPS.has(k)) later.push([k, v]);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  for (const [k, v] of later) el[k] = v;
  return el;
};
const h = PT.h;
// Replace an element's children, flattening arrays and skipping null/false (replaceChildren would print them as text).
PT.fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter(k => k != null && k !== false).map(k => k.nodeType ? k : document.createTextNode(String(k))));

/* ---------- sheets, toasts ---------- */
// Sheets stack: opening one on top of another (e.g. the food picker over the meal builder) keeps the one
// underneath; closing removes only the top one.
PT.sheet = function (title, content) {
  const root = document.getElementById('modal');
  const layer = h('div', { class: 'sheet-layer' });
  const close = () => { layer.remove(); if (!root.children.length) document.body.classList.remove('noscroll'); };
  layer.append(
    h('div', { class: 'backdrop', onclick: close }),
    h('div', { class: 'sheet' },
      h('div', { class: 'sheet-head' }, h('h3', {}, title), h('button', { class: 'x', onclick: close, 'aria-label': 'Close' }, '✕')),
      h('div', { class: 'sheet-body' }, content)));
  root.append(layer);
  document.body.classList.add('noscroll');
  return { close };
};
PT.confirm = function (msg, yesLabel, onYes) {
  const s = PT.sheet('Are you sure?', h('div', {},
    h('p', {}, msg),
    h('div', { class: 'row', style: { marginTop: '14px' } },
      h('button', { class: 'btn ghost grow', onclick: () => s.close() }, 'Cancel'),
      h('button', { class: 'btn grow', onclick: () => { s.close(); onYes(); } }, yesLabel || 'Yes'))));
};
PT.toast = m => { const t = h('div', { class: 'toast' }, m); document.body.append(t); setTimeout(() => t.remove(), 1700); };

/* ---------- reusable inputs ---------- */
PT.fmtDur = s => {
  s = Math.round(+s || 0); if (!s) return '';
  const hh = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
  return hh ? hh + ':' + pad(m) + ':' + pad(r) : m + ':' + pad(r);
};
PT.digitsToSec = d => {
  d = String(d).replace(/\D/g, '').slice(0, 6); if (!d) return 0;
  return (+(d.slice(0, -4) || 0)) * 3600 + (+(d.slice(-4, -2) || 0)) * 60 + (+d.slice(-2));
};
// Show typed digits with colons put in: 630 → 6:30, 10500 → 1:05:00. No padding while typing.
PT.fmtDigits = d => d.length <= 2 ? d : d.length <= 4 ? d.slice(0, -2) + ':' + d.slice(-2) : d.slice(0, -4) + ':' + d.slice(-4, -2) + ':' + d.slice(-2);
// type digits only: 630 becomes 6:30 (the iPhone number pad has no colon).
// While typing we only add colons; the tidy m:ss form is shown when you leave the box.
// (Re-formatting on every key used to turn "6" into "0:06", so 6-3-0 became 10:30.)
PT.durInput = (sec, onChange, ph) => {
  const inp = h('input', { type: 'text', inputmode: 'numeric', placeholder: ph || 'm:ss', value: PT.fmtDur(sec) });
  inp.addEventListener('input', () => {
    const d = inp.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 6);
    inp.value = PT.fmtDigits(d); onChange(PT.digitsToSec(d));
  });
  inp.addEventListener('blur', () => { inp.value = PT.fmtDur(PT.digitsToSec(inp.value)); });
  return inp;
};
PT.numInput = (val, onChange, ph, step) => {
  const inp = h('input', { type: 'number', inputmode: 'decimal', step: step || 'any', placeholder: ph || '', value: val === '' || val == null ? '' : val });
  inp.addEventListener('input', () => onChange(inp.value === '' ? '' : +inp.value));
  return inp;
};
PT.field = (label, input) => h('div', {}, h('label', { class: 'f' }, label), input);
PT.seg = (options, value, onChange) => {
  const wrap = h('div', { class: 'seg' });
  options.forEach(([val, label]) => {
    const b = h('button', { type: 'button', class: val === value ? 'on' : '' }, label);
    b.addEventListener('click', () => { [...wrap.children].forEach(c => c.classList.remove('on')); b.classList.add('on'); onChange(val); });
    wrap.append(b);
  });
  return wrap;
};
PT.chips = (options, selected, onChange) => {
  const wrap = h('div', {});
  options.forEach(([val, label]) => {
    const c = h('span', { class: 'chip' + (selected.includes(val) ? ' on' : '') }, label);
    c.addEventListener('click', () => {
      const i = selected.indexOf(val);
      if (i >= 0) selected.splice(i, 1); else selected.push(val);
      c.classList.toggle('on', selected.includes(val));
      onChange(selected);
    });
    wrap.append(c);
  });
  return wrap;
};
PT.bars = (values, labels, note) => {
  const max = Math.max(1, ...values);
  return h('div', {},
    h('div', { class: 'chart' }, values.map(v => h('div', { style: { height: (v / max * 100) + '%' }, title: String(v) }))),
    h('div', { class: 'chart-labels' }, labels.map(l => h('span', {}, l))),
    note ? h('div', { class: 'small muted', style: { marginTop: '6px' } }, note) : null);
};
PT.spark = points => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'spark'); svg.setAttribute('viewBox', '0 0 100 40'); svg.setAttribute('preserveAspectRatio', 'none');
  if (points.length < 2) return svg;
  const ys = points.map(p => p.y), min = Math.min(...ys), max = Math.max(...ys), span = max - min || 1;
  const d = points.map((p, i) => (i / (points.length - 1) * 100).toFixed(1) + ',' + (36 - (p.y - min) / span * 32).toFixed(1)).join(' ');
  const line = document.createElementNS(ns, 'polyline');
  line.setAttribute('points', d); line.setAttribute('fill', 'none'); line.setAttribute('stroke', 'currentColor');
  line.setAttribute('stroke-width', '2'); line.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.append(line);
  return svg;
};
// A drop box: tap the header to open/close. `key` remembers open/closed (on this phone) between visits.
// `summary` can be text or an element you update later.
PT.section = (key, title, summary, kids, cls) => {
  const s = PT.state.settings; s.dayOpen = s.dayOpen || { training: true };
  const det = h('details', { class: 'section' + (cls ? ' ' + cls : ''), open: !!s.dayOpen[key] },
    h('summary', {}, h('div', { class: 'grow' }, h('div', { class: 'sec-title' }, title),
      summary ? (summary.nodeType ? summary : h('div', { class: 'small muted' }, summary)) : null), h('span', { class: 'chev' })),
    h('div', { class: 'sec-body' }, kids));
  det.addEventListener('toggle', () => { s.dayOpen[key] = det.open; PT.save(); });
  return det;
};
PT.back = (href, label) => h('a', { class: 'back', href }, '‹ ' + (label || 'Back'));

/* ---------- line icons (drawn in code, so no image files) ---------- */
const ICONS = {
  today: 'M4 11l8-7 8 7v8.5a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19.5z',
  plan: 'M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5zM4 9.5h16M8.5 2.5v3M15.5 2.5v3M8 13.5h3',
  progress: 'M5 20v-6M12 20V9M19 20V4',
  journal: 'M6 3.5h10.5A1.5 1.5 0 0 1 18 5v15.5H7.5A1.5 1.5 0 0 1 6 19zM6 17.5h12M9.5 8h5',
  library: 'M4 4.5h4.5v15H4zM10.5 4.5H15v15h-4.5zM16.5 5.5l3.5-1 3 14.5-3.6 1',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chev: 'M9 5.5l6.5 6.5L9 18.5',
  left: 'M15 5.5L8.5 12l6.5 6.5',
  right: 'M9 5.5l6.5 6.5L9 18.5',
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  plus: 'M12 5v14M5 12h14'
};
PT.icon = (name, sw) => {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', String(sw || (name === 'more' ? 3.4 : 2))); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[name] || ''); svg.append(p);
  return svg;
};
// Progress ring: fills as things get done. Green with a tick once everything is done.
PT.ring = (done, total, size) => {
  size = size || 72; const ns = 'http://www.w3.org/2000/svg', sw = size > 80 ? 8 : 6, r = (size - sw) / 2, c = 2 * Math.PI * r;
  const full = total > 0 && done >= total, frac = total ? Math.min(1, done / total) : 0;
  const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('width', size); svg.setAttribute('height', size);
  const circ = (color, off) => { const k = document.createElementNS(ns, 'circle'); k.setAttribute('cx', size / 2); k.setAttribute('cy', size / 2); k.setAttribute('r', r);
    k.setAttribute('fill', 'none'); k.setAttribute('stroke', color); k.setAttribute('stroke-width', sw); k.setAttribute('stroke-linecap', 'round');
    if (off != null) { k.setAttribute('stroke-dasharray', c); k.setAttribute('stroke-dashoffset', off); } return k; };
  svg.append(circ('var(--line)'), circ(full ? 'var(--ok)' : 'var(--red2)', c * (1 - frac)));
  return h('div', { class: 'ring', style: { width: size + 'px', height: size + 'px' } }, svg,
    h('div', { class: 'ring-txt' }, full ? PT.icon('check', 2.6) : [h('b', {}, done + '/' + total), h('small', {}, 'done')]));
};

/* ---------- sessions, intensity ---------- */
PT.TYPES = [['strength', 'Strength'], ['run', 'Run'], ['swim', 'Swim'], ['bike', 'Bike'], ['mma', 'MMA'], ['other', 'Mixed']];
PT.typeLabel = t => (PT.TYPES.find(x => x[0] === t) || [0, 'Other'])[1];
PT.TAGS = [['chest', 'Chest'], ['back', 'Back'], ['shoulders', 'Shoulders'], ['arms', 'Arms'], ['legs', 'Legs'], ['core', 'Core'], ['run', 'Running'], ['swim', 'Swimming'], ['bike', 'Cycling'], ['cardio', 'Other cardio'], ['mma', 'MMA'], ['full', 'Full body']];
/* Folders for browsing exercises when building a session. Each folder shows library exercises with that tag. */
PT.FOLDERS = [
  ['Strength', [['chest', 'Chest'], ['back', 'Back'], ['shoulders', 'Shoulders'], ['arms', 'Arms'], ['legs', 'Legs'], ['core', 'Core'], ['full', 'Full body']]],
  ['Cardio', [['cardio', 'All cardio'], ['run', 'Run'], ['swim', 'Swim'], ['bike', 'Bike']]],
  ['Combat', [['mma', 'MMA']]]
];
PT.KINDS = [['strength', 'Sets × reps × kg'], ['cardio', 'Distance + time'], ['laps', 'Sets × laps'], ['time', 'Time / rounds']];
// Pool length in metres (a setting, 18 m to start with). Swims are logged in laps of this length.
PT.STROKES = ['Front crawl', 'Breaststroke', 'Backstroke', 'Butterfly', 'Mixed', 'Drills'];
PT.pool = () => +PT.state.settings.poolM || 18;
PT.tagLabel = t => (PT.TAGS.find(x => x[0] === t) || [0, t])[1];
PT.defaultTags = { strength: [], run: ['run', 'legs'], swim: ['swim', 'shoulders', 'back'], bike: ['bike', 'legs'], mma: ['mma', 'full'], other: [] };
PT.defaultKind = t => t === 'swim' ? 'laps' : (t === 'run' || t === 'bike' || t === 'cardio') ? 'cardio' : t === 'mma' ? 'time' : 'strength';
// Exercises shown in a folder. "All cardio" holds every cardio exercise (rowing, ski erg…) whatever its folder;
// strength folders hold strength moves only (a swim works the shoulders, but it lives in Swim).
PT.inFolder = (e, tag) => tag === 'cardio' ? ['cardio', 'laps'].includes(e.kind) || (e.muscles || []).includes('cardio')
  : (e.muscles || []).includes(tag) && !(PT.FOLDERS[0][1].some(([t]) => t === tag) && ['cardio', 'laps'].includes(e.kind));
PT.defaultUnit = t => t === 'swim' ? 'm' : 'km';
PT.newEx = type => ({ id: PT.uid(), name: '', kind: PT.defaultKind(type), sets: 3, reps: 10, kg: '', distance: '', unit: PT.defaultUnit(type), pace: 0, time: 0, notes: '' });
PT.exText = ex => {
  if (ex.kind === 'time') return [+ex.rounds ? ex.rounds + ' rounds' : null, +ex.time ? PT.fmtDur(ex.time) + (+ex.rounds ? ' each' : '') : null].filter(Boolean).join(' × ') || '—';
  if (ex.kind === 'laps') {
    const st = +ex.sets || 1, l = +ex.laps;
    const m = st * (l || 0) * PT.pool();
    return [l ? st + ' × ' + l + ' laps (' + m + ' m)' : null, +ex.time ? PT.fmtDur(ex.time) : null, m && +ex.time ? PT.fmtDur(Math.round(ex.time / (m / 100))) + '/100m' : null, ex.stroke || null].filter(Boolean).join(' · ') || '—';
  }
  if (ex.kind === 'cardio') {
    const p = [];
    if (+ex.distance) p.push(ex.distance + ' ' + ex.unit);
    if (+ex.pace) p.push(PT.fmtDur(ex.pace) + (ex.unit === 'm' ? '/100m' : '/km'));
    if (+ex.time) p.push(PT.fmtDur(ex.time));
    return p.join(' · ') || '—';
  }
  return (ex.sets || '?') + '×' + (ex.reps || '?') + (+ex.kg ? ' @ ' + ex.kg + ' kg' : '');
};
// Intensity 1 to 10 maps linearly between your own min % and max % of the base session.
PT.factor = i => {
  const s = PT.state.settings, min = +s.minPct || 60, max = +s.maxPct || 110;
  return (min + (max - min) * ((i - 1) / 9)) / 100;
};
PT.pct = i => Math.round(PT.factor(i) * 100);
PT.scaleEx = (ex, i) => {
  const f = PT.factor(i), o = Object.assign({}, ex);
  if (ex.kind === 'cardio') {
    if (+ex.distance) o.distance = ex.unit === 'm' ? Math.round(ex.distance * f / 25) * 25 : Math.round(ex.distance * f * 10) / 10;
    if (+ex.time) o.time = Math.round(ex.time * f / 10) * 10;
    else if (+o.distance && +ex.pace) o.time = Math.round((ex.unit === 'm' ? o.distance / 100 : o.distance) * ex.pace);
  } else if (ex.kind === 'laps') {
    if (+ex.laps) o.laps = Math.max(1, Math.round(ex.laps * f));
  } else if (+ex.kg) o.kg = Math.round(ex.kg * f / 2.5) * 2.5;
  return o;
};
PT.session = id => PT.state.sessions.find(x => x.id === id);

/* ---------- shifts: named from the start time ---------- */
PT.shiftName = sh => (sh.start || '') < '12:00' ? 'Morning shift' : 'Evening shift';
PT.shiftText = sh => sh ? PT.shiftName(sh) + ' ' + sh.start + '–' + sh.end : 'Day off';

/* ---------- a day's training as a plain title, e.g. "Swim and chest day" ---------- */
const AREA = { swim: 'swim', run: 'run', bike: 'bike', mma: 'MMA', chest: 'chest', back: 'back', shoulders: 'shoulders', arms: 'arms', legs: 'legs', core: 'core', full: 'full body' };
PT.dayTitle = date => {
  const gs = PT.dayGroups ? PT.dayGroups(date) : [];
  if (gs.length && gs.some(g => g.key.slice(0, 2) !== 'x-')) return gs.map(g => g.name).join(' + ');
  const areas = [];
  PT.dayExs(date).forEach(en => {
    const lib = PT.libEx(en);
    const a = PT.entrySport(en) || (lib ? (lib.muscles || [])[0] : en.sport);
    if (a && AREA[a] && !areas.includes(AREA[a])) areas.push(AREA[a]);
  });
  if (!areas.length) return PT.dayExs(date).length ? 'Training day' : '';
  const list = areas.slice(0, 3), txt = list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : list[0];
  return txt.charAt(0).toUpperCase() + txt.slice(1) + (areas.length > 3 ? ' +' : '') + ' day';
};

/* ---------- your own range per exercise: warm-up (level 1) to max (level 10) ---------- */
PT.libEx = ex => ex && ((ex.exId && PT.state.exercises.find(x => x.id === ex.exId)) ||
  (ex.name && PT.state.exercises.find(x => x.name.trim().toLowerCase() === String(ex.name).trim().toLowerCase())));
PT.hasRange = lib => !!(lib && lib.range && lib.range.min && lib.range.max);
const lerp = (a, b, t) => (+a || 0) + ((+b || 0) - (+a || 0)) * t;
PT.sportOf = lib => lib ? (['run', 'swim', 'bike'].find(t => (lib.muscles || []).includes(t)) || '') : '';
// Which sport a day's cardio entry is, worked out now (the exercise's folder today, else its name), so an exercise
// saved outside the Run folder, like "Treadmill", still counts as a run.
PT.APP_VERSION = 25;
PT.isSwim = x => (x.muscles || []).includes('swim') || /swim|pool|front crawl|freestyle|breaststroke|backstroke/i.test(String(x.name || ''));
PT.entrySport = en => {
  if (en.kind === 'laps') return 'swim';
  if (en.kind !== 'cardio') return '';
  const s = PT.sportOf(PT.libEx(en)) || en.sport; if (s) return s;
  const n = String(en.name || '').toLowerCase();
  return /swim|pool|lap/.test(n) ? 'swim' : /bike|cycl|ride|spin|peloton/.test(n) ? 'bike' : /run|jog|treadmill|sprint|5k|10k|marathon|parkrun|tempo|fartlek/.test(n) ? 'run' : '';
};
// What to do at a given level, worked out from your range. Returns the same shape the logger uses.
PT.atLevel = (lib, level) => {
  const t = (Math.min(10, Math.max(1, +level || 1)) - 1) / 9, mn = lib.range.min, mx = lib.range.max;
  const o = { id: PT.uid(), exId: lib.id, name: lib.name, kind: lib.kind || 'strength', sport: PT.sportOf(lib), sets: '', reps: '', kg: '', distance: '', unit: lib.unit || 'km', pace: 0, time: 0, rounds: '', laps: '', notes: '' };
  if (o.kind === 'strength') {
    o.sets = Math.round(lerp(mn.sets, mx.sets, t)); o.reps = Math.round(lerp(mn.reps, mx.reps, t));
    const kg = lerp(mn.kg, mx.kg, t); o.kg = kg ? Math.round(kg / 2.5) * 2.5 : '';
  } else if (o.kind === 'cardio') {
    const d = lerp(mn.distance, mx.distance, t);
    o.distance = d ? (o.unit === 'm' ? Math.round(d / 25) * 25 : Math.round(d * 10) / 10) : '';
    const tm = lerp(mn.time, mx.time, t); o.time = tm ? Math.round(tm / 5) * 5 : 0;
    if (+o.distance && o.time) o.pace = Math.round(o.time / (o.unit === 'm' ? o.distance / 100 : o.distance));
  } else if (o.kind === 'laps') {
    o.sets = Math.round(lerp(mn.sets, mx.sets, t)) || 1; o.laps = Math.round(lerp(mn.laps, mx.laps, t)) || '';
    const tm = lerp(mn.time, mx.time, t); o.time = tm ? Math.round(tm / 5) * 5 : 0;
  } else {
    o.rounds = Math.round(lerp(mn.rounds, mx.rounds, t)) || '';
    const tm = lerp(mn.time, mx.time, t); o.time = tm ? Math.round(tm / 5) * 5 : 0;
  }
  return o;
};
// Target for an exercise in a session at a level: uses your range if set, otherwise scales what was written.
PT.target = (ex, level) => {
  const lib = PT.libEx(ex);
  if (PT.hasRange(lib)) { const o = PT.atLevel(lib, level); o.id = ex.id; return o; }
  const o = PT.scaleEx(ex, level); o.sport = o.sport || PT.sportOf(lib); return o;
};
// Level for one exercise on a planned day (your per-day change, else the level saved in the session).
PT.levelOf = (item, ex) => (item && item.levels && item.levels[ex.id]) || ex.level || (item && item.intensity) || 7;
PT.itemLevel = (item, s) => {
  if (!s || !s.exercises.length) return (item && item.intensity) || 7;
  return Math.round(s.exercises.reduce((a, e) => a + PT.levelOf(item, e), 0) / s.exercises.length);
};

/* ---------- a day's exercises: what you planned and what you actually did ---------- */
// plan[date].exs = [{ id, exId, name, kind, unit, sport, level, base?, actual, fromSession? }]
// `actual` is what you really did (the important part). The target is only a guide, worked out from the level.
PT.FIELDS = { strength: ['sets', 'reps', 'kg'], cardio: ['distance', 'time'], laps: ['sets', 'laps', 'time'], time: ['rounds', 'time'] };
const pickFields = (x, kind) => (PT.FIELDS[kind] || []).reduce((a, k) => { if (x[k] !== '' && x[k] != null) a[k] = x[k]; return a; }, {});
PT.dayExs = date => ((PT.state.plan[date] || {}).exs) || [];
PT.hasActual = en => !!en.actual && (PT.FIELDS[en.kind] || []).some(k => +en.actual[k]);
// Target for an entry at its level, or null when there is no min/max range and nothing written to scale from.
PT.entryTarget = en => {
  const lib = PT.libEx(en);
  if (PT.hasRange(lib) && (lib.kind || 'strength') === en.kind) return PT.atLevel(lib, en.level || 7);
  if (en.base) return PT.scaleEx(Object.assign({}, en.base, { kind: en.kind, unit: en.unit }), en.level || 7);
  return null;
};
// The level you used for this exercise most recently (so adding it again starts where you left off).
PT.lastLevel = x => {
  const key = x.exId || x.id, nm = String(x.name || '').toLowerCase();
  const dates = Object.keys(PT.state.plan).sort().reverse();
  for (const d of dates) {
    const en = PT.dayExs(d).find(e => (key && e.exId === key) || e.name.toLowerCase() === nm);
    if (en && en.level) return en.level;
  }
  return 0;
};
// Turn a library exercise or a saved-session exercise into a day entry.
PT.makeEntry = (x, extra) => {
  const lib = PT.libEx(x) || (x.muscles ? x : null);
  const kind = (lib && lib.kind) || x.kind || 'strength';
  const en = { id: PT.uid(), exId: lib ? lib.id : (x.exId || ''), name: lib ? lib.name : x.name, kind,
    unit: kind === 'cardio' ? ((lib && lib.unit) || x.unit || 'km') : '', sport: PT.sportOf(lib),
    level: x.level || PT.lastLevel(lib || x) || 7, actual: null };
  const base = pickFields(x, kind);
  if (!PT.hasRange(lib) && Object.values(base).some(v => +v)) en.base = base;
  if (x.plan) en.plan = pickFields(x.plan, kind);
  if (x.notes || x.note) en.note = String(x.notes || x.note); // v21: notes/cues carried from the session onto the day
  return Object.assign(en, extra || {});
};
// The most recent earlier time you logged this exercise: { date, ex } or null.
PT.lastDone = (en, beforeDate) => {
  const nm = en.name.toLowerCase();
  const logs = PT.state.logs.filter(l => l.date < beforeDate).sort((a, b) => a.date < b.date ? 1 : -1);
  for (const l of logs) {
    const ex = (l.exercises || []).find(e => (en.exId && e.exId === en.exId) || String(e.name || '').toLowerCase() === nm);
    if (ex) return { date: l.date, ex };
  }
  return null;
};
/* ---------- planned vs done ---------- */
// en.plan = what you plan to do (typed by you); en.actual = what you did. Same fields for both (PT.FIELDS).
PT.hasPlan = en => !!en.plan && (PT.FIELDS[en.kind] || []).some(k => +en.plan[k]);
// Sessions on a day: all strength moves = 1 strength session, MMA rounds = 1 session, each run / swim / bike = its own.
// Stretches, sauna and walks are recovery, not sessions.
PT.daySessions = date => {
  const out = [], exs = PT.dayExs(date);
  const group = (kind, label) => { const g = exs.filter(e => e.kind === kind); if (g.length) out.push({ label, kind, items: g, done: g.some(PT.hasActual) }); };
  group('strength', 'Strength'); group('time', 'Rounds');
  exs.filter(e => e.kind === 'cardio' || e.kind === 'laps').forEach(e => out.push({ label: e.name, kind: e.kind, sport: PT.entrySport(e), items: [e], done: PT.hasActual(e) }));
  return out;
};
const metres = (x, kind, unit) => kind === 'laps' ? (+x.sets || 1) * (+x.laps || 0) * PT.pool() : unit === 'm' ? +x.distance || 0 : (+x.distance || 0) * 1000;
PT.entryKm = (en, which) => { const x = en[which]; return x ? metres(x, en.kind, en.unit) / 1000 : 0; };
/* ---------- best and current per exercise (shown in the Exercise library) ---------- */
// Strength: best = heaviest kg ever logged (or the best you typed in, if higher); current = your latest logged kg
// (or the one you typed if nothing is logged yet). Cardio: your own 1–10 ability level.
// Reps go with each weight: best = heaviest (more reps wins a tie), current = the latest.
PT.exBests = lib => {
  let best = 0, bestReps = 0, cur = 0, curReps = 0; const nm = String(lib.name || '').toLowerCase();
  PT.state.logs.slice().sort((a, b) => a.date < b.date ? -1 : 1).forEach(l => (l.exercises || []).forEach(e => {
    if ((e.exId === lib.id || String(e.name || '').toLowerCase() === nm) && e.kind === 'strength' && +e.kg) {
      if (+e.kg > best || (+e.kg === best && (+e.reps || 0) > bestReps)) { best = +e.kg; bestReps = +e.reps || 0; }
      cur = +e.kg; curReps = +e.reps || 0;
    }
  }));
  const m = lib.manual || {};
  if (+m.best > best || (+m.best === best && (+m.bestReps || 0) > bestReps)) { best = +m.best; bestReps = +m.bestReps || 0; }
  if (!cur && +m.current) { cur = +m.current; curReps = +m.currentReps || 0; }
  return { best, bestReps, cur, curReps };
};
PT.exStatsText = lib => {
  if (!lib) return '';
  if ((lib.kind || 'strength') === 'strength') {
    const b = PT.exBests(lib), r = n => n ? ' × ' + n : '';
    return b.best ? 'Best ' + b.best + ' kg' + r(b.bestReps) + (b.cur ? ' · Current ' + b.cur + ' kg' + r(b.curReps) : '') : '';
  }
  return +lib.ability ? 'Ability ' + lib.ability + '/10' : '';
};
PT.dayLevel = date => { const xs = PT.dayExs(date); return xs.length ? Math.round(xs.reduce((a, e) => a + (+e.level || 7), 0) / xs.length) : 0; };
// Keep one log per training day, built from what you actually did. Progress charts read these logs.
// A day counts as done only once you press "Complete day"; until then it is still the plan.
PT.dayCompleted = date => !!(PT.state.plan[date] || {}).completed;
PT.syncDayLog = date => {
  const day = PT.state.plan[date] || {}, id = 'day-' + date;
  const done = day.completed ? (day.exs || []).filter(PT.hasActual) : [];
  PT.state.logs = PT.state.logs.filter(l => l.id !== id);
  if (!done.length) return;
  PT.state.logs.push({ id, date, name: 'Training', type: 'day', intensity: PT.dayLevel(date), rpe: day.rpe || '', notes: '',
    exercises: done.map(en => {
      const o = Object.assign({ exId: en.exId, name: en.name, kind: en.kind, unit: en.unit, sport: PT.entrySport(en) }, en.actual);
      if (en.kind === 'cardio' && +o.distance && +o.time) o.pace = Math.round(o.time / (o.unit === 'm' ? o.distance / 100 : o.distance));
      if (en.kind === 'laps') { if (en.stroke) o.stroke = en.stroke; const m = (+o.sets || 1) * (+o.laps || 0) * PT.pool(); if (m && +o.time) o.pace = Math.round(o.time / (m / 100)); }
      return o;
    }) });
};

/* ---------- nutrition maths ---------- */
// Food macros are stored for one usual portion; qty is how many portions (0.5, 1, 2…).
PT.macrosOf = (food, qty) => ({ kcal: food.kcal * qty, p: food.p * qty, c: food.c * qty, f: food.f * qty });
PT.sumMacros = list => list.reduce((a, m) => ({ kcal: a.kcal + (+m.kcal || 0), p: a.p + (+m.p || 0), c: a.c + (+m.c || 0), f: a.f + (+m.f || 0) }), { kcal: 0, p: 0, c: 0, f: 0 });
PT.mealTotals = meal => PT.sumMacros(meal.items.map(it => { const f = PT.state.foods.find(x => x.id === it.foodId); return f ? PT.macrosOf(f, +it.qty || 0) : { kcal: 0, p: 0, c: 0, f: 0 }; }));
PT.r1 = n => Math.round(n * 10) / 10;

/* ---------- built-in stretch library (general guidance; skip anything that hurts) ---------- */
// After = cool-down holds. Before = PT.PREP below (moving warm-ups).
PT.STRETCHES = [
  { id: 's-doorway-chest', name: 'Doorway chest stretch', tags: ['chest', 'swim', 'mma'], hold: '30s each side', how: 'Forearm on a door frame, elbow at shoulder height. Step through until the front of the chest opens.' },
  { id: 's-cross-body', name: 'Cross-body shoulder stretch', tags: ['shoulders', 'chest', 'swim'], hold: '30s each side', how: 'Pull one arm across the chest with the other hand. Keep the shoulder down.' },
  { id: 's-overhead-tri', name: 'Overhead triceps stretch', tags: ['arms', 'shoulders', 'swim'], hold: '30s each side', how: 'Elbow up by your ear, hand down the back, press the elbow gently with the other hand.' },
  { id: 's-wrist', name: 'Wrist flexor and extensor stretch', tags: ['arms', 'mma'], hold: '20s each way', how: 'Arm straight, palm up then palm down, gently draw the fingers back with the other hand.' },
  { id: 's-neck', name: 'Neck side tilt', tags: ['shoulders', 'mma', 'swim'], hold: '20s each side', how: 'Ear toward shoulder with relaxed shoulders. Light pressure only.' },
  { id: 's-childs', name: "Child's pose", tags: ['back', 'shoulders', 'core', 'full'], hold: '45s', how: 'Knees wide, hips back toward the heels, arms reaching forward. Breathe into the back.' },
  { id: 's-catcow', name: 'Cat-cow', tags: ['back', 'core', 'full'], hold: '10 slow reps', how: 'On all fours, round the spine then lift chest and tailbone, moving with the breath.' },
  { id: 's-thread', name: 'Thread the needle', tags: ['back', 'shoulders', 'swim', 'mma'], hold: '30s each side', how: 'From all fours slide one arm under the other, resting shoulder and ear on the floor.' },
  { id: 's-twist', name: 'Seated spinal twist', tags: ['back', 'core', 'mma', 'run'], hold: '30s each side', how: 'Sit tall, cross one leg over, turn toward the bent knee and hug it with the opposite elbow.' },
  { id: 's-lat', name: 'Kneeling lat stretch', tags: ['back', 'shoulders', 'swim'], hold: '30s', how: 'Hands on a bench or chair, sit the hips back and drop the chest toward the floor.' },
  { id: 's-cobra', name: 'Cobra (prone press-up)', tags: ['core', 'back'], hold: '20s', how: 'Face down, press the chest up with hips on the floor. Stop if the lower back pinches.' },
  { id: 's-quad', name: 'Standing quad stretch', tags: ['legs', 'run'], hold: '30s each side', how: 'Heel to glute, knees together, hips tucked slightly under. Hold a wall for balance.' },
  { id: 's-hamstring', name: 'Hamstring stretch', tags: ['legs', 'run', 'mma'], hold: '30s each side', how: 'Heel out in front, toes up, hinge from the hips with a flat back.' },
  { id: 's-hipflexor', name: 'Kneeling hip flexor stretch', tags: ['legs', 'run', 'core'], hold: '30s each side', how: 'Back knee down, squeeze the back-leg glute, shift the hips forward.' },
  { id: 's-fig4', name: 'Figure-four glute stretch', tags: ['legs', 'run', 'mma'], hold: '30s each side', how: 'On your back, ankle over the opposite knee, draw the thigh toward you.' },
  { id: 's-calf', name: 'Standing calf stretch', tags: ['legs', 'run'], hold: '30s each side', how: 'Hands on a wall, back leg straight, heel down, lean forward.' },
  { id: 's-soleus', name: 'Bent-knee calf stretch', tags: ['legs', 'run'], hold: '30s each side', how: 'Same as the calf stretch with the back knee bent to reach the lower calf.' },
  { id: 's-butterfly', name: 'Butterfly (adductor) stretch', tags: ['legs', 'mma'], hold: '45s', how: 'Soles of the feet together, knees falling out, sit tall.' },
  { id: 's-forwardfold', name: 'Standing forward fold', tags: ['full', 'legs', 'back'], hold: '30s', how: 'Soft knees, hang from the hips and let head and arms drop. Roll up slowly.' },
  { id: 's-breath', name: 'Box breathing', tags: ['full'], hold: '1 min', how: 'In for 4, hold 4, out 4, hold 4. Finish the session settled.' }
];
PT.STRETCHES.forEach(x => x.phase = 'after');
// Prep before training: moving warm-ups, not long holds.
PT.PREP = [
  { id: 'p-leg-swing', name: 'Leg swings', tags: ['legs', 'run', 'mma'], hold: '10 each way, each leg', how: 'Hold a wall. Swing front to back, then side to side, letting the range grow.' },
  { id: 'p-knee-hug', name: 'Walking knee hugs', tags: ['legs', 'run'], hold: '10 each side', how: 'Step, pull one knee to the chest, rise onto the standing toes.' },
  { id: 'p-ankle', name: 'Ankle rocks', tags: ['legs', 'run'], hold: '10 each side', how: 'Foot near a wall, drive the knee forward over the toes and back, heel down.' },
  { id: 'p-wgs', name: 'Lunge with rotation', tags: ['legs', 'run', 'mma', 'full', 'core'], hold: '5 each side', how: 'Long lunge, hand inside the front foot, rotate the other arm to the sky.' },
  { id: 'p-squat', name: 'Bodyweight squats', tags: ['legs', 'full'], hold: '10 slow', how: 'Sit down between the heels, chest up, stand tall. Grows the depth each rep.' },
  { id: 'p-glute-bridge', name: 'Glute bridges', tags: ['legs', 'core', 'run'], hold: '10', how: 'On your back, drive through the heels, squeeze at the top for a second.' },
  { id: 'p-arm-circle', name: 'Arm circles', tags: ['shoulders', 'chest', 'swim', 'mma', 'arms'], hold: '10 each way', how: 'Small circles growing to big ones, forwards then backwards.' },
  { id: 'p-pull-apart', name: 'Band pull-aparts', tags: ['back', 'shoulders', 'chest', 'swim'], hold: '15', how: 'Arms straight, pull the band to the chest by squeezing the shoulder blades.' },
  { id: 'p-dislocate', name: 'Band or towel pass-throughs', tags: ['shoulders', 'swim', 'chest'], hold: '10', how: 'Wide grip, straight arms, take it over the head and behind, then back.' },
  { id: 'p-open-book', name: 'Open book rotations', tags: ['back', 'swim', 'mma', 'core'], hold: '8 each side', how: 'Lie on your side, knees bent, open the top arm across to the other side.' },
  { id: 'p-pushup-plus', name: 'Scap push-ups', tags: ['chest', 'shoulders', 'arms'], hold: '10', how: 'Plank position, arms straight, let the chest sink then push the floor away.' },
  { id: 'p-inchworm', name: 'Inchworms', tags: ['full', 'legs', 'core', 'chest'], hold: '5', how: 'Fold down, walk the hands out to a plank, walk the feet back in.' },
  { id: 'p-skip', name: 'Easy skip or jog', tags: ['full', 'mma', 'run'], hold: '2 min', how: 'Light and easy to raise the heart rate before anything hard.' }
];
PT.PREP.forEach(x => x.phase = 'before');

/* ---------- starter exercise library (short reminders, not coaching programmes) ---------- */
PT.SEED_EXERCISES = [
  ['Bench press', ['chest', 'arms'], 'Shoulder blades back and down, feet planted, bar to mid-chest.'],
  ['Incline dumbbell press', ['chest', 'shoulders'], 'Bench at about 30 degrees, press up and slightly in.'],
  ['Push-up', ['chest', 'arms', 'core'], 'Straight line from head to heels, elbows about 45 degrees.'],
  ['Cable fly', ['chest'], 'Soft elbows, hug a barrel, control the stretch.'],
  ['Overhead press', ['shoulders', 'arms'], 'Ribs down, glutes tight, head through at the top.'],
  ['Lateral raise', ['shoulders'], 'Lead with the elbows, stop at shoulder height.'],
  ['Pull-up', ['back', 'arms'], 'Start from a dead hang, chest to the bar, no swinging.'],
  ['Lat pulldown', ['back'], 'Pull elbows down to the ribs, chest up.'],
  ['Barbell row', ['back'], 'Hinge to about 45 degrees, flat back, pull to the lower ribs.'],
  ['Seated cable row', ['back'], 'Tall chest, squeeze the shoulder blades, no leaning back.'],
  ['Deadlift', ['back', 'legs'], 'Bar over mid-foot, brace, push the floor away.'],
  ['Romanian deadlift', ['legs', 'back'], 'Soft knees, hips back, bar close to the legs.'],
  ['Back squat', ['legs', 'core'], 'Brace, knees track over toes, hit your depth with control.'],
  ['Front squat', ['legs', 'core'], 'Elbows high, upright torso.'],
  ['Leg press', ['legs'], 'Feet shoulder width, lower until just before the hips tuck.'],
  ['Walking lunge', ['legs'], 'Long step, back knee kisses the floor, torso tall.'],
  ['Hip thrust', ['legs'], 'Chin tucked, drive through the heels, squeeze at the top.'],
  ['Calf raise', ['legs'], 'Full stretch at the bottom, pause at the top.'],
  ['Biceps curl', ['arms'], 'Elbows pinned to the sides, no swinging.'],
  ['Triceps pushdown', ['arms'], 'Elbows fixed, fully lock out.'],
  ['Plank', ['core'], 'Ribs down, glutes squeezed, long neck.'],
  ['Hanging knee raise', ['core'], 'Curl the pelvis up, do not just swing the legs.'],
  ["Farmer's carry", ['full', 'core'], 'Tall posture, short quick steps, grip hard.'],
  ['Kettlebell swing', ['legs', 'back', 'full'], 'Hinge, not squat. Snap the hips, arms just guide.']
];
PT.SEED_EXTRA = [
  ['Easy run', ['run', 'legs'], 'cardio', 'km', 'Conversational pace.'],
  ['Tempo run', ['run', 'legs'], 'cardio', 'km', 'Comfortably hard, steady.'],
  ['Fartlek', ['run', 'legs'], 'cardio', 'km', 'Mix fast and easy bursts by feel.'],
  ['Long run', ['run', 'legs'], 'cardio', 'km', 'Slow and steady, build time on feet.'],
  ['Freestyle swim', ['swim', 'shoulders', 'back'], 'cardio', 'm', 'Long strokes, relaxed breathing.'],
  ['Swim intervals', ['swim', 'shoulders', 'back'], 'cardio', 'm', 'Fast reps with short rests.'],
  ['Bike ride', ['bike', 'legs'], 'cardio', 'km', ''],
  ['Bag work', ['mma', 'full'], 'time', '', 'Rounds on the heavy bag.'],
  ['Pad work', ['mma', 'full'], 'time', '', ''],
  ['Shadow boxing', ['mma', 'full'], 'time', '', 'Footwork, head movement, clean technique.'],
  ['Grappling / rolling', ['mma', 'full', 'core'], 'time', '', ''],
  ['Sparring', ['mma', 'full'], 'time', '', ''],
  ['Skipping', ['mma', 'legs', 'full'], 'time', '', '']
];
if (!PT.state.seeded) {
  if (!PT.state.exercises.length) PT.state.exercises = PT.SEED_EXERCISES.map(([name, muscles, notes]) => ({ id: PT.uid(), name, muscles, notes, link: '' }));
  PT.state.seeded = true; PT.save();
}
/* Upgrade older saved data (v1) to the current shape. Nothing is deleted. */
PT.migrate = function () {
  const st = PT.state; if ((st.v || 1) >= 2) return;
  st.exercises.forEach(e => { if (!e.kind) e.kind = 'strength'; });
  const have = new Set(st.exercises.map(e => e.name.toLowerCase()));
  PT.SEED_EXTRA.forEach(([name, muscles, kind, unit, notes]) => { if (!have.has(name.toLowerCase())) st.exercises.push({ id: PT.uid(), name, muscles, kind, unit, notes, link: '' }); });
  // foods were per 100 g; they become "per portion" where one portion = 100 g, so the numbers still match
  st.foods.forEach(f => { if (f.portionG == null) { f.portionG = 100; f.group = f.group || 'other'; } });
  st.meals.forEach(m => { m.items = (m.items || []).map(it => it.qty != null ? it : { foodId: it.foodId, qty: (+it.grams || 0) / 100 }); });
  st.v = 2; PT.save();
};
PT.migrate();

/* v3: swims in laps, planned sessions become a plain list of exercises per day, one log per day. Nothing is lost. */
PT.migrate3 = function () {
  const st = PT.state; if ((st.v || 1) >= 3) return;
  const pool = PT.pool();
  const toLaps = (dist, unit) => { const m = unit === 'km' ? +dist * 1000 : +dist; return m ? Math.max(1, Math.round(m / pool)) : ''; };
  st.exercises.forEach(e => {
    if (!(e.muscles || []).includes('swim') || (e.kind && e.kind !== 'cardio')) return;
    const unit = e.unit || 'm';
    if (e.range) ['min', 'max'].forEach(w => { const r = e.range[w] || {}; e.range[w] = { sets: 1, laps: toLaps(r.distance, unit), time: r.time || '' }; });
    e.kind = 'laps'; e.unit = '';
  });
  st.sessions.forEach(s => s.exercises.forEach(e => {
    const lib = PT.libEx(e);
    if (lib && lib.kind === 'laps' && e.kind !== 'laps') { if (+e.distance) { e.sets = 1; e.laps = toLaps(e.distance, e.unit); } e.kind = 'laps'; }
  }));
  Object.keys(st.plan).forEach(date => {
    const day = st.plan[date]; day.exs = day.exs || [];
    let changed = false;
    (day.items || []).forEach(it => {
      const s = st.sessions.find(x => x.id === it.sessionId);
      if (!s) return; // a deleted session: its old log (if any) stays as it is
      const log = it.logId && st.logs.find(l => l.id === it.logId);
      s.exercises.forEach((e, i) => {
        const en = PT.makeEntry(e, { level: PT.levelOf(it, e), fromSession: s.id });
        const le = log && ((log.exercises || []).find(x => x.id === e.id) || (log.exercises || [])[i]);
        if (le) {
          en.actual = pickFields(le, en.kind);
          if (en.kind === 'laps' && !+le.laps && +le.distance) en.actual = { sets: 1, laps: toLaps(le.distance, le.unit), time: le.time || '' };
        }
        day.exs.push(en);
      });
      if (log) {
        if (log.rpe && !day.rpe) day.rpe = log.rpe;
        if (log.notes) day.note = day.note ? day.note + '\n' + log.notes : log.notes;
        st.logs = st.logs.filter(l => l !== log);
      }
      changed = true;
    });
    day.items = [];
    if (changed) PT.syncDayLog(date);
  });
  st.v = 3; PT.save();
};
PT.migrate3();

/* v4: planned amounts. Upcoming exercises that relied on a min/max level get that target written in as their plan. */
PT.migrate4 = function () {
  const st = PT.state; if ((st.v || 1) >= 4) return;
  const today = PT.today();
  Object.keys(st.plan).forEach(d => (st.plan[d].exs || []).forEach(en => {
    if (d >= today && !en.plan && !PT.hasActual(en)) { const t = PT.entryTarget(en); if (t) en.plan = (PT.FIELDS[en.kind] || []).reduce((a, k) => { if (+t[k]) a[k] = t[k]; return a; }, {}); }
  }));
  st.v = 4; PT.save();
};
PT.migrate4();

/* v5: rebuild day logs so runs and swims are labelled by PT.entrySport (counts treadmill etc. as runs). */
PT.migrate5 = function () {
  const st = PT.state; if ((st.v || 1) >= 5) return;
  Object.keys(st.plan).forEach(d => { if ((st.plan[d].exs || []).some(PT.hasActual)) PT.syncDayLog(d); });
  st.v = 5; PT.save();
};
PT.migrate5();

/* v6: (1) swims are always sets × laps, including ones first set up as sets × reps or distance;
   (2) "Complete day": earlier days you had logged count as completed. */
PT.migrate6 = function () {
  const st = PT.state; if ((st.v || 1) >= 6) return;
  const pool = PT.pool();
  const toLaps = (x, kind, unit) => {
    if (!x) return x;
    if (kind === 'strength') return { sets: x.sets || 1, laps: x.reps || '', time: x.time || '' };
    if (kind === 'cardio') { const m = unit === 'km' ? +x.distance * 1000 : +x.distance; return { sets: 1, laps: m ? Math.max(1, Math.round(m / pool)) : '', time: x.time || '' }; }
    return x;
  };
  const swimLibs = new Set();
  st.exercises.forEach(e => {
    if (!PT.isSwim(e) || e.kind === 'laps') return;
    if (e.range) e.range = { min: toLaps(e.range.min, e.kind || 'strength', e.unit), max: toLaps(e.range.max, e.kind || 'strength', e.unit) };
    e.kind = 'laps'; e.unit = ''; if (!(e.muscles || []).includes('swim')) e.muscles = ['swim'].concat(e.muscles || []);
    swimLibs.add(e.id);
  });
  const fix = en => {
    const lib = PT.libEx(en);
    if (en.kind === 'laps' || !(lib ? lib.kind === 'laps' : PT.isSwim(en))) return;
    en.plan = toLaps(en.plan, en.kind, en.unit); en.actual = toLaps(en.actual, en.kind, en.unit); en.kind = 'laps'; en.unit = ''; en.sport = 'swim';
  };
  st.sessions.forEach(s => s.exercises.forEach(fix));
  const today = PT.today();
  Object.keys(st.plan).forEach(d => {
    const day = st.plan[d]; (day.exs || []).forEach(fix);
    if (d < today && (day.exs || []).some(PT.hasActual)) day.completed = true;
    PT.syncDayLog(d);
  });
  st.v = 6; PT.save();
};
PT.migrate6();

/* v7: journal entries become a log (several entries a day, kept in a diary in More). */
PT.migrate7 = function () {
  const st = PT.state; if ((st.v || 1) >= 7) return;
  st.journalLog = st.journalLog || {};
  Object.keys(st.journal || {}).forEach(d => { const t = (st.journal[d] || '').trim(); if (t) (st.journalLog[d] = st.journalLog[d] || []).push({ id: PT.uid(), text: t, at: '' }); });
  st.journal = {};
  st.v = 7; PT.save();
};
PT.migrate7();

/* v8: the old Number trackers page is gone; its goals become items (with number targets) in a "Number goals" area. */
PT.migrate8 = function () {
  const st = PT.state; if ((st.v || 1) >= 8) return;
  if ((st.goals || []).length) {
    st.goalAreas = st.goalAreas || [];
    st.goalAreas.push({ id: PT.uid(), title: 'Number goals', intro: 'Moved from the old Number trackers page.', current: '', later: '',
      items: st.goals.map(g => ({ id: PT.uid(), text: g.title + (g.deadline ? ' (by ' + g.deadline + ')' : ''), done: false,
        target: { start: g.start, target: g.target, unit: g.unit, now: (g.history || []).length ? g.history[g.history.length - 1].value : g.start } })) });
  }
  st.v = 8; PT.save();
};
PT.migrate8();

/* ---------- daily quote (only from quotes you add yourself) ---------- */
PT.todayQuote = () => {
  const q = PT.state.quotes; if (!q.length) return null;
  const n = Math.floor(PT.parse(PT.today()).getTime() / 86400000);
  return q[n % q.length];
};
})();
