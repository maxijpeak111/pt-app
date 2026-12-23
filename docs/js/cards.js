/* ---------- v28: sessions as cards, a colour per sport, moving sessions, weekly totals ----------
   A day's exercises (day.exs) are grouped by the saved session they came from (en.fromSession); anything added on its
   own is grouped by sport. Nothing new is stored: these are views on the same data. */
(function () {
'use strict';
const PT = window.PT, h = PT.h;
PT.SPORT_META = { strength: ['Weights', '🏋️'], run: ['Run', '🏃'], swim: ['Swim', '🏊'], bike: ['Bike', '🚴'], mma: ['MMA', '🥊'], other: ['Training', '💪'] };
const known = s => PT.SPORT_META[s] ? s : 'other';
const sportOfEntry = en => PT.entrySport(en) || (en.kind === 'time' && /mma|box|spar|pad|wrestl|bjj/i.test(en.name) ? 'mma' : 'strength');
// "Push 1 · Strength (bench)" → Push 1 / Strength (bench)
PT.shortName = n => String(n || '').split(' · ')[0].replace(/\s*\([^)]*\)\s*$/, '').trim() || 'Session';
const subName = n => { const p = String(n || '').split(' · '); return p.length > 1 ? p.slice(1).join(' · ') : (/\(([^)]*)\)\s*$/.exec(n || '') || [])[1] || ''; };
PT.dayGroups = date => {
  const out = [], by = {};
  PT.dayExs(date).forEach(en => {
    const s = en.fromSession && PT.session(en.fromSession), sp = s ? known(s.type === 'other' ? sportOfEntry(en) : s.type) : known(sportOfEntry(en)), key = s ? s.id : 'x-' + sp;
    if (!by[key]) { by[key] = { key, sport: sp, name: s ? PT.shortName(s.name) : PT.SPORT_META[sp][0], sub: s ? subName(s.name) : 'Added on its own', items: [] }; out.push(by[key]); }
    by[key].items.push(en);
  });
  out.forEach(g => { g.logged = g.items.some(PT.hasActual); g.done = g.logged && g.items.every(e => PT.hasActual(e) || e.skipped); });
  return out;
};
const amt = (en, x) => x ? PT.exText(Object.assign({ kind: en.kind, unit: en.unit }, x)) : '';
const amtOf = en => en.skipped ? 'Skipped' : amt(en, PT.hasActual(en) ? en.actual : PT.hasPlan(en) ? en.plan : PT.entryTarget(en));

/* ----- numbers for a set of exercises ----- */
const lapsOf = x => (+x.sets || 1) * (+x.laps || 0);
function sum(items, which) {
  const t = { laps: 0, km: 0, bike: 0 };
  items.forEach(en => { const x = which === 'actual' ? (PT.hasActual(en) ? en.actual : null) : (en.plan || PT.entryTarget(en)); if (!x || (which === 'actual' && en.skipped)) return;
    const sp = PT.entrySport(en); if (en.kind === 'laps') t.laps += lapsOf(x); else if (sp === 'run') t.km += PT.entryKm({ [which]: x, kind: en.kind, unit: en.unit }, which); else if (sp === 'bike') t.bike += (+x.time || 0) * (+x.sets || 1) / 60; });
  return t;
}
function summary(g) {
  const t = sum(g.items, 'plan'), n = g.items.length;
  if (g.sport === 'swim' && t.laps) return t.laps + ' laps · ' + Math.round(t.laps * PT.pool()) + ' m';
  if (g.sport === 'run' && t.km) return PT.r1(t.km) + ' km';
  if (g.sport === 'bike' && t.bike) return Math.round(t.bike) + ' min';
  return n + (n === 1 ? ' exercise' : ' exercises');
}

