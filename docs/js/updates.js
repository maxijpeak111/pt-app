/* ---------- updates from Claude ----------
   Claude adds entries to updates.json (in this public repo). On open, any update this phone hasn't applied yet is
   merged in automatically. Before the first one, a full copy of your data is kept in localStorage `pt.v1.preupdate`.
   Merging only ADDS: items whose id (or name) is new; nothing you made is changed or deleted.
   Format: { "updates": [ { "id": "unique", "title": "…", "data": {
     sessions, exercises, customStretches, routines, foods, meals, quotes,
     goalAreas: [{ id, title, items: [{ id, text, detail, steps: [{ id, title, sessionId }] }] }],
     goalSteps: [{ goalId | goalMatch (title regex), steps: [...] }] } } ] } */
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
  if (!todo.length) return;
  try { localStorage.setItem('pt.v1.preupdate', JSON.stringify(st)); } catch (e) { /* storage full: still safe, merge only adds */ }
  todo.forEach(u => { try { apply(u); } catch (e) { console.warn('update failed', u.id, e); } st.appliedUpdates.push(u.id); });
  PT.save(); PT.render();
  PT.toast(todo.length === 1 ? 'Updated: ' + (todo[0].title || 'from Claude') : todo.length + ' updates from Claude added');
};
window.addEventListener('load', () => setTimeout(PT.checkUpdates, 800));
document.addEventListener('visibilitychange', () => { if (!document.hidden) PT.checkUpdates(); });
})();
