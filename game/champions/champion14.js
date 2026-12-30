// champion14.js — 아이언맨 (Mk III -> Mk V -> Mk VII 슈트 진화형). 수치는 CHAMP14에서 수정
const CHAMP14 = {
  maxHp: 110, w: 48, h: 64, moveSpeed: 240, jumpV: -760,

  ult: {
    cd: 24,
    partCount: 7,
    partDamage: 1,
    partSpeed: 980,
    partSize: 22,
    kb: { x: 320, y: -180 },
    stagger: 0.08,
    beam: {
      warn: 0.4, active: 0.16, total: 1.0, damage: 24,
      width: 540, top: 110, bottom: 20, kb: { x: 460, y: -320 },
    },
  },

  mk3: {
    label: 'Mk III',
    speed: 240,
    attack: { cd: 0.36, damage: 2, range: 460, kb: { x: 110, y: -40 }, beamLife: 0.14 },
    q: { cd: 5, delay: 0.5, damage: 8, speed: 780, size: 22, range: 920, kb: { x: 420, y: -220 } },
    e: { cd: 10, duration: 5, speedMult: 1.55, flyUpSpeed: -340, flyAccel: 2600, flyGravity: 620 },
  },

  mk5: {
    label: 'Mk V',
    speed: 255,
    attack: { cd: 0.32, damage: 4, active: 0.14, box: { x: 12, y: -16, w: 46, h: 32 }, kb: { x: 240, y: -120 } },
    q: { cd: 6, speed: 820, duration: 0.28, damage: 5, stun: 1.2, kb: { x: 180, y: -140 } },
    e: { cd: 7, damage: 9, speed: 660, range: 860, amp: 58, freq: 0.022, size: 20, kb: { x: 300, y: -160 } },
  },

  mk7: {
    label: 'Mk VII',
    speed: 265,
    attack: { cd: 0.42, damage: 3, speed: 440, turn: 2.2, size: 18, range: 900, kb: { x: 140, y: -80 } },
    q: { cd: 6, count: 3, interval: 0.09, damage: 2, speed: 520, turn: 6.5, size: 14, range: 420, kb: { x: 140, y: -90 } },
    e: {
      cd: 9,
      dashDuration: 0.42,
      dashRange: 300,
      dashRise: 150,
      grabDamage: 2,
      dropDamage: 6,
      ascendSpeed: -780,
      ascendTime: 0.45,
      carrySpeed: 320,
      carryTime: 2.5,
      descendSpeed: 540,
      recastLock: 0.25,
    },
  },
};

const IRON_SUITS = ['mk3', 'mk5', 'mk7'];
const IRON_NEXT = { mk3: 'mk5', mk5: 'mk7', mk7: 'mk7' };

