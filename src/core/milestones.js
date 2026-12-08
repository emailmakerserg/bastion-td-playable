// Milestones — the single observation channel. Nodes announce facts; subscribers (UI, audio, effects,
// tutorial, ad network adapter) wire up at the assembly point. A milestone is a signal, never a command: core logic never branches on it.
//
// Vocabulary:
//   scenario        { from, to, cause }        ad scenario state transition
//   wave.started    { wave, of }
//   creep.spawned   { creep }
//   creep.killed    { creep }
//   gate.breached   { lives, creep }
//   gold.changed    { gold, delta, reason }
//   tower.built     { tower }      tower.upgraded { tower }
//   tower.fired     { tower }      shot.landed    { x, y, tower }   — hot path: object is reused;
//                                                                    subscribers must read synchronously and not retain it
//   action.refused  { code, detail }            door refusal for a player action
//   menu.opened     { spot, options }  menu.closed {}   — from UI, for tutorial hints
export class Milestones {
  // Copy-on-write: subscribe/unsubscribe are rare and allocate a new array; hot-path emit iterates
  // the current array by index with zero allocations, and unsubscribing mid-emit cannot break iteration.
  #listeners = [];

  // Subscribe and unsubscribe — paired under a single owner.
  subscribe(listener) {
    this.#listeners = [...this.#listeners, listener];
    return () => { this.#listeners = this.#listeners.filter((l) => l !== listener); };
  }

  emit(event) {
    const listeners = this.#listeners;
    for (let i = 0; i < listeners.length; i++) listeners[i](event);
  }
}
