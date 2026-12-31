// champion2.js — 썬더 (직선 포격형). 수치는 CHAMP2에서 수정
const CHAMP2 = {
  maxHp: 85, w: 48, h: 64,
  moveSpeed: 190,
  jumpV: -742,  // 실제 점프 높이 약 147px (위 발판까지 145px)
  attack: { damage: 5, cd: 0.6, speed: 900, size: 20, kb: { x: 220, y: -140 } },
  passive: { max: 5, gainAttack: 1, gainQ: 2, damage: 16, size: 28, kb: { x: 340, y: -220 } },
  q: {
    cd: 5, maxCharge: 1.5, speed: 980, slow: 0.30,
    stages: [  // from초 이상 충전하면 적용
      { from: 0,   damage: 12, size: 24, kb: { x: 220, y: -140 }, color: '#4dabf7' },
      { from: 0.4, damage: 18, size: 36, kb: { x: 300, y: -200 }, color: '#845ef7' },
      { from: 1.0, damage: 26, size: 56, kb: { x: 460, y: -300 }, color: '#e5dbff' },
    ],
  },
  e: { cd: 8, duration: 5, mult: 1.4 },
  ult: { cd: 30, warn: 0.4, active: 0.1, total: 1, damage: 30,
         width: 520, top: 110, bottom: 20, kb: { x: 480, y: -360 } },
};

