// champion1.js  (밸런스 수치는 모두 CHAMP1에서 수정)
const CHAMP1 = {
  maxHp: 100, w: 48, h: 64,
  moveSpeed: 228,
  attack: {
    damage: 6, cd: 0.2, active: 0.12,
    // box: 몸 중심 기준. side/diag의 x는 앞쪽 거리(좌우 자동 반전)
    // kb: 넉백 속도(px/s). y가 음수면 위로
    side: { box: { x: 16,  y: -22, w: 54, h: 44 }, kb: { x: 260, y: -180 } },
    up:   { box: { x: -30, y: -84, w: 60, h: 56 }, kb: { x: 0,   y: -420 } },
    diag: { box: { x: 8,   y: -72, w: 54, h: 54 }, kb: { x: 200, y: -320 } },
  },
  q:   { damage: 5, cd: 2, speed: 700, range: 250, w: 20, h: 12, kb: { x: 260, y: -400 } },
  e:   { cd: 5, shield: 3, delay: 2, decay: 0.5, speedBonus: 0.15, pauseOnHit: 0.5 },
  ult: { cd: 30, duration: 5, radius: 256, interval: 0.5, damage: 2.5, slow: 0.20, kbBonus: 0.15 },
  passive: { refund: 0.5, limit: 1 },  // limit: 발동 최소 간격(초)
};

