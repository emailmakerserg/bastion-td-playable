// Battle — parent of a single core frame: steps run in a fixed order and read like a table of contents.
//   scenario time → wave spawns → creep step → tower targeting → projectile flight → cleanup → outcome check
// Children report facts (reached castle, shot landed, creep killed); decisions and consequences live here:
// bounty to treasury, breach to gate, outcome to scenario. Battle knows nothing about Pixi, DOM, or ad networks.
export class Battle {
  #d;
  #bus;
  #now = 0;
  #dt = 0;
  // hot-path milestones — one reused object per type, read synchronously by subscribers (see milestones.js)
  #fired = { type: 'tower.fired', tower: null };
  #landed = { type: 'shot.landed', x: 0, y: 0, tower: null };

  constructor({ scenario, plan, creeps, towers, volleys, treasury, gate }, bus) {
    this.#d = { scenario, plan, creeps, towers, volleys, treasury, gate };
    this.#bus = bus;
  }

  get now() {
    return this.#now;
  }

  step(dt) {
    const { scenario, plan, creeps, towers, volleys } = this.#d;
    this.#now += dt;
    this.#dt = dt;
    const before = scenario.elapsed;
    scenario.tick(dt); // outside battle, scenario time stands still — [before, elapsed) is empty, so nothing spawns
    plan.wavesStartingBetween(before, scenario.elapsed, this.#waveStarts);
    plan.spawnsBetween(before, scenario.elapsed, this.#spawn);
    creeps.advance(dt, this.#now, this.#breach);
    if (scenario.playing) towers.forEach(this.#aim);
    volleys.advance(dt, this.#land);
    creeps.sweep();
    if (scenario.playing && plan.finishedBy(scenario.elapsed) && creeps.walkingCount === 0) scenario.win('cleared');
  }

  #waveStarts = ({ wave }) => this.#bus.emit({ type: 'wave.started', wave, of: this.#d.plan.waves });

  #spawn = ({ kind }) => this.#d.creeps.spawn(kind);

  #breach = (creep) => {
    const breached = this.#d.gate.breach(creep);
    if (breached.ok && breached.fallen) this.#d.scenario.lose('overrun');
  };

  #aim = (tower) => {
    if (!tower.ready(this.#dt)) return;
    const { stats } = tower;
    const target = tower.kind.targeting.pick(tower.x, tower.y, stats.range, this.#d.creeps, this.#now);
    if (!target || !this.#d.volleys.fire(tower.x, tower.y - 30, target, tower)) return;
    tower.fired();
    this.#fired.tower = tower;
    this.#bus.emit(this.#fired);
  };

  #land = (x, y, target, tower) => {
    tower.kind.impact.apply(x, y, target, tower.stats, this.#d.creeps, this.#now, this.#kill);
    this.#landed.x = x;
    this.#landed.y = y;
    this.#landed.tower = tower;
    this.#bus.emit(this.#landed);
  };

  #kill = (creep) => {
    this.#d.treasury.earn(creep.bounty, 'bounty');
    this.#bus.emit({ type: 'creep.killed', creep });
  };
}
