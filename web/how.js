import { drawer } from './draw.js';
import { SCENES, Water, dot } from './water.js';

const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- a row of columns: the same code, with a tank that is one cell deep ---- */
const COLUMNS = 35;
let row, runs = false;
function dent() {
  row = new Water(COLUMNS, 1); row.speed = 0.7; row.loss = 0; row.settle();
  const k = row.at(17, 0); for (const [i, v] of [[-1, -0.5], [0, -1], [1, -0.5]]) row.now[k + i] = row.before[k + i] = v;
  drawRow();
}
function drawRow() {
  const h = [...row.now.slice(row.at(0, 0), row.at(COLUMNS, 0))], lowest = h.indexOf(Math.min(...h));
  $('row').innerHTML = h.map((v, i) => `<rect class="${Math.abs(v) > 0.03 ? 'push' : ''}" x="${i * 20 + 1}" y="${120 - v * 95}" width="18" height="${120 + v * 95}" rx="4"/>`).join('');
  $('row-says').textContent = row.steps ? `Step ${row.steps}. The lowest column is number ${lowest + 1}, at ${h[lowest].toFixed(2).replace('-', '−')}.` : 'Column 18 is pushed down by 1, and its neighbours by one half.';
}
$('one').onclick = () => { row.step(); drawRow(); };
$('run').onclick = () => { runs = !runs; $('run').setAttribute('aria-pressed', runs); };
$('again').onclick = dent;
dent();
setInterval(() => { if (runs) { row.step(); drawRow(); } }, 110);

/* ---- the chessboard pattern ---- */
export function chessboard(c, steps = 40) {
  const list = [0.05, 0.05]; // the height now and one step before
  while (list.length < steps) list.push((2 - 8 * c * c) * list.at(-1) - list.at(-2));
  return list;
}
function blow() {
  const c = +$('c').value, list = chessboard(c), safe = c <= Math.SQRT1_2, end = Math.max(...list.map(Math.abs));
  let d = ''; list.forEach((h, i) => { d += `${i ? 'L' : 'M'}${20 + i * 10} ${Math.max(-5000, Math.min(5000, 130 - h * 120)).toFixed(1)}`; });
  $('blow').innerHTML = `<path class="axis" d="M20 130H410"/><path class="${safe ? 'safe' : 'bad'}" d="${d}"/>`;
  $('c-out').textContent = c.toFixed(3);
  $('c-says').textContent = safe ? 'It wobbles, but it stays small.' : `After 40 steps it is ${Math.round(end / 0.05).toLocaleString('en-GB')} times as high as at the start, and it keeps growing.`;
}
$('c').oninput = blow; blow();

/* ---- small tanks, which only run while you can see them ---- */
function tank(id, fill) {
  const canvas = $(id), draw = drawer(canvas); if (!draw) return () => {};
  let water, seen = false, time = 0, owed = 0;
  const start = () => { water = new Water(200, 150); water.speed = 0.6; fill(water); water.settle(); for (let i = 0; i < (still ? 500 : 60); i++) water.step(); draw(water); };
  const frame = t => {
    if (!seen) return;
    owed = Math.min(owed + (t - time) * 0.12, 6); time = t;
    for (; owed >= 1; owed--) water.step();
    draw(water); requestAnimationFrame(frame);
  };
  new ResizeObserver(() => { const sharp = Math.min(devicePixelRatio, 2); canvas.width = canvas.clientWidth * sharp; canvas.height = canvas.clientHeight * sharp; water.changed = true; draw(water); }).observe(canvas);
  if (!still) new IntersectionObserver(([e]) => { const before = seen; seen = e.isIntersecting; if (seen && !before) requestAnimationFrame(t => { time = t; frame(t); }); }).observe(canvas);
  canvas.onpointerdown = e => { const r = canvas.getBoundingClientRect(); water.drop((e.clientX - r.x) / r.width * 200, (e.clientY - r.y) / r.height * 150, 5, 0.5); };
  start(); return start;
}
const WAVE = 0.6 * 22, pair = tank('pair', w => { w.bounce = false; for (const s of [-1, 1]) w.source(dot(100 + s * $('gap').value / 2, 75), 22, 0.55); });
tank('mirror', w => SCENES.mirror(w)); tank('lens', w => SCENES.shallow(w));
/** On how many lines from the middle outwards does the water stay calm? */
export const calmLines = gap => 2 * Math.floor(gap / WAVE + 0.5);
function gapped() {
  const gap = +$('gap').value, lines = calmLines(gap);
  $('gap-out').textContent = `${gap} cells`;
  $('gap-says').textContent = lines ? `${(gap / WAVE).toFixed(1)} waves fit between them, so there are ${lines} calm lines.` : 'They are less than half a wave apart, so they never cancel.';
}
$('gap').oninput = () => { gapped(); pair(); }; gapped();
