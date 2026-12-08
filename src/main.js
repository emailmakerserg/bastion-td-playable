import './styles.css';
import { createNetwork } from '@network'; // adapter injected by the build: src/networks/<network>.js
import { BUDGET, CONFIG, LAYOUT } from './config.js';
import { Milestones } from './core/milestones.js';
import { Scenario } from './core/scenario.js';
import { Treasury, Gate } from './core/treasury.js';
import { Road, WavePlan } from './core/road.js';
import { Creeps } from './core/creeps.js';
import { TowerKinds, Towers } from './core/towers.js';
import { FirstOnRoad, FirstUnchilled, SingleHit, SplashHit, ChillHit } from './core/combat.js';
import { Volleys } from './core/volleys.js';
import { BuildTower, UpgradeTower } from './core/works.js';
import { Battle } from './core/battle.js';
import { Stage } from './view/stage.js';
import { bakeArt, drawTerrain } from './view/art.js';
import { SpotsView, CreepsView, VolleysView, Sparks } from './view/battlefield-view.js';
import { Synth, soundsFor } from './audio/sfx.js';
import { Hud, BuildMenu, Hand, Toast, EndCard, Flash, Button, DebugOverlay } from './ui/overlay.js';
import { Tutorial } from './ui/tutorial.js';
import { PlayerActions } from './game/player-actions.js';
import { Playable } from './game/playable.js';

// Assembly point: everything the playable is made of. Below is only wiring and startup.
//
// Story. The ad shows a short battle: the player builds towers on spots along a road, waves of enemies
// march to the castle, towers shoot the creep furthest along the road, kills pay gold, and gold buys
// new towers and upgrades. The castle holds five breaches. After the waves — an end card with the store CTA.
// The core (src/core) holds battle rules with no Pixi or DOM; views and UI are projections and milestone subscribers.

const $ = (selector) => document.querySelector(selector);
const bus = new Milestones();
const network = createNetwork({ storeUrl: CONFIG.storeUrl });
const stage = new Stage($('#stage'), CONFIG.render, LAYOUT);

// ---- core: assembled without a GPU and replayed in tests without any views ----
const kinds = new TowerKinds(CONFIG.towers, CONFIG.levels, {
  targeting: { first: new FirstOnRoad(), unchilled: new FirstUnchilled() },
  impacts: { single: new SingleHit(), splash: new SplashHit(), chill: new ChillHit() },
});
const plan = new WavePlan(CONFIG.waves);
const scenario = new Scenario(CONFIG.scenario, bus);
const treasury = new Treasury(CONFIG.economy.startGold, bus);
const towers = new Towers(LAYOUT.spots);
const volleys = new Volleys(CONFIG.volleys);
const battle = new Battle({
  scenario,
  plan,
  creeps: new Creeps(new Road(LAYOUT.road), CONFIG.creeps, bus),
  towers,
  volleys,
  treasury,
  gate: new Gate(CONFIG.lives, bus),
}, bus);

// ---- views & UI: initialized once the ad network is ready and the GPU context exists ----
Promise.all([network.ready(), stage.init()]).then(() => {
  const art = bakeArt(stage.app.renderer);
  const spotOnScreen = (id) => ({ ...stage.toScreen(towers.spots[id].x, towers.spots[id].y, {}) });
  const synth = new Synth();
  const menu = new BuildMenu($('#menu'), bus);
  const actions = new PlayerActions({
    scenario, towers, kinds, treasury, menu, synth, spotOnScreen,
    build: new BuildTower(treasury, towers, kinds, bus),
    upgrade: new UpgradeTower(treasury, bus),
  }, bus);
  const views = {
    spots: new SpotsView(art, towers.spots, { onTap: (id) => actions.tapSpot(id) }),
    creeps: new CreepsView(art, plan.total),
    volleys: new VolleysView(art, volleys, CONFIG.looks.shots),
    sparks: new Sparks(art, CONFIG.sparks, CONFIG.looks.sparks),
  };
  const hud = new Hud($('#hud'), { lives: CONFIG.lives, gold: CONFIG.economy.startGold });
  const tutorial = new Tutorial(
    { hand: new Hand($('#hand')), menu, towers, treasury, spotOnScreen },
    { firstSpot: 0, firstKind: CONFIG.tutorialTower, upgradeAfter: CONFIG.hints.upgradeAfter },
  );
  const endCard = new EndCard($('#endcard'));

  // milestone subscribers — wired together in one place
  const reportGameEnd = (e) => e.type === 'scenario' && (e.to === 'won' || e.to === 'lost') && network.gameEnd();
  for (const observer of [
    views.spots.observe, views.creeps.observe, views.sparks.observe,
    hud.observe, tutorial.observe, endCard.observe,
    new Toast($('#toast')).observe, new Flash($('#flash')).observe,
    soundsFor(synth), reportGameEnd,
  ]) bus.subscribe(observer);

  menu.onChoose((spot, option) => actions.choose(spot, option));
  hud.onMute(() => hud.muted(synth.toggleMuted()));
  endCard.onCta(() => network.openStore());
  new Button($('#cta')).onPress(() => network.openStore());
  window.addEventListener('pointerdown', () => synth.unlock(), { once: true });

  const debug = new URLSearchParams(location.search).has('debug');
  new Playable({
    network,
    stage,
    battle,
    layers: [drawTerrain(LAYOUT), views.spots.layer, views.creeps.layer, views.volleys.layer, views.sparks.layer],
    views,
    tutorial,
    synth,
    debug: debug ? new DebugOverlay($('#debug'), {
      budget: BUDGET,
      probes: () => ({ visible: countVisible(stage.world), creeps: views.creeps.shown, towers: towers.count, shots: volleys.active, sparks: views.sparks.active }),
    }) : null,
  }).run();

  if (debug) window.__playable = { scenario, towers, treasury, spotOnScreen, menu, actions }; // hook for automated playthrough tests
});

function countVisible(node) {
  let n = 0;
  for (const child of node.children) if (child.visible) n += 1 + countVisible(child);
  return n;
}
