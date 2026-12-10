(function () {
'use strict';
const PT = window.PT, h = PT.h;
const gap = px => h('div', { style: { height: px + 'px' } });

PT.views.sessions = function (parts) {
  if (parts[1]) return editor(parts[1]);
  const list = PT.state.sessions;
  return h('div', {},
    PT.back('#/library', 'Sessions'),
    h('h1', {}, 'Session library'),
    h('p', { class: 'small muted', style: { marginTop: 0 } }, 'Build routines you repeat. On any day, tap Add exercises and open ★ Session library to drop a whole session in, or pick single exercises from the folders.'),
    h('a', { class: 'btn block', href: '#/sessions/new', style: { marginBottom: '14px' } }, '+ New session'),
    list.length ? list.map(card) : h('div', { class: 'empty' }, 'No sessions yet. Tap New session, open the folders (e.g. Chest, then Swim) and stack what you want.'));
};

function card(s) {
  return h('a', { class: 'card tap', href: '#/sessions/' + s.id },
    h('div', { class: 'row between' }, h('h3', {}, s.name), h('span', { class: 'pill type' }, PT.typeLabel(s.type))),
    h('div', { class: 'muted small' }, s.exercises.length + (s.exercises.length === 1 ? ' exercise' : ' exercises') + (s.tags.length ? ' · ' + s.tags.map(PT.tagLabel).join(', ') : '')),
    s.exercises.length ? h('div', { class: 'small', style: { marginTop: '6px' } }, s.exercises.slice(0, 4).map(e => e.name).join(' · ') + (s.exercises.length > 4 ? ' …' : '')) : null);
}

/* ---------- your optional range for one exercise (min = level 1, max = level 10) ---------- */
// Fills `box` with the form; calls done(lib) after saving.
PT.rangeForm = function (box, lib, done, cancel) {
  const r = JSON.parse(JSON.stringify(lib.range || { min: {}, max: {} }));
  let kind = lib.kind || 'strength', unit = lib.unit || 'km';
  function col(which, label) {
    const v = r[which];
    const f = kind === 'strength'
      ? [PT.field('Sets', PT.numInput(v.sets, x => v.sets = x, '', '1')), PT.field('Reps', PT.numInput(v.reps, x => v.reps = x, '', '1')), PT.field('Kg', PT.numInput(v.kg, x => v.kg = x, 'body', '0.5'))]
      : kind === 'cardio'
        ? [PT.field('Distance (' + unit + ')', PT.numInput(v.distance, x => v.distance = x)), PT.field('Time', PT.durInput(v.time, x => v.time = x, 'h:mm:ss'))]
        : kind === 'laps'
        ? [PT.field('Sets', PT.numInput(v.sets, x => v.sets = x, '1', '1')), PT.field('Laps per set (' + PT.pool() + ' m)', PT.numInput(v.laps, x => v.laps = x, '', '1')), PT.field('Time (optional)', PT.durInput(v.time, x => v.time = x, 'm:ss'))]
        : [PT.field('Rounds', PT.numInput(v.rounds, x => v.rounds = x, '', '1')), PT.field('Time per round', PT.durInput(v.time, x => v.time = x, 'm:ss'))];
    return h('div', { class: 'card', style: { margin: 0 } }, h('b', { class: which === 'max' ? 'red' : '' }, label), gap(6), f.map(x => h('div', { style: { marginBottom: '6px' } }, x)));
  }
  function draw() {
    PT.fill(box,
      h('p', { class: 'small muted', style: { marginTop: 0 } }, 'Optional. Your easiest (level 1) and your max (level 10). The app uses it to suggest a target. What you actually do is always what gets tracked.'),
      h('label', { class: 'f' }, 'Measured by'), PT.seg(PT.KINDS, kind, v => { kind = v; draw(); }), gap(8),
      kind === 'cardio' ? h('div', { style: { marginBottom: '8px' } }, PT.seg([['km', 'km'], ['m', 'metres']], unit, v => { unit = v; draw(); })) : null,
      h('div', { class: 'grid2' }, col('min', 'Level 1 · warm-up'), col('max', 'Level 10 · max')), gap(12),
      h('div', { class: 'row' },
        cancel ? h('button', { class: 'btn ghost grow', onclick: cancel }, 'Back') : null,
        h('button', { class: 'btn grow', onclick: () => {
          const keys = PT.FIELDS[kind];
          const any = w => keys.some(k => +r[w][k]);
          if (!any('min') || !any('max')) { PT.toast('Fill in both levels'); return; }
          lib.kind = kind; lib.unit = kind === 'cardio' ? unit : ''; lib.range = { min: pick(r.min, keys), max: pick(r.max, keys) };
          PT.save(); done(lib);
        } }, 'Save range')));
  }
  const pick = (o, keys) => keys.reduce((a, k) => (a[k] = o[k] === '' || o[k] == null ? '' : +o[k], a), {});
  draw();
};

/* ---------- folder browser: pick exercises or whole saved sessions ---------- */
// onAdd(list of session-exercises), called each time something is added. The sheet stays open so you can stack.
// opts.planForm: on a day, tapping an exercise opens its boxes to type the plan before adding it.
PT.browseSheet = function (onAdd, opts) {
  opts = opts || {};
  const box = h('div', {});
  const sh = PT.sheet('Add exercises', box);
  let added = 0;
  const addedLine = () => added ? h('div', { class: 'small red', style: { marginBottom: '8px', fontWeight: 700 } }, added + ' added · keep stacking or tap Done') : null;
  const done = h('button', { class: 'btn block', style: { marginTop: '14px' }, onclick: () => sh.close() }, 'Done');

  function home() {
    let q = '';
    const results = h('div', {});
    const search = h('input', { placeholder: 'Search all exercises', oninput: e => { q = e.target.value.trim().toLowerCase(); drawResults(); } });
    function drawResults() {
      if (!q) { PT.fill(results, folders()); return; }
      const rows = PT.state.exercises.filter(e => e.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
      // nothing found? add it there and then (e.g. "rowing machine")
      const raw = search.value.trim();
      PT.fill(results, rows.length ? rows.map(e => exRow(e, home)) : h('div', { class: 'empty' }, 'No matches.'),
        h('button', { class: 'btn ghost block', onclick: () => newEx('', home, '', raw) }, '+ Add "' + raw + '" as a new exercise'));
    }
    function folders() {
      const mine = PT.state.sessions.filter(s => s.id !== opts.skipId);
      return [
        !opts.noSessions ? h('div', { class: 'card tap folder', onclick: sessionsFolder }, h('div', { class: 'row between' }, h('b', {}, '★ Session library'), h('span', { class: 'muted small' }, mine.length + ' ›'))) : null,
        PT.FOLDERS.map(([group, list]) => [h('h2', {}, group), h('div', { class: 'folders' }, list.map(([tag, label]) => {
          const n = PT.state.exercises.filter(e => PT.inFolder(e, tag)).length;
          return h('div', { class: 'folder-tile', onclick: () => folder(tag, group + ' › ' + label) }, h('b', {}, label), h('span', { class: 'small muted' }, n + ' exercises'));
        }))])
      ];
    }
    PT.fill(box, addedLine(), search, gap(4), results, done);
    drawResults();
  }

  function exRow(lib, back, from) {
    const stats = PT.exStatsText(lib);
    return h('div', { class: 'card tap', onclick: () => choose(lib, back, from) },
      h('div', { class: 'row between' }, h('b', {}, lib.name), h('span', { class: 'red', style: { fontWeight: 800, fontSize: '22px' } }, '+')),
      stats ? h('div', { class: 'small muted' }, stats) : null);
  }

  // A folder opens straight to its exercises.
  function folder(tag, title) {
    const from = title.split(' › ')[1];
    const back = () => folder(tag, title);
    const rows = PT.state.exercises.filter(e => PT.inFolder(e, tag)).sort((a, b) => a.name.localeCompare(b.name));
    PT.fill(box, h('button', { class: 'back', onclick: home }, '‹ Folders'),
      h('div', { class: 'row between', style: { marginTop: '4px', flexWrap: 'nowrap' } }, h('h2', { style: { margin: '10px 0' } }, from || title),
        h('button', { class: 'btn ghost small', onclick: () => newEx(tag, back, from) }, '+ New exercise')), addedLine(),
      rows.length ? rows.map(e => exRow(e, back, from)) : h('div', { class: 'empty' }, 'Nothing here yet.'), done);
  }

  // New exercise: name it, say how it's measured, pick a folder if there isn't one yet, and it's added straight away.
  function newEx(tag, back, from, name) {
    const d = { name: name || '', kind: tag ? PT.defaultKind(tag) : 'cardio', unit: 'km', tags: tag ? [tag] : [] };
    const draw = () => PT.fill(box, h('button', { class: 'back', onclick: back }, '‹ Back'), h('h2', {}, 'New exercise'),
      PT.field('Name', h('input', { value: d.name, placeholder: tag === 'cardio' || !tag ? 'e.g. Rowing machine' : 'e.g. Dumbbell fly', oninput: e => d.name = e.target.value })), gap(10),
      h('label', { class: 'f' }, 'Measured by'), PT.seg(PT.KINDS, d.kind, v => { d.kind = v; draw(); }),
      d.kind === 'cardio' ? h('div', { style: { marginTop: '8px' } }, PT.seg([['km', 'km'], ['m', 'metres']], d.unit, v => d.unit = v)) : null,
      !tag ? [gap(10), h('label', { class: 'f' }, 'Folder'), PT.chips(PT.TAGS, d.tags, () => {})] : null,
      gap(12),
      h('button', { class: 'btn block', onclick: () => {
        const nm = d.name.trim(); if (!nm) { PT.toast('Name it first'); return; }
        if (PT.state.exercises.some(e => e.name.toLowerCase() === nm.toLowerCase())) { PT.toast('You already have that one'); return; }
        if (PT.isSwim({ name: nm, muscles: d.tags }) && d.kind !== 'laps') d.kind = 'laps'; // swims are always sets × laps
        const muscles = d.tags.length ? d.tags.slice() : [d.kind === 'cardio' ? 'cardio' : d.kind === 'laps' ? 'swim' : d.kind === 'time' ? 'mma' : 'full'];
        const lib = { id: PT.uid(), name: nm, muscles, kind: d.kind, unit: d.kind === 'cardio' ? d.unit : '', notes: '', link: '' };
        PT.state.exercises.push(lib); PT.save(); choose(lib, back, from || PT.tagLabel(muscles[0]));
      } }, 'Add it'),
      h('p', { class: 'small muted' }, 'It is saved to your Exercise library too. You can set its min/max later; that is optional.'));
    draw();
  }


  function choose(lib, back, from) {
    if (!from) { const t = (lib.muscles || [])[0]; from = t ? PT.tagLabel(t) : lib.name; }
    if (opts.planForm) { planForm(lib, back, from); return; }
    // session builder: one tap adds it
    const lv = PT.lastLevel(lib) || 7;
    onAdd([{ id: PT.uid(), exId: lib.id, name: lib.name, kind: lib.kind || 'strength', level: lv }], null, from);
    added++; PT.toast('Added ' + lib.name); back();
  }

  // On a day: tapping an exercise goes straight to its boxes (sets × laps, distance, sets × reps × kg…).
  // Faded numbers are what you did last time; leave it blank to fill in on the day.
  function planForm(lib, back, from) {
    const kind = lib.kind || 'strength', unit = lib.unit || 'km', p = {};
    const last = PT.lastDone({ exId: lib.id, name: lib.name }, '9999-12-31'), ph = last ? last.ex : {};
    const num = (k, label, step) => PT.field(label, PT.numInput('', v => p[k] = v, +ph[k] ? String(ph[k]) : '', step));
    const dur = (k, label, def) => PT.field(label, PT.durInput(0, v => p[k] = v, +ph[k] ? PT.fmtDur(ph[k]) : def));
    const fields = kind === 'laps' ? h('div', { class: 'grid3' }, num('sets', 'Sets', '1'), num('laps', 'Laps (' + PT.pool() + ' m)', '1'), dur('time', 'Time', 'm:ss'))
      : kind === 'cardio' ? h('div', { class: 'grid2' }, num('distance', 'Distance (' + unit + ')'), dur('time', 'Time', 'h:mm:ss'))
      : kind === 'time' ? h('div', { class: 'grid2' }, num('rounds', 'Rounds', '1'), dur('time', 'Time per round', 'm:ss'))
      : h('div', { class: 'grid3' }, num('sets', 'Sets', '1'), num('reps', 'Reps', '1'), num('kg', 'Kg', '0.5'));
    const stats = PT.exStatsText(lib);
    PT.fill(box, h('button', { class: 'back', onclick: back }, '‹ Back'),
      h('h2', { style: { marginTop: '4px' } }, lib.name),
      stats ? h('div', { class: 'small muted', style: { marginBottom: '6px' } }, stats) : null,
      h('label', { class: 'f' }, 'Planned'), fields,
      h('div', { class: 'small muted', style: { marginTop: '6px' } }, last ? 'Faded = last time (' + PT.niceDate(last.date) + '). ' : '', 'Leave blank to fill in later.'),
      h('button', { class: 'btn block', style: { marginTop: '12px' }, onclick: () => {
        onAdd([{ id: PT.uid(), exId: lib.id, name: lib.name, kind, level: PT.lastLevel(lib) || 7, plan: Object.assign({}, p) }], null, from);
        added++; PT.toast('Added ' + lib.name); back();
      } }, 'Add to day'));
  }

  function sessionsFolder() {
    const mine = PT.state.sessions.filter(s => s.id !== opts.skipId);
    PT.fill(box, h('button', { class: 'back', onclick: home }, '‹ Folders'), h('h2', { style: { marginTop: '4px' } }, 'Session library'), addedLine(),
      h('p', { class: 'small muted' }, mine.length ? 'Tap one to stack all of its exercises in, at the levels you saved.' : 'No saved sessions yet. Build them in Library → Session library.'),
      mine.map(s => h('div', { class: 'card tap', onclick: () => {
        onAdd(s.exercises.map(e => Object.assign(JSON.parse(JSON.stringify(e)), { id: PT.uid() })), s, s.name);
        added += s.exercises.length; PT.toast('Added ' + s.name); sessionsFolder();
      } }, h('div', { class: 'row between' }, h('b', {}, s.name), h('span', { class: 'pill' }, PT.typeLabel(s.type))),
        h('div', { class: 'small muted' }, s.exercises.map(e => e.name).join(' · ')))), done);
  }
  home();
  return sh;
};

/* ---------- session editor ---------- */
function deriveTags(exs) {
  const set = new Set();
  exs.forEach(e => { const lib = PT.libEx(e); if (lib) (lib.muscles || []).forEach(m => set.add(m)); });
  return [...set];
}
function deriveType(tags, exs) {
  const sports = ['run', 'swim', 'bike', 'mma'].filter(t => tags.includes(t));
  const hasStrength = exs.some(e => { const l = PT.libEx(e); return (l ? l.kind : e.kind) === 'strength'; });
  if (sports.length === 1 && !hasStrength) return sports[0];
  if (!sports.length) return 'strength';
  return 'other';
}

function editor(id) {
  const existing = PT.session(id);
  if (id !== 'new' && !existing) return h('div', {}, PT.back('#/sessions', 'Session library'), h('div', { class: 'empty' }, 'That session no longer exists.'));
  const draft = existing ? JSON.parse(JSON.stringify(existing)) : { id: PT.uid(), name: '', type: 'strength', tags: [], exercises: [] };
  const parts = []; // names of what was stacked, used to suggest a session name
  let nameTouched = !!existing;
  const root = h('div', {});
  const nameIn = h('input', { placeholder: 'e.g. Chest + Swim', value: draft.name, oninput: e => { draft.name = e.target.value; nameTouched = true; } });

  function suggestName() {
    if (nameTouched) return;
    draft.name = parts.slice(0, 4).join(' + ');
    nameIn.value = draft.name;
  }

  function exCard(ex, i) {
    const lib = PT.libEx(ex), ranged = PT.hasRange(lib);
    const lv = ex.level || 7;
    const preview = PT.exText(PT.target(ex, lv));
    const step = d => { ex.level = Math.min(10, Math.max(1, lv + d)); draw(); };
    return h('div', { class: 'card' },
      h('div', { class: 'row between', style: { flexWrap: 'nowrap' } },
        h('b', {}, ex.name),
        h('div', { class: 'row', style: { flexWrap: 'nowrap', gap: '4px' } },
          h('button', { class: 'btn ghost small', 'aria-label': 'Move up', onclick: () => { if (i > 0) { [draft.exercises[i - 1], draft.exercises[i]] = [draft.exercises[i], draft.exercises[i - 1]]; draw(); } } }, '↑'),
          h('button', { class: 'btn ghost small', 'aria-label': 'Move down', onclick: () => { if (i < draft.exercises.length - 1) { [draft.exercises[i + 1], draft.exercises[i]] = [draft.exercises[i], draft.exercises[i + 1]]; draw(); } } }, '↓'),
          h('button', { class: 'btn danger small', 'aria-label': 'Remove', onclick: () => { draft.exercises.splice(i, 1); draw(); } }, '✕'))),
      h('div', { class: 'stepper' },
        h('button', { class: 'btn ghost small', onclick: () => step(-1) }, '−'),
        h('div', { class: 'grow' }, h('div', { class: 'red', style: { fontWeight: 800 } }, 'Level ' + lv), h('div', { class: 'small' }, preview)),
        h('button', { class: 'btn ghost small', onclick: () => step(1) }, '+')),
      !ranged && lib ? h('button', { class: 'btn ghost small block', style: { marginTop: '8px' }, onclick: () => {
        const box = h('div', {}); const sh = PT.sheet('Your range: ' + lib.name, box);
        PT.rangeForm(box, lib, () => { ex.exId = lib.id; sh.close(); draw(); });
      } }, 'Set my range for this (warm-up → max)') : null,
      !lib ? h('div', { class: 'small muted', style: { marginTop: '6px' } }, 'Not in your exercise library, so it scales from what was written.') : null,
      h('textarea', { class: 'ex-note', placeholder: 'Note / cue (optional): shows under this exercise on the day', value: ex.notes || '', onchange: e => { ex.notes = e.target.value.trim(); } }));
  }

  function draw() {
    PT.fill(root,
      PT.back('#/sessions', 'Session library'),
      h('h1', {}, existing ? 'Edit session' : 'New session'),
      PT.field('Name', nameIn),
      PT.field('About this session (optional)', h('textarea', { placeholder: 'What it is for, e.g. short easy swim for breathing rhythm', value: draft.notes || '', onchange: e => { draft.notes = e.target.value.trim(); } })), gap(14),
      h('button', { class: 'btn block', onclick: () => PT.browseSheet((list, fromSession, from) => {
        draft.exercises.push(...list);
        if (from && !parts.includes(from)) parts.push(from);
        suggestName(); draw();
      }, { skipId: draft.id }) }, '+ Add from folders'),
      h('h2', {}, draft.exercises.length ? 'Exercises · ' + draft.exercises.length : 'Exercises'),
      draft.exercises.length ? draft.exercises.map(exCard) : h('div', { class: 'empty' }, 'Open the folders and stack what you want, e.g. Strength › Chest then Cardio › Swim. You can also add a whole saved session.'),
      h('h2', {}, 'Recovery with this session'),
      PT.state.routines.length ? h('div', {},
        h('p', { class: 'small muted', style: { marginTop: 0 } }, 'Routines from your recovery list that come with this session. When you put it on a day they are added to that day\'s warm-up / cool-down (combined with any other session that day).'),
        PT.chips(PT.state.routines.map(r => [r.id, (r.name || 'Untitled') + ' · ' + (r.phase === 'before' ? 'before' : 'after')]), draft.routineIds = draft.routineIds || [], sel => { draft.routineIds = sel; }))
        : h('p', { class: 'small muted', style: { marginTop: 0 } }, 'Make routines in Sessions → Recovery, then attach them here.'),
      gap(18),
      h('button', { class: 'btn block', onclick: save }, 'Save session'),
      existing ? h('div', { class: 'row', style: { marginTop: '10px' } },
        h('button', { class: 'btn ghost grow', onclick: duplicate }, 'Duplicate'),
        h('button', { class: 'btn danger grow', onclick: del }, 'Delete')) : null);
  }

  function save() {
    draft.name = draft.name.trim();
    if (!draft.exercises.length) { PT.toast('Add at least one exercise'); return; }
    if (!draft.name) { PT.toast('Give the session a name'); return; }
    draft.tags = deriveTags(draft.exercises);
    if (!draft.tags.length) draft.tags = (existing && existing.tags) || [];
    draft.type = deriveType(draft.tags, draft.exercises);
    const i = PT.state.sessions.findIndex(s => s.id === draft.id);
    if (i >= 0) PT.state.sessions[i] = draft; else PT.state.sessions.push(draft);
    PT.save(); PT.toast('Saved'); location.hash = '#/sessions';
  }
  function duplicate() {
    const c = JSON.parse(JSON.stringify(draft));
    c.id = PT.uid(); c.name = c.name + ' (copy)'; c.exercises.forEach(e => e.id = PT.uid());
    PT.state.sessions.push(c); PT.save(); PT.toast('Duplicated'); location.hash = '#/sessions/' + c.id;
  }
  function del() {
    PT.confirm('Delete "' + draft.name + '"? Planned (not yet logged) uses of it are removed from your plan. Logged sessions are kept.', 'Delete', () => {
      PT.state.sessions = PT.state.sessions.filter(s => s.id !== draft.id);
      Object.values(PT.state.plan).forEach(d => d.items = (d.items || []).filter(it => it.sessionId !== draft.id || it.logId));
      PT.save(); location.hash = '#/sessions';
    });
  }
  draw();
  return root;
}
})();