const Champ = {
  name: '삼손',
  info: '근접 기동형 · 체력 100',
  details() {
    const C = CHAMP1;
    return [
      `공격: 근접 5방향 · 피해 ${C.attack.damage}`,
      `Q: 직선 투사체 · 피해 ${C.q.damage} · 사거리 ${C.q.range}`,
      `E: 보호막 ${C.e.shield} · 이동 속도 +${Math.round(C.e.speedBonus * 100)}%`,
      `S: ${C.ult.duration}초 장판 · 반경 ${C.ult.radius} · 둔화 ${Math.round(C.ult.slow * 100)}%`,
      `특성: Q 피격 시 Q/E 쿨타임 ${C.passive.refund}초 감소`,
    ];
  },
  onQHit(f) { this.passive(f); },

  // 내 궁극기가 상대를 늦추는 비율
  slowOn(f, target) {
    return f.ultTime > 0 && this.inUlt(f, target) ? CHAMP1.ult.slow : 0;
  },

  drawUnder(ctx, f) {
    if (f.ultTime <= 0) return;
    ctx.globalAlpha = ALPHA.ult;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y - f.h / 2, CHAMP1.ult.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  },
  drawOver() {},
  drawShots(ctx, players) {
    for (const f of players) if (f.kit === this) {
      for (const s of f.shots) Effects.drawShot(ctx, s);
    }
  },

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP1, {
      shieldTime: 0, shieldPause: 0, ultElapsed: 0, ultTicks: 0, passiveWait: 0,
    });
  },

  center(f) {
    return { x: f.x, y: f.y - f.h / 2 };
  },

  // 궁극기 원과 상대 히트박스가 겹치는지
  inUlt(f, target) {
    const c = this.center(f);
    const box = Coords.box(target);
    const nx = Math.max(box.x, Math.min(c.x, box.x + box.w));
    const ny = Math.max(box.y, Math.min(c.y, box.y + box.h));
    return Math.hypot(c.x - nx, c.y - ny) < CHAMP1.ult.radius;
  },

  speed(f, enemy) {
    let mult = 1;
    if (f.shield > 0) mult += CHAMP1.e.speedBonus;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP1.moveSpeed * mult;
  },

  // 공격 시작 순간의 방향을 결정
  aim(f, input) {
    const h = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const sign = h || f.facing;
    if (input.up) return { type: h ? 'diag' : 'up', sign };
    return { type: 'side', sign };
  },

  // 진행 중인 공격의 판정 상자 (위치는 캐릭터를 따라가고 방향은 고정)
  hitbox(f) {
    const { type, sign } = f.attack;
    const b = CHAMP1.attack[type].box;
    const c = this.center(f);
    let x = c.x + b.x;
    if (type !== 'up' && sign < 0) x = c.x - b.x - b.w;
    return { x, y: c.y + b.y, w: b.w, h: b.h };
  },

  cast(f, input) {
    const { attack, q, e, ult } = CHAMP1;
    if (input.attack && f.cd.attack <= 0) {
      f.cd.attack = attack.cd;
      f.attack = { ...this.aim(f, input), time: attack.active, hit: false };
      Effects.slash(f);
    }
    if (input.skillQ && f.cd.q <= 0) {
      f.cd.q = q.cd;
      f.shots.push({
        owner: f, sign: f.facing,
        x: f.x - q.w / 2 + f.facing * f.w / 2,
        y: f.y - f.h / 2 - q.h / 2, w: q.w, h: q.h,
        vx: f.facing * q.speed, left: q.range,
      });
    }
    if (input.skillE && f.cd.e <= 0) {
      f.cd.e = e.cd;
      f.shield = e.shield;
      f.shieldTime = 0;
      f.shieldPause = 0;
    }
    if (input.ultimate && f.cd.ult <= 0) {
      f.cd.ult = ult.cd;
      f.ultTime = ult.duration;
      f.ultElapsed = 0;
      f.ultTicks = 0;
    }
  },

  damage(target, amount) {
    const absorbed = Math.min(target.shield, amount);
    target.shield -= absorbed;
    target.hp = Math.max(0, target.hp - (amount - absorbed));
  },

  knockback(target, kb, sign, mult = 1) {
    target.kx = kb.x * sign * mult;
    target.vy = kb.y * mult;
    target.onGround = false;
  },

  // Q에 맞은 쪽의 특성 (보호막으로 막아도 발동)
  passive(target) {
    if (target.passiveWait > 0) return;
    const p = CHAMP1.passive;
    if (target.cd.q <= 0 && target.cd.e <= 0) return;  // 줄일 쿨타임이 없으면 대기 소모 안 함
    target.passiveWait = p.limit;
    target.cd.q = Math.max(0, target.cd.q - p.refund);
    target.cd.e = Math.max(0, target.cd.e - p.refund);
    Effects.passive(target);
  },

  tick(f, enemy, dt) {
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);
    f.passiveWait = Math.max(0, f.passiveWait - dt);

    if (f.shield > 0) {
      f.shieldTime += dt;
      if (f.shieldPause > 0) {
        f.shieldPause -= dt;
      } else if (f.shieldTime > CHAMP1.e.delay) {
        f.shield = Math.max(0, f.shield - CHAMP1.e.decay * dt);
      }
    }

    if (f.ultTime > 0) {
      const u = CHAMP1.ult;
      f.ultElapsed += dt;
      f.ultTime -= dt;
      // 경과 시간으로 횟수를 계산: 프레임률과 무관하게 총 10회
      const due = Math.floor(Math.min(f.ultElapsed, u.duration) / u.interval + 1e-6);
      while (f.ultTicks < due) {
        f.ultTicks++;
        if (this.inUlt(f, enemy)) this.damage(enemy, u.damage);
      }
      if (f.ultTicks >= Math.round(u.duration / u.interval)) f.ultTime = 0;
    }
  },

  updateAttack(f, enemy, dt) {
    const a = f.attack;
    if (!a) return;
    if (!a.hit && Coords.overlap(this.hitbox(f), Coords.box(enemy))) {
      a.hit = true;
      Effects.spark(enemy.x, enemy.y - enemy.h / 2, f.color, a.sign);
      const bonus = f.ultTime > 0 && this.inUlt(f, enemy) ? 1 + CHAMP1.ult.kbBonus : 1;
      this.damage(enemy, CHAMP1.attack.damage);
      this.knockback(enemy, CHAMP1.attack[a.type].kb, a.sign, bonus);
      // 중첩 없이 0.5초로 갱신
      if (f.shield > 0) f.shieldPause = CHAMP1.e.pauseOnHit;
    }
    a.time -= dt;
    if (a.time <= 1e-6) f.attack = null;
  },

  updateShots(players, dt) {
    for (const owner of players) if (owner.kit === this) owner.shots = owner.shots.filter(s => {
      const step = Math.min(Math.abs(s.vx) * dt, s.left);
      s.x += s.sign * step;
      s.left -= step;
      const target = players.find(p => p !== s.owner);
      if (Coords.overlap(s, Coords.box(target))) {
        this.damage(target, CHAMP1.q.damage);
        this.knockback(target, CHAMP1.q.kb, s.sign);
        target.kit.onQHit?.(target);
        Effects.spark(target.x, target.y - target.h / 2, s.owner.color, s.sign);
        return false;
      }
      return s.left > 1e-6;
    });
  },
};
