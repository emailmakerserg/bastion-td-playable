// Ad scenario — an entity with named states and an explicit transition table:
//   intro → tutorial → battle → won | lost → end
// Transitions outside the table do not exist: winning after losing or fighting before the first tower are unrepresentable.
// The battle timer advances only in `battle`; terminal outcomes lead solely to the end card.
const TRANSITIONS = {
  intro: ['tutorial'],
  tutorial: ['battle'],
  battle: ['won', 'lost'],
  won: ['end'],
  lost: ['end'],
  end: [],
};

export class Scenario {
  state = 'intro';
  elapsed = 0; // battle seconds elapsed
  result = null; // { won, cause }
  #inState = 0;
  #settings;
  #bus;

  constructor({ introSeconds, timeLimit, endCardDelay }, bus) {
    this.#settings = { introSeconds, timeLimit, endCardDelay };
    this.#bus = bus;
  }

  get playing() {
    return this.state === 'battle';
  }

  // The player can build during tutorial and battle — a pure query that mutates nothing.
  get acceptsInput() {
    return this.state === 'tutorial' || this.state === 'battle';
  }

  get timeLeft() {
    return Math.max(0, this.#settings.timeLimit - this.elapsed);
  }

  tick(dt) {
    const { introSeconds, timeLimit, endCardDelay } = this.#settings;
    this.#inState += dt;
    if (this.state === 'intro' && this.#inState >= introSeconds) this.#go('tutorial');
    if (this.state === 'battle') {
      this.elapsed += dt;
      if (this.elapsed >= timeLimit) this.lose('timeout');
    }
    if ((this.state === 'won' || this.state === 'lost') && this.#inState >= endCardDelay) this.#go('end');
  }

  // Battle begins on the first built tower: the caller that built it triggers begin(), not a milestone subscriber.
  begin() {
    return this.#go('battle', 'first_tower');
  }

  win(cause) {
    return this.#finish(true, cause);
  }

  lose(cause) {
    return this.#finish(false, cause);
  }

  #finish(won, cause) {
    const verdict = this.#go(won ? 'won' : 'lost', cause);
    if (verdict.ok) this.result = { won, cause };
    return verdict;
  }

  #go(to, cause) {
    if (!TRANSITIONS[this.state].includes(to)) return { ok: false, code: 'no_transition', detail: { from: this.state, to } };
    const from = this.state;
    this.state = to;
    this.#inState = 0;
    this.#bus.emit({ type: 'scenario', from, to, cause });
    return { ok: true };
  }
}
