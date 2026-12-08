// Playable root — full lifecycle: the constructor declares what it comprises, run() starts in order,
// and stop() unwinds in reverse. Each frame reads like a table of contents: core step, then view projections.
// Pause and resume are paired under one owner: when the ad is hidden, neither frames nor audio run.
export class Playable {
  #d;
  #stopped = false;
  #offVisibility = () => {};

  constructor({ network, stage, battle, layers, views, tutorial, synth, debug }) {
    this.#d = { network, stage, battle, layers, views, tutorial, synth, debug };
  }

  run() {
    const { network, stage, layers } = this.#d;
    stage.world.addChild(...layers);
    this.#offVisibility = network.onVisibility((visible) => (visible ? this.resume() : this.pause()));
    stage.run(this.#frame);
    return this;
  }

  pause() {
    this.#d.stage.pause();
    this.#d.synth.suspend();
  }

  resume() {
    if (this.#stopped) return;
    this.#d.stage.resume();
    this.#d.synth.resume();
  }

  // Reverse order of startup; repeated calls are no-ops.
  stop() {
    if (this.#stopped) return;
    this.#stopped = true;
    this.#offVisibility();
    this.#d.synth.suspend();
    this.#d.stage.stop();
  }

  #frame = (dt) => {
    const { battle, views, tutorial, debug } = this.#d;
    battle.step(dt);
    views.creeps.sync(dt, battle.now);
    views.volleys.sync();
    views.sparks.update(dt);
    views.spots.update(dt);
    tutorial.update(dt);
    debug?.frame(dt);
  };
}
