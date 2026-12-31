// champion11.js — 엘리맨탈 (불/물/돌/바람 4형태 변환형). 수치는 CHAMP11에서 수정
const CHAMP11 = {
  maxHp: 100, w: 48, h: 64, jumpV: -760,
  transformTime: 1,   // 모든 궁극기: 1초 동안 형태를 바꾼다 (그동안 이동만 가능)
  ultCd: 1,

  // 형태별 기본 능력치
  forms: {
    fire: { name: '불', speed: 205, scale: 1, taken: 1 },      // 받는 피해 +1, 약간 느림
    water: { name: '물', speed: 300, scale: 1, taken: 4 },     // 받는 피해 +4, 빠름
    stone: { name: '돌', speed: 150, scale: 1.2, taken: -5 },  // 피해 -5(최소 1), 꽤 느림, 히트박스 1.2배
    wind: { name: '바람', speed: 345, scale: 1, taken: 0 },    // 매우 빠름, 더블 점프
  },

  fire: {
    attack: { cd: 0.55, speed: 640, range: 380, damage: 4, size: 18, blast: 60 },
    burn: { dps: 0.5, ticks: 4, interval: 1 },                 // 0.5씩 4번
    q: { cd: 6, time: 4, damage: 5, kb: { x: 600, y: -340 }, hitCd: 0.6 },
    e: { cd: 7, fuse: 2, radius: 200, maxDamage: 8, minDamage: 2 },
  },
  water: {
    attack: { cd: 0.9, speed: 900, range: 130, damage: 4, kb: { x: 150, y: -90 } },
    q: { cd: 5, time: 2 },
    e: { cd: 6, count: 10, interval: 0.07, speed: 950, range: 100, size: 26, damage: 1,
         recoil: 3, need: 7, stun: 1.5 },
  },
  stone: {
    attack: { cd: 0.45, active: 0.1, damage: 4, box: { x: 14, y: -13, w: 42, h: 26 }, kb: { x: 120, y: -60 } },
    q: { cd: 6, shield: 10 },
    e: { cd: 5, damage: 5, stun: 1.5, spaces: 2 },
  },
  wind: {
    attack: { cd: 0.6, speed: 760, range: 320, damage: 2, size: 34 },
    q: { cd: 6, time: 4, dashSpeed: 1400, dashMax: 1.2 },
    e: { cd: 8, time: 4, radius: 260, pullSpeed: 420, interval: 0.5, damage: 2 },
  },
};

const ELEM11 = { fire: '#FF7A33', water: '#3FA9F5', stone: '#A98E6B', wind: '#9BE7D0', burn: '#FFB347' };
const ELEM11_NEXT = { fire: 'water', water: 'stone', stone: 'wind', wind: 'fire' };