const Volt = {
  name: '썬더',
  info: '직선 포격형 폭딜러 · 체력 85',
  details() {
    const C = CHAMP2;
    return [
      `공격: 직선 포격 · 피해 ${C.attack.damage} (에너지 최대 시 ${C.passive.damage})`,
      `Q: 눌러 충전 후 발사 · 최대 ${C.q.maxCharge}초 · 최대 피해 ${C.q.stages[C.q.stages.length - 1].damage}`,
      `E: ${C.e.duration}초 과부하 · 다음 탄 피해 +${Math.round((C.e.mult - 1) * 100)}%`,
      `S: 전방 낙뢰 · 피해 ${C.ult.damage} · 폭 ${C.ult.width}`,
      `특성: 명중으로 에너지 축적 · 최대 ${C.passive.max}`,
    ];
  },
  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP2, {
      jumpV: CHAMP2.jumpV, energy: 0, charging: false, charge: 0, overload: 0, strike: null,
    });
  },

  speed(f, enemy) {
    let mult = 1;
    if (f.charging) mult -= CHAMP2.q.slow;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP2.moveSpeed * mult;
  },

  stage(charge) {
    const list = CHAMP2.q.stages;
    let i = list.length - 1;
    while (i > 0 && charge < list[i].from - 1e-6) i--;
    return i;
  },

  muzzle(f) {
    return { x: f.x + f.facing * (f.w / 2 + 12), y: f.y - f.h / 2 };
  },

  // 과부하가 있으면 피해를 40% 늘리고 소모
  consume(f, damage) {
    if (f.overload <= 0) return { damage, over: false };
    f.overload = 0;
    return { damage: damage * CHAMP2.e.mult, over: true };
  },

  fire(f, { damage, size, speed, kb, color, gain, big, target }) {
    const boosted = this.consume(f, damage);
    const cx = f.x, cy = f.y - f.h / 2;
    let vx = f.facing * speed, vy = 0, sign = f.facing, m = this.muzzle(f);
    if (target) {
      const dx = target.x - cx, dy = (target.y - target.h / 2) - cy;
      const d = Math.hypot(dx, dy);
      if (d > 1e-3) {
        const nx = dx / d, ny = dy / d;
        vx = nx * speed;
        vy = ny * speed;
        sign = nx >= 0 ? 1 : -1;
        const dist = f.w / 2 + 12;
        m = { x: cx + nx * dist, y: cy + ny * dist };
      }
    }
    const s = boosted.over ? size * 1.25 : size;
    f.shots.push({
      owner: f, sign, x: m.x - s / 2, y: m.y - s / 2, w: s, h: s,
      vx, vy, speed, damage: boosted.damage, kb, color, gain, big, over: boosted.over, trail: [],
    });
    f.fx.push({ type: 'flash', x: m.x, y: m.y, r: s * (big ? 2.2 : 1.4), color, life: 0.14, max: 0.14 });
    if (big || boosted.over) {
      f.fx.push({ type: 'ring', x: m.x, y: m.y, r: boosted.over ? 90 : 70, color, life: 0.25, max: 0.25 });
      Effects.shakeReq = Math.max(Effects.shakeReq, big ? 5 : 3);
    }
    if (boosted.over) this.burst(f, m.x, m.y, '#ffffff', 16);
  },

  cast(f, input, enemy) {
    const { attack, passive, q, e, ult } = CHAMP2;
    if (input.skillE && f.cd.e <= 0) {
      f.cd.e = e.cd;
      f.overload = e.duration;
    }

    if (input.skillQ && f.cd.q <= 0 && !f.charging) {
      f.charging = true;
      f.charge = 0;
    }
    if (f.charging && !input.skillQHeld) {  // 키를 놓으면 발사
      const i = this.stage(f.charge);
      f.charging = false;
      f.cd.q = q.cd;
      this.fire(f, { ...q.stages[i], speed: q.speed, gain: passive.gainQ, big: i === 2 });
    }

    if (input.attack && f.cd.attack <= 0 && !f.charging) {
      f.cd.attack = attack.cd;
      const full = f.energy >= passive.max;
      if (full) f.energy = 0;
      this.fire(f, {
        damage: full ? passive.damage : attack.damage,
        size: full ? passive.size : attack.size,
        kb: full ? passive.kb : attack.kb,
        speed: attack.speed, color: full ? '#b197fc' : '#4dabf7',
        gain: passive.gainAttack, big: full, target: enemy,
      });
    }

    if (input.ultimate && f.cd.ult <= 0) {
      f.cd.ult = ult.cd;
      f.ultTime = ult.total;
      f.strike = {  // 사용 순간의 위치와 방향으로 범위 고정
        area: {
          x: f.facing > 0 ? f.x : f.x - ult.width, y: f.y - ult.top,
          w: ult.width, h: ult.top + ult.bottom,
        },
        sign: f.facing, time: 0, fired: false, hit: false,
      };
    }
  },

  tick(f, enemy, dt) {
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);
    if (f.charging) f.charge = Math.min(CHAMP2.q.maxCharge, f.charge + dt);
    else f.overload = Math.max(0, f.overload - dt);  // 충전 중에는 유지

    const s = f.strike;
    if (!s) return;
    const u = CHAMP2.ult;
    s.time += dt;
    f.ultTime = u.total - s.time;
    if (!s.fired && s.time >= u.warn - 1e-6) {
      s.fired = true;
      Effects.shakeReq = 12;
      for (let i = 0; i < 6; i++) {
        this.burst(f, s.area.x + s.area.w * (i + 0.5) / 6, s.area.y + s.area.h / 2, '#b197fc', 9);
      }
    }
    if (s.fired && !s.hit && s.time <= u.warn + u.active && Coords.overlap(s.area, Coords.box(enemy))) {
      s.hit = true;
      Champ.damage(enemy, u.damage);
      Champ.knockback(enemy, u.kb, s.sign);
    }
    if (s.time >= u.total) { f.strike = null; f.ultTime = 0; }
  },

  updateAttack() {},  // 근접 판정 없음

  updateShots(players, dt) {
    const b = World.map.bounds;
    for (const owner of players) if (owner.kit === this) owner.shots = owner.shots.filter(s => {
      s.trail.unshift({ x: s.x + s.w / 2, y: s.y + s.h / 2 });
      if (s.trail.length > 6) s.trail.pop();
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const target = players.find(p => p !== s.owner);
      if (Coords.overlap(s, Coords.box(target))) {
        Champ.damage(target, s.damage);
        Champ.knockback(target, s.kb, s.sign);
        const o = s.owner;
        o.energy = Math.min(CHAMP2.passive.max, o.energy + s.gain);
        if (s.gain === CHAMP2.passive.gainQ) target.kit.onQHit?.(target);
        const x = target.x, y = target.y - target.h / 2;
        owner.fx.push({ type: 'ring', x, y, r: s.w * 1.6 + 20, color: s.color, life: 0.25, max: 0.25 });
        this.burst(owner, x, y, s.color, s.big || s.over ? 20 : 10);
        if (s.big || s.over) Effects.shakeReq = Math.max(Effects.shakeReq, 6);
        return false;
      }
      return s.x < b.x + b.w && s.x + s.w > b.x && s.y < b.y + b.h && s.y + s.h > b.y;
    });
  },

  burst(f, x, y, color, count) {
    for (let i = 0; i < count && f.fx.length < 150; i++) {
      const a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 260;
      f.fx.push({ type: 'bit', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        r: 3 + Math.random() * 4, color, life: 0.35, max: 0.35 });
    }
  },

  updateFx(dt, players) {
    if (!players) return;
    for (const f of players) if (f.kit === this) f.fx = f.fx.filter(p => {
      if (p.type === 'bit') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; }
      return (p.life -= dt) > 0;
    });
  },

  dot(ctx, x, y, r, color, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    ctx.fill();
  },

  lightning(ctx, x, y, radius, color, count) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.9;
    const t = Math.floor(performance.now() / 60);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + t * 0.7;
      ctx.beginPath();
      for (let j = 0; j <= 3; j++) {
        const r = radius + ((t + i * 3 + j) % 3) * 5 - 5;
        const g = a + j * 0.22;
        ctx[j ? 'lineTo' : 'moveTo'](x + Math.cos(g) * r, y + Math.sin(g) * r);
      }
      ctx.stroke();
    }
  },

  // 위험 표시: 판정과 같은 사각형을 사용
  drawUnder(ctx, f) {
    const s = f.strike;
    if (!s || s.fired) return;
    const { x, y, w, h } = s.area;
    const p = s.time / CHAMP2.ult.warn;
    ctx.globalAlpha = 0.14 + 0.1 * Math.sin(s.time * 30);
    ctx.fillStyle = '#845ef7';
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 0.3;  // 차오르면 발사
    ctx.fillRect(x, y + h * (1 - p), w, h * p);
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#e5dbff';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  },

  drawOver(ctx, f) {
    const cx = f.x, cy = f.y - f.h / 2, m = this.muzzle(f);
    const hasAsset = typeof ChampionVisuals !== 'undefined' && ChampionVisuals.getAsset(f);
    if (!hasAsset) {
      this.dot(ctx, cx, cy, 9, f.overload > 0 ? '#ffffff' : '#845ef7', 1);  // 에너지 핵
    }
    for (let i = 0; i < f.energy; i++) {  // 축적 에너지 = 도는 구슬
      const a = performance.now() / 400 + i / CHAMP2.passive.max * Math.PI * 2;
      this.dot(ctx, cx + Math.cos(a) * 42, cy + Math.sin(a) * 42,
        f.energy >= 5 ? 6 : 4, f.energy >= 5 ? '#e5dbff' : '#4dabf7', 0.95);
    }
    if (f.overload > 0) {
      this.dot(ctx, cx, cy, 40, '#4dabf7', 0.2);
      this.lightning(ctx, cx, cy, 36, '#a5d8ff', 6);
    }
    if (f.charging) {
      const i = this.stage(f.charge), st = CHAMP2.q.stages[i];
      const r = 6 + f.charge / CHAMP2.q.maxCharge * 22;
      this.dot(ctx, m.x, m.y, r * 1.8, st.color, 0.25 + i * 0.1);
      this.dot(ctx, m.x, m.y, r, st.color, 0.95);
      if (i === 2) this.lightning(ctx, cx, cy, 50, '#b197fc', 8);
    }
    const s = f.strike;
    if (s && s.time < CHAMP2.ult.warn) this.dot(ctx, cx, cy, 70 * (1 - s.time / CHAMP2.ult.warn) + 20, '#845ef7', 0.3);
    if (s && s.fired) {
      const { x, y, w, h } = s.area;
      const age = s.time - CHAMP2.ult.warn;
      const k = Math.max(0, 1 - age / 0.8);
      ctx.globalAlpha = 0.45 * k;
      ctx.fillStyle = '#7048e8';
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 0.6 * k;
      ctx.fillStyle = '#4dabf7';
      ctx.fillRect(x, y + h * 0.2, w, h * 0.6);
      ctx.globalAlpha = 0.9 * k;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y + h * 0.38, w, h * 0.24);
    }
    ctx.globalAlpha = 1;
  },

  drawShots(ctx, players) {
    for (const f of players) if (f.kit === this) for (const s of f.shots) {
      s.trail.forEach((t, i) => this.dot(ctx, t.x, t.y, s.w / 2 * (1 - i * 0.13), s.color, 0.45 - i * 0.07));
      const x = s.x + s.w / 2, y = s.y + s.h / 2;
      this.dot(ctx, x, y, s.w / 2, s.color, 0.95);
      this.dot(ctx, x, y, s.w / 4, '#ffffff', 1);
      if (s.over) this.lightning(ctx, x, y, s.w / 2 + 6, '#ffffff', 5);
    }
    ctx.globalAlpha = 1;
  },

  drawFx(ctx, players) {
    for (const f of players) if (f.kit === this) for (const p of f.fx) {
      const k = p.life / p.max;
      if (p.type === 'flash') this.dot(ctx, p.x, p.y, p.r * (1.2 - k * 0.4), '#ffffff', 0.8 * k);
      else if (p.type === 'bit') this.dot(ctx, p.x, p.y, p.r * k, p.color, k);
      else {
        ctx.globalAlpha = k;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2 + 6 * k;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 - k) + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  },

  status(f) {
    const parts = [`에너지 ${'●'.repeat(f.energy)}${'○'.repeat(5 - f.energy)}`];
    if (f.charging) parts.push(`충전 ${this.stage(f.charge) + 1}단계`);
    if (f.overload > 0) parts.push(`과부하 ${f.overload.toFixed(1)}`);
    return parts.join('  ');
  },
};
