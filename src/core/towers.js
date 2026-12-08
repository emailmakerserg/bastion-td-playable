// Catalog of tower kinds — a table owned by its aggregate: numbers come from config,
// while targeting policies and impacts are wired by key from registries passed at the assembly point.
// A new tower kind is a config row, not a code branch.
export class TowerKinds {
  #kinds = new Map();

  constructor(table, levels, { targeting, impacts }) {
    for (const [key, k] of Object.entries(table)) {
      const stats = [];
      for (let level = 1; level <= levels.max; level++) {
        const n = level - 1;
        stats.push(Object.freeze({
          ...k,
          damage: k.damage * levels.damage ** n,
          range: k.range * levels.range ** n,
          interval: k.interval * levels.interval ** n,
        }));
      }
      this.#kinds.set(key, Object.freeze({
        key,
        cost: k.cost,
        upgradeCost: k.upgrade,
        maxLevel: levels.max,
        targeting: targeting[k.targeting],
        impact: impacts[k.impact],
        stats,
      }));
    }
  }

  get(key) {
    return this.#kinds.get(key) ?? null;
  }

  keys() {
    return [...this.#kinds.keys()];
  }
}

// Tower — an entity: built (level 1) → upgraded (level 2). Upgrading past max returns a refusal with a reason.
// Cooldown is state of the tower itself, shared across all its shots rather than belonging to a single shot.
export class Tower {
  level = 1;
  #cooldown = 0;

  constructor(id, spot, kind) {
    this.id = id;
    this.spot = spot;
    this.kind = kind;
  }

  get x() {
    return this.spot.x;
  }

  get y() {
    return this.spot.y;
  }

  get stats() {
    return this.kind.stats[this.level - 1];
  }

  canUpgrade() {
    if (this.level >= this.kind.maxLevel) return { ok: false, code: 'max_level', detail: { level: this.level } };
    return { ok: true, cost: this.kind.upgradeCost };
  }

  upgrade() {
    const verdict = this.canUpgrade();
    if (verdict.ok) this.level++;
    return verdict;
  }

  // Whether the tower is ready to fire after advancing time by dt.
  ready(dt) {
    this.#cooldown -= dt;
    return this.#cooldown <= 0;
  }

  fired() {
    this.#cooldown = this.stats.interval;
  }
}

// Registry of towers by spot (entity lookup lives in a dedicated registry). Invariant: at most one tower per spot.
export class Towers {
  #spots;
  #bySpot = new Map(); // lookup by spot id
  #list = []; // frame iteration via array index without a Map iterator
  #nextId = 1;

  constructor(spots) {
    this.#spots = spots.map(([x, y], id) => Object.freeze({ id, x, y }));
  }

  get spots() {
    return this.#spots;
  }

  get count() {
    return this.#bySpot.size;
  }

  at(spotId) {
    return this.#bySpot.get(spotId) ?? null;
  }

  canPlace(spotId) {
    if (!this.#spots[spotId]) return { ok: false, code: 'unknown_spot', detail: { spot: spotId } };
    if (this.#bySpot.has(spotId)) return { ok: false, code: 'spot_taken', detail: { spot: spotId } };
    return { ok: true };
  }

  place(spotId, kind) {
    const verdict = this.canPlace(spotId);
    if (!verdict.ok) return verdict;
    const tower = new Tower(this.#nextId++, this.#spots[spotId], kind);
    this.#bySpot.set(spotId, tower);
    this.#list.push(tower);
    return { ok: true, tower };
  }

  forEach(fn) {
    for (let i = 0; i < this.#list.length; i++) fn(this.#list[i]);
  }
}