const Elementalist = {
  name: '엘리맨탈',
  info: `4형태 변환형 · 체력 ${CHAMP11.maxHp}`,
  details() {
    return [
      '특성: S로 1초 형태 변환(이동만 가능) · 불→물→돌→바람 순환 · 발동 중 이동만 가능',
      '불: 피해 +1, 느림 · 불발사(끝에서 폭발) · Q 불보호막(닿으면 밀침+5) · E 폭탄(2초, 2~8)',
      '물: 피해 +4, 빠름 · 돌진 공격 4 · Q 1회 50% 방어 · E 주먹 10발(7중 시 1.5초 기절)',
      '돌: 피해 -5(최소 1), 매우 느림, 히트박스 1.2배 · 주먹 4 · Q 보호막 10 · E 근접 기절+5',
      '바람: 매우 빠름, 더블점프 · 장풍(2) · Q 피격 시 적에게 돌진 · E 4초 끌어당김(0.5초마다 2)',
      '불 형태 스킬이 적중하면 0.5 피해를 1초 간격으로 4번 입힌다',
    ];
  },
  reset() {},

  create(spawn, color) {
    const p = ChampionKit.createPlayer(this, spawn, color, CHAMP11, {
      jumpV: CHAMP11.jumpV,
      stun: 0,
      form: 'fire',
      transform: null,
      fireShield: 0, waterShield: 0, windShield: 0, fireTouchCd: 0,
      bombs: [], dash: null, punch: null, punchHits: 0, punchStun: false,
      vortex: null, windDash: null, airJumps: 0, rival: null,
    });
    // 모든 공격은 target.hp / target.shield 를 직접 바꾸므로,
    // 엘리맨탈의 hp 를 한 겹 더 감싸 형태별 피해 보정과 보호막을 처리한다.
    // (shield 는 ChampionKit 기본 감싸개를 그대로 써서 보호막 흡수 표시도 유지)
    const baseHp = Object.getOwnPropertyDescriptor(p, 'hp');
    Object.defineProperty(p, 'hp', {
      enumerable: true, configurable: true,
      get: () => baseHp.get(),
      set: v => {
        const cur = baseHp.get();
        const next = Elementalist.applyHit(p, cur, v);
        if (v < cur && typeof DamageNumbers !== 'undefined') {
          // 형태 특성/보호막으로 줄어든 양은 주황색으로 표시
          const reduced = (cur - v) - (cur - next);
          if (reduced > 0.05) DamageNumbers.spawn(p, reduced, { blocked: true });
        }
        baseHp.set(next);
      },
    });
    return p;
  },

  // 받는 피해 보정 (형태 특성 + 물/바람 보호막)
  applyHit(p, hp, v) {
    if (!(v < hp)) return Math.min(p.maxHp, Math.max(hp, v));  // 회복/변화 없음
    let d = hp - v;
    if (p.form === 'fire') d += 1;
    else if (p.form === 'water') {
      d += 4;
      if (p.waterShield > 0) {  // 한 번 50%만 막고 보호막 소멸
        d *= 0.5;
        p.waterShield = 0;
        p.fx.push({ type: 'block', x: p.x, y: p.y - p.h / 2, life: 0.35, max: 0.35 });
      }
    } else if (p.form === 'stone') {
      d = d < 5 ? 1 : d - 5;
    }
    if (p.form === 'wind' && p.windShield > 0) {  // 피해를 입으면 적 위치로 날아간다
      p.windShield = 0;
      const e = p.rival;
      if (e) {
        const tx = e.x, ty = e.y - e.h / 2 + p.h / 2;
        const dist = Math.hypot(tx - p.x, ty - p.y);
        const dashSpeed = CHAMP11.wind.q.dashSpeed;
        // 거리에 맞춰 시간을 넉넉히 줘서 어떤 거리든 적 위치까지 닿는다
        p.windDash = { x: tx, y: ty, timer: Math.min(CHAMP11.wind.q.dashMax, dist / dashSpeed + 0.2) };
        p.fx.push({ type: 'block', x: p.x, y: p.y - p.h / 2, life: 0.35, max: 0.35 });
      }
    }
    return Math.max(0, hp - d);
  },

  applyForm(f, form) {
    f.form = form;
    const F = CHAMP11.forms[form];
    f.w = CHAMP11.w * F.scale;
    f.h = CHAMP11.h * F.scale;
    f.airJumps = 1;
    f.shield = 0;  // 돌 보호막은 다른 형태로 넘어가면 사라진다
    f.fireShield = 0; f.waterShield = 0; f.windShield = 0; f.fireTouchCd = 0;
    f.bombs = []; f.dash = null; f.punch = null; f.punchHits = 0; f.punchStun = false;
    f.vortex = null; f.attack = null;
  },

  // 바람 형태: 적에게 날아가는 중에는 모든 지형을 무시한다
  move(f, enemy, input, dt, scene) {
    const b = scene.map.bounds;
    if (f.windDash) {
      const wd = f.windDash;
      wd.timer -= dt;
      const dx = wd.x - f.x, dy = wd.y - f.y;
      const dist = Math.hypot(dx, dy);
      const step = CHAMP11.wind.q.dashSpeed * dt;
      f.onGround = false;
      f.vx = 0; f.vy = 0; f.kx = 0;
      if (dist <= step || wd.timer <= 0) {
        f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, wd.x));
        f.y = Math.max(b.y + f.h, Math.min(b.y + b.h, wd.y));
        f.windDash = null;
      } else {
        f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x + (dx / dist) * step));
        f.y += (dy / dist) * step;
      }
      return true;
    }
    // 바람 형태 더블 점프: onGround 를 잠깐 참으로 만들어 기본 move 의 점프를 한 번 더 쓰게 한다
    if (f.form === 'wind' && !f.onGround && input.jump && f.airJumps > 0) {
      f.airJumps--;
      f.onGround = true;
      Effects.dust(f.x, f.y, 6);
    }
    return false;
  },

  speed(f, enemy) {
    let mult = 1;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP11.forms[f.form].speed * Math.max(0.1, mult);
  },

  center(f) { return { x: f.x, y: f.y - f.h / 2 }; },

  stoneBox(f) {
    const a = f.attack;
    const b = CHAMP11.stone.attack.box;
    const c = this.center(f);
    const sign = a ? a.sign : f.facing;
    let x = c.x + b.x;
    if (sign < 0) x = c.x - b.x - b.w;
    return { x, y: c.y + b.y, w: b.w, h: b.h };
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

  // 불 형태 화상: 0.5씩 1초 간격으로 4번
  burn(f, enemy) {
    enemy.burn = { owner: f, ticks: CHAMP11.fire.burn.ticks, timer: CHAMP11.fire.burn.interval };
  },

  cast(f, input, enemy) {
    const C = CHAMP11;
    if (f.transform) return;  // 형태 변환 중에는 이동 외 행동 불가

    // 궁극기: 1초 동안 형태 변환
    if (input.ultimate && f.cd.ult <= 0) {
      f.cd.ult = C.ultCd;
      f.transform = { timer: C.transformTime, next: ELEM11_NEXT[f.form] };
      f.bombs = []; f.dash = null; f.punch = null; f.vortex = null; f.attack = null;
      return;
    }

    const form = f.form;
    if (form === 'fire') {
      if (input.attack && f.cd.attack <= 0) {
        const A = C.fire.attack;
        f.cd.attack = A.cd;
        const c = this.center(f);
        f.shots.push({
          kind: 'fireball', owner: f, sign: f.facing,
          x: c.x + f.facing * 20, y: c.y, w: A.size, h: A.size,
          vx: f.facing * A.speed, vy: 0, speed: A.speed, left: A.range,
          damage: A.damage, trail: [],
        });
      }
      if (input.skillQ && f.cd.q <= 0) {
        f.cd.q = C.fire.q.cd;
        f.fireShield = C.fire.q.time;
        f.fireTouchCd = 0;
      }
      if (input.skillE && f.cd.e <= 0) {
        const E = C.fire.e;
        f.cd.e = E.cd;
        const ec = this.center(enemy);
        f.bombs.push({ x: ec.x, y: ec.y, timer: E.fuse, radius: E.radius, max: E.maxDamage, min: E.minDamage });
      }
    } else if (form === 'water') {
      if (input.attack && f.cd.attack <= 0 && !f.dash) {
        f.cd.attack = C.water.attack.cd;
        f.dash = { dir: f.facing, left: C.water.attack.range, hit: false };
      }
      if (input.skillQ && f.cd.q <= 0) {
        f.cd.q = C.water.q.cd;
        f.waterShield = C.water.q.time;
      }
      if (input.skillE && f.cd.e <= 0) {
        f.cd.e = C.water.e.cd;
        f.punch = { left: C.water.e.count, timer: 0 };
        f.punchHits = 0;
        f.punchStun = false;
      }
    } else if (form === 'stone') {
      if (input.attack && f.cd.attack <= 0 && !f.attack) {
        f.cd.attack = C.stone.attack.cd;
        f.attack = { type: 'side', sign: f.facing, time: C.stone.attack.active, hit: false };
      }
      if (input.skillQ && f.cd.q <= 0) {
        f.cd.q = C.stone.q.cd;
        f.shield += C.stone.q.shield;
      }
      if (input.skillE && f.cd.e <= 0) {
        const E = C.stone.e;
        const c = this.center(f);
        // 사정거리: 내 히트박스 절반 + 히트박스 2칸 (중심에서 원의 테두리까지)
        const R = f.w * (E.spaces + 0.5);
        f.cd.e = E.cd;
        // 사용하면 정확히 사정거리 크기의 원 이펙트를 보여준다
        f.fx.push({ type: 'rangecircle', x: c.x, y: c.y, r: R, life: 0.5, max: 0.5 });
        const b = Coords.box(enemy);
        const nx = Math.max(b.x, Math.min(b.x + b.w, c.x));
        const ny = Math.max(b.y, Math.min(b.y + b.h, c.y));
        if (Math.hypot(nx - c.x, ny - c.y) <= R) {
          this.damage(enemy, E.damage);
          enemy.stun = Math.max(enemy.stun || 0, E.stun);
          Effects.spark(enemy.x, enemy.y - enemy.h / 2, ELEM11.stone, enemy.x >= f.x ? 1 : -1);
          Effects.shakeReq = Math.max(Effects.shakeReq, 6);
          f.fx.push({ type: 'stunburst', x: enemy.x, y: enemy.y - enemy.h / 2, life: 0.4, max: 0.4 });
        }
      }
    } else if (form === 'wind') {
      // 일반공격: 중거리 장풍 (피해 2)
      if (input.attack && f.cd.attack <= 0) {
        const A = C.wind.attack;
        f.cd.attack = A.cd;
        const c = this.center(f);
        f.shots.push({
          kind: 'blast', owner: f, sign: f.facing,
          x: c.x + f.facing * 22, y: c.y, w: A.size, h: A.size,
          vx: f.facing * A.speed, vy: 0, speed: A.speed, left: A.range,
          damage: A.damage, trail: [],
        });
      }
      if (input.skillQ && f.cd.q <= 0) {
        f.cd.q = C.wind.q.cd;
        f.windShield = C.wind.q.time;
      }
      if (input.skillE && f.cd.e <= 0) {
        f.cd.e = C.wind.e.cd;
        f.vortex = { timer: C.wind.e.time, tick: C.wind.e.interval };
      }
    }
  },

  tick(f, enemy, dt) {
    const C = CHAMP11;
    f.rival = enemy;
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);
    if (f.transform) {
      const t = f.transform;
      t.timer -= dt;
      if (t.timer <= 0) {
        const next = t.next;
        f.transform = null;
        this.applyForm(f, next);
        Effects.spark(f.x, f.y - f.h / 2, ELEM11[next], 1);
        Effects.shakeReq = Math.max(Effects.shakeReq, 4);
      }
    }
    if (f.onGround && f.form === 'wind') f.airJumps = 1;

    f.fireShield = Math.max(0, f.fireShield - dt);
    f.waterShield = Math.max(0, f.waterShield - dt);
    f.windShield = Math.max(0, f.windShield - dt);
    f.fireTouchCd = Math.max(0, f.fireTouchCd - dt);
    if (f.transform) return;

    if (f.form === 'fire') {
      // 불 보호막: 적과 닿으면 멀리 밀치고 5 피해 + 화상
      const Q = C.fire.q;
      if (f.fireShield > 0 && f.fireTouchCd <= 0 && Coords.overlap(Coords.box(f), Coords.box(enemy))) {
        const sign = enemy.x >= f.x ? 1 : -1;
        f.fireTouchCd = Q.hitCd;
        f.fireShield = 0;  // 한 번 터지면 즉시 사라진다
        this.damage(enemy, Q.damage);
        this.knockback(enemy, Q.kb, sign);
        this.burn(f, enemy);
        Effects.spark(enemy.x, enemy.y - enemy.h / 2, ELEM11.fire, sign);
        Effects.shakeReq = Math.max(Effects.shakeReq, 5);
      }
      // 불 폭탄: 2초 뒤 폭발, 거리에 비례해 2~8 피해
      if (f.bombs.length) {
        f.bombs = f.bombs.filter(b => {
          b.timer -= dt;
          if (b.timer > 0) return true;
          const ec = this.center(enemy);
          const d = Math.hypot(ec.x - b.x, ec.y - b.y);
          if (d <= b.radius + enemy.w / 2) {
            const dmg = Math.max(b.min, b.max - (b.max - b.min) * Math.min(1, d / b.radius));
            this.damage(enemy, dmg);
            this.burn(f, enemy);
            Effects.spark(ec.x, ec.y, ELEM11.fire, 1);
          }
          f.fx.push({ type: 'boom', x: b.x, y: b.y, r: b.radius, life: 0.35, max: 0.35 });
          Effects.shakeReq = Math.max(Effects.shakeReq, 6);
          return false;
        });
      }
    } else if (f.form === 'water') {
      // 일반공격: 짧게 돌진, 닿으면 4 피해
      if (f.dash) {
        const A = C.water.attack;
        const d = f.dash;
        const b = World.map.bounds;
        const step = Math.min(d.left, A.speed * dt);
        const nx = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x + d.dir * step));
        const moved = Math.abs(nx - f.x);
        f.x = nx;
        f.vx = 0; f.kx = 0;
        d.left -= step;
        if (!d.hit && Coords.overlap(Coords.box(f), Coords.box(enemy))) {
          d.hit = true;
          this.damage(enemy, A.damage);
          this.knockback(enemy, A.kb, d.dir);
          Effects.spark(enemy.x, enemy.y - enemy.h / 2, ELEM11.water, d.dir);
        }
        if (d.left <= 1e-6 || moved < step * 0.5 || d.hit) f.dash = null;
      }
      // E: 주먹 10연발
      if (f.punch) {
        const P = C.water.e;
        const pn = f.punch;
        pn.timer -= dt;
        while (pn.timer <= 0 && pn.left > 0) {
          this.firePunch(f, enemy, P);
          pn.left--;
          pn.timer += P.interval;
        }
        if (pn.left <= 0) f.punch = null;
      }
    } else if (f.form === 'wind') {
      // E: 자신의 히트박스 1칸 위 공간으로 4초간 빨아들임
      if (f.vortex) {
        const V = C.wind.e;
        const v = f.vortex;
        v.timer -= dt;
        const zc = { x: f.x, y: f.y - f.h * 1.5 };
        const ec = this.center(enemy);
        const dx = zc.x - ec.x, dy = zc.y - ec.y;
        const dist = Math.hypot(dx, dy);
        const zone = { x: zc.x - f.w / 2, y: zc.y - f.h / 2, w: f.w, h: f.h };
        const inside = Coords.overlap(Coords.box(enemy), zone);
        if (dist <= V.radius || inside) {
          const step = V.pullSpeed * dt;
          if (dist > 0.5) {
            const k = Math.min(1, step / dist);
            enemy.x += dx * k;
            enemy.y += dy * k;
          }
          enemy.vx = 0; enemy.kx = 0; enemy.vy = 0; enemy.onGround = false;
        }
        if (inside) {
          v.tick -= dt;
          if (v.tick <= 0) {
            v.tick += V.interval;
            this.damage(enemy, V.damage);
            Effects.spark(ec.x, ec.y, ELEM11.wind, 1);
          }
        } else {
          v.tick = V.interval;
        }
        if (v.timer <= 0) f.vortex = null;
      }
    }
  },

  firePunch(f, enemy, P) {
    const c = this.center(f), t = this.center(enemy);
    const base = Math.atan2(t.y - c.y, t.x - c.x);
    const off = (Math.random() * 2 - 1) * P.recoil * Math.PI / 180;  // -3~3도 반동
    const ang = base + off;
    f.shots.push({
      kind: 'punch', owner: f, sign: Math.cos(ang) >= 0 ? 1 : -1,
      x: c.x, y: c.y, w: P.size, h: P.size,
      vx: Math.cos(ang) * P.speed, vy: Math.sin(ang) * P.speed, speed: P.speed, left: P.range,
      damage: P.damage, trail: [],
    });
  },

  // 불 공격 폭발: 범위 안의 적에게 피해 + 화상
  explode(f, enemy, x, y, radius, damage) {
    f.fx.push({ type: 'boom', x, y, r: radius, life: 0.3, max: 0.3 });
    Effects.shakeReq = Math.max(Effects.shakeReq, 3);
    const ec = this.center(enemy);
    if (Math.hypot(ec.x - x, ec.y - y) > radius + enemy.w / 2) return;
    this.damage(enemy, damage);
    this.burn(f, enemy);
    Effects.spark(ec.x, ec.y, ELEM11.fire, 1);
  },

  updateAttack(f, enemy, dt) {
    if (f.form !== 'stone' || !f.attack || f.transform) { f.attack = null; return; }
    const a = f.attack;
    const A = CHAMP11.stone.attack;
    if (!a.hit && Coords.overlap(this.stoneBox(f), Coords.box(enemy))) {
      a.hit = true;
      this.damage(enemy, A.damage);
      this.knockback(enemy, A.kb, a.sign);
      Effects.spark(enemy.x, enemy.y - enemy.h / 2, f.color, a.sign);
    }
    a.time -= dt;
    if (a.time <= 1e-6) f.attack = null;
  },

  updateShots(players, dt) {
    const b = World.map.bounds;
    for (const owner of players) {
      if (owner.kit !== this) continue;
      const enemy = players.find(p => p !== owner);
      owner.shots = owner.shots.filter(s => this.stepShot(owner, s, enemy, b, dt));
    }
  },

  stepShot(owner, s, enemy, b, dt) {
    const step = Math.min(s.speed * dt, s.left);
    s.left -= step;
    s.x += (s.vx / s.speed) * step;
    s.y += (s.vy / s.speed) * step;
    s.trail.push({ x: s.x, y: s.y });
    if (s.trail.length > (s.kind === 'fireball' ? 8 : 12)) s.trail.shift();

    if (s.kind === 'blast') {
      const box = { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h };
      if (Coords.overlap(box, Coords.box(enemy))) {
        this.damage(enemy, s.damage);
        Effects.spark(enemy.x, enemy.y - enemy.h / 2, ELEM11.wind, s.sign);
        return false;
      }
      if (s.left <= 1e-6) return false;
      return s.x > b.x - 80 && s.x < b.x + b.w + 80 && s.y > b.y - 200 && s.y < b.y + b.h + 200;
    }

    if (s.kind === 'fireball') {
      const A = CHAMP11.fire.attack;
      const box = { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h };
      if (Coords.overlap(box, Coords.box(enemy)) || s.left <= 1e-6) {
        this.explode(owner, enemy, s.x, s.y, A.blast, A.damage);  // 사정거리 끝(또는 적중)에서 폭발
        return false;
      }
      return s.x > b.x - 80 && s.x < b.x + b.w + 80 && s.y > b.y - 200 && s.y < b.y + b.h + 200;
    }

    // 물 주먹
    const P = CHAMP11.water.e;
    const box = { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h };
    if (Coords.overlap(box, Coords.box(enemy))) {
      this.damage(enemy, s.damage);
      Effects.spark(enemy.x, enemy.y - enemy.h / 2, ELEM11.water, s.sign);
      owner.punchHits = (owner.punchHits || 0) + 1;
      if (owner.punchHits >= P.need && !owner.punchStun) {
        owner.punchStun = true;
        enemy.stun = Math.max(enemy.stun || 0, P.stun);
        Effects.shakeReq = Math.max(Effects.shakeReq, 4);
        owner.fx.push({ type: 'stunburst', x: enemy.x, y: enemy.y - enemy.h / 2, life: 0.4, max: 0.4 });
      }
      return false;
    }
    if (s.left <= 1e-6) return false;
    return s.x > b.x - 100 && s.x < b.x + b.w + 100 && s.y > b.y - 250 && s.y < b.y + b.h + 150;
  },

  updateFx(dt, players) {
    if (!players) return;
    // 화상: 0.5씩 4번
    for (const p of players) {
      if (!p.burn) continue;
      const b = p.burn;
      b.timer -= dt;
      if (b.timer <= 0) {
        b.timer += CHAMP11.fire.burn.interval;
        this.damage(p, CHAMP11.fire.burn.dps);
        b.ticks--;
        if (b.ticks <= 0) p.burn = null;
      }
    }
    for (const f of players) {
      if (f.kit !== this) continue;
      f.fx = f.fx.filter(p => (p.life -= dt) > 0);
    }
  },

  // 형태별 색 링
  drawUnder(ctx, f) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = ELEM11[f.form];
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(f.x, f.y - f.h / 2, f.h / 2 + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  drawOver(ctx, f) {
    const cx = f.x, cy = f.y - f.h / 2;
    ctx.save();
    // 형태 색 링
    ctx.strokeStyle = ELEM11[f.form];
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, f.h / 2 - 4, 0, Math.PI * 2);
    ctx.stroke();

    // 보호막
    if (f.fireShield > 0) {
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = ELEM11.fire;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, f.h / 2 + 9 + Math.sin(performance.now() / 110) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (f.waterShield > 0) {
      ctx.strokeStyle = ELEM11.water;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, f.h / 2 + 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (f.windShield > 0) {
      ctx.strokeStyle = ELEM11.wind;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, f.h / 2 + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // 돌 주먹 궤적
    if (f.attack && f.form === 'stone') {
      const t = 1 - Math.max(0, f.attack.time) / CHAMP11.stone.attack.active;
      const sign = f.attack.sign;
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = ELEM11.stone;
      ctx.lineWidth = 4;
      ctx.beginPath();
      const r = f.w / 2 + 6;
      ctx.arc(cx, cy, r, sign > 0 ? -0.6 * t : Math.PI - 0.6 * t, sign > 0 ? 0.4 * t : Math.PI + 0.4 * t);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  },

  drawShots(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;
      for (const s of f.shots) {
        if (s.kind === 'fireball') {
          for (let i = 0; i < s.trail.length; i++) {
            const t = s.trail[i], k = (i + 1) / s.trail.length;
            ctx.globalAlpha = 0.25 * k;
            ctx.fillStyle = ELEM11.fire;
            ctx.beginPath();
            ctx.arc(t.x, t.y, 4 + 5 * k, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = ELEM11.fire;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.w / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFE08A';
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.w / 4, 0, Math.PI * 2);
          ctx.fill();
        } else if (s.kind === 'blast') {
          // 바람 장풍: 초승달 모양
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.scale(s.sign, 1);
          ctx.globalAlpha = 0.85;
          for (let i = 0; i < 3; i++) {
            ctx.strokeStyle = i === 0 ? '#FFFFFF' : ELEM11.wind;
            ctx.lineWidth = i === 0 ? 4 : 3;
            const off = i * 6;
            ctx.beginPath();
            ctx.arc(-off, 0, 15, -1.05, 1.05);
            ctx.stroke();
          }
          ctx.restore();
          ctx.globalAlpha = 1;
        } else if (s.kind === 'punch') {
          // 흰색 궤적 선
          if (s.trail.length > 1) {
            ctx.globalAlpha = 0.85;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(s.trail[0].x, s.trail[0].y);
            for (let i = 1; i < s.trail.length; i++) ctx.lineTo(s.trail[i].x, s.trail[i].y);
            ctx.lineTo(s.x, s.y);
            ctx.stroke();
          }
          // 잔상
          for (let i = 0; i < s.trail.length; i += 2) {
            const t = s.trail[i], k = (i + 1) / s.trail.length;
            ctx.globalAlpha = 0.3 * k;
            ctx.fillStyle = ELEM11.water;
            ctx.beginPath();
            ctx.arc(t.x, t.y, 5 + 3 * k, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          // 주먹
          const ang = Math.atan2(s.vy, s.vx);
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(ang);
          ctx.fillStyle = ELEM11.water;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          for (let i = -1; i <= 1; i++) {
            ctx.beginPath();
            ctx.arc(4, i * 4, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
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
      // 화상 표시 (대상은 상대일 수 있으므로 모든 플레이어)
      if (f.burn) {
        const cx = f.x, cy = f.y - f.h - 14;
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = ELEM11.burn;
        ctx.font = 'bold 12px Pretendard, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`화상 ${f.burn.ticks}`, cx, cy);
        ctx.beginPath();
        ctx.arc(cx, cy + 12, 4 + Math.sin(performance.now() / 100) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (f.kit !== this) continue;

      // 변환 중
      if (f.transform) {
        const t = 1 - f.transform.timer / CHAMP11.transformTime;
        const next = f.transform.next;
        ctx.strokeStyle = ELEM11[next];
        ctx.lineWidth = 5;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.arc(f.x, f.y - f.h / 2, 30 + 34 * t, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.05, t));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // 불 폭탄
      for (const b of f.bombs) {
        const pulse = 1 + Math.sin(performance.now() / (60 + b.timer * 90)) * 0.25;
        ctx.strokeStyle = ELEM11.fire;
        ctx.globalAlpha = 0.35;
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#5A1E0A';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 9 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ELEM11.fire;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 4 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFE08A';
        ctx.font = 'bold 12px Pretendard, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.timer.toFixed(1), b.x, b.y - 18);
      }
      // 바람 빨아들이기 공간
      if (f.vortex) {
        const zc = { x: f.x, y: f.y - f.h * 1.5 };
        const r = f.w * 0.8;
        const now = performance.now() / 220;
        ctx.strokeStyle = ELEM11.wind;
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.8;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(zc.x, zc.y, r, now + i * 2.1, now + i * 2.1 + 1.3);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(zc.x, zc.y, r, 0, Math.PI * 2);
        ctx.fillStyle = ELEM11.wind;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      // 폭발/막기/기절 이펙트
      for (const p of f.fx) {
        const k = p.life / p.max, t = 1 - k;
        if (p.type === 'boom') {
          ctx.globalAlpha = k * 0.9;
          ctx.strokeStyle = ELEM11.fire;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (0.3 + 0.7 * t), 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = ELEM11.fire;
          ctx.globalAlpha = k * 0.3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (0.3 + 0.7 * t), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === 'block') {
          ctx.globalAlpha = k;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 16 + 26 * t, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === 'stunburst') {
          ctx.globalAlpha = k;
          ctx.strokeStyle = '#FFE08A';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 12 + 30 * t, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === 'rangecircle') {
          // 돌 E 사정거리 원: 실제 판정 반경과 같은 크기로 유지
          ctx.globalAlpha = 0.35 + 0.65 * k;
          ctx.strokeStyle = ELEM11.stone;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = k * 0.15;
          ctx.fillStyle = ELEM11.stone;
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  onQHit() {},
  slowOn() { return 0; },

  status(f) {
    const parts = [];
    const F = CHAMP11.forms[f.form];
    parts.push(F.name);
    if (f.transform) parts.push(`변환 중 ${f.transform.timer.toFixed(1)}s`);
    if (f.fireShield > 0) parts.push(`불보호막 ${f.fireShield.toFixed(1)}s`);
    if (f.waterShield > 0) parts.push(`물보호막 ${f.waterShield.toFixed(1)}s`);
    if (f.windShield > 0) parts.push(`바람보호막 ${f.windShield.toFixed(1)}s`);
    if (f.shield > 0) parts.push(`보호막 ${Math.ceil(f.shield)}`);
    if (f.windDash) parts.push('돌진 중');
    if (f.vortex) parts.push(`빨아들이기 ${f.vortex.timer.toFixed(1)}s`);
    if (f.burn) parts.push(`화상 ${f.burn.ticks}`);
    return parts.join('  ');
  },
};

ChampionKit.register(Elementalist);
