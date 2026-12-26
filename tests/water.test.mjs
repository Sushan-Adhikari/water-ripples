import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SCENES, Water, dot } from '../web/water.js';

const tank = (w = 201, h = 201, set = {}) => { const t = Object.assign(new Water(w, h), { loss: 0 }, set); t.settle(); return t; };
const run = (t, n) => { for (let i = 0; i < n; i++) t.step(); return t; };
const most = t => t.now.reduce((a, b) => Math.max(a, Math.abs(b)), 0);

test('a ring travels at the speed that was set', () => {
  for (const speed of [0.3, 0.5, 0.7]) {
    const t = tank(401, 401, { speed }); t.drop(200, 200, 12, 1);
    const front = () => { let best = 0, at = 0; for (let r = 25; r < 195; r++) { const v = -t.now[t.at(200 + r, 200)]; if (v > best) { best = v; at = r; } } return at; };
    run(t, Math.round(80 / speed)); const a = front(), from = t.steps;
    run(t, Math.round(80 / speed)); const measured = (front() - a) / (t.steps - from);
    assert.ok(Math.abs(measured / speed - 1) < 0.04, `${measured} instead of ${speed}`);
  }
});
test('a drop in the middle stays symmetric', () => {
  const t = tank(); t.drop(100, 100, 6, 1); run(t, 260);
  for (let i = 1; i < 100; i += 7) { const v = [[i, 0], [-i, 0], [0, i], [0, -i]].map(([x, y]) => t.now[t.at(100 + x, 100 + y)]); for (const x of v) assert.ok(Math.abs(x - v[0]) < 1e-4); }
});
test('no water is lost or made: the average height stays the same', () => {
  const t = tank(); t.drop(60, 90, 8, 1); t.wall(120, 100, 20);
  const sum = () => t.now.reduce((a, b) => a + b, 0), start = sum(); run(t, 800);
  assert.ok(Math.abs(sum() / start - 1) < 0.01, `${sum()} instead of ${start}`);
});
test('it stays calm up to the limit, and blows up above it', () => {
  const t = tank(101, 101, { speed: 5 }); t.drop(50, 50, 3, 1); run(t, 3000); // step() holds the speed at 0.7
  assert.ok(most(t) < 2);
  const raw = tank(101, 101); raw.drop(50, 50, 3, 1);
  const min = Math.min; Math.min = (a, b) => (b === 0.7 ? 0.75 : min(a, b)); try { run(raw, 300); } finally { Math.min = min; }
  assert.ok(!(most(raw) < 1e3));
});
test('walls keep the water out and throw waves back', () => {
  const t = tank(200, 60); for (let y = 0; y < 60; y++) t.wall(100, y, 0.5);
  t.drop(60, 30, 5, 1); run(t, 600);
  for (let y = 0; y < 60; y++) for (let x = 100; x < 200; x++) assert.equal(t.now[t.at(x, y)], 0);
});
test('open edges let waves out, closed ones do not', () => {
  const left = bounce => { const t = tank(200, 200, { bounce }); t.drop(100, 100, 8, 1); run(t, 700); let sum = 0; const mean = t.now.reduce((a, b) => a + b, 0) / 4e4; for (let y = 60; y < 140; y++) for (let x = 60; x < 140; x++) sum += (t.now[t.at(x, y)] - mean) ** 2; return sum; };
  assert.ok(left(false) < left(true) / 50);
});
test('two sources cancel where one is half a wave further away', () => {
  const t = tank(301, 301, { bounce: false, speed: 0.6 }), gap = 40, period = 24, wave = 0.6 * period;
  for (const s of [-1, 1]) t.source(dot(150 + s * gap / 2, 150), period, 0.5);
  run(t, 500);
  const strength = angle => { const x = 150 + 95 * Math.sin(angle), y = 150 - 95 * Math.cos(angle); let peak = 0; const u = Object.assign(Object.create(Water.prototype), t, { now: t.now.slice(), before: t.before.slice(), next: t.next.slice() }); for (let i = 0; i < period; i++) { u.step(); peak = Math.max(peak, Math.abs(u.now[u.at(Math.round(x), Math.round(y))])); } return peak; };
  const dark = Math.asin(wave / 2 / gap), bright = Math.asin(wave / gap);
  assert.ok(strength(dark) < 0.35 * strength(0), 'quiet at half a wave');
  assert.ok(strength(bright) > 0.7 * strength(0), 'loud again at a whole wave');
});
test('every scene runs without blowing up', () => {
  for (const name in SCENES) { const t = new Water(320, 200); SCENES[name](t); t.settle(); t.drop(200, 60, 5, 1); run(t, 1500); assert.ok(most(t) < 5, name); }
});
