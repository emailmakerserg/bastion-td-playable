// Treasury — an entity with one invariant: gold never drops below zero.
// Single writer — the spend() door; a refusal names the reason and changes nothing.
export class Treasury {
  #gold;
  #bus;

  constructor(gold, bus) {
    this.#gold = gold;
    this.#bus = bus;
  }

  get gold() {
    return this.#gold;
  }

  canAfford(cost) {
    return this.#gold >= cost;
  }

  spend(cost, reason) {
    if (!this.canAfford(cost)) return { ok: false, code: 'not_enough_gold', detail: { need: cost, have: this.#gold } };
    this.#change(-cost, reason);
    return { ok: true };
  }

  earn(amount, reason) {
    this.#change(amount, reason);
  }

  #change(delta, reason) {
    this.#gold += delta;
    this.#bus.emit({ type: 'gold.changed', gold: this.#gold, delta, reason });
  }
}

// Castle gate along the road: withstands a fixed number of breaches. Lives never go below zero — breaches after falling change nothing.
export class Gate {
  #lives;
  #bus;

  constructor(lives, bus) {
    this.#lives = lives;
    this.#bus = bus;
  }

  get lives() {
    return this.#lives;
  }

  get fallen() {
    return this.#lives === 0;
  }

  breach(creep) {
    if (this.fallen) return { ok: false, code: 'already_fallen' };
    this.#lives--;
    this.#bus.emit({ type: 'gate.breached', lives: this.#lives, creep });
    return { ok: true, fallen: this.fallen };
  }
}