/* ----- weekly totals per sport: done of planned ----- */
PT.weekTotals = ws => {
  const T = { swim: [0, 0], run: [0, 0], bike: [0, 0], strength: [0, 0] };
  for (let i = 0; i < 7; i++) { const d = PT.addDays(ws, i), gs = PT.dayGroups(d), all = PT.dayExs(d), p = sum(all, 'plan'), a = sum(all, 'actual');
    T.swim[1] += p.laps; T.swim[0] += a.laps; T.run[1] += p.km; T.run[0] += a.km; T.bike[1] += p.bike; T.bike[0] += a.bike;
    gs.filter(g => g.sport === 'strength').forEach(g => { T.strength[1]++; if (g.logged) T.strength[0]++; }); }
  return T;
};
PT.weekTotalsBlock = ws => {
  const T = PT.weekTotals(ws), rows = [['swim', 'laps', x => Math.round(x)], ['run', 'km', x => PT.r1(x)], ['bike', 'min', x => Math.round(x)], ['strength', 'sessions', x => x]].filter(([s]) => T[s][0] || T[s][1]);
  if (!rows.length) return null;
  return h('div', { class: 'wt-grid' }, rows.map(([s, unit, f]) => { const [a, p] = T[s];
    return h('div', { class: 'wt sp-' + s }, h('div', { class: 'wt-l' }, PT.SPORT_META[s][0]), h('div', { class: 'wt-n' }, h('b', {}, String(f(a))), h('span', {}, p ? ' / ' + f(p) + ' ' + unit : ' ' + unit)),
      h('div', { class: 'wt-b' }, h('i', { style: { width: Math.min(100, p ? a / p * 100 : 100) + '%' } }))); }));
};

/* ----- move a session to another day ----- */
PT.moveSession = (from, key, to) => {
  const g = PT.dayGroups(from).find(x => x.key === key); if (!g || to === from) return false;
  if (g.items.some(PT.hasActual)) { PT.toast('Already logged, so it stays put'); return false; }
  if (key.slice(0, 2) !== 'x-' && PT.dayGroups(to).some(x => x.key === key)) { PT.toast(g.name + ' is already on that day'); return false; }
  const a = PT.ensureDay(from), b = PT.ensureDay(to); b.exs = b.exs || [];
  a.exs = a.exs.filter(e => !g.items.includes(e)); b.exs.push(...g.items);
  if (b.completed) { b.completed = false; PT.syncDayLog(to); }
  if (a.completed) PT.syncDayLog(from);
  PT.save(); return true;
};
PT.moveSheet = (from, key) => {
  const g = PT.dayGroups(from).find(x => x.key === key); if (!g) return;
  const go = to => { if (!to || !PT.moveSession(from, key, to)) return; sh.close(); PT.render(); PT.toast(g.name + ' moved to ' + PT.niceDate(to)); };
  const today = PT.today(), ws = PT.weekStart(from), start = ws < today ? today : ws;
  const days = Array.from({ length: 14 }, (_, i) => PT.addDays(start, i));
  const other = h('input', { type: 'date', onchange: e => go(e.target.value) });
  const sh = PT.sheet('Move ' + g.name, h('div', {}, h('p', { class: 'small muted', style: { marginTop: 0 } }, 'Now on ' + PT.niceDate(from) + '. Pick the new day.'),
    h('div', { class: 'mv' }, days.map(d => { const gs = PT.dayGroups(d), s = (PT.state.plan[d] || {}).shift;
      return h('button', { class: 'mv-d' + (d === from ? ' now' : ''), disabled: d === from, onclick: () => go(d) }, h('span', { class: 'mv-w' }, h('small', {}, PT.dayName(d)), h('b', {}, String(PT.parse(d).getDate()))),
        h('span', { class: 'grow' }, h('span', { class: 'mv-s' }, d === from ? 'It’s here now' : s ? s.start + '–' + s.end : 'No shift'), gs.length ? h('span', { class: 'chips-sp' }, gs.map(x => h('span', { class: 'spc sp-' + x.sport }, x.name))) : h('span', { class: 'small muted' }, 'Nothing planned'))); })),
    h('h2', {}, 'Another day'), other));
};
PT.sessionSheet = (date, key) => {
  const g = PT.dayGroups(date).find(x => x.key === key); if (!g) return;
  const sh = PT.sheet(g.name, h('div', {}, h('p', { class: 'small muted', style: { marginTop: 0 } }, [g.sub, summary(g), PT.niceDate(date)].filter(Boolean).join(' · ')), exList(g),
    h('div', { class: 'row', style: { marginTop: '14px' } }, g.logged ? null : h('button', { class: 'btn grow', onclick: () => { sh.close(); PT.moveSheet(date, key); } }, 'Move to another day'),
      h('a', { class: 'btn ghost grow', href: '#/plan/' + date, onclick: () => sh.close() }, 'Open day'))));
};
const exList = g => h('div', { class: 'sc-list' }, g.items.map(en => h('div', { class: 'sc-ex' + (PT.hasActual(en) ? ' done' : '') },
  h('div', { class: 'sc-l' }, h('b', {}, PT.hasActual(en) ? h('span', { class: 'ok' }, '✓ ') : null, en.name), h('span', {}, amtOf(en))), en.note ? h('div', { class: 'sc-note' }, en.note) : null)));

