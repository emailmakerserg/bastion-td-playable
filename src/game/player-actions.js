// PlayerActions — translates taps into core works (single role). The parent decides what to show in the menu,
// not the menu itself; a door refusal becomes an action.refused milestone with a reason for toast and audio.
export class PlayerActions {
  #d;

  constructor({ scenario, towers, kinds, treasury, build, upgrade, menu, synth, spotOnScreen }, bus) {
    this.#d = { scenario, towers, kinds, treasury, build, upgrade, menu, synth, spotOnScreen, bus };
  }

  tapSpot(spotId) {
    const { scenario, towers, menu, synth, spotOnScreen } = this.#d;
    synth.unlock();
    if (!scenario.acceptsInput) return;
    const tower = towers.at(spotId);
    menu.open(spotId, spotOnScreen(spotId), tower ? this.#upgradeOptions(tower) : this.#buildOptions());
  }

  choose(spotId, option) {
    const { scenario, towers, build, upgrade, menu, bus } = this.#d;
    const verdict = option.action === 'build' ? build.run(spotId, option.key) : upgrade.run(towers.at(spotId));
    // close the menu after the work answers so tower.built arrives before menu.closed
    menu.close();
    if (!verdict.ok) {
      bus.emit({ type: 'action.refused', code: verdict.code, detail: verdict.detail });
      return verdict;
    }
    // battle begins on the first tower: the builder triggers begin(), not a milestone subscriber (signal, never a command)
    if (scenario.state === 'tutorial') scenario.begin();
    return verdict;
  }

  #buildOptions() {
    const { kinds, treasury } = this.#d;
    return kinds.keys().map((key) => {
      const { cost } = kinds.get(key);
      return { action: 'build', key, label: key.toUpperCase(), cost, affordable: treasury.canAfford(cost) };
    });
  }

  #upgradeOptions(tower) {
    const can = tower.canUpgrade();
    if (!can.ok) return [{ action: 'max', key: tower.kind.key, label: 'MAX', cost: 0, affordable: false }];
    return [{ action: 'upgrade', key: tower.kind.key, label: 'UPGRADE', cost: can.cost, affordable: this.#d.treasury.canAfford(can.cost) }];
  }
}
