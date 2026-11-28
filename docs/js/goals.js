/* ---------- Goals with steps (Progress tab opens on these) ----------
   Goals are the items in state.goalAreas (More → Goals). Each item can now hold
   steps: [{ id, title, done, sessionId?, date? }]. A step can carry a saved session; "Place in calendar" puts that
   session (or, with no session, an event) on a day, tagged goalId/stepId, so Today can say which goal it builds. */
(function () {
'use strict';
const PT = window.PT, h = PT.h;
const gap = px => h('div', { style: { height: px + 'px' } });

// This app only holds TRAINING goals: one area (an existing "Athletic"/"Training" one, else a new "Training goals").
// Other areas (money, life…) from older versions stay saved but are hidden.
PT.trainingArea = () => {
  const st = PT.state; st.goalAreas = st.goalAreas || [];
  let a = st.goalAreas.find(x => x.id === st.trainingAreaId) || st.goalAreas.find(x => /athlet|training|sport|fitness/i.test(x.title));
  if (!a) { a = { id: PT.uid(), title: 'Training goals', intro: '', current: '', items: [], later: '' }; st.goalAreas.push(a); }
  if (st.trainingAreaId !== a.id) { st.trainingAreaId = a.id; PT.save(); }
  return a;
};
const allGoals = () => { const a = PT.trainingArea(); return (a.items || []).map(it => ({ area: a, it })); };
const findGoal = id => allGoals().find(g => g.it.id === id);
PT.goalPct = it => {
  const st = it.steps || [];
  if (st.length) return Math.round(st.filter(x => x.done).length / st.length * 100);
  const tg = it.target || {};
  if (tg.target !== '' && tg.target != null && tg.now !== '' && tg.now != null && +tg.target !== +tg.start)
    return Math.max(0, Math.min(100, Math.round((+tg.now - +tg.start) / (+tg.target - +tg.start) * 100)));
  return it.done ? 100 : null;
};
const nextStep = it => (it.steps || []).find(x => !x.done);

function goalCard({ area, it }) {
  const pct = PT.goalPct(it), nx = nextStep(it), st = it.steps || [];
  return h('a', { class: 'card tap goal-card', href: '#/progress/goal/' + it.id },
    h('div', { class: 'row between', style: { flexWrap: 'nowrap' } }, h('b', { style: { fontSize: '17px' } }, it.text), pct != null ? h('b', { class: 'red' }, pct + '%') : h('span', { class: 'red' }, '›')),
    pct != null ? h('div', { class: 'bar' + (pct >= 100 ? ' ok' : '') }, h('i', { style: { width: pct + '%' } })) : null,
    h('div', { class: 'small muted' }, st.length ? (nx ? 'Next: ' + nx.title + (nx.date ? ' · ' + PT.niceDate(nx.date) : '') : 'All ' + st.length + ' steps done') : 'No steps yet · tap to add'));
}
PT.goalsBlock = () => {
  const all = allGoals(), list = all.filter(g => !g.it.done), reached = all.filter(g => g.it.done);
  return h('div', {},
    h('h2', {}, 'Training goals'),
    list.length ? list.map(goalCard) : h('div', { class: 'empty' }, 'Add a training goal, e.g. "Complete a marathon", then add simple steps under it.'),
    h('button', { class: 'btn ghost block', onclick: newGoal }, '+ New goal'),
    reached.length ? h('div', { class: 'small muted', style: { marginTop: '8px' } }, 'Reached: ' + reached.map(g => g.it.text).join(' · ')) : null);
};
function newGoal() {
  const d = { text: '' };
  const sh = PT.sheet('New training goal', h('div', {},
    PT.field('Goal', h('input', { placeholder: 'e.g. Complete a marathon', oninput: e => d.text = e.target.value })), gap(12),
    h('button', { class: 'btn block', onclick: () => {
      if (!d.text.trim()) { PT.toast('Name the goal'); return; }
      const it = { id: PT.uid(), text: d.text.trim(), done: false, steps: [] };
      PT.trainingArea().items.push(it); PT.save(); sh.close(); location.hash = '#/progress/goal/' + it.id;
    } }, 'Add goal')));
}

/* ----- goal page ----- */
function goalPage(id) {
  const g = findGoal(id);
  if (!g) return h('div', {}, PT.back('#/progress', 'Progress'), h('div', { class: 'empty' }, 'That goal no longer exists.'));
  const it = g.it; it.steps = it.steps || [];
  const pct = PT.goalPct(it), tg = it.target || {};
  const step = (s, i) => {
    const cb = h('input', { type: 'checkbox', checked: !!s.done });
    cb.addEventListener('change', () => { s.done = cb.checked; if (s.done) s.doneOn = PT.today(); PT.save(); if (s.done) PT.toast('Step done · ' + PT.goalPct(it) + '%'); PT.render(); });
    const sess = s.sessionId ? PT.session(s.sessionId) : null;
    return h('div', { class: 'card step' + (s.done ? ' done' : '') },
      h('label', { class: 'checkrow', style: { border: 0, padding: 0 } }, cb, h('div', { class: 'grow t' }, s.title)),
      h('div', { class: 'step-meta' },
        sess ? h('span', { class: 'pill' }, '🏋️ ' + sess.name) : null,
        s.date ? h('a', { class: 'pill shift', href: '#/plan/' + s.date }, '📅 ' + PT.niceDate(s.date)) : null),
      h('div', { class: 'row', style: { gap: '6px', marginTop: '6px' } },
        s.done ? null : h('button', { class: 'btn small', onclick: () => placeStep(it, s) }, s.date ? 'Move day' : 'Place in calendar'),
        h('button', { class: 'btn ghost small', onclick: () => stepForm(it, s) }, 'Edit'),
        h('button', { class: 'btn ghost small', 'aria-label': 'Move up', onclick: () => { if (i > 0) { [it.steps[i - 1], it.steps[i]] = [it.steps[i], it.steps[i - 1]]; PT.save(); PT.render(); } } }, '↑'),
        h('button', { class: 'btn ghost small', 'aria-label': 'Move down', onclick: () => { if (i < it.steps.length - 1) { [it.steps[i + 1], it.steps[i]] = [it.steps[i], it.steps[i + 1]]; PT.save(); PT.render(); } } }, '↓')));
  };
  return h('div', {}, PT.back('#/progress', 'Progress'),
    h('h1', {}, it.text),
    pct != null ? h('div', {}, h('div', { class: 'row between small' }, h('span', { class: 'muted' }, it.steps.length ? it.steps.filter(x => x.done).length + ' of ' + it.steps.length + ' steps' : (+tg.now) + ' of ' + (+tg.target) + ' ' + (tg.unit || '')), h('b', {}, pct + '%')),
      h('div', { class: 'bar' + (pct >= 100 ? ' ok' : '') }, h('i', { style: { width: pct + '%' } }))) : null,
    it.detail ? PT.section('gd-' + it.id, 'Why and how', null, [h('p', { class: 'small', style: { whiteSpace: 'pre-wrap' } }, it.detail)]) : null,
    h('h2', {}, 'Steps'),
    it.steps.length ? it.steps.map(step) : h('div', { class: 'empty' }, 'Break the goal into steps, e.g. "Run 10 km without stopping". Attach a session to a step and place it in your calendar.'),
    h('button', { class: 'btn block', onclick: () => stepForm(it, null) }, '+ Add step'),
    gap(14),
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost small grow', onclick: () => { it.done = !it.done; PT.save(); PT.toast(it.done ? 'Goal reached 🎉' : 'Goal reopened'); PT.render(); } }, it.done ? 'Reopen goal' : 'Mark goal reached'),
      h('button', { class: 'btn ghost small grow', onclick: () => {
        const d = { t: it.text };
        const sh = PT.sheet('Rename goal', h('div', {}, h('input', { value: it.text, oninput: e => d.t = e.target.value }), gap(10),
          h('button', { class: 'btn block', onclick: () => { if (d.t.trim()) { it.text = d.t.trim(); PT.save(); } sh.close(); PT.render(); } }, 'Save')));
      } }, 'Rename')),
    h('button', { class: 'btn danger block', style: { marginTop: '8px' }, onclick: () => PT.confirm('Delete "' + it.text + '" and its steps?', 'Delete', () => {
      g.area.items = g.area.items.filter(x => x.id !== it.id); PT.save(); location.hash = '#/progress';
    }) }, 'Delete goal'));
}
function stepForm(it, s) {
  const d = s ? Object.assign({}, s) : { id: PT.uid(), title: '', done: false, sessionId: '' };
  const sh = PT.sheet(s ? 'Edit step' : 'New step', h('div', {},
    PT.field('Step', h('input', { value: d.title, placeholder: 'e.g. Run 15 km without stopping', oninput: e => d.title = e.target.value })), gap(8),
    PT.field('Session for this step (optional)', h('select', { onchange: e => d.sessionId = e.target.value },
      h('option', { value: '' }, 'None'), PT.state.sessions.map(x => h('option', { value: x.id, selected: x.id === d.sessionId }, x.name || 'Untitled')))),
    !PT.state.sessions.length ? h('p', { class: 'small muted' }, 'Save sessions in the Sessions tab to attach them here.') : null, gap(12),
    h('button', { class: 'btn block', onclick: () => {
      if (!d.title.trim()) { PT.toast('Write the step'); return; }
      d.title = d.title.trim();
      const i = it.steps.findIndex(x => x.id === d.id); if (i >= 0) it.steps[i] = d; else it.steps.push(d);
      PT.save(); sh.close(); PT.render();
    } }, 'Save step'),
    s ? h('button', { class: 'btn danger block', style: { marginTop: '8px' }, onclick: () => { it.steps = it.steps.filter(x => x.id !== s.id); PT.save(); sh.close(); PT.render(); } }, 'Delete step') : null));
}
// Put the step's session (or an event) on a day. Moving removes what it placed on the old day.
function placeStep(it, s) {
  let when = s.date && s.date >= PT.today() ? s.date : PT.today();
  const sh = PT.sheet('Place step', h('div', {},
    h('p', { style: { marginTop: 0 } }, s.title),
    PT.field('Day', h('input', { type: 'date', value: when, oninput: e => when = e.target.value })), gap(12),
    h('button', { class: 'btn block', onclick: () => {
      if (!when) return;
      if (s.date) { const old = PT.state.plan[s.date]; if (old) { old.exs = (old.exs || []).filter(e => e.stepId !== s.id || PT.hasActual(e)); old.events = (old.events || []).filter(e => e.stepId !== s.id); } }
      const d = PT.ensureDay(when), sess = s.sessionId ? PT.session(s.sessionId) : null;
      if (sess) (sess.exercises || []).forEach(x => d.exs.push(PT.makeEntry(x, { fromSession: sess.id, goalId: it.id, stepId: s.id })));
      else d.events = (d.events || []).concat({ id: PT.uid(), title: s.title, start: '', end: '', goalId: it.id, stepId: s.id });
      s.date = when; PT.save(); sh.close(); PT.toast('Placed on ' + PT.niceDate(when)); PT.render();
    } }, 'Place it')));
}

// For Today: goal steps planned on a date → [{ goal, step }]
PT.stepsOn = date => {
  const day = PT.state.plan[date] || {}, ids = new Set([...(day.exs || []), ...(day.events || [])].map(x => x.stepId).filter(Boolean));
  const out = []; allGoals().forEach(({ it }) => (it.steps || []).forEach(s => { if (ids.has(s.id) || s.date === date) if (!out.some(o => o.step.id === s.id)) out.push({ goal: it, step: s }); }));
  return out;
};
PT.whyBlock = date => {
  const list = PT.stepsOn(date); if (!list.length) return null;
  return h('div', { class: 'card why' }, h('div', { class: 'eyebrow' }, 'Why today matters'),
    list.slice(0, 3).map(({ goal, step }) => h('div', { class: 'why-row' },
      h('a', { class: 'grow', href: '#/progress/goal/' + goal.id }, h('b', {}, goal.text), h('div', { class: 'small muted' }, (step.done ? '✓ ' : 'Step: ') + step.title)),
      step.done ? null : h('button', { class: 'btn ghost small', onclick: () => { step.done = true; step.doneOn = date; PT.save(); PT.toast('Step done · ' + goal.text + ' ' + PT.goalPct(goal) + '%'); PT.render(); } }, '✓ Step'))));
};

/* ----- Progress: goals first, then the week stats ----- */
const stats = PT.views.progress;
PT.views.progress = function (parts) {
  if (parts[1] === 'goal') return goalPage(parts[2]);
  const page = stats(parts), h1 = page.querySelector('h1');
  const block = PT.goalsBlock(), weekHead = h('h2', {}, 'This week');
  if (h1) { h1.after(block); block.after(weekHead); } else page.prepend(block);
  return page;
};
})();
