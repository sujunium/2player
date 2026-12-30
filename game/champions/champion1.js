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
  q:   { cd: 4.5, speed: 950, duration: 0.2, damage: 8, kb: { x: 480, y: -220 } },
  e:   { cd: 9, duration: 3.5, reduce: 0.5 },  // 3.5초 동안 받는 피해 50% 감소
  ult: { cd: 30, delay: 3, radius: 220, damage: 35, kb: { x: 540, y: -420 } },
};

const Champ = {
  name: '삼손',
  info: '근접 돌진형 · 체력 100',
  details() {
    const C = CHAMP1;
    return [
      `공격: 근접 5방향 · 피해 ${C.attack.damage}`,
      `Q: 전방 돌진 · 피해 ${C.q.damage} · 쿨 ${C.q.cd}초`,
      `E: ${C.e.duration}초 동안 받는 피해 ${Math.round(C.e.reduce * 100)}% 감소 · 쿨 ${C.e.cd}초`,
      `S: 캐릭터 추적 범위 생성 · ${C.ult.delay}초 후 폭발 피해 ${C.ult.damage} (반경 ${C.ult.radius})`,
    ];
  },

  status(f) {
    const parts = [];
    if (f.dmgReduceTime > 0) parts.push(`피해감소 ${f.dmgReduceTime.toFixed(1)}s`);
    if (f.ultTime > 0) parts.push(`폭발 ${f.ultTime.toFixed(1)}s`);
    return parts.join(' · ');
  },

  drawUnder(ctx, f) {
    if (f.ultTime <= 0) return;
    const u = CHAMP1.ult;
    const c = this.center(f);
    const t = Math.min(1, Math.max(0, f.ultElapsed / u.delay)); // 0 -> 1
    const urgent = f.ultTime <= 0.8;
    const pulse = urgent ? 0.5 + 0.5 * Math.sin(performance.now() * 0.03) : 0;

    ctx.save();
    // 전체 위험 반경 바닥
    ctx.globalAlpha = 0.14 + 0.1 * t + pulse * 0.12;
    ctx.fillStyle = urgent ? '#FFD43B' : f.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y, u.radius, 0, Math.PI * 2);
    ctx.fill();

    // 차오르는 내부 폭발 게이지 원
    ctx.globalAlpha = 0.22 + 0.18 * t;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y, u.radius * t, 0, Math.PI * 2);
    ctx.fill();

    // 외곽 점선 테두리 (서서히 회전)
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = urgent ? '#FFFFFF' : f.color;
    ctx.lineWidth = urgent ? 5 : 3;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -f.ultElapsed * 60;
    ctx.beginPath();
    ctx.arc(c.x, c.y, u.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 머리 위 폭발 카운트다운 숫자
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = urgent ? '#FFD43B' : '#FFFFFF';
    ctx.font = 'bold 20px Pretendard, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${f.ultTime.toFixed(1)}`, f.x, f.y - f.h - 22);
    ctx.restore();
  },

  drawOver(ctx, f) {
    if (f.dmgReduceTime <= 0) return;
    const c = this.center(f);
    const ratio = Math.min(1, f.dmgReduceTime / CHAMP1.e.duration);
    const rot = performance.now() * 0.004;

    ctx.save();
    // E 피해 감소 금빛 방어 오라
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.arc(c.x, c.y, f.h / 2 + 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(c.x, c.y, f.h / 2 + 9, rot, rot + Math.PI * 2 * ratio);
    ctx.stroke();

    // 반대쪽 작은 보조 호
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.x, c.y, f.h / 2 + 13, -rot, -rot + Math.PI * 0.8);
    ctx.stroke();
    ctx.restore();
  },

  drawFx(ctx, players) {
    for (const f of players) if (f.kit === this) {
      for (const a of f.fx) {
        if (a.type !== 'afterimage') continue;
        const k = a.life / a.max;
        ctx.save();
        ctx.globalAlpha = 0.45 * k;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(a.x, a.y - f.h / 2, (f.h / 2 - 3) * (0.85 + 0.15 * k), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  },

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP1, {
      dash: null,
      dmgReduceTime: 0,
      dmgReduce: 0,
      ultElapsed: 0,
      fx: [],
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
    if (f.dash) return 0;
    let mult = 1;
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
    if (input.attack && f.cd.attack <= 0 && !f.dash) {
      f.cd.attack = attack.cd;
      f.attack = { ...this.aim(f, input), time: attack.active, hit: false };
      Effects.slash(f);
    }
    if (input.skillQ && f.cd.q <= 0 && !f.dash) {
      f.cd.q = q.cd;
      f.dash = { timer: q.duration, max: q.duration, sign: f.facing, hit: false };
      Effects.dust(f.x, f.y, 10);
      Effects.ring(f.x, f.y - f.h / 2, f.color, 46, 0.18, 3);
    }
    if (input.skillE && f.cd.e <= 0) {
      f.cd.e = e.cd;
      f.dmgReduceTime = e.duration;
      f.dmgReduce = e.reduce;
      Effects.ring(f.x, f.y - f.h / 2, '#FFD43B', 58, 0.25, 4);
      Effects.glowBurst(f.x, f.y - f.h / 2, '#FFD43B', 56, 0.22, 0.6);
    }
    if (input.ultimate && f.cd.ult <= 0 && f.ultTime <= 0) {
      f.cd.ult = ult.cd;
      f.ultTime = ult.delay;
      f.ultElapsed = 0;
      Effects.ring(f.x, f.y - f.h / 2, f.color, 90, 0.3, 4);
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

  detonateUlt(f, enemy) {
    const u = CHAMP1.ult;
    const c = this.center(f);
    Effects.ring(c.x, c.y, '#FFFFFF', u.radius * 1.1, 0.38, 10);
    Effects.ring(c.x, c.y, f.color, u.radius * 0.96, 0.44, 6);
    Effects.glowBurst(c.x, c.y, '#FFD43B', u.radius * 1.1, 0.35, 0.95);
    Effects.glowBurst(c.x, c.y, f.color, u.radius * 0.9, 0.38, 0.85);
    Effects.crossFlash(c.x, c.y, '#FFFFFF', u.radius * 0.7, 0.24);
    Effects.shakeReq = Math.max(Effects.shakeReq, 10);
    Effects.requestHitstop(0.06);

    if (this.inUlt(f, enemy)) {
      const sign = enemy.x >= f.x ? 1 : -1;
      enemy._critNext = true;
      this.damage(enemy, u.damage);
      this.knockback(enemy, u.kb, sign);
    }
  },

  tick(f, enemy, dt) {
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);

    if (f.dmgReduceTime > 0) {
      f.dmgReduceTime = Math.max(0, f.dmgReduceTime - dt);
      if (f.dmgReduceTime <= 0) f.dmgReduce = 0;
    }

    if (f.dash) {
      const d = f.dash;
      d.timer -= dt;
      f.kx = d.sign * CHAMP1.q.speed;
      f.fx.push({ type: 'afterimage', x: f.x, y: f.y, life: 0.16, max: 0.16 });
      if (!d.hit && Coords.overlap(Coords.box(f), Coords.box(enemy))) {
        d.hit = true;
        Effects.spark(enemy.x, enemy.y - enemy.h / 2, f.color, d.sign);
        this.damage(enemy, CHAMP1.q.damage);
        this.knockback(enemy, CHAMP1.q.kb, d.sign);
      }
      if (d.timer <= 0) {
        Effects.dust(f.x, f.y, 8);
        f.dash = null;
      }
    }

    if (f.ultTime > 0) {
      f.ultElapsed += dt;
      f.ultTime -= dt;
      if (f.ultTime <= 1e-6) {
        f.ultTime = 0;
        this.detonateUlt(f, enemy);
      }
    }
  },

  updateFx(dt, players) {
    if (!players) return;
    for (const f of players) if (f.kit === this) {
      f.fx = f.fx.filter(a => (a.life -= dt) > 0);
    }
  },

  updateAttack(f, enemy, dt) {
    const a = f.attack;
    if (!a) return;
    if (!a.hit && Coords.overlap(this.hitbox(f), Coords.box(enemy))) {
      a.hit = true;
      Effects.spark(enemy.x, enemy.y - enemy.h / 2, f.color, a.sign);
      this.damage(enemy, CHAMP1.attack.damage);
      this.knockback(enemy, CHAMP1.attack[a.type].kb, a.sign);
    }
    a.time -= dt;
    if (a.time <= 1e-6) f.attack = null;
  },
};
