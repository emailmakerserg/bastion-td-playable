import { Sprite } from 'pixi.js';

// Sprite anchored at the artwork's local origin (see texture.origin in art.js).
export function placed(texture) {
  const sprite = new Sprite(texture);
  sprite.anchor.set(texture.origin.x, texture.origin.y);
  return sprite;
}

// Sprite leasing: a scarce resource is handed out as a handle with a single idempotent release() method,
// hiding the return path. Sprites are pre-allocated up to capacity — nothing is created or destroyed during battle.
// lease() → handle or null when exhausted: the creep simply isn't drawn (the core doesn't care).
export class SpritePool {
  #free = [];

  constructor(layer, capacity) {
    for (let i = 0; i < capacity; i++) {
      const sprite = new Sprite();
      sprite.visible = false;
      layer.addChild(sprite);
      this.#free.push(sprite);
    }
  }

  get available() {
    return this.#free.length;
  }

  // default anchor is the artwork's local origin from art.js
  lease(texture, anchor = texture.origin) {
    const sprite = this.#free.pop();
    if (!sprite) return null;
    sprite.texture = texture;
    sprite.anchor.set(anchor.x, anchor.y);
    sprite.visible = true;
    sprite.alpha = 1;
    sprite.scale.set(1);
    sprite.tint = 0xffffff;
    let returned = false;
    return {
      sprite,
      release: () => {
        if (returned) return;
        returned = true;
        sprite.visible = false;
        this.#free.push(sprite);
      },
    };
  }
}