const IronMan = {
  name: '아이언맨',
  info: `슈트 진화형 (Mk III→V→VII) · 체력 ${CHAMP14.maxHp}`,
  details() {
    const C = CHAMP14;
    return [
      `특성: S(궁극기)로 Mk III → Mk V → Mk VII 순 진화 · 외형 변화`,
      `진화 궁극기(S): 사각지대 파츠 소환 · 적중 시 넉백+피해 ${C.ult.partDamage} · 쿨 ${C.ult.cd}초`,
      `Mk VII 궁극기(S): 중앙 대형 레이저 · 피해 ${C.ult.beam.damage} · 폭 ${C.ult.beam.width}`,
      `Mk III: 손 레이저 · Q 에너지탄(선딜 0.5초) · E 이속↑ & W 비행(${C.mk3.e.duration}초)`,
      `Mk V: 펀치 · Q 돌진 기절(${C.mk5.q.stun}초) · E sin 궤적 레이저`,
      `Mk VII: 자동조준 에너지 칼날 · Q 유도탄 ${C.mk7.q.count}발(사거리 ${C.mk7.q.range}) · E -1/x 상승 돌진 납치/재사용 투하`,
    ];
  },
  reset() {},

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP14, {
      jumpV: CHAMP14.jumpV,
      stun: 0,
      suit: 'mk3',
      flightTime: 0,
      qCharge: null,       // Mk III Q 선딜 0.5초
      dash: null,          // Mk V Q 돌진 기절
      missileQueue: null,  // Mk VII Q 연속 유도탄
      grab: null,          // Mk VII E 낚아채기/상승/투하/하강
      transformFlash: 0,
      parts: [],           // 궁극기 파츠들
      strike: null,        // Mk VII 대형 중앙 레이저 궁극기
      beams: [],           // Mk III 일반공격 레이저
      shots: [],
      fx: [],
    });
  },

  speed(f, enemy) {
    const C = CHAMP14;
    let base = C[f.suit].speed;
    if (f.suit === 'mk3' && f.flightTime > 0) base *= C.mk3.e.speedMult;
    if (f.qCharge) base *= 0.45;
    if (f.dash) return 0;
    if (f.grab && (f.grab.phase === 'dash' || f.grab.phase === 'ascend' || f.grab.phase === 'descend')) return 0;
    let mult = 1;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return base * Math.max(0.25, mult);
  },

  slowOn() { return 0; },

  center(f) { return { x: f.x, y: f.y - f.h / 2 }; },

  damage(target, amount) {
    const absorbed = Math.min(target.shield, amount);
    target.shield -= absorbed;
    target.hp = Math.max(0, target.hp - (amount - absorbed));
  },

  knockback(target, kb, sign) {
    target.kx = kb.x * sign;
    target.vy = kb.y;
    target.onGround = false;
  },

  // Mk III 비행 중 & Mk VII E 돌진/상승/운반/하강 시 커스텀 이동
  move(f, enemy, input, dt, scene) {
    const b = scene.map.bounds;

    // --- Mk VII E: 낚아채기 / 상승 / 운반 / 하강 ---
    if (f.grab) {
      const g = f.grab;
      const C = CHAMP14.mk7.e;

      if (g.phase === 'dash') {
        g.t += dt;
        const p = Math.min(1, g.t / C.dashDuration);
        // 정의역이 음수인 y = -1/x 곡선 형태: 초반엔 수평으로 전진하다 후반에 위로 급상승
        const u = -1 + p * 0.85;              // [-1, -0.15]
        const raw = -1 / u;                   // [1, 6.667]
        const norm = (raw - 1) / (1 / 0.15 - 1); // [0, 1]
        const nx = g.startX + g.dir * C.dashRange * p;
        const ny = g.startY - C.dashRise * norm;

        f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, nx));
        f.y = Math.max(b.y + f.h, Math.min(b.y + b.h, ny));
        f.vx = 0; f.vy = 0; f.onGround = false;
        g.trail.push({ x: f.x, y: f.y - f.h / 2 });
        if (Math.random() < 0.7) {
          f.fx.push({ type: 'afterimage', x: f.x, y: f.y, suit: f.suit, life: 0.18, max: 0.18 });
        }

        // 적과 충돌 시 낚아채기!
        if (Coords.overlap(Coords.box(f), Coords.box(enemy))) {
          this.damage(enemy, C.grabDamage);
          Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#FFD43B', g.dir);
          Effects.shakeReq = Math.max(Effects.shakeReq, 5);
          g.phase = 'ascend';
          g.t = 0;
          g.recastDelay = C.recastLock;
          f.cd.e = 0.05;
          return true;
        }

        if (p >= 1) {
          f.grab = null;
          f.cd.e = C.cd;
        }
        return true;
      }

      if (g.phase === 'ascend') {
        g.t += dt;
        g.recastDelay = Math.max(0, g.recastDelay - dt);
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (dir !== 0) f.facing = dir;
        f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x + dir * C.carrySpeed * 0.65 * dt));
        f.y = Math.max(b.y + f.h + 30, f.y + C.ascendSpeed * dt);
        f.vx = 0; f.vy = 0; f.onGround = false;

        this.pinEnemy(f, enemy);
        if (Math.random() < 0.65) {
          f.fx.push({ type: 'thruster', x: f.x - 8, y: f.y, life: 0.16, max: 0.16 });
          f.fx.push({ type: 'thruster', x: f.x + 8, y: f.y, life: 0.16, max: 0.16 });
        }

        if (g.t >= C.ascendTime || f.y <= b.y + f.h + 36) {
          g.phase = 'carry';
          g.t = 0;
        }
        return true;
      }

      if (g.phase === 'carry') {
        g.t += dt;
        g.recastDelay = Math.max(0, g.recastDelay - dt);
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (dir !== 0) f.facing = dir;
        f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x + dir * C.carrySpeed * dt));
        f.vx = 0; f.vy = 0; f.onGround = false;
        this.pinEnemy(f, enemy);
        if (Math.random() < 0.45) {
          f.fx.push({ type: 'thruster', x: f.x - 8, y: f.y, life: 0.15, max: 0.15 });
          f.fx.push({ type: 'thruster', x: f.x + 8, y: f.y, life: 0.15, max: 0.15 });
        }
        if (g.t >= C.carryTime) {
          this.releaseGrab(f, enemy);
        }
        return true;
      }

      if (g.phase === 'descend') {
        g.t += dt;
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (dir !== 0) f.facing = dir;
        f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x + dir * C.carrySpeed * 0.6 * dt));
        const prevY = f.y;
        f.vy = C.descendSpeed;
        f.y += f.vy * dt;
        f.onGround = false;

        for (const p of scene.map.platforms) {
          const overlapX = f.x + f.w / 2 > p.x && f.x - f.w / 2 < p.x + p.w;
          if (overlapX && prevY <= p.y && f.y >= p.y) {
            f.y = p.y;
            f.vy = 0;
            f.onGround = true;
            Effects.dust(f.x, f.y, 10);
            f.grab = null;
            return true;
          }
        }
        if (f.y >= b.y + b.h || g.t >= 1.2) {
          f.y = Math.min(f.y, b.y + b.h);
          f.vy = 0;
          f.grab = null;
        }
        return true;
      }
    }

    // --- Mk III E: 5초 비행 모드 (W를 꾹 누르면 상승) ---
    if (f.suit === 'mk3' && f.flightTime > 0) {
      const C = CHAMP14.mk3.e;
      f.portalCd = Math.max(0, (f.portalCd ?? 0) - dt);
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (dir !== 0) f.facing = dir;
      const spd = this.speed(f, enemy) * (f.moveMult ?? 1);
      f.vx = dir * spd;

      if (input.up) {
        f.vy = Math.max(f.vy - C.flyAccel * dt, C.flyUpSpeed);
        f.onGround = false;
        if (Math.random() < 0.7) {
          f.fx.push({ type: 'thruster', x: f.x - 10, y: f.y - 2, life: 0.16, max: 0.16 });
          f.fx.push({ type: 'thruster', x: f.x + 10, y: f.y - 2, life: 0.16, max: 0.16 });
        }
      } else {
        f.vy = Math.min(f.vy + C.flyGravity * dt, PHYS.maxFall * 0.6);
      }

      const prevY = f.y;
      f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x + (f.vx + f.kx) * dt));
      f.kx *= Math.exp(-PHYS.kbDecay * dt);
      f.y = Math.max(b.y + f.h, f.y + f.vy * dt);
      f.onGround = false;

      for (const p of scene.map.platforms) {
        const overlapX = f.x + f.w / 2 > p.x && f.x - f.w / 2 < p.x + p.w;
        if (overlapX && f.vy >= 0 && prevY <= p.y && f.y >= p.y) {
          f.y = p.y;
          f.vy = 0;
          f.onGround = true;
        }
      }

      if (f.y > b.h + 200) {
        f.hp = Math.max(0, f.hp - FALL_DAMAGE);
        f.x = f.spawn.x; f.y = f.spawn.y;
        f.vx = 0; f.vy = 0; f.kx = 0;
      }
      return true;
    }

    return false;
  },

  pinEnemy(f, enemy) {
    enemy.x = f.x;
    enemy.y = f.y + enemy.h * 0.72;
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.kx = 0;
    enemy.onGround = false;
    enemy.stun = Math.max(enemy.stun ?? 0, 0.15);
  },

  releaseGrab(f, enemy) {
    const C = CHAMP14.mk7.e;
    this.damage(enemy, C.dropDamage);
    enemy.vy = 640;
    enemy.kx = f.facing * 120;
    enemy.stun = Math.max(enemy.stun ?? 0, 0.35);
    enemy.onGround = false;
    Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#FFD43B', f.facing);
    Effects.shakeReq = Math.max(Effects.shakeReq, 7);
    f.grab = { phase: 'descend', t: 0, trail: [] };
    f.cd.e = C.cd;
  },

  cast(f, input, enemy) {
    const C = CHAMP14;

    // Mk VII E 재사용: 들고 있던 적을 떨어뜨리고 내려온다
    if (f.grab && (f.grab.phase === 'carry' || f.grab.phase === 'ascend') && f.grab.recastDelay <= 0 && input.skillE) {
      this.releaseGrab(f, enemy);
      return;
    }

    // 궁극기 (세 슈트 공통): 맵 사각지대에서 파츠 소환 + 슈트 진화 (Mk III -> Mk V -> Mk VII)
    if (input.ultimate && f.cd.ult <= 0) {
      this.castUltimate(f, enemy);
    }

    // 낚아채기/돌진 중에는 일반 스킬 사용 불가
    if (f.grab || f.dash) return;

    if (f.suit === 'mk3') this.castMk3(f, input, enemy, C.mk3);
    else if (f.suit === 'mk5') this.castMk5(f, input, enemy, C.mk5);
    else if (f.suit === 'mk7') this.castMk7(f, input, enemy, C.mk7);
  },

  castUltimate(f, enemy) {
    const U = CHAMP14.ult;
    f.cd.ult = U.cd;

    // 최종형태(Mk VII): 가운데(가슴 아크 리액터)에서 대형 레이저 발사 (champion2 방식)
    if (f.suit === 'mk7') {
      const u = U.beam;
      f.ultTime = u.total;
      f.strike = {
        area: {
          x: f.facing > 0 ? f.x : f.x - u.width,
          y: f.y - u.top,
          w: u.width,
          h: u.top + u.bottom,
        },
        sign: f.facing,
        time: 0,
        fired: false,
        hit: false,
      };
      f.fx.push({ type: 'ring', x: f.x, y: f.y - f.h / 2, color: '#74C0FC', r: 84, life: 0.35, max: 0.35 });
      return;
    }

    // 슈트 진화: Mk III -> Mk V -> Mk VII
    const nextSuit = IRON_NEXT[f.suit];
    if (nextSuit !== f.suit) {
      f.suit = nextSuit;
      f.flightTime = 0;
      f.qCharge = null;
      f.dash = null;
      f.missileQueue = null;
      f.attack = null;
      f.transformFlash = 0.55;
    } else {
      f.transformFlash = 0.3;
    }

    Effects.shakeReq = Math.max(Effects.shakeReq, 6);

    const b = f.map?.bounds ?? { x: 0, y: 0, w: 960, h: 540 };
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    // 맵의 사각지대(바깥 테두리·모서리)에서 파츠들이 생성되어 아이언맨에게 날아옴
    const corners = [
      { x: b.x - 140, y: b.y - 120 },
      { x: b.x + b.w + 140, y: b.y - 120 },
      { x: b.x - 160, y: cy - 80 },
      { x: b.x + b.w + 160, y: cy - 80 },
      { x: b.x - 140, y: b.y + b.h - 40 },
      { x: b.x + b.w + 140, y: b.y + b.h - 40 },
      { x: cx + (Math.random() - 0.5) * 320, y: b.y - 180 },
    ];
    const shapes = ['helmet', 'chest', 'gauntlet', 'boot', 'pod', 'plate', 'wing'];
    for (let i = 0; i < U.partCount; i++) {
      const origin = corners[i % corners.length];
      f.parts.push({
        owner: f,
        x: origin.x + (Math.random() - 0.5) * 60,
        y: origin.y + (Math.random() - 0.5) * 40,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 8),
        shape: shapes[i % shapes.length],
        delay: i * U.stagger,
        hit: false,
        life: 2.5,
      });
    }
    f.fx.push({ type: 'ring', x: f.x, y: f.y - f.h / 2, color: '#FFD43B', r: 78, life: 0.35, max: 0.35 });
  },

  castMk3(f, input, enemy, C) {
    // 일반공격: 손에서 레이저 발사 (선)
    if (input.attack && f.cd.attack <= 0 && !f.qCharge) {
      f.cd.attack = C.attack.cd;
      const handX = f.x + f.facing * 24;
      const handY = f.y - f.h * 0.54;
      const endX = handX + f.facing * C.attack.range;
      let hitX = endX;
      const ebox = Coords.box(enemy);
      const minX = Math.min(handX, endX);
      const maxX = Math.max(handX, endX);
      const overlapsX = maxX >= ebox.x && minX <= ebox.x + ebox.w;
      const overlapsY = handY >= ebox.y - 8 && handY <= ebox.y + ebox.h + 8;
      if (overlapsX && overlapsY) {
        hitX = f.facing === 1 ? ebox.x : ebox.x + ebox.w;
        this.damage(enemy, C.attack.damage);
        this.knockback(enemy, C.attack.kb, f.facing);
        Effects.spark(hitX, handY, '#74C0FC', f.facing);
        Effects.shakeReq = Math.max(Effects.shakeReq, 2);
      }
      f.beams.push({
        x1: handX, y1: handY, x2: hitX, y2: handY,
        life: C.attack.beamLife, max: C.attack.beamLife, color: '#4DABF7',
      });
    }

    // Q스킬: 에너지탄 발사 (선 딜레이 0.5초)
    if (input.skillQ && f.cd.q <= 0 && !f.qCharge) {
      f.cd.q = C.q.cd;
      f.qCharge = { timer: C.q.delay, max: C.q.delay };
    }

    // E스킬: 이동속도 상승 + W키 꾹 누르면 상승 (5초 지속)
    if (input.skillE && f.cd.e <= 0 && f.flightTime <= 0) {
      f.cd.e = C.e.cd;
      f.flightTime = C.e.duration;
      f.vy = Math.min(f.vy, -240);
      f.onGround = false;
      f.fx.push({ type: 'ring', x: f.x, y: f.y - f.h / 2, color: '#74C0FC', r: 54, life: 0.25, max: 0.25 });
    }
  },

  castMk5(f, input, enemy, C) {
    // 일반공격: 펀치
    if (input.attack && f.cd.attack <= 0 && !f.attack) {
      f.cd.attack = C.attack.cd;
      f.attack = { timer: C.attack.active, max: C.attack.active, hit: false };
    }

    // Q스킬: 적에게 돌진해서 기절시킴
    if (input.skillQ && f.cd.q <= 0) {
      f.cd.q = C.q.cd;
      const dir = enemy.x >= f.x ? 1 : -1;
      f.facing = dir;
      f.dash = { timer: C.q.duration, max: C.q.duration, dir, hit: false };
      Effects.dust(f.x, f.y, 8);
    }

    // E스킬: sin 함수 궤적 발사체 (궤적이 이어져서 하나의 레이저처럼 보임)
    if (input.skillE && f.cd.e <= 0) {
      f.cd.e = C.e.cd;
      const c = this.center(f);
      const sx = c.x + f.facing * 24;
      const sy = c.y;
      f.shots.push({
        kind: 'sinLaser', owner: f,
        x: sx, y: sy, baseX: sx, baseY: sy, dir: f.facing,
        dist: 0, speed: C.e.speed, left: C.e.range,
        amp: C.e.amp, freq: C.e.freq,
        w: C.e.size, h: C.e.size,
        damage: C.e.damage, kb: C.e.kb,
        trail: [{ x: sx, y: sy }],
      });
    }
  },

  castMk7(f, input, enemy, C) {
    // 일반공격: 에너지 칼날 투척 (자동 조준, 적당한 속도)
    if (input.attack && f.cd.attack <= 0) {
      f.cd.attack = C.attack.cd;
      const c = this.center(f);
      const t = this.center(enemy);
      const ang = Math.atan2(t.y - c.y, t.x - c.x);
      f.facing = t.x >= c.x ? 1 : -1;
      f.shots.push({
        kind: 'blade', owner: f,
        x: c.x + f.facing * 22, y: c.y,
        w: C.attack.size, h: C.attack.size,
        vx: Math.cos(ang) * C.attack.speed, vy: Math.sin(ang) * C.attack.speed,
        speed: C.attack.speed, turn: C.attack.turn, homing: true, target: enemy,
        left: C.attack.range, damage: C.attack.damage, kb: C.attack.kb,
        rot: ang, trail: [],
      });
    }

    // Q스킬: 유도탄 3발 발사
    if (input.skillQ && f.cd.q <= 0 && !f.missileQueue) {
      f.cd.q = C.q.cd;
      f.missileQueue = { left: C.q.count, timer: 0, interval: C.q.interval };
    }

    // E스킬: 음의 정의역 y=1/x 곡선 돌진 -> 적 낚아채기 -> 상승 -> 재사용 투하
    if (input.skillE && f.cd.e <= 0 && !f.grab) {
      const dir = f.facing;
      f.grab = {
        phase: 'dash', t: 0, dir,
        startX: f.x, startY: f.y,
        recastDelay: C.e.recastLock,
        trail: [{ x: f.x, y: f.y - f.h / 2 }],
      };
      f.cd.e = 0.05;
      Effects.dust(f.x, f.y, 8);
    }
  },

  tick(f, enemy, dt) {
    const C = CHAMP14;
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);
    if (f.transformFlash > 0) f.transformFlash = Math.max(0, f.transformFlash - dt);

    // Mk III 비행 시간 감소
    if (f.flightTime > 0) {
      f.flightTime = Math.max(0, f.flightTime - dt);
    }

    // Mk III Q 에너지탄 선딜 (0.5초)
    if (f.qCharge) {
      f.qCharge.timer -= dt;
      if (f.qCharge.timer <= 0) {
        f.qCharge = null;
        const c = this.center(f);
        const t = this.center(enemy);
        const dx = t.x - c.x, dy = t.y - c.y;
        const d = Math.hypot(dx, dy) || 1;
        f.shots.push({
          kind: 'orb', owner: f,
          x: c.x + f.facing * 24, y: c.y,
          w: C.mk3.q.size, h: C.mk3.q.size,
          vx: (dx / d) * C.mk3.q.speed, vy: (dy / d) * C.mk3.q.speed,
          speed: C.mk3.q.speed, left: C.mk3.q.range,
          damage: C.mk3.q.damage, kb: C.mk3.q.kb,
          trail: [],
        });
        f.fx.push({ type: 'ring', x: c.x + f.facing * 24, y: c.y, color: '#4DABF7', r: 34, life: 0.2, max: 0.2 });
        Effects.shakeReq = Math.max(Effects.shakeReq, 4);
      }
    }

    // Mk V Q 돌진 기절
    if (f.dash) {
      const d = f.dash;
      d.timer -= dt;
      f.kx = d.dir * C.mk5.q.speed;
      if (Math.random() < 0.7) {
        f.fx.push({ type: 'afterimage', x: f.x, y: f.y, suit: f.suit, life: 0.16, max: 0.16 });
      }
      if (!d.hit && Coords.overlap(Coords.box(f), Coords.box(enemy))) {
        d.hit = true;
        this.damage(enemy, C.mk5.q.damage);
        this.knockback(enemy, C.mk5.q.kb, d.dir);
        enemy.stun = Math.max(enemy.stun ?? 0, C.mk5.q.stun);
        Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#E9ECEF', d.dir);
        Effects.shakeReq = Math.max(Effects.shakeReq, 6);
        f.dash = null;
        f.kx = 0;
      } else if (d.timer <= 0) {
        f.dash = null;
      }
    }

    // Mk VII Q 유도탄 연속 발사
    if (f.missileQueue) {
      const mq = f.missileQueue;
      mq.timer -= dt;
      if (mq.timer <= 0 && mq.left > 0) {
        const idx = C.mk7.q.count - mq.left;
        const spread = (idx - 1) * 0.42;
        const baseAng = f.facing === 1 ? -Math.PI * 0.32 : -Math.PI * 0.68;
        const ang = baseAng + spread;
        const sx = f.x + f.facing * 6;
        const sy = f.y - f.h + 10;
        f.shots.push({
          kind: 'missile', owner: f,
          x: sx, y: sy,
          w: C.mk7.q.size, h: C.mk7.q.size,
          vx: Math.cos(ang) * C.mk7.q.speed, vy: Math.sin(ang) * C.mk7.q.speed,
          speed: C.mk7.q.speed, turn: C.mk7.q.turn, homing: true, target: enemy,
          left: C.mk7.q.range, damage: C.mk7.q.damage, kb: C.mk7.q.kb,
          trail: [],
        });
        f.fx.push({ type: 'ring', x: sx, y: sy, color: '#FFD43B', r: 22, life: 0.16, max: 0.16 });
        mq.left--;
        mq.timer = mq.interval;
      }
      if (mq.left <= 0) f.missileQueue = null;
    }

    // Mk VII 대형 중앙 레이저 궁극기 (champion2 방식: 경고 → 발사)
    if (f.strike) {
      const s = f.strike;
      const u = C.ult.beam;
      s.time += dt;
      f.ultTime = Math.max(0, u.total - s.time);
      if (!s.fired && s.time < u.warn) {
        const cx = f.x + s.sign * 6;
        const cy = f.y - f.h / 2;
        for (let i = 0; i < 2; i++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 56 + Math.random() * 58;
          f.fx.push({
            type: 'absorb',
            ox: Math.cos(ang) * dist,
            oy: Math.sin(ang) * dist,
            tx: cx, ty: cy,
            r: 2.5 + Math.random() * 3.5,
            color: i === 0 ? '#E7F5FF' : '#74C0FC',
            life: 0.2, max: 0.2,
          });
        }
      }
      if (!s.fired && s.time >= u.warn - 1e-6) {
        s.fired = true;
        Effects.shakeReq = Math.max(Effects.shakeReq, 12);
        for (let i = 0; i < 6; i++) {
          Effects.spark(s.area.x + s.area.w * (i + 0.5) / 6, s.area.y + s.area.h / 2, '#74C0FC', s.sign);
        }
      }
      if (s.fired && !s.hit && s.time <= u.warn + u.active && Coords.overlap(s.area, Coords.box(enemy))) {
        s.hit = true;
        this.damage(enemy, u.damage);
        this.knockback(enemy, u.kb, s.sign);
        Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#E7F5FF', s.sign);
      }
      if (s.time >= u.total) {
        f.strike = null;
        f.ultTime = 0;
      }
    }

    // 궁극기 파츠 비행 업데이트 (사각지대에서 아이언맨에게 날아옴)
    if (f.parts.length > 0) {
      const targetPos = this.center(f);
      f.parts = f.parts.filter(p => {
        p.life -= dt;
        if (p.delay > 0) {
          p.delay -= dt;
          return p.life > 0;
        }
        const dx = targetPos.x - p.x;
        const dy = targetPos.y - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const step = C.ult.partSpeed * dt;
        p.x += (dx / dist) * Math.min(step, dist);
        p.y += (dy / dist) * Math.min(step, dist);
        p.rot += p.spin * dt;

        // 적이 파츠에 맞으면 넉백 + 소량 피해
        if (!p.hit) {
          const pbox = { x: p.x - C.ult.partSize / 2, y: p.y - C.ult.partSize / 2, w: C.ult.partSize, h: C.ult.partSize };
          if (Coords.overlap(pbox, Coords.box(enemy))) {
            p.hit = true;
            this.damage(enemy, C.ult.partDamage);
            const sign = dx >= 0 ? 1 : -1;
            this.knockback(enemy, C.ult.kb, sign);
            Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#FFD43B', sign);
            Effects.shakeReq = Math.max(Effects.shakeReq, 3);
          }
        }

        // 아이언맨에게 도착하면 장착 이펙트 후 소멸
        if (dist <= 22 || p.life <= 0) {
          f.fx.push({ type: 'ring', x: targetPos.x, y: targetPos.y, color: '#FFD43B', r: 30, life: 0.18, max: 0.18 });
          return false;
        }
        return true;
      });
    }
  },

  // Mk V 펀치 판정
  updateAttack(f, enemy, dt) {
    if (!f.attack) return;
    const a = f.attack;
    a.timer -= dt;
    if (!a.hit) {
      const box = CHAMP14.mk5.attack.box;
      const hx = f.facing === 1 ? f.x + box.x : f.x - box.x - box.w;
      const hy = f.y - f.h / 2 + box.y;
      const hitBox = { x: hx, y: hy, w: box.w, h: box.h };
      if (Coords.overlap(hitBox, Coords.box(enemy))) {
        a.hit = true;
        this.damage(enemy, CHAMP14.mk5.attack.damage);
        this.knockback(enemy, CHAMP14.mk5.attack.kb, f.facing);
        Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#FF6B6B', f.facing);
        Effects.shakeReq = Math.max(Effects.shakeReq, 3);
      }
    }
    if (a.timer <= 0) f.attack = null;
  },

  updateShots(players, dt) {
    const b = World.map.bounds;
    for (const f of players) {
      if (f.kit !== this) continue;
      const enemy = players.find(p => p !== f);
      f.shots = f.shots.filter(s => this.stepShot(f, s, enemy, b, dt));
    }
  },

  stepShot(f, s, enemy, b, dt) {
    if (s.kind === 'sinLaser') {
      const step = Math.min(s.speed * dt, s.left);
      s.left -= step;
      // 촘촘한 샘플링으로 매끄러운 sin 곡선 레이저 궤적을 만든다
      const subSteps = 3;
      for (let i = 1; i <= subSteps; i++) {
        const d = s.dist + (step * i) / subSteps;
        const px = s.baseX + s.dir * d;
        const py = s.baseY + Math.sin(d * s.freq) * s.amp;
        s.trail.push({ x: px, y: py });
      }
      s.dist += step;
      s.x = s.baseX + s.dir * s.dist;
      s.y = s.baseY + Math.sin(s.dist * s.freq) * s.amp;

      const box = { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h };
      if (Coords.overlap(box, Coords.box(enemy))) {
        this.damage(enemy, s.damage);
        this.knockback(enemy, s.kb, s.dir);
        Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#4DABF7', s.dir);
        Effects.shakeReq = Math.max(Effects.shakeReq, 5);
        return false;
      }
      if (s.left <= 1e-6) {
      if (s.kind === 'missile') {
        f.fx.push({ type: 'ring', x: s.x, y: s.y, color: '#FFD43B', r: 24, life: 0.18, max: 0.18 });
      }
      return false;
    }
      if (s.x < b.x - 100 || s.x > b.x + b.w + 100) return false;
      return true;
    }

    if (s.homing && s.target) {
      const tx = s.target.x, ty = s.target.y - s.target.h / 2;
      const want = Math.atan2(ty - s.y, tx - s.x);
      let ang = Math.atan2(s.vy, s.vx);
      let diff = want - ang;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = s.turn * dt;
      ang += Math.max(-turn, Math.min(turn, diff));
      s.vx = Math.cos(ang) * s.speed;
      s.vy = Math.sin(ang) * s.speed;
      if (s.kind === 'blade') s.rot = ang;
    }

    const step = Math.min(s.speed * dt, s.left);
    s.left -= step;
    const k = step / s.speed;
    s.x += s.vx * k;
    s.y += s.vy * k;
    s.trail.unshift({ x: s.x, y: s.y });
    const maxTrail = s.kind === 'missile' ? 14 : 9;
    if (s.trail.length > maxTrail) s.trail.pop();

    const box = { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h };
    if (Coords.overlap(box, Coords.box(enemy))) {
      this.damage(enemy, s.damage);
      const sign = s.vx >= 0 ? 1 : -1;
      this.knockback(enemy, s.kb, sign);
      const sparkColor = s.kind === 'missile' ? '#FFA94D' : '#74C0FC';
      Effects.spark(enemy.x, enemy.y - enemy.h / 2, sparkColor, sign);
      Effects.shakeReq = Math.max(Effects.shakeReq, s.kind === 'orb' ? 6 : 3);
      return false;
    }
    if (s.left <= 1e-6) {
      if (s.kind === 'missile') {
        f.fx.push({ type: 'ring', x: s.x, y: s.y, color: '#FFD43B', r: 24, life: 0.18, max: 0.18 });
      }
      return false;
    }
    if (s.x < b.x - 120 || s.x > b.x + b.w + 120 || s.y < b.y - 240 || s.y > b.y + b.h + 240) return false;
    return true;
  },

  updateFx(dt, players) {
    if (!players) return;
    for (const f of players) {
      if (f.kit !== this) continue;
      f.beams = f.beams.filter(bm => (bm.life -= dt) > 0);
      f.fx = f.fx.filter(p => (p.life -= dt) > 0);
    }
  },

  drawUnder(ctx, f) {
    // Mk VII 유니빔 충전: champion2 사각 경고 대신 자신 주위로 에너지가 흡수되는 이펙트
    const s = f.strike;
    if (s && !s.fired) {
      const p = Math.min(1, s.time / CHAMP14.ult.beam.warn);
      const cx = f.x + s.sign * 6;
      const cy = f.y - f.h / 2;
      const outerR = 92 - 48 * p;

      ctx.save();
      // 외부에서 가슴 아크 리액터로 빨려 들어가는 수렴 광선들
      const rayCount = 12;
      for (let i = 0; i < rayCount; i++) {
        const ang = (i / rayCount) * Math.PI * 2 + s.time * 7;
        const rStart = outerR + 18 + Math.sin(s.time * 32 + i) * 10;
        const rEnd = 12 + 8 * (1 - p);
        ctx.globalAlpha = 0.28 + 0.52 * p;
        ctx.strokeStyle = i % 2 === 0 ? '#E7F5FF' : '#74C0FC';
        ctx.lineWidth = 2 + 2.5 * p;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * rStart, cy + Math.sin(ang) * rStart);
        ctx.lineTo(cx + Math.cos(ang) * rEnd, cy + Math.sin(ang) * rEnd);
        ctx.stroke();
      }

      // 중심으로 수축하는 이중 에너지 링
      ctx.globalAlpha = 0.45 + 0.45 * p;
      ctx.strokeStyle = '#74C0FC';
      ctx.lineWidth = 3 + 3 * p;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.65 + 0.3 * p;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(10, outerR * 0.58), 0, Math.PI * 2);
      ctx.stroke();

      // 점점 밝아지고 커지는 아크 리액터 중심 코어
      ctx.globalAlpha = 0.25 + 0.45 * p;
      ctx.fillStyle = '#339AF0';
      ctx.beginPath();
      ctx.arc(cx, cy, 18 + 24 * p, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.75 + 0.25 * p;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, cy, 6 + 10 * p, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Mk VII E 운반 중 떨어질 위치 가이드선
    if (f.grab && (f.grab.phase === 'carry' || f.grab.phase === 'ascend')) {
      const b = f.map?.bounds ?? { y: 0, h: 540 };
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(f.x, f.y + 8);
      ctx.lineTo(f.x, b.y + b.h);
      ctx.stroke();
      ctx.restore();
    }
  },

  // 각 슈트(Mk III / Mk V / Mk VII)가 확연히 구분되도록 갑옷 외형을 그린다
  drawOver(ctx, f) {
    const r = f.h / 2;
    const cx = f.x;
    const cy = f.y - r;
    const dir = f.facing >= 0 ? 1 : -1;

    ctx.save();

    // 슈트별 기본 컬러 팔레트
    const red = f.suit === 'mk5' ? '#C92A2A' : f.suit === 'mk7' ? '#A61E24' : '#B82525';
    const accent = f.suit === 'mk5' ? '#DCE2E8' : '#F2C14E';
    const core = '#74C0FC';

    // 몸통 외곽 아머 코팅 (슈트마다 다른 실루엣)
    ctx.beginPath();
    ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
    ctx.fillStyle = red;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#111';
    ctx.stroke();

    // Mk III: 클래식 레드 & 골드 마스크 + 원형 아크 리액터
    if (f.suit === 'mk3') {
      // 골드 페이스플레이트
      ctx.fillStyle = accent;
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(cx + dir * 2 - 11, cy - 22, 22, 18, 5) : ctx.rect(cx + dir * 2 - 11, cy - 22, 22, 18);
      ctx.fill();
      ctx.stroke();
      // 눈 슬릿
      ctx.fillStyle = '#E7F5FF';
      ctx.fillRect(cx + dir * 4 - 7, cy - 15, 6, 3);
      ctx.fillRect(cx + dir * 4 + 2, cy - 15, 6, 3);
      // 가슴 원형 아크 리액터
      ctx.fillStyle = '#1B3A4B';
      ctx.beginPath();
      ctx.arc(cx + dir * 3, cy + 7, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx + dir * 3, cy + 7, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mk V: 은색 슈트케이스 아머 (강렬한 실버 스트라이프 & 흉부 패널)
    if (f.suit === 'mk5') {
      ctx.fillStyle = accent;
      ctx.strokeStyle = '#2B3035';
      ctx.lineWidth = 1.5;
      // 어깨 실버 장갑
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + side * 20, cy - 4, 8, 12, side * -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // 가슴 V자 실버 스트라이프
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy + 1);
      ctx.lineTo(cx, cy + 18);
      ctx.lineTo(cx + 12, cy + 1);
      ctx.lineTo(cx + 6, cy + 1);
      ctx.lineTo(cx, cy + 10);
      ctx.lineTo(cx - 6, cy + 1);
      ctx.closePath();
      ctx.fill();
      // 날카로운 실버 바이저 마스크
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(cx + dir * 2 - 11, cy - 22);
      ctx.lineTo(cx + dir * 2 + 11, cy - 22);
      ctx.lineTo(cx + dir * 2 + 8, cy - 7);
      ctx.lineTo(cx + dir * 2 - 8, cy - 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 빛나는 눈
      ctx.fillStyle = '#D0EBFF';
      ctx.fillRect(cx + dir * 4 - 6, cy - 16, 5, 2.5);
      ctx.fillRect(cx + dir * 4 + 2, cy - 16, 5, 2.5);
      // 붉은 테두리 아크 리액터
      ctx.fillStyle = '#495057';
      ctx.beginPath();
      ctx.arc(cx + dir * 3, cy + 5, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#A5D8FF';
      ctx.beginPath();
      ctx.arc(cx + dir * 3, cy + 5, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mk VII: 중무장 레드 & 골드 업그레이드 (어깨 미사일 포드 + 등 날개 핀 + 큰 리액터)
    if (f.suit === 'mk7') {
      // 등 쪽 트윈 부스터 핀
      ctx.fillStyle = '#86181D';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - dir * 16, cy - 6);
      ctx.lineTo(cx - dir * 34, cy - 22);
      ctx.lineTo(cx - dir * 28, cy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 묵직한 골드 어깨 포드
      for (const side of [-1, 1]) {
        ctx.fillStyle = accent;
        ctx.fillRect(cx + side * 21 - 7, cy - 14, 14, 13);
        ctx.strokeRect(cx + side * 21 - 7, cy - 14, 14, 13);
      }
      // 강화 골드 페이스플레이트
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(cx + dir * 2 - 12, cy - 23, 24, 19, 4) : ctx.rect(cx + dir * 2 - 12, cy - 23, 24, 19);
      ctx.fill();
      ctx.stroke();
      // 눈 (강렬한 시안-화이트)
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx + dir * 4 - 8, cy - 16, 7, 3.5);
      ctx.fillRect(cx + dir * 4 + 2, cy - 16, 7, 3.5);
      // 팔각형 대형 아크 리액터
      ctx.fillStyle = '#1B3A4B';
      ctx.beginPath();
      ctx.arc(cx + dir * 3, cy + 7, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E7F5FF';
      ctx.beginPath();
      ctx.arc(cx + dir * 3, cy + 7, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#339AF0';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 발밑 팀 링 대신 슈트 배지(작은 텍스트)
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.font = 'bold 10px Pretendard, sans-serif';
    ctx.textAlign = 'center';
    const label = CHAMP14[f.suit].label;
    ctx.strokeText(label, cx, cy - r - 6);
    ctx.fillText(label, cx, cy - r - 6);

    // Mk III Q 충전 이펙트 (선딜 0.5초)
    if (f.qCharge) {
      const k = 1 - f.qCharge.timer / f.qCharge.max;
      const hx = cx + dir * 26;
      const hy = cy;
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#74C0FC';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(hx, hy, 22 - 10 * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#E7F5FF';
      ctx.beginPath();
      ctx.arc(hx, hy, 4 + 9 * k, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Mk V 일반공격 펀치 연출
    if (f.attack) {
      const p = 1 - f.attack.timer / f.attack.max;
      const reach = 18 + Math.sin(p * Math.PI) * 32;
      const px = cx + dir * reach;
      const py = cy + 2;
      ctx.fillStyle = f.suit === 'mk5' ? '#E9ECEF' : '#FFD43B';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 슈트 진화 플래시
    if (f.transformFlash > 0) {
      ctx.globalAlpha = Math.min(0.85, f.transformFlash * 1.6);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  },

  drawShots(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;

      // Mk VII 궁극기 중앙 대형 레이저 (발사 중)
      if (f.strike && f.strike.fired) {
        const s = f.strike;
        const u = CHAMP14.ult.beam;
        const fade = Math.max(0, 1 - (s.time - u.warn) / Math.max(0.01, u.total - u.warn));
        const midY = s.area.y + s.area.h / 2;
        const outerH = s.area.h * (0.45 + 0.55 * fade);
        const coreH = outerH * 0.42;

        ctx.save();
        ctx.globalAlpha = 0.35 * fade;
        ctx.fillStyle = '#339AF0';
        ctx.fillRect(s.area.x, midY - outerH / 2, s.area.w, outerH);

        ctx.globalAlpha = 0.72 * fade;
        ctx.fillStyle = '#74C0FC';
        ctx.fillRect(s.area.x, midY - coreH * 0.85, s.area.w, coreH * 1.7);

        ctx.globalAlpha = 0.95 * fade;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(s.area.x, midY - coreH / 2, s.area.w, coreH);

        // 가슴 아크 리액터 발사구 플래시
        ctx.beginPath();
        ctx.arc(f.x + s.sign * 10, midY, 26 + 18 * fade, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Mk III 레이저(선)
      for (const bm of f.beams) {
        const k = bm.life / bm.max;
        ctx.globalAlpha = k * 0.55;
        ctx.strokeStyle = bm.color;
        ctx.lineWidth = 14 * k;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bm.x1, bm.y1);
        ctx.lineTo(bm.x2, bm.y2);
        ctx.stroke();
        ctx.globalAlpha = k;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4 * k;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Mk VII E 1/x 곡선 궤적
      if (f.grab && f.grab.trail && f.grab.trail.length > 1) {
        ctx.globalAlpha = 0.65;
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(f.grab.trail[0].x, f.grab.trail[0].y);
        for (let i = 1; i < f.grab.trail.length; i++) {
          ctx.lineTo(f.grab.trail[i].x, f.grab.trail[i].y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // 궁극기 파츠들
      for (const p of f.parts) {
        if (p.delay > 0) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.shape === 'helmet' || p.shape === 'pod' ? '#F2C14E' : '#C92A2A';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        if (p.shape === 'helmet' || p.shape === 'chest') {
          ctx.fillRect(-10, -8, 20, 16);
          ctx.strokeRect(-10, -8, 20, 16);
        } else if (p.shape === 'wing') {
          ctx.beginPath();
          ctx.moveTo(-12, -6); ctx.lineTo(12, 0); ctx.lineTo(-10, 8);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        } else {
          ctx.fillRect(-12, -5, 24, 10);
          ctx.strokeRect(-12, -5, 24, 10);
        }
        // 작은 에너지 스러스터 광
        ctx.fillStyle = '#74C0FC';
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 투사체들
      for (const s of f.shots) {
        if (s.kind === 'sinLaser') {
          // 궤적이 끊기지 않고 이어진 하나의 sin 레이저처럼 렌더링!
          if (s.trail.length > 1) {
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.globalAlpha = 0.5;
            ctx.strokeStyle = '#4DABF7';
            ctx.lineWidth = 14;
            ctx.beginPath();
            ctx.moveTo(s.trail[0].x, s.trail[0].y);
            for (let i = 1; i < s.trail.length; i++) ctx.lineTo(s.trail[i].x, s.trail[i].y);
            ctx.stroke();

            ctx.globalAlpha = 1;
            ctx.strokeStyle = '#E7F5FF';
            ctx.lineWidth = 5;
            ctx.stroke();
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(s.x, s.y, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#339AF0';
          ctx.lineWidth = 3;
          ctx.stroke();
          continue;
        }

        if (s.kind === 'orb') {
          ctx.fillStyle = 'rgba(77, 171, 247, 0.45)';
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.w * 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#E7F5FF';
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.w * 0.5, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        if (s.kind === 'blade') {
          if (s.trail.length > 1) {
            ctx.globalAlpha = 0.38;
            ctx.strokeStyle = '#74C0FC';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(s.trail[s.trail.length - 1].x, s.trail[s.trail.length - 1].y);
            for (let i = s.trail.length - 2; i >= 0; i--) ctx.lineTo(s.trail[i].x, s.trail[i].y);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot);
          ctx.fillStyle = '#74C0FC';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(15, 0);
          ctx.lineTo(-4, -9);
          ctx.lineTo(-12, 0);
          ctx.lineTo(-4, 9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          continue;
        }

        if (s.kind === 'missile') {
          if (s.trail.length > 1) {
            ctx.globalAlpha = 0.5;
            ctx.strokeStyle = '#DEE2E6';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(s.trail[s.trail.length - 1].x, s.trail[s.trail.length - 1].y);
            for (let i = s.trail.length - 2; i >= 0; i--) ctx.lineTo(s.trail[i].x, s.trail[i].y);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
          const ang = Math.atan2(s.vy, s.vx);
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(ang);
          ctx.fillStyle = '#FFD43B';
          ctx.beginPath();
          ctx.arc(-8, 0, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#495057';
          ctx.strokeStyle = '#111';
          ctx.lineWidth = 1.5;
          ctx.fillRect(-7, -4, 14, 8);
          ctx.strokeRect(-7, -4, 14, 8);
          ctx.fillStyle = '#FF6B6B';
          ctx.beginPath();
          ctx.moveTo(7, -4); ctx.lineTo(13, 0); ctx.lineTo(7, 4);
          ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  drawFx(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;
      for (const p of f.fx) {
        const k = p.life / p.max;
        if (p.type === 'ring') {
          ctx.globalAlpha = k;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 4 * k;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1 - k * 0.55), 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === 'thruster') {
          ctx.globalAlpha = k * 0.85;
          ctx.fillStyle = k > 0.5 ? '#E7F5FF' : '#74C0FC';
          ctx.beginPath();
          ctx.arc(p.x, p.y + (1 - k) * 14, 6 * k + 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === 'absorb') {
          const px = p.tx + p.ox * k;
          const py = p.ty + p.oy * k;
          const tx = p.tx + p.ox * Math.min(1, k + 0.25);
          const ty = p.ty + p.oy * Math.min(1, k + 0.25);
          ctx.globalAlpha = (1 - k * 0.4) * 0.9;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(px, py);
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1.5, p.r * (0.6 + 0.4 * k)), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === 'afterimage') {
          ctx.globalAlpha = 0.28 * k;
          ctx.fillStyle = p.suit === 'mk5' ? '#DCE2E8' : '#F2C14E';
          ctx.beginPath();
          ctx.arc(p.x, p.y - f.h / 2, f.h / 2 - 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  status(f) {
    const parts = [CHAMP14[f.suit].label];
    if (f.flightTime > 0) parts.push(`비행 ${f.flightTime.toFixed(1)}s`);
    if (f.qCharge) parts.push('에너지탄 충전 중');
    if (f.dash) parts.push('돌진');
    if (f.strike) parts.push(f.strike.fired ? '유니빔 발사' : '유니빔 충전');
    if (f.grab) {
      if (f.grab.phase === 'carry' || f.grab.phase === 'ascend') parts.push('E 재사용: 투하');
      else if (f.grab.phase === 'dash') parts.push('낚아채기');
      else parts.push('하강');
    }
    return parts.join('  ');
  },
};

ChampionKit.register(IronMan);
