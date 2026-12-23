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
   own sessions, logs and notes are never touched, and you can move or delete anything it placed.
   A plan session can have skip: ["<exercise name>"] (left out that day, e.g. a short version).
   replaces (v25): { plans: ["<older update id>"], sessions: ["<session id>"] } swaps out an older plan Claude placed. Only
   entries that older update placed, from today on, on days not completed and with nothing logged are taken off (a copy
   is kept in state.replacedPlan). Saved sessions go only if they are exactly as Claude shipped them and unused. */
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
      const skip = ((ps && ps.skip) || []).map(x => String(x).toLowerCase());
      s.exercises.forEach(e => {
        if (skip.includes(String(e.name).toLowerCase())) return;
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
// data.unplan: [{ date, from: [update ids], note?, clearNote? }] takes sessions an earlier update placed off one day
// (never anything logged or added by hand); a copy is kept in state.replacedPlan.
function unplan(u) {
  const st = PT.state;
  ((u.data && u.data.unplan) || []).forEach(x => {
    const day = st.plan[x.date]; if (!day || PT.dayCompleted(x.date)) return;
    const out = (day.exs || []).filter(en => (x.from || []).includes(en.fromUpdate) && !PT.hasActual(en));
    if (out.length) { st.replacedPlan = st.replacedPlan || {}; st.replacedPlan[u.id] = Object.assign({}, st.replacedPlan[u.id], { [x.date]: { exs: out, note: day.note || '' } }); day.exs = day.exs.filter(en => !out.includes(en)); }
    if (x.clearNote) day.note = (day.note || '').replace(x.clearNote, '').replace(/^\n+|\n+$/g, '');
    if (x.note && !(day.note || '').includes(x.note)) day.note = day.note ? x.note + '\n' + day.note : x.note;
  });
}
const COMPARE = ['name', 'kind', 'sets', 'reps', 'kg', 'laps', 'time', 'distance', 'rounds', 'notes'];
const print = s => JSON.stringify([s.name, s.notes || '', (s.routineIds || []).length, (s.exercises || []).map(e => COMPARE.map(k => e[k] == null ? '' : String(e[k])))]);
// Swap out an older plan (see "replaces" above). Tracked on its own, so it still runs if an older app version took the update in.
function replaceOld(u, list) {
  const st = PT.state, r = u.data && u.data.replaces; if (!r) return false;
  st.plansReplaced = st.plansReplaced || [];
  if (st.plansReplaced.includes(u.id)) return false;
  const today = PT.today(), ids = r.plans || [], kept = {};
  const olds = list.filter(x => x && ids.includes(x.id) && x.data);
  Object.keys(st.plan).filter(d => d >= today).forEach(d => {
    const day = st.plan[d]; if (!day || PT.dayCompleted(d)) return;
    const out = (day.exs || []).filter(en => ids.includes(en.fromUpdate) && !PT.hasActual(en));
    if (out.length) { kept[d] = { exs: out, note: day.note || '' }; day.exs = day.exs.filter(en => !out.includes(en)); }
    olds.forEach(o => (o.data.plan || []).forEach(pd => {
      if (pd.date === d && pd.note && (day.note || '').includes(pd.note)) { kept[d] = kept[d] || { exs: [], note: day.note }; day.note = day.note.replace(pd.note, '').replace(/^\n+|\n+$/g, ''); }
    }));
  });
  if (Object.keys(kept).length) { st.replacedPlan = st.replacedPlan || {}; st.replacedPlan[u.id] = kept; }
  const used = new Set();
  Object.values(st.plan).forEach(day => ((day && day.exs) || []).forEach(en => en.fromSession && used.add(en.fromSession)));
  (st.goalAreas || []).forEach(a => (a.items || []).forEach(g => (g.steps || []).forEach(x => x.sessionId && used.add(x.sessionId))));
  const shipped = {}; olds.forEach(o => (o.data.sessions || []).forEach(s => { shipped[s.id] = print(s); }));
  st.sessions = st.sessions.filter(s => !((r.sessions || []).includes(s.id) && !used.has(s.id) && shipped[s.id] === print(s)));
  st.plansReplaced.push(u.id);
  return true;
}
function apply(u, list) {
  const st = PT.state, d = u.data || {};
  replaceOld(u, list);
  unplan(u);
  ['sessions', 'exercises', 'customStretches', 'routines', 'foods', 'meals', 'quotes'].forEach(k => { st[k] = st[k] || []; addNew(st[k], d[k]); });
  // data.sessionRoutines: [{ sessions: [ids], routines: [ids] }] attaches recovery routines to saved sessions (only adds)
  (d.sessionRoutines || []).forEach(x => st.sessions.forEach(ss => { if (!(x.sessions || []).includes(ss.id)) return;
    ss.routineIds = ss.routineIds || []; (x.routines || []).forEach(id => { if (!ss.routineIds.includes(id) && st.routines.some(r => r.id === id)) ss.routineIds.push(id); }); }));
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
  const lateSwap = list.filter(u => u && u.id && st.appliedUpdates.includes(u.id) && u.data && u.data.replaces && !(st.plansReplaced || []).includes(u.id));
  if (lateSwap.length) { try { localStorage.setItem('pt.v1.preupdate', JSON.stringify(st)); } catch (e) { /* still safe, a copy is kept in state */ } lateSwap.forEach(u => { try { replaceOld(u, list); } catch (e) { console.warn('replace failed', u.id, e); } }); PT.save(); PT.render(); }
  if (!todo.length) return;
  try { localStorage.setItem('pt.v1.preupdate', JSON.stringify(st)); } catch (e) { /* storage full: still safe, merge only adds */ }
  todo.forEach(u => { try { apply(u, list); } catch (e) { console.warn('update failed', u.id, e); } st.appliedUpdates.push(u.id); });
  PT.save(); PT.render();
  PT.toast(todo.length === 1 ? 'Updated: ' + (todo[0].title || 'from Claude') : todo.length + ' updates from Claude added');
};
window.addEventListener('load', () => setTimeout(PT.checkUpdates, 800));
document.addEventListener('visibilitychange', () => { if (!document.hidden) PT.checkUpdates(); });
})();
