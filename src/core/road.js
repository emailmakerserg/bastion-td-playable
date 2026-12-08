// Road — a polyline. Creep progress is stored as distance traveled; world coordinates are derived from it.
// That keeps speed independent of segment lengths and makes "closest to the castle" a simple number comparison.
export class Road {
  #points;
  #starts = []; // cumulative distance from the start of the road to each segment's start

  constructor(points) {
    this.#points = points.map(([x, y]) => ({ x, y }));
    let total = 0;
    for (let i = 0; i < this.#points.length - 1; i++) {
      this.#starts.push(total);
      const a = this.#points[i], b = this.#points[i + 1];
      total += Math.hypot(b.x - a.x, b.y - a.y);
    }
    this.length = total;
  }

  get points() {
    return this.#points;
  }

  // Writes the point at distance d into out.x/out.y, clamped to the endpoints.
  pointAt(d, out) {
    const pts = this.#points;
    if (d <= 0) { out.x = pts[0].x; out.y = pts[0].y; return out; }
    if (d >= this.length) { out.x = pts[pts.length - 1].x; out.y = pts[pts.length - 1].y; return out; }
    let i = this.#starts.length - 1;
    while (this.#starts[i] > d) i--;
    const a = pts[i], b = pts[i + 1];
    const t = (d - this.#starts[i]) / Math.hypot(b.x - a.x, b.y - a.y);
    out.x = a.x + (b.x - a.x) * t;
    out.y = a.y + (b.y - a.y) * t;
    return out;
  }
}

// Wave schedule — a pure decision: which creeps spawn during battle interval [from, to).
// No mutable state, no clock: time is passed as an argument, so the schedule can be tested as a pure function.
export class WavePlan {
  #spawns = []; // { at, kind, wave } sorted by ascending `at`
  #starts = []; // { at, wave } — first spawn of each wave

  constructor(groups) {
    for (const { wave, at, kind, count, every } of groups) {
      for (let i = 0; i < count; i++) this.#spawns.push({ at: at + i * every, kind, wave });
    }
    this.#spawns.sort((a, b) => a.at - b.at);
    for (const s of this.#spawns) if (!this.#starts.some((w) => w.wave === s.wave)) this.#starts.push({ at: s.at, wave: s.wave });
    this.waves = this.#starts.length;
    this.lastAt = this.#spawns.at(-1)?.at ?? 0;
    this.total = this.#spawns.length;
  }

  spawnsBetween(from, to, fn) {
    for (const s of this.#spawns) if (s.at >= from && s.at < to) fn(s);
  }

  wavesStartingBetween(from, to, fn) {
    for (const w of this.#starts) if (w.at >= from && w.at < to) fn(w);
  }

  finishedBy(time) {
    return time > this.lastAt;
  }
}
