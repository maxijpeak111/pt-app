/* ---------- updates from Claude ----------
   Claude adds entries to updates.json (in this public repo). On open, any update this phone hasn't applied yet is
   merged in automatically. Before the first one, a full copy of your data is kept in localStorage `pt.v1.preupdate`.
   Merging only ADDS: items whose id (or name) is new; nothing you made is changed or deleted.
   Format: { "updates": [ { "id": "unique", "title": "…", "data": {
     sessions, exercises, customStretches, routines, foods, meals, quotes,
     goalAreas: [{ id, title, items: [{ id, text, detail, steps: [{ id, title, sessionId }] }] }],
     goalSteps: [{ goalId | goalMatch (title regex), steps: [...] }],
     plan: [{ date, note, sessions: [{ name, set: { "<exercise name>": { sets, reps, kg, laps, time, distance, rounds, notes } } }] }] } } ] }
   plan (v21): puts saved sessions (matched by name) onto dates, with the planned amounts written in and each exercise's
   notes underneath. A session already on that day is skipped; a day note is only added if it isn't there yet. Your
   own sessions, logs and notes are never touched, and you can move or delete anything it placed. */
(function () {
'use strict';
const PT = window.PT;
const key = x => String(x.id || '') + '|' + String(x.name || x.title || x.text || '').trim().toLowerCase();
function addNew(list, items) {
  let n = 0;
  (items || []).forEach(x => {
    const nm = String(x.name || x.title || x.text || '').trim().toLowerCase();
    if (list.some(y => (x.id && y.id === x.id) || (nm && String(y.name || y.title || y.text || '').trim().toLowerCase() === nm))) return;
    list.push(JSON.parse(JSON.stringify(Object.assign({ id: x.id || PT.uid() }, x)))); n++;
  });
  return n;
}
function placePlan(u) {
  const st = PT.state, d = u.data || {};
  if (!d.plan || !d.plan.length) return 0;
  st.planPlaced = st.planPlaced || [];
  if (st.planPlaced.includes(u.id)) return 0;
  let n = 0;
  (d.plan || []).forEach(pd => {
    if (!pd || !/^\d{4}-\d{2}-\d{2}$/.test(String(pd.date || ''))) return;
    const day = PT.ensureDay(pd.date); day.exs = day.exs || [];
    (pd.sessions || []).forEach(ps => {
      const nm = String(typeof ps === 'string' ? ps : ps.name || '').trim().toLowerCase();
      const s = st.sessions.find(x => String(x.name || '').trim().toLowerCase() === nm); if (!s) return;
      if (day.exs.some(en => en.fromSession === s.id)) return;
      const set = (ps && ps.set) || {};
      s.exercises.forEach(e => {
        const o = Object.assign({}, e, set[e.name] || {});
        const en = PT.makeEntry(Object.assign({}, o, { plan: o }), { fromSession: s.id, fromUpdate: u.id });
        day.exs.push(en);
      });
      n++;
    });
    if (pd.note && !(day.note || '').includes(pd.note)) day.note = day.note ? pd.note + '\n' + day.note : pd.note;
  });
  st.planPlaced.push(u.id);
  return n;
}
function apply(u) {
  const st = PT.state, d = u.data || {};
  ['sessions', 'exercises', 'customStretches', 'routines', 'foods', 'meals', 'quotes'].forEach(k => { st[k] = st[k] || []; addNew(st[k], d[k]); });
  st.goalAreas = st.goalAreas || [];
  (d.goalAreas || []).forEach(a => {
    let ex = st.goalAreas.find(x => x.id === a.id || x.title.toLowerCase() === String(a.title).toLowerCase());
    if (!ex) { ex = { id: a.id || PT.uid(), title: a.title, intro: a.intro || '', current: '', items: [], later: '' }; st.goalAreas.push(ex); }
    (a.items || []).forEach(it => {
      let g = ex.items.find(x => x.id === it.id || x.text.toLowerCase() === String(it.text).toLowerCase());
      if (!g) { g = Object.assign({ done: false, steps: [] }, JSON.parse(JSON.stringify(it)), { steps: [] }); ex.items.push(g); }
      if (!g.detail && it.detail) g.detail = it.detail;
      g.steps = g.steps || []; addNew(g.steps, (it.steps || []).map(s => Object.assign({ done: false }, s)));
    });
  });
  placePlan(u);
  (d.goalSteps || []).forEach(gs => {
    const rx = gs.goalMatch ? new RegExp(gs.goalMatch, 'i') : null;
    st.goalAreas.forEach(a => a.items.forEach(g => { if (g.id === gs.goalId || (rx && rx.test(g.text))) { g.steps = g.steps || []; addNew(g.steps, (gs.steps || []).map(s => Object.assign({ done: false }, s))); } }));
  });
}
PT.checkUpdates = async function () {
  let list;
  try { const r = await fetch('updates.json', { cache: 'no-store' }); if (!r.ok) return; list = (await r.json()).updates || []; } catch (e) { return; }
  const st = PT.state; st.appliedUpdates = st.appliedUpdates || [];
  const todo = list.filter(u => u && u.id && !st.appliedUpdates.includes(u.id));
  // v21: calendar placements are tracked on their own, so an update an older app version already took in
  // (it only knew how to add the sessions) still gets its days placed now.
  const late = list.filter(u => u && u.id && st.appliedUpdates.includes(u.id) && u.data && u.data.plan && !(st.planPlaced || []).includes(u.id));
  if (late.length) { let n = 0; late.forEach(u => { try { n += placePlan(u); } catch (e) { console.warn('plan failed', u.id, e); } }); PT.save(); PT.render(); if (n) PT.toast('Calendar updated: ' + n + ' sessions placed'); }
  if (!todo.length) return;
  try { localStorage.setItem('pt.v1.preupdate', JSON.stringify(st)); } catch (e) { /* storage full: still safe, merge only adds */ }
  todo.forEach(u => { try { apply(u); } catch (e) { console.warn('update failed', u.id, e); } st.appliedUpdates.push(u.id); });
  PT.save(); PT.render();
  PT.toast(todo.length === 1 ? 'Updated: ' + (todo[0].title || 'from Claude') : todo.length + ' updates from Claude added');
};
window.addEventListener('load', () => setTimeout(PT.checkUpdates, 800));
document.addEventListener('visibilitychange', () => { if (!document.hidden) PT.checkUpdates(); });
})();
