/* ---------- Today: the home screen ----------
   Painted coastal road-run header (changes sunrise / day / sunset / night, from real Manchester sun times)
   → quote for the day → today's training (one tap "Done as planned") → fuel left → cool-down stretches.
   Also: the light-by-day / dark-by-night theme and the ＋ quick add button. */
(function () {
'use strict';
const PT = window.PT, h = PT.h;

/* ----- sun + theme ----- */
function sunTimes(d) {
  d = d || new Date();
  const lat = 53.48, lng = -2.24, rad = Math.PI / 180, start = new Date(d.getFullYear(), 0, 0), N = Math.floor((d - start) / 864e5);
  const g = 2 * Math.PI / 365 * (N - 1), eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec)) / rad;
  const off = -d.getTimezoneOffset(), noon = 720 - 4 * lng - eq + off;
  return { rise: (noon - 4 * ha) / 60, set: (noon + 4 * ha) / 60 };
}
PT.phase = () => {
  const n = new Date(), hr = n.getHours() + n.getMinutes() / 60, s = sunTimes(n);
  return hr >= s.rise - 0.5 && hr < s.rise + 1.5 ? 'sunrise' : hr >= s.rise + 1.5 && hr < s.set - 1 ? 'day' : hr >= s.set - 1 && hr < s.set + 0.5 ? 'sunset' : 'night';
};
// settings.theme: 'auto' (light by day, dark after sunset), 'light' or 'dark'
PT.applyTheme = () => {
  const t = PT.state.settings.theme || 'auto', ph = PT.phase();
  const dark = t === 'dark' || (t === 'auto' && ph === 'night');
  document.documentElement.classList.toggle('light', !dark);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', dark ? '#0a0a0a' : '#f4f2ef');
};
PT.applyTheme();
setInterval(PT.applyTheme, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) PT.applyTheme(); });

