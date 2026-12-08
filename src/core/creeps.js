// Creep — an entity with a lifecycle: born on wave spawn, lives while walking the road,
// dies in one of two ways — killed or breached the castle. Terminal conditions are declared here.
export class Creep {
  state = 'walking';
  distance = 0;
  x = 0;
  y = 0;
  chillUntil = 0;
  chillFactor = 0;
  #road;

  constructor(kind, { hp, speed, bounty, radius }, road) {
    this.kind = kind;
    this.hp = this.maxHp = hp;
    this.speed = speed;
    this.bounty = bounty;
    this.radius = radius;
    this.#road = road;
    road.pointAt(0, this);
  }

  get walking() {
    return this.state === 'walking';
  }

  isChilled(now) {
    return now < this.chillUntil;
  }

  // Step along the road. Returns true if the creep reached the castle on this step.
  advance(dt, now) {
    if (!this.walking) return false;
    this.distance += this.speed * (this.isChilled(now) ? 1 - this.chillFactor : 1) * dt;
    if (this.distance >= this.#road.length) {
      this.state = 'breached';
      return true;
    }
    this.#road.pointAt(this.distance, this);
    return false;
  }

  // Apply damage to a walking creep. Returns true if this hit killed it; dead or breached creeps take no damage.
  hit(damage) {
    if (!this.walking) return false;
    this.hp -= damage;
    if (this.hp > 0) return false;
    this.hp = 0;
    this.state = 'killed';
    return true;
  }

  chill(factor, until) {
    if (!this.walking) return;
    this.chillFactor = Math.max(this.chillFactor, factor);
    this.chillUntil = Math.max(this.chillUntil, until);
  }
}

// Creep repeater: spawns a fresh instance per wave entry, advances walking creeps, sweeps finished ones.
// Repetition policy lives here; per-creep state lives in each Creep instance with no shared accumulator.
export class Creeps {
  all = []; // read-only from outside: targeting policies iterate by index with zero allocations
  #road;
  #kinds;
  #bus;

  constructor(road, kinds, bus) {
    this.#road = road;
    this.#kinds = kinds;
    this.#bus = bus;
  }

  get walkingCount() {
    let n = 0;
    for (let i = 0; i < this.all.length; i++) if (this.all[i].walking) n++;
    return n;
  }

  spawn(kind) {
    const creep = new Creep(kind, this.#kinds[kind], this.#road);
    this.all.push(creep);
    this.#bus.emit({ type: 'creep.spawned', creep });
    return creep;
  }

  advance(dt, now, onBreach) {
    for (let i = 0; i < this.all.length; i++) if (this.all[i].advance(dt, now)) onBreach(this.all[i]);
  }

  // Remove finished creeps in place without allocating a new array.
  sweep() {
    let w = 0;
    for (let i = 0; i < this.all.length; i++) if (this.all[i].walking) this.all[w++] = this.all[i];
    this.all.length = w;
  }
}