/* ----- one session, done as planned ----- */
PT.logGroup = (date, key) => {
  const g = PT.dayGroups(date).find(x => x.key === key), open = g.items.filter(e => !PT.hasActual(e) && !e.skipped);
  if (open.some(e => !PT.hasPlan(e) && !PT.entryTarget(e))) { location.hash = '#/plan/' + date; PT.toast('Fill in the ones with no plan'); return; }
  open.forEach(e => { e.actual = Object.assign({}, PT.hasPlan(e) ? e.plan : PT.entryTarget(e)); });
  const d = PT.ensureDay(date), all = d.exs.every(e => PT.hasActual(e) || e.skipped);
  if (all) { d.completed = true; d.completedAt = Date.now(); }
  PT.syncDayLog(date); PT.save(); PT.render();
  if (all) { const ws = PT.weekStart(date), ds = [0, 1, 2, 3, 4, 5, 6].map(i => PT.addDays(ws, i)); PT.celebrate('Day done', ds.filter(PT.dayCompleted).length + ' of ' + ds.filter(x => PT.dayExs(x).length).length + ' training days this week'); }
  else PT.toast(g.name + ' logged ✓');
};

/* ----- the card on Today ----- */
const openCard = {};
PT.sessionCard = (date, g) => {
  const k = date + g.key, body = h('div', { class: 'sc-body' }), wrap = h('div', { class: 'card sc sp-' + g.sport + (g.done ? ' done' : '') });
  const show = () => { wrap.classList.toggle('open', !!openCard[k]); head.setAttribute('aria-expanded', String(!!openCard[k]));
    PT.fill(body, openCard[k] ? h('div', {}, exList(g), g.done ? null : h('button', { class: 'btn block', style: { marginTop: '12px' }, onclick: () => PT.logGroup(date, g.key) }, '✓ Done as planned'), h('div', { class: 'row', style: { marginTop: '8px' } },
      h('a', { class: 'btn ghost small grow', href: '#/plan/' + date }, g.logged ? 'Edit log' : 'Log details'), g.logged ? null : h('button', { class: 'btn ghost small grow', onclick: () => PT.moveSheet(date, g.key) }, 'Move day'))) : null); };
  const head = h('button', { class: 'sc-head', onclick: () => { openCard[k] = !openCard[k]; show(); } }, h('span', { class: 'sc-ic' }, PT.SPORT_META[g.sport][1]),
    h('span', { class: 'grow' }, h('b', {}, g.name), h('small', {}, [g.sub, summary(g)].filter(Boolean).join(' · '))), g.done ? h('span', { class: 'sc-ok' }, 'Done ✓') : h('span', { class: 'sc-ch' }, PT.icon('chev')));
  wrap.append(head, body); show(); return wrap;
};
})();
