// The water: a grid of heights that follows the wave equation. No drawing here, so it can be tested on its own.

export class Water {
  /** Heights are kept in a frame one cell larger on each side, so that every cell has four neighbours. */
  constructor(width, height) {
    this.width = width; this.height = height; this.row = width + 2;
    const n = this.row * (height + 2);
    this.now = new Float32Array(n); this.before = new Float32Array(n); this.next = new Float32Array(n);
    this.open = new Float32Array(n); // 1 for water, 0 for wall
    this.depth = new Float32Array(n).fill(1); // 1 is deep. Waves travel sqrt(depth) times as fast
    this.keep = new Float32Array(n); // how much of its movement a cell keeps each step
    this.speed = 0.6; this.loss = 0.004; this.bounce = true;
    this.sources = []; this.steps = 0;
    this.clearWalls(); this.settle();
  }
  at(x, y) { return (y + 1) * this.row + x + 1; }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.width && y < this.height; }

  /** Works out `keep`. If waves should not bounce off the edges, movement fades in a band around them. */
  settle() {
    const band = Math.round(Math.min(this.width, this.height) / 7);
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
      const edge = Math.min(x, y, this.width - 1 - x, this.height - 1 - y), depth = Math.max(0, 1 - edge / band);
      this.keep[this.at(x, y)] = 1 - this.loss - (this.bounce ? 0 : 0.25 * depth ** 3);
    }
  }
  clearWalls() { for (let y = 0; y < this.height; y++) this.open.fill(1, this.at(0, y), this.at(this.width, y)); }
  calm() { this.now.fill(0); this.before.fill(0); this.sources = []; this.steps = 0; }

  /** Pushes the water down in a smooth, round dent. */
  drop(x, y, radius, depth) {
    const r = Math.ceil(radius);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const d = Math.hypot(i, j) / radius, a = Math.round(x) + i, b = Math.round(y) + j;
      if (d >= 1 || !this.inside(a, b) || !this.open[this.at(a, b)]) continue;
      const dent = depth * (1 + Math.cos(Math.PI * d)) / 2, k = this.at(a, b);
      this.now[k] -= dent; this.before[k] -= dent;
    }
  }
  wall(x, y, radius, on = true) {
    for (let b = Math.floor(y - radius); b <= y + radius; b++) for (let a = Math.floor(x - radius); a <= x + radius; a++) {
      if (!this.inside(a, b) || Math.hypot(a - x, b - y) > radius) continue;
      const k = this.at(a, b);
      this.open[k] = on ? 0 : 1;
      if (on) this.now[k] = this.before[k] = 0;
    }
  }

  /** Makes a round place shallow. The depth changes over a few cells, like a bank of sand. */
  shallow(x, y, radius, depth) {
    for (let b = 0; b < this.height; b++) for (let a = 0; a < this.width; a++) {
      const t = Math.max(0, Math.min(1, (radius - Math.hypot(a - x, b - y)) / 4 + 0.5)), k = this.at(a, b);
      this.depth[k] = Math.min(this.depth[k], 1 - (1 - depth) * t * t * (3 - 2 * t));
    }
  }

  /** One step. A cell is pulled towards its neighbours; walls and closed edges do not pull, so waves bounce off them.
      speed is in cells per step. Above 0.707 this method blows up, whatever the grid. */
  step() {
    const { now, before, next, open, keep, depth, row } = this, k = Math.min(this.speed, 0.7) ** 2;
    for (let y = 0; y < this.height; y++) for (let c = this.at(0, y), end = c + this.width; c < end; c++) {
      if (!open[c]) continue;
      const h = now[c], d = depth[c]; // between two cells the depth is their average, so what one gains the other loses
      const pull = 0.5 * (open[c - 1] * (d + depth[c - 1]) * (now[c - 1] - h) + open[c + 1] * (d + depth[c + 1]) * (now[c + 1] - h) + open[c - row] * (d + depth[c - row]) * (now[c - row] - h) + open[c + row] * (d + depth[c + row]) * (now[c + row] - h));
      next[c] = h + (h - before[c]) * keep[c] + k * pull;
    }
    this.steps++;
    for (const s of this.sources) {
      const grow = Math.min(1, (this.steps - s.since) / s.period);
      for (const [x, y] of s.cells) if (this.inside(x, y) && open[this.at(x, y)]) next[this.at(x, y)] = s.height * grow * Math.sin(2 * Math.PI * (this.steps - s.since) / s.period);
    }
    this.before = now; this.now = next; this.next = before;
  }
  /** Something that bobs up and down for ever. It is a dot, or a line that makes straight waves. */
  source(cells, period, height) { this.sources.push({ cells, period, height, since: this.steps }); }
}

export const dot = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => [Math.round(x) + i, Math.round(y) + j]);

/** Ready-made arrangements. Sizes follow the grid, so that they look the same on any screen. */
export const SCENES = {
  pond(w) { w.bounce = true; },
  sources(w) {
    w.bounce = false;
    for (const side of [-1, 1]) w.source(dot(w.width / 2 + side * w.height * 0.13, w.height / 2), 22, 0.55);
  },
  slits(w) {
    w.bounce = false;
    const x = Math.round(w.width * 0.36), gap = Math.round(w.height * 0.11), slit = Math.max(3, Math.round(w.height * 0.018));
    for (let y = 0; y < w.height; y++) if (![-1, 1].some(s => Math.abs(y - w.height / 2 - s * gap) <= slit)) for (let i = 0; i < 4; i++) w.wall(x + i, y, 0.5);
    w.source(Array.from({ length: w.height }, (_, y) => [Math.round(w.width * 0.17), y]), 20, 0.2);
  },
  shallow(w) {
    w.bounce = false;
    w.shallow(w.width * 0.42, w.height / 2, w.height * 0.26, 0.4);
    w.source(Array.from({ length: w.height }, (_, y) => [Math.round(w.width * 0.12), y]), 26, 0.16);
  },
  mirror(w) {
    w.bounce = false;
    // a bowl shaped like a parabola: waves from its focus leave as straight lines
    const f = w.height * 0.2, x0 = w.width * 0.2;
    for (let y = -w.height * 0.4; y <= w.height * 0.4; y += 0.25) for (let i = 0; i < 4; i++) w.wall(Math.round(x0 + y * y / (4 * f)) - i, Math.round(w.height / 2 + y), 0.9);
    w.source(dot(x0 + f, w.height / 2), 20, 0.8);
  },
};
