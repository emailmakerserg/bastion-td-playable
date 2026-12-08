import { Application, Container } from 'pixi.js';

// Pixi Application and logical "world" (layout.width × layout.height) fitted completely into the viewport.
// The game thinks in logical coordinates; screen size, pixel density, and orientation live only here.
export class Stage {
  app = new Application();
  world = new Container();
  #host;
  #settings;
  #layout;
  #size = '';

  constructor(host, settings, layout) {
    this.#host = host;
    this.#settings = settings;
    this.#layout = layout;
  }

  // GPU context and canvas. run() starts the frame loop; between them, everything needing the renderer is wired up.
  async init() {
    await this.app.init({
      resizeTo: this.#host,
      preference: 'webgl',
      antialias: true,
      backgroundAlpha: 0,
      resolution: Math.min(window.devicePixelRatio || 1, this.#settings.maxResolution),
      autoDensity: true,
    });
    this.#host.append(this.app.canvas);
    this.app.stage.addChild(this.world);
    this.app.stage.eventMode = 'static';
    this.#fit();
    return this;
  }

  run(frame) {
    this.app.ticker.add((ticker) => {
      this.#fit();
      frame(Math.min(ticker.deltaMS / 1000, 1 / 20));
    });
    return this;
  }

  pause() {
    this.app.ticker.stop();
  }

  resume() {
    this.app.ticker.start();
  }

  // Release GPU context and canvas — mirror of init().
  stop() {
    this.app.destroy({ removeView: true }, { children: true, texture: true });
  }

  // Logical coordinates → screen CSS pixels — for DOM overlays positioned over the canvas.
  toScreen(x, y, out) {
    const s = this.world.scale.x;
    out.x = this.world.x + x * s;
    out.y = this.world.y + y * s;
    return out;
  }

  toWorld(x, y, out) {
    const s = this.world.scale.x;
    out.x = (x - this.world.x) / s;
    out.y = (y - this.world.y) / s;
    return out;
  }

  // Checked every frame: nothing is cheaper than comparing two strings, and orientation changes are caught immediately.
  #fit() {
    const { width: w, height: h } = this.app.screen;
    const key = `${w}x${h}`;
    if (key === this.#size) return;
    this.#size = key;
    const L = this.#layout;
    const s = Math.min(w / L.width, h / L.height);
    this.world.scale.set(s);
    this.world.position.set((w - L.width * s) / 2, (h - L.height * s) / 2);
    this.app.stage.hitArea = this.app.screen;
  }
}
