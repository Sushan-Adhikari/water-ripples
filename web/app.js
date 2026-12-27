import { SCENES, Water, dot } from './water.js';
import { drawer } from './draw.js';

const $ = id => document.getElementById(id), canvas = $('water'), draw = drawer(canvas);
const CELLS = 75000, STEPS = 3; // cells in the grid, and steps of the simulation per picture (at 60 a second)
const ABOUT = {
  sources: 'Where two crests meet the water rises twice as high. Where a crest meets a dip they cancel, which leaves calm lines between the wave makers.',
  slits: 'Straight waves pass through two gaps, and each gap becomes a new source of rings. Behind the wall they add up and cancel. Light does the same.',
  shallow: 'Waves are slower where the water is shallow. The middle of each wave falls behind, so it bends and gathers in one bright place. A glass lens does this with light.',
  mirror: 'The wall is a parabola and the wave maker is at its focus. Rings that hit the wall leave it as straight waves, as in a torch or a dish antenna.',
};
let water, scene = 'pond', raining = false, paused = false;

function fill(name = scene) {
  scene = name;
  const ratio = innerWidth / innerHeight, height = Math.round(Math.sqrt(CELLS / ratio));
  water = new Water(Math.round(height * ratio), height);
  water.speed = Number($('speed').value); water.loss = 0.032 / 1.5 ** $('last').value;
  SCENES[name](water); $('bounce').checked = water.bounce; water.settle();
  $('about').textContent = ABOUT[name] ?? ''; $('about').hidden = !ABOUT[name];
}
function resize() {
  const sharp = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * sharp); canvas.height = Math.round(innerHeight * sharp);
  fill();
}

/* ---- touching the water ---- */

const tool = () => document.querySelector('[name=tool]:checked').value, last = new Map();
const cell = e => [e.clientX / innerWidth * water.width, e.clientY / innerHeight * water.height];
function touch(from, to) {
  const far = Math.hypot(to[0] - from[0], to[1] - from[1]), kind = tool(), many = Math.max(1, Math.ceil(far / 1.5));
  for (let i = 1; i <= many; i++) {
    const x = from[0] + (to[0] - from[0]) * i / many, y = from[1] + (to[1] - from[1]) * i / many;
    if (kind === 'finger') water.drop(x, y, 5, 0.42 / (far ? 2.2 : 1));
    else water.wall(x, y, kind === 'wall' ? 2.6 : 7, kind === 'wall');
  }
  if (kind !== 'finger') water.changed = true;
  if (kind === 'rub') water.sources = water.sources.filter(s => !s.cells.some(([x, y]) => Math.hypot(x - to[0], y - to[1]) < 8));
}
canvas.onpointerdown = e => {
  $('hint').classList.add('gone'); $('more').open = false;
  const at = cell(e);
  if (tool() === 'source') return water.source(dot(...at), 22, 0.55);
  try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer has already gone */ }
  last.set(e.pointerId, at); touch(at, at);
};
canvas.onpointermove = e => { if (last.has(e.pointerId)) { const at = cell(e); if (Math.hypot(at[0] - last.get(e.pointerId)[0], at[1] - last.get(e.pointerId)[1]) >= 1) { touch(last.get(e.pointerId), at); last.set(e.pointerId, at); } } };
canvas.onpointerup = canvas.onpointercancel = e => last.delete(e.pointerId);
canvas.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('hint').classList.add('gone'); water.drop(water.width / 2, water.height / 2, 7, 0.8); } };

/* ---- controls ---- */

const toggle = (id, on) => $(id).setAttribute('aria-pressed', on);
$('scene').onchange = () => { $('hint').classList.add('gone'); fill($('scene').value); };
$('rain').onclick = () => { raining = !raining; toggle('rain', raining); $('hint').classList.add('gone'); };
$('pause').onclick = () => { paused = !paused; toggle('pause', paused); };
$('clear').onclick = () => { if (raining) $('rain').click(); $('scene').value = 'pond'; fill('pond'); };
$('speed').oninput = () => { water.speed = Number($('speed').value); };
$('last').oninput = () => { water.loss = 0.032 / 1.5 ** $('last').value; water.settle(); };
$('bounce').onchange = () => { water.bounce = $('bounce').checked; water.settle(); };

/* ---- running ---- */

let time = 0, owed = 0;
function frame(t) {
  // the same speed on a 60 Hz and a 120 Hz screen, and no rush to catch up after a pause
  owed = Math.min(owed + (t - time) * 0.06 * STEPS, STEPS * 3); time = t;
  if (paused) owed = 0;
  for (; owed >= 1; owed--) {
    if (raining && Math.random() < 0.09) water.drop(Math.random() * water.width, Math.random() * water.height, 3 + Math.random() * 2, 0.55);
    water.step();
  }
  draw(water);
  requestAnimationFrame(frame);
}
if (draw) {
  resize();
  let timer;
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(resize, 150); });
  // two first drops show that the water moves
  water.drop(water.width * 0.3, water.height * 0.35, 6, 0.7); setTimeout(() => water.drop(water.width * 0.7, water.height * 0.6, 6, 0.7), 700);
  requestAnimationFrame(t => { time = t; frame(t); });
} else { $('fail').hidden = false; $('hint').hidden = true; document.querySelector('.dock').hidden = true; }
