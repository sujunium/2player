// Shared player fields and method defaults for every champion.
// Champion specific state stays on its own player object, never on the kit singleton.
const ChampionKit = {
  createPlayer(kit, spawn, color, stats, extra = {}) {
    return {
      kit, x: spawn.x, y: spawn.y, w: stats.w, h: stats.h,
      vx: 0, vy: 0, kx: 0, facing: 1, onGround: false,
      hp: stats.maxHp, maxHp: stats.maxHp, color, spawn,
      cd: { attack: 0, q: 0, e: 0, ult: 0 },
      shield: 0, ultTime: 0, attack: null,
      shots: [], fx: [],
      ...extra,
    };
  },

  defaults: {
    reset() {},
    updateAttack() {},
    updateShots() {},
    updateFx() {},
    drawUnder() {},
    drawOver() {},
    drawShots() {},
    drawFx() {},
    status() { return ''; },
    details() { return []; },
    slowOn() { return 0; },
    onQHit() {},
  },

  register(kit) {
    for (const [name, fn] of Object.entries(this.defaults)) {
      if (kit[name] === undefined) kit[name] = fn;
      if (typeof kit[name] !== 'function') throw new TypeError(`${kit.name}: ${name} must be a function`);
    }
    for (const name of ['create', 'speed', 'cast', 'tick', 'details']) {
      if (typeof kit[name] !== 'function') throw new TypeError(`${kit.name}: missing ${name}()`);
    }
    return kit;
  },

  validateRoster(kits) {
    const names = new Set();
    for (const kit of kits) {
      if (names.has(kit.name)) throw new Error(`Duplicate champion name: ${kit.name}`);
      names.add(kit.name);
      const a = kit.create({ x: 0, y: 0 }, '#000');
      const b = kit.create({ x: 1, y: 1 }, '#fff');
      const refs = player => {
        const found = new Set();
        const visit = value => {
          if (!value || typeof value !== 'object' || found.has(value)) return;
          found.add(value);
          for (const [key, child] of Object.entries(value)) if (key !== 'kit') visit(child);
        };
        visit(player);
        return found;
      };
      const aRefs = refs(a);
      for (const value of refs(b)) {
        if (aRefs.has(value)) throw new Error(`${kit.name}: player instances share mutable state`);
      }
    }
    return kits;
  },
};
