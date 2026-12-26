// Start-up and navigation. Each section is a module that fills <main>.
const views = {
  explore: () => import('./explorer.js').then(m => m.showExplorer),
  learn: () => import('./course.js').then(m => m.showCourse),
  level: () => import('./course.js').then(m => m.showLevel),
  library: () => import('./library.js').then(m => m.showLibrary),
  pressure: () => import('./pressure.js').then(m => m.showPressure),
  functionals: () => import('./functionals.js').then(m => m.showFunctionals),
  convergence: () => import('./convergence.js').then(m => m.showConvergence),
  theory: () => import('./theory.js').then(m => m.showTheory),
  modes: () => import('./modes.js').then(m => m.showModes),
  optimisers: () => import('./optimisers.js').then(m => m.showOptimisers),
  sources: () => import('./sources.js').then(m => m.showSources)
};
const root = document.getElementById('view');
let turn = 0;

async function route(first) {
  const [name, ...rest] = location.hash.slice(1).split('-');
  const view = views[name] ? name : 'explore', arg = rest.join('-');
  const mine = ++turn;
  document.querySelectorAll('.top nav a').forEach(a => {
    const here = a.getAttribute('href') === '#' + (view === 'level' ? 'learn' : view);
    if (here) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
    if (here) a.parentNode.scrollTo({ left: a.offsetLeft - a.parentNode.offsetLeft - 60 });
  });
  try {
    const show = await views[view]();
    if (mine !== turn) return;
    const page = document.createElement('div');
    const y = view === 'explore' && root.dataset.view === 'explore' ? scrollY : 0;
    root.replaceChildren(page);
    root.dataset.view = view;
    await show(page, arg);
    // on a phone the rows of these tables turn into blocks, and every cell carries the name of its column
    for (const t of page.querySelectorAll('table.lefty')) {
      const names = [...t.querySelectorAll('thead th')].map(h => h.textContent);
      for (const r of t.tBodies[0].rows) [...r.cells].forEach((c, i) => { if (i && names[i]) c.dataset.name = names[i]; });
    }
    if (mine === turn && first !== true) { scrollTo(0, y); root.focus({ preventScroll: true }); }
  } catch (e) {
    console.error(e);
    const p = document.createElement('p');
    p.className = 'band';
    p.textContent = 'This section did not load. Reload the page to try again. (' + e.message + ')';
    root.replaceChildren(p);
  }
}
addEventListener('hashchange', route);
route(true);