/* ----- painted header: coast road run ----- */
const SKY = {
  sunrise: ['#F7B48A', '#FBE3C6', '#F2A07A', '#5E8DB0', '#7E9C83', '#59775F', '#3F4A52'],
  day: ['#7DB9E3', '#D6ECF8', '#FFF6D6', '#2F7BB0', '#7EAF72', '#4F8656', '#3A3F45'],
  sunset: ['#4E3B6E', '#F08A5D', '#FFD08A', '#5B4F86', '#6F6A6E', '#4A4552', '#2D2C33'],
  night: ['#060B18', '#1A2747', '#F3F0E2', '#13213D', '#1D2B3F', '#151F2E', '#1E2228']
};
function scene(ph) {
  const [top, low, sun, sea, hill1, hill2, road] = SKY[ph] || SKY.day;
  const sunY = ph === 'day' ? 34 : ph === 'night' ? 30 : 70, sunX = ph === 'sunset' ? 250 : ph === 'night' ? 300 : ph === 'day' ? 335 : 150;
  const stars = ph === 'night' ? [[40, 22], [92, 40], [150, 18], [210, 34], [250, 14], [330, 46], [365, 24], [120, 60]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="1.1" fill="#fff" opacity=".8"/>').join('') : '';
  const svg = '<svg viewBox="0 0 390 170" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">' +
    '<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + top + '"/><stop offset="1" stop-color="' + low + '"/></linearGradient>' +
    '<radialGradient id="gl"><stop offset="0" stop-color="' + sun + '" stop-opacity=".55"/><stop offset="1" stop-color="' + sun + '" stop-opacity="0"/></radialGradient></defs>' +
    '<rect width="390" height="170" fill="url(#sk)"/>' + stars +
    '<circle cx="' + sunX + '" cy="' + sunY + '" r="46" fill="url(#gl)"/><circle cx="' + sunX + '" cy="' + sunY + '" r="' + (ph === 'night' ? 11 : 17) + '" fill="' + sun + '"/>' +
    '<path d="M0 96 Q60 70 120 88 T240 80 T390 90 V120 H0Z" fill="' + hill2 + '" opacity=".55"/>' +
    '<rect y="104" width="390" height="66" fill="' + sea + '"/>' +
    '<path d="M0 110 H390 M30 118 H120 M200 122 H330 M60 130 H160" stroke="#fff" stroke-opacity=".18" stroke-width="1.2"/>' +
    '<path d="M180 170 C200 150 250 132 300 118 Q340 108 390 104 V170Z" fill="' + hill1 + '"/>' +
    '<path d="M215 170 C240 150 300 128 390 112 V122 C320 136 270 152 262 170Z" fill="' + road + '"/>' +
    '<path d="M240 168 C262 152 300 136 388 117" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-dasharray="7 7" fill="none"/>' +
    '<path d="M0 150 C50 140 110 146 170 170 H0Z" fill="' + hill2 + '"/>' +
    // runner
    '<g transform="translate(286 118) scale(.9)" fill="' + (ph === 'night' ? '#E8E4D8' : '#1A1A1A') + '"><circle cx="0" cy="-17" r="3.2"/><path d="M-1 -13 L2 -2 L-4 6 M2 -2 L7 5 M0 -11 L-6 -6 M0 -11 L6 -9" stroke="' + (ph === 'night' ? '#E8E4D8' : '#1A1A1A') + '" stroke-width="2.4" stroke-linecap="round" fill="none"/></g>' +
    '</svg>';
  const box = h('div', { class: 'scene' }); box.innerHTML = svg; // svg is built only from the fixed strings above, no user text
  return box;
}

/* ----- quote for the day: straight-talk lines matched to the day, mixed with your own ----- */
const LINES = {
  hard: ['Hard sessions are where the race gets won. Show up and do the work.', 'You don\'t rise to the occasion. You fall to your training.', 'Today is heavy. Good. That\'s the point.', 'Earn the rest day.'],
  easy: ['Easy days build the engine. Keep it easy.', 'Consistency beats heroics. Just tick it off.', 'Little and often. Every session counts.', 'Turn up, move well, go home.'],
  shift: ['Busy day? A short session still beats none.', 'Train before the shift. Thank yourself at 11pm.', 'No time is an excuse. Twenty minutes is a session.'],
  rest: ['Rest is training too. Stretch, eat well, sleep.', 'Recover like you mean it. Tomorrow you go again.', 'Muscles grow on the rest days. Let them.']
};
PT.dayQuote = date => {
  const n = Math.floor(PT.parse(date).getTime() / 86400000), own = PT.state.quotes || [];
  if (own.length && n % 3 === 0) { const q = own[n % own.length]; return { text: q.text, by: q.by || '' }; }
  const exs = PT.dayExs(date), shift = (PT.state.plan[date] || {}).shift;
  const kind = !exs.length ? 'rest' : PT.dayLevel(date) >= 7 ? 'hard' : shift ? 'shift' : 'easy';
  const l = LINES[kind]; return { text: l[n % l.length], by: '' };
};

/* ----- one tap: done as planned ----- */
function doneAsPlanned(date) {
  const d = PT.ensureDay(date), open = d.exs.filter(e => !PT.hasActual(e) && !e.skipped);
  const fill = open.filter(e => PT.hasPlan(e) || PT.entryTarget(e));
  if (open.length && fill.length < open.length) { location.hash = '#/plan/' + date; PT.toast('Fill in the ones with no plan'); return; }
  fill.forEach(e => { e.actual = Object.assign({}, PT.hasPlan(e) ? e.plan : PT.entryTarget(e)); });
  d.completed = true; d.completedAt = Date.now(); PT.syncDayLog(date); PT.save();
  const ws = PT.weekStart(date), days = [0, 1, 2, 3, 4, 5, 6].map(i => PT.addDays(ws, i));
  const planned = days.filter(x => PT.dayExs(x).length).length, done = days.filter(PT.dayCompleted).length;
  PT.render(); PT.celebrate('Logged', done + ' of ' + planned + ' training days done this week');
}

const amtOf = en => {
  if (en.skipped) return 'Skipped';
  const x = PT.hasActual(en) ? en.actual : PT.hasPlan(en) ? en.plan : PT.entryTarget(en);
  if (!x) return '';
  return PT.exText(Object.assign({ kind: en.kind, unit: en.unit }, x));
};

/* ----- the screen ----- */
PT.views.today = function () {
  PT.applyTheme();
  const date = PT.today(), day = PT.state.plan[date] || {}, exs = day.exs || [], done = PT.dayCompleted(date);
  const ph = PT.phase(), q = PT.dayQuote(date), tags = PT.dayTags(date);
  const greet = (() => { const hr = new Date().getHours(); return hr < 5 ? 'Late night' : hr < 12 ? 'Morning' : hr < 17 ? 'Afternoon' : hr < 21 ? 'Evening' : 'Night'; })();
  const head = h('div', { class: 'today-hero ph-' + ph }, scene(ph),
    h('div', { class: 'th-text' },
      h('div', { class: 'th-eye' }, greet + (PT.state.settings.name ? ', ' + PT.state.settings.name : '')),
      h('div', { class: 'th-date' }, PT.niceDate(date)),
      h('div', { class: 'th-sub' }, PT.shiftText(day.shift))));

  // training
  const train = h('div', { class: 'card tcard' + (done ? ' done' : '') },
    h('div', { class: 'row between' },
      h('div', {}, h('div', { class: 'eyebrow' + (done ? ' ok' : '') }, done ? 'Training · done ✓' : 'Training'),
        h('div', { class: 'tc-title' }, PT.dayTitle(date) || 'Rest day')),
      exs.length ? h('span', { class: 'lvl' }, 'Level ' + PT.dayLevel(date)) : null),
    exs.length ? h('div', { class: 'tc-list' }, exs.map(en => h('a', { class: 'tc-row' + (PT.hasActual(en) ? ' done' : ''), href: '#/plan/' + date },
      h('span', {}, PT.hasActual(en) ? h('span', { class: 'ok' }, '✓ ') : null, en.name, en.note ? h('span', { class: 'tc-note' }, en.note) : null), h('span', { class: 'muted' }, amtOf(en))))) :
      h('p', { class: 'small muted' }, 'Nothing planned. Rest, stretch, or add a session.'),
    exs.length && !done ? h('button', { class: 'btn block', onclick: () => doneAsPlanned(date) }, '✓ Done as planned') : null,
    h('div', { class: 'row', style: { marginTop: '8px' } },
      h('a', { class: 'btn ghost small grow', href: '#/plan/' + date }, exs.length ? (done ? 'Open day' : 'Edit / log details') : 'Plan today'),
      exs.length ? null : h('button', { class: 'btn ghost small grow', onclick: () => PT.addExercises(date, PT.render) }, '+ Add session')));

  // fuel left
  const t = PT.dayTargets(date), a = PT.fuelActual(date);
  const left = (k, unit) => { if (!+t[k]) return null; const have = a[k] || 0, l = Math.round(t[k] - have);
    return h('div', { class: 'fuel-cell' }, h('b', {}, l >= 0 ? l : '+' + -l), h('small', {}, unit + (l >= 0 ? ' left' : ' over')),
      h('div', { class: 'bar' + (PT.macroOk(have, +t[k]) ? ' ok' : '') }, h('i', { style: { width: Math.min(100, have / t[k] * 100) + '%' } }))); };
  const cells = [left('kcal', 'kcal'), left('p', 'g protein'), left('c', 'g carbs'), left('f', 'g fat')].filter(Boolean);
  const fuel = PT.section('t-fuel', 'Fuel', (t.load ? 'Training day goals' : 'Rest day goals') + ' · ' + PT.fuelSummary(date), [
    cells.length ? h('div', { class: 'fuel-grid' }, cells) : h('p', { class: 'small muted' }, 'Set your daily macro goals to see what\'s left.'),
    h('div', { class: 'row', style: { marginTop: '10px' } },
      h('button', { class: 'btn small grow', onclick: () => PT.addMealSheet(date) }, '+ Add meal'),
      h('a', { class: 'btn ghost small grow', href: cells.length ? '#/fuel' : '#/more/body' }, cells.length ? 'All fuel ›' : 'Set goals ›'))]);
  if (!(PT.state.settings.dayOpen || {}).hasOwnProperty('t-fuel')) fuel.open = true;

  // recovery: cool-down matched to today's sessions (stretches linked to an exercise come first)
  const rec = exs.length ? PT.section('t-rec', 'Recovery', 'Cool-down matched to ' + (tags.length ? tags.map(PT.tagLabel).join(' + ') : 'today'), [(() => { const b = PT.stretchBlock(date, tags, 'after', true), d = b.querySelector('details'); if (d) d.open = true; return b; })()]) : null;

  return h('div', { class: 'today' }, head,
    q ? h('div', { class: 'quote' }, '“' + q.text + '”', q.by ? h('small', {}, q.by) : null) : null,
    PT.backupNudge ? PT.backupNudge() : null,
    train, PT.whyBlock ? PT.whyBlock(date) : null, fuel, rec,
    h('a', { class: 'btn ghost block', href: '#/plan', style: { marginTop: '6px' } }, 'This week ›'));
};

/* ----- ＋ quick add: pick what, then the layout for it ----- */
PT.quickAdd = function () {
  const date = PT.today();
  let when = date;
  const opt = (icon, title, sub, go) => h('button', { class: 'qa-opt', onclick: () => { sh.close(); go(when); } },
    h('span', { class: 'qa-ic' }, icon), h('span', { class: 'grow' }, h('b', {}, title), h('small', {}, sub)), h('span', { class: 'muted' }, '›'));
  const dateIn = h('input', { type: 'date', value: when, oninput: e => { when = e.target.value || date; } });
  const sh = PT.sheet('Add', h('div', {},
    PT.field('Day', dateIn), h('div', { style: { height: '10px' } }),
    opt('🏋️', 'Session', 'Exercises from folders or a saved session', d => PT.addExercises(d, () => { PT.toast('Added to ' + PT.niceDate(d)); PT.render(); })),
    opt('🍽️', 'Meal', 'Stack foods or a usual meal', d => PT.addMealSheet(d)),
    opt('🧘', 'Recovery', 'Stretches, sauna, steam for that day', d => { location.hash = '#/plan/' + d; }),
    opt('📅', 'Event', 'Something on that day (time optional)', d => PT.eventSheet(d))));
};
function fab() {
  let b = document.getElementById('fab');
  if (!b) { b = h('button', { id: 'fab', 'aria-label': 'Add', onclick: () => PT.quickAdd() }, PT.icon('plus', 2.6)); document.body.append(b); }
  return b;
}
PT.showFab = on => { fab().style.display = on ? '' : 'none'; };
})();
