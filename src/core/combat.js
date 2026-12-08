// Targeting policies and impact types — behavioral variants via replaceable nodes rather than flags on Tower.
// A policy answers "who to shoot" and mutates nothing. Returning null means "no target in range":
// an immediate internal answer that never escapes the frame, so it needs no wrapper type.

export class FirstOnRoad {
  pick(x, y, range, creeps) {
    let best = null;
    const r2 = range * range;
    for (let i = 0; i < creeps.all.length; i++) {
      const c = creeps.all[i];
      if (c.walking && (c.x - x) ** 2 + (c.y - y) ** 2 <= r2 && (!best || c.distance > best.distance)) best = c;
    }
    return best;
  }
}

// Frost tower targets the foremost unchilled creep; if all are chilled, falls back to the foremost on the road.
export class FirstUnchilled {
  #fallback = new FirstOnRoad();

  pick(x, y, range, creeps, now) {
    let best = null;
    const r2 = range * range;
    for (let i = 0; i < creeps.all.length; i++) {
      const c = creeps.all[i];
      if (c.walking && !c.isChilled(now) && (c.x - x) ** 2 + (c.y - y) ** 2 <= r2 && (!best || c.distance > best.distance)) best = c;
    }
    return best ?? this.#fallback.pick(x, y, range, creeps);
  }
}

// Impact: who gets hit and for how much. The "killed" fact goes to onKill — bounty and milestones are decided by the parent.
export class SingleHit {
  apply(x, y, target, stats, creeps, now, onKill) {
    if (target.hit(stats.damage)) onKill(target);
  }
}

export class SplashHit {
  apply(x, y, target, stats, creeps, now, onKill) {
    const r2 = stats.splash * stats.splash;
    for (let i = 0; i < creeps.all.length; i++) {
      const c = creeps.all[i];
      if (c.walking && (c.x - x) ** 2 + (c.y - y) ** 2 <= r2 && c.hit(stats.damage)) onKill(c);
    }
  }
}

export class ChillHit {
  apply(x, y, target, stats, creeps, now, onKill) {
    target.chill(stats.chill, now + stats.chillFor);
    if (target.hit(stats.damage)) onKill(target);
  }
}
