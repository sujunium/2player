// Shared player fields and method defaults for every champion.
// Champion specific state stays on its own player object, never on the kit singleton.
const ChampionKit = {
  createPlayer(kit, spawn, color, stats, extra = {}) {
    const p = {
      kit, x: spawn.x, y: spawn.y, w: stats.w, h: stats.h,
      vx: 0, vy: 0, kx: 0, facing: 1, onGround: false,
      hp: stats.maxHp, maxHp: stats.maxHp, color, spawn,
      cd: { attack: 0, q: 0, e: 0, ult: 0 },
      shield: 0, ultTime: 0, attack: null,
      shots: [], fx: [],
      ...extra,
    };
    // 모든 챔피언이 피해량 표시를 자동으로 쓰도록 hp/shield 를 감싼다.
    // 공격 코드는 target.hp / target.shield 를 직접 바꾸므로 여기서 변화를 감지한다.
    const state = { hp: p.hp, shield: 0, pendingAbsorb: 0 };
    Object.defineProperty(p, 'hp', {
      enumerable: true, configurable: true,
      get() { return state.hp; },
      set(v) {
        const prev = state.hp;
        let next = Math.max(0, v);
        if (next < prev && (p._noDamage || p.invuln > 0)) return;
        if (next < prev && !p._isEnvDamage && p.kit.onIncomingDamage && p.kit.onIncomingDamage(p, prev - next, p._attacker)) return;
        if (next < prev && p._attacker && p._attacker.dmgOutMult && p._attacker.dmgOutMult !== 1 && !p._isEnvDamage) {
          const loss = (prev - next) * p._attacker.dmgOutMult;
          next = Math.max(0, prev - loss);
        }
        if (next < prev && p.dmgReduceTime > 0 && p.dmgReduce > 0) {
          const loss = prev - next;
          next = Math.max(0, prev - loss * (1 - p.dmgReduce));
        }
        if (next < prev && p._attacker && p._attacker.dmgOutReduceTime > 0 && p._attacker.dmgOutReduce > 0 && !p._isEnvDamage) {
          const loss = Math.max(0, (prev - next) - p._attacker.dmgOutReduce);
          next = prev - loss;
        }
        if (next < prev && p.dmgTakenAdd > 0 && !p._isEnvDamage) {
          next = Math.max(0, next - p.dmgTakenAdd);
        }
        state.hp = next;
        if (next < prev) ChampionKit.flushDamage(p, prev - next, state);
        else if (state.pendingAbsorb > 0.05) ChampionKit.flushDamage(p, 0, state);
      },
    });
    Object.defineProperty(p, 'shield', {
      enumerable: true, configurable: true,
      get() { return state.shield; },
      set(v) {
        const prev = state.shield;
        const next = Math.max(0, v);
        if (next < prev && (p._noDamage || p.invuln > 0)) return;
        if (next < prev && !p._isEnvDamage && p.kit.onIncomingDamage && p.kit.onIncomingDamage(p, prev - next, p._attacker)) return;
        if (next < prev && p._attacker && p._attacker.dmgOutMult && p._attacker.dmgOutMult !== 1 && !p._isEnvDamage) {
          const loss = (prev - next) * p._attacker.dmgOutMult;
          next = Math.max(0, prev - loss);
        }
        state.shield = next;
        if (next < prev) state.pendingAbsorb += prev - next;
      },
    });
    return p;
  },

  // 체력 감소(흔색)와 보호막으로 막힌 양(주황색)을 표시한다
  flushDamage(target, hpLoss, state) {
    const absorbed = state.pendingAbsorb;
    state.pendingAbsorb = 0;
    const crit = !!target._critNext;
    target._critNext = false;
    if (typeof DamageNumbers !== 'undefined') {
      if (hpLoss > 0.05) DamageNumbers.spawn(target, hpLoss, { crit });
      if (absorbed > 0.05) DamageNumbers.spawn(target, absorbed, { blocked: true });
    }
    if (typeof Effects !== 'undefined' && Effects.onHit) {
      Effects.onHit(target, hpLoss, absorbed, { crit });
    }
    if (typeof DamageTracker !== 'undefined' && DamageTracker.onDamage) {
      DamageTracker.onDamage(target, hpLoss, absorbed, { crit });
    }
    if (target.isBoss && typeof BossMode !== 'undefined' && BossMode.recordDamage) {
      BossMode.recordDamage(target, hpLoss + absorbed);
    }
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
    onIncomingDamage() { return false; },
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
