(function () {
'use strict';
const PT = window.PT, h = PT.h;
// Tabs: Today · Calendar · Sessions · Progress · More (old routes still work)
const NAV = [['today', 'Today', 'today'], ['plan', 'Calendar', 'plan'], ['library', 'Sessions', 'library'], ['progress', 'Progress', 'progress'], ['more', 'More', 'more']];

PT.render = function () {
  const parts = (location.hash || '#/today').replace(/^#\/?/, '').split('/');
  const key = { log: 'plan', fuel: 'more', journal: 'more', sessions: 'library', recover: 'library' }[parts[0]] || parts[0];
  const view = PT.views[parts[0]] || PT.views.today;
  if (PT.applyTheme) PT.applyTheme();
  let node;
  try { node = view(parts); }
  catch (e) { console.error(e); node = h('div', { class: 'card' }, h('h3', {}, 'Something went wrong'), h('p', { class: 'small muted' }, String(e.message || e)), h('a', { class: 'btn small', href: '#/today' }, 'Back to Today')); }
  document.getElementById('app').replaceChildren(node);
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.k === key));
  if (PT.showFab) PT.showFab(['today', 'plan', 'progress'].includes(key));
};

document.getElementById('nav').replaceChildren(...NAV.map(([k, l, ic]) => h('a', { href: '#/' + k, 'data-k': k, 'aria-label': l }, PT.icon(ic), h('span', {}, l))));
window.addEventListener('hashchange', () => {
  document.getElementById('modal').replaceChildren(); document.body.classList.remove('noscroll');
  window.scrollTo(0, 0); PT.render();
});
if (!location.hash) location.hash = '#/today';
PT.render();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
