const menu = document.querySelector('.menu');
const nav = document.querySelector('#nav');
const setMenu = (open) => {
  menu.setAttribute('aria-expanded', open);
  menu.textContent = open ? 'Close' : 'Menu';
  nav.classList.toggle('open', open);
};
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
});

// The 3D stack opens as the skills scroll in and brings forward the layer being read.
// At the projects it closes, turns to face the reader and shows each project on its screen.
const canvas = document.querySelector('.stack canvas');
const skills = document.querySelector('.skills');
const projects = document.querySelector('.projects');
const groups = [...document.querySelectorAll('.skills article')];
const cards = [...document.querySelectorAll('.project')];
const state = { open: 0, focus: -1, show: 0, project: 0 };
const clamp = (n) => Math.min(1, Math.max(0, n));
const enter = (el) => clamp((innerHeight * 0.95 - el.getBoundingClientRect().top) / (innerHeight * 0.6));
function readScroll() {
  const line = innerHeight * (innerWidth > 900 ? 0.5 : 0.72);
  const at = (list) => list.findIndex((el) => {
    const r = el.getBoundingClientRect();
    return r.top <= line && r.bottom > line;
  });
  state.show = enter(projects);
  state.open = enter(skills) * (1 - state.show * 0.85);
  state.focus = state.show > 0.5 ? -1 : at(groups);
  const card = at(cards);
  if (card > -1) state.project = card;
  else if (state.show < 1) state.project = 0;
  groups.forEach((el, i) => el.classList.toggle('on', i === state.focus));
  cards.forEach((el, i) => el.classList.toggle('on', i === card));
}
addEventListener('scroll', readScroll, { passive: true });
addEventListener('resize', readScroll);
readScroll();

addEventListener('load', async () => {
  try {
    await document.fonts.load('500 84px Geist');
    const { start } = await import('./js/scene.js');
    await start(canvas, cards.map((el) => el.querySelector('img').getAttribute('src')), () => state);
    canvas.classList.add('ready');
    // The projects now show on the model, so their inline pictures step aside
    document.documentElement.classList.add('three');
    canvas.addEventListener('webglcontextlost', () => document.documentElement.classList.remove('three'));
    canvas.addEventListener('webglcontextrestored', () => document.documentElement.classList.add('three'));
    readScroll();
  } catch (error) {
    console.warn('3D scene unavailable, showing the still pictures.', error);
  }
});

// Keep the merged count current. The number in the HTML is the fallback.
fetch('https://api.github.com/search/issues?per_page=1&q=' + encodeURIComponent('author:Anik-tB type:pr is:merged -user:Anik-tB'))
  .then((r) => (r.ok ? r.json() : null))
  .then((d) => {
    if (d && d.total_count > 17) document.querySelectorAll('[data-merged]').forEach((el) => { el.textContent = d.total_count; });
  })
  .catch(() => {});
