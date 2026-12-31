// champion7.js — 스파이더맨 (거미줄 기동형). 수치는 CHAMP7에서 수정
const CHAMP7 = {
  maxHp: 90, w: 48, h: 64, moveSpeed: 245, jumpV: -780,
  attack: { damage: 3, cd: 0.34, active: 0.1, kb: { x: 180, y: -120 },
            box: { x: 16, y: -22, w: 54, h: 44 } },
  // Q: 연속 거미줄 2발. 맞으면 스파이더맨이 높이 도약해 자기 높이까지 적을 끌어올렸다가 바닥에 콱 내동댕이치고 기절
  q: { cd: 5.5, count: 2, speed: 980, range: 330, size: 12, damage: 2,
       spread: 0.055, autoAim: 0.2,
       selfJumpV: -920, hangTime: 0.14, liftTime: 0.36, pullRate: 14,
       slamSpeed: 1200, slamDamage: 4, stun: 0.5 },
  // E: 슬링샷 킥. 도약 후 빠른 거미줄을 쏘고, 맞으면 이어진 거미줄을 타고 날아가 발차기
  e: { cd: 8, jumpV: -680, jumpTime: 0.18, jumpGravity: 1400,
       webCount: 2, webSpeed: 1180, range: 420, size: 11, damage: 2,
       latchTimeout: 0.45, pullSpeed: 980, pullTimeout: 0.7,
       kickDamage: 7, kickKb: { x: 300, y: -200 }, kickRange: 72 },
  // S: 웹 블로섬. 공중으로 도약해 회전하며 사방으로 팽팽한 거미줄 줄기를 연속 발사 (벽/바닥에 꽂히고 둔화)
  ult: { cd: 21, jumpV: -760, waves: 4, interval: 0.09, count: 10,
         speed: 1150, range: 520, size: 10, damage: 2.5,
         stickTime: 0.26, kb: { x: 95, y: -60 },
         slow: 0.35, slowTime: 1.2 },
};

const Spider = {
  name: '스파이더맨',
  info: '거미줄 기동형 · 체력 90',
  details() {
    const C = CHAMP7;
    return [
      `공격: 근접 · 피해 ${C.attack.damage}`,
      `Q: 거미줄 슬램 · 맞으면 높이 뛰어 자기 높이까지 끌어올린 뒤 내동댕이 · 기절 ${C.q.stun}초`,
      `E: 슬링샷 킥 · 거미줄이 적에게 닿으면 줄을 타고 돌진해 발차기 (피해 ${C.e.kickDamage})`,
      `S: 웹 블로섬 · 공중 회전하며 ${C.ult.waves}회 × ${C.ult.count}갈래 거미줄 폭풍 & 둔화`,
    ];
  },
  reset() {},

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP7, {
      jumpV: CHAMP7.jumpV,
      stun: 0,
      webBlossom: null,
      webSlam: null,
      qHang: 0,
      webSlow: 0,
      eSlingshot: null,
      sensePulse: 0,
      afterimages: [],
    });
  },

  // E 돌진(pull) / Q 공중 끌어올림 정점 / 궁극기 회전 체공 처리
  move(f, enemy, input, dt, scene) {
    const b = scene.map.bounds;
    if (f.qHang > 0) {
      f.qHang = Math.max(0, f.qHang - dt);
      f.vy = 0;
      f.kx *= Math.exp(-8 * dt);
      f.onGround = false;
      f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x + f.kx * dt));
      if (f.y - f.h < b.y + 8) f.y = b.y + f.h + 8;
      return true;
    }
    if (f.webBlossom && f.webBlossom.hover > 0) {
      f.webBlossom.hover = Math.max(0, f.webBlossom.hover - dt);
      f.vy *= Math.exp(-10 * dt);
      f.vx *= Math.exp(-6 * dt);
      f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x + f.vx * dt));
      f.y += f.vy * dt;
      if (f.y - f.h < b.y + 8) { f.y = b.y + f.h + 8; f.vy = 0; }
      f.onGround = false;
      return true;
    }
    if (!f.eSlingshot) return false;
    const es = f.eSlingshot;
    f.onGround = false;
    f.portalCd = Math.max(0, (f.portalCd ?? 0) - dt);

    if (es.phase === 'jump' || es.phase === 'latch') {
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (dir !== 0) f.facing = dir;
      f.vx = dir * CHAMP7.moveSpeed * 0.9;
      f.kx = 0;
      f.vy = Math.min(f.vy + CHAMP7.e.jumpGravity * dt, 900);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    } else {
      // pull: 거미줄을 타고 적에게 직선 돌진 (발판은 통과, 맵 경계는 유지)
      f.x += f.kx * dt;
      f.y += f.vy * dt;
      f.lastPortal = null;
    }

    // 좌·우·천장·바닥 경계 클램프
    f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x));
    if (f.y - f.h < b.y) {
      f.y = b.y + f.h;
      if (f.vy < 0) f.vy = 0;
    }
    if (f.y > b.y + b.h) {
      f.y = b.y + b.h;
      f.vy = 0;
      f.onGround = true;
    }
    return true;
  },

  speed(f, enemy) {
    let mult = 1;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP7.moveSpeed * mult;
  },

  slowOn(f, target) {
    if (target.webSlow > 0 && target.webSlowOwner === f) return CHAMP7.ult.slow;
    return 0;
  },

  center(f) { return { x: f.x, y: f.y - f.h / 2 }; },

  handPos(f, targetX, targetY) {
    const c = this.center(f);
    if (targetX === undefined || targetY === undefined) {
      return { x: c.x + f.facing * 14, y: c.y - 4 };
    }
    const dx = targetX - c.x, dy = targetY - c.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: c.x + (dx / d) * 16, y: c.y + (dy / d) * 16 };
  },

  hitbox(f) {
    const a = f.attack;
    const b = CHAMP7.attack.box;
    const c = this.center(f);
    let x = c.x + b.x;
    if (a.sign < 0) x = c.x - b.x - b.w;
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

  spawnWebSplat(f, x, y, radius = 26, life = 0.75) {
    if (f.fx.length > 18) f.fx.shift();
    f.fx.push({ kind: 'splat', x, y, radius, life, max: life, rot: Math.random() * Math.PI });
  },

  cast(f, input, enemy) {
    const C = CHAMP7;
    // E 돌진 중에는 다른 스킬 중복 시전 방지
    const busy = !!f.eSlingshot && f.eSlingshot.phase === 'pull';

    if (!busy && input.attack && f.cd.attack <= 0 && !f.attack) {
      f.cd.attack = C.attack.cd;
      f.attack = { type: 'side', sign: f.facing, time: C.attack.active, hit: false };
      Effects.slash(f);
    }

    // Q: 이어지는 거미줄 2발
    if (!busy && input.skillQ && f.cd.q <= 0) {
      f.cd.q = C.q.cd;
      this.fireQWebs(f, enemy);
    }

    // E: 슬링샷 킥
    if (!f.webBlossom && input.skillE && f.cd.e <= 0 && !f.eSlingshot) {
      f.cd.e = C.e.cd;
      f.vy = C.e.jumpV;
      f.onGround = false;
      f.eSlingshot = { phase: 'jump', timer: C.e.jumpTime, kickDone: false, hitWeb: false };
      Effects.dust(f.x, f.y, 6);
    }

    // S: 웹 블로섬
    if (!busy && input.ultimate && f.cd.ult <= 0 && !f.webBlossom) {
      f.cd.ult = C.ult.cd;
      f.vy = C.ult.jumpV;
      f.onGround = false;
      f.webBlossom = {
        left: C.ult.waves, delay: 0.14, hover: C.ult.waves * C.ult.interval + 0.16,
        spin: 0, timer: C.ult.waves * C.ult.interval + 0.45,
      };
      Effects.ring(f.x, f.y - f.h / 2, '#EAECF0', 84, 0.28, 3);
      Effects.dust(f.x, f.y, 10);
    }
  },

  tick(f, enemy, dt) {
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);

    // 적에게 걸린 거미줄 둔화 감소
    if (enemy.webSlow > 0 && enemy.webSlowOwner === f) {
      enemy.webSlow = Math.max(0, enemy.webSlow - dt);
      if (enemy.webSlow <= 0) enemy.webSlowOwner = null;
    }

    // 스파이더 센스 시각 효과 감지 (상대 공격/투사체가 가까울 때)
    this.updateSpiderSense(f, enemy, dt);

    // 잔상 감소
    if (f.afterimages?.length) {
      f.afterimages = f.afterimages.filter(a => (a.life -= dt) > 0);
    }

    // 궁극기 웹 블로섬
    if (f.webBlossom) {
      const wb = f.webBlossom;
      const u = CHAMP7.ult;
      wb.timer -= dt;
      wb.spin += dt * 18;
      wb.delay -= dt;
      if (wb.delay <= 0 && wb.left > 0) {
        this.fireUltWeb(f, u, wb);
        wb.left--;
        wb.delay = u.interval;
      }
      if ((wb.left <= 0 && wb.delay <= 0) || wb.timer <= 0) f.webBlossom = null;
    }

    // 내가 쏜 Q 거미줄에 걸린 적: 끌어올림 / 내려꽂기 처리
    if (enemy.webSlam && enemy.webSlam.owner === f) this.updateSlam(f, enemy, dt);

    // E 슬링샷 킥 (기절 시 강제 취소)
    if (f.eSlingshot) {
      if (f.stun > 0) {
        this.finishSlingshot(f, false);
      } else {
        this.updateSlingshot(f, enemy, dt);
      }
    }
  },

  updateSpiderSense(f, enemy, dt) {
    const c = this.center(f);
    let danger = false;
    if (enemy.attack) {
      const ec = this.center(enemy);
      if (Math.hypot(ec.x - c.x, ec.y - c.y) < 130) danger = true;
    }
    if (!danger && enemy.shots?.length) {
      for (const s of enemy.shots) {
        const sx = s.cx ?? (s.x + (s.w ?? 0) / 2);
        const sy = s.cy ?? (s.y + (s.h ?? 0) / 2);
        if (Math.hypot(sx - c.x, sy - c.y) < 120) {
          danger = true;
          break;
        }
      }
    }
    if (danger) f.sensePulse = Math.min(1, f.sensePulse + dt * 10);
    else f.sensePulse = Math.max(0, f.sensePulse - dt * 5);
  },

  finishSlingshot(f, resetVel = true) {
    f.eSlingshot = null;
    if (resetVel) {
      f.vx = 0;
      f.kx = 0;
      f.vy = -120; // 킥 이후 자연스럽게 살짝 뜨는 마무리
    }
  },

  updateSlingshot(f, enemy, dt) {
    const es = f.eSlingshot;
    const e = CHAMP7.e;

    if (es.phase === 'jump') {
      es.timer -= dt;
      if (es.timer <= 0) {
        this.fireSlingshotWebs(f, enemy, e);
        es.phase = 'latch';
        es.timer = e.latchTimeout;
      }
      return;
    }

    if (es.phase === 'latch') {
      es.timer -= dt;
      // 거미줄이 적에게 맞으면 pull 단계로 즉시 전환 (stepShot에서 설정)
      const hasWeb = f.shots.some(s => s.kind === 'esling');
      if (es.hitWeb) {
        es.phase = 'pull';
        es.timer = e.pullTimeout;
        Effects.ring(enemy.x, enemy.y - enemy.h / 2, '#EAECF0', 48, 0.2, 2.5);
      } else if (es.timer <= 0 || !hasWeb) {
        // 빗나가면 안전하게 해제
        f.eSlingshot = null;
      }
      return;
    }

    // phase === 'pull': 이어진 거미줄을 타고 적에게 초고속 돌진
    const c = this.center(f), t = this.center(enemy);
    const dx = t.x - c.x, dy = t.y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    f.facing = dx >= 0 ? 1 : -1;
    f.kx = (dx / d) * e.pullSpeed;
    f.vy = (dy / d) * e.pullSpeed;
    es.timer -= dt;

    // 스윙 잔상 기록
    if (!f.afterimages.length || Math.hypot(f.afterimages[f.afterimages.length - 1].x - f.x, f.afterimages[f.afterimages.length - 1].y - f.y) > 18) {
      f.afterimages.push({ x: f.x, y: f.y, h: f.h, life: 0.18, max: 0.18 });
      if (f.afterimages.length > 6) f.afterimages.shift();
    }

    const hitDist = e.kickRange + Math.max(0, (enemy.w - 48) * 0.4);
    const close = d < hitDist;
    if (es.timer <= 0 || close) {
      if (!es.kickDone && close) {
        es.kickDone = true;
        this.damage(enemy, e.kickDamage);
        this.knockback(enemy, e.kickKb, f.facing);
        this.spawnWebSplat(f, t.x, t.y, 34, 0.8);
        Effects.spark(t.x, t.y, '#EAECF0', f.facing);
        Effects.ring(t.x, t.y, f.color, 64, 0.24, 4);
        Effects.shakeReq = Math.max(Effects.shakeReq, 5.5);
        Effects.requestHitstop(0.04);
      }
      this.finishSlingshot(f, true);
    }
  },

  // 거미줄에 맞은 적: 스파이더맨이 높이 도약해 자기 높이까지 끌어올린 뒤, 잠깐 정점에 멈췄다가 바닥에 콱 내동댕이친다
  updateSlam(owner, f, dt) {
    const Q = CHAMP7.q;
    const b = World.map?.bounds;
    const ws = f.webSlam;

    // 낙하 피해/리스폰 직전이면 깔끔하게 해제
    if (b && (f.hp <= 0 || f.y > b.y + b.h + 180)) {
      f.webSlam = null;
      return;
    }

    if (ws.phase === 'lift') {
      ws.timer -= dt;
      this.hold(f);
      f.kx = 0;
      f.onGround = false;

      // 목표 높이: 스파이더맨 본인의 높이 근처 (천장 밖으로 안 나가게 클램프)
      const minY = b ? b.y + f.h + 14 : -9999;
      const targetY = Math.max(minY, owner.y - 12);
      const diffY = targetY - f.y;
      f.vy = diffY * Q.pullRate;
      if (f.y < minY) { f.y = minY; f.vy = 0; }
      if (owner.y - owner.h < (b ? b.y + 8 : -9999)) {
        owner.y = b.y + owner.h + 8;
        owner.vy = 0;
      }

      if (ws.timer <= 0) {
        ws.phase = 'hang';
        ws.timer = Q.hangTime;
        owner.qHang = Q.hangTime + 0.08;
        f.vy = 0;
      }
      return;
    }

    if (ws.phase === 'hang') {
      ws.timer -= dt;
      this.hold(f);
      f.vx = 0; f.kx = 0; f.vy = 0;
      f.onGround = false;
      if (ws.timer <= 0) {
        ws.phase = 'slam';
        f.vy = Q.slamSpeed;
        Effects.ring(f.x, f.y - f.h / 2, '#FFFFFF', 54, 0.2, 3);
      }
      return;
    }

    // 바닥에 꽂히면 추가 충격 + 큰 거미줄 스플래터 + 기절
    if (f.onGround) {
      f.stun = Math.max(f.stun || 0, Q.stun);
      f.vx = 0; f.kx = 0;
      this.damage(f, Q.slamDamage);
      this.spawnWebSplat(owner, f.x, f.y - 2, 54, 1.2);
      Effects.dust(f.x, f.y, 16);
      Effects.ring(f.x, f.y - 6, '#EAECF0', 76, 0.3, 5);
      Effects.shockwave(f.x, f.y - 6, { maxR: 280, life: 0.45, color: '#EAECF0', width: 16 });
      Effects.shakeReq = Math.max(Effects.shakeReq, 18);
      Effects.requestHitstop(0.065);
      f.webSlam = null;
      return;
    }

    this.hold(f);
    f.vy = Q.slamSpeed;
    f.kx = 0;
  },

  // 들려 있는 동안에는 조작할 수 없게 막는다
  hold(f) {
    f.stun = Math.max(f.stun || 0, 0.08);
  },

  fireQWebs(f, enemy) {
    const Q = CHAMP7.q;
    const c = this.center(f);
    const t = this.center(enemy);
    f.facing = t.x >= c.x ? 1 : -1;
    const straight = f.facing > 0 ? 0 : Math.PI;
    let diff = Math.atan2(t.y - c.y, t.x - c.x) - straight;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    const aim = Math.max(-Q.autoAim, Math.min(Q.autoAim, diff));
    const base = straight + aim;
    for (let i = 0; i < Q.count; i++) {
      const ang = base + (i - (Q.count - 1) / 2) * Q.spread;
      const hand = this.handPos(f, c.x + Math.cos(ang) * 100, c.y + Math.sin(ang) * 100);
      f.shots.push({
        kind: 'qweb', owner: f, slam: true, sign: Math.cos(ang) >= 0 ? 1 : -1,
        cx: hand.x, cy: hand.y, w: Q.size, h: Q.size,
        vx: Math.cos(ang) * Q.speed, vy: Math.sin(ang) * Q.speed, speed: Q.speed,
        left: Q.range, damage: Q.damage, kb: { x: 0, y: 0 },
      });
    }
  },

  fireSlingshotWebs(f, enemy, e) {
    const c = this.center(f), t = this.center(enemy);
    const dx = t.x - c.x, dy = t.y - c.y;
    const base = Math.atan2(dy, dx);
    f.facing = dx >= 0 ? 1 : -1;
    for (let i = 0; i < e.webCount; i++) {
      const ang = base + (i - (e.webCount - 1) / 2) * 0.14;
      const hand = this.handPos(f, t.x, t.y);
      f.shots.push({
        kind: 'esling', owner: f, sign: Math.cos(ang) >= 0 ? 1 : -1,
        cx: hand.x, cy: hand.y, w: e.size, h: e.size,
        vx: Math.cos(ang) * e.webSpeed, vy: Math.sin(ang) * e.webSpeed, speed: e.webSpeed,
        left: e.range, damage: e.damage, kb: { x: 0, y: 0 },
      });
    }
  },

  fireUltWeb(f, u, wb) {
    const c = this.center(f);
    const n = u.count;
    const baseSpin = wb.spin || 0;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + baseSpin + (Math.random() - 0.5) * 0.08;
      f.shots.push({
        kind: 'ultweb', owner: f, sign: Math.cos(ang) >= 0 ? 1 : -1,
        ox: c.x, oy: c.y,
        cx: c.x, cy: c.y, w: u.size, h: u.size,
        vx: Math.cos(ang) * u.speed, vy: Math.sin(ang) * u.speed,
        left: u.range, stuck: false, stickTimer: u.stickTime,
        hitDone: false,
        damage: u.damage, kb: u.kb,
      });
    }
    Effects.ring(c.x, c.y, '#FFFFFF', 58, 0.16, 2);
  },

  updateAttack(f, enemy, dt) {
    const a = f.attack;
    if (!a) return;
    if (!a.hit && Coords.overlap(this.hitbox(f), Coords.box(enemy))) {
      a.hit = true;
      this.damage(enemy, CHAMP7.attack.damage);
      this.knockback(enemy, CHAMP7.attack.kb, a.sign);
      Effects.spark(enemy.x, enemy.y - enemy.h / 2, f.color, a.sign);
    }
    a.time -= dt;
    if (a.time <= 1e-6) f.attack = null;
  },

  updateShots(players, dt) {
    const map = World.map;
    for (const f of players) {
      if (f.kit !== this) continue;
      const enemy = players.find(p => p !== f);
      f.shots = f.shots.filter(s => this.stepShot(f, s, enemy, map, dt));
    }
  },

  stepShot(f, s, enemy, map, dt) {
    if (s.kind === 'ultweb') return this.stepUltWeb(s, enemy, map, dt);

    const b = map.bounds;
    const step = Math.min(s.speed * dt, s.left);
    s.left -= step;
    const k = step / s.speed;
    s.cx += s.vx * k;
    s.cy += s.vy * k;

    const box = { x: s.cx - s.w / 2, y: s.cy - s.h / 2, w: s.w, h: s.h };
    if (Coords.overlap(box, Coords.box(enemy))) {
      const t = this.center(enemy);
      if (s.kind === 'qweb') {
        if (!enemy.webSlam) {
          this.damage(enemy, s.damage);
          this.spawnWebSplat(f, t.x, t.y, 30, 0.7);
          Effects.spark(t.x, t.y, '#EAECF0', s.sign);
          // 스파이더맨 본인이 높이 도약하고, 적을 자기 높이까지 끌어올린 뒤 내동댕이친다
          f.vy = CHAMP7.q.selfJumpV;
          f.onGround = false;
          Effects.dust(f.x, f.y, 10);
          enemy.webSlam = { owner: f, phase: 'lift', timer: CHAMP7.q.liftTime };
          this.hold(enemy);
          enemy.kx = 0;
          enemy.onGround = false;
        }
        return false;
      }

      if (s.kind === 'esling') {
        this.damage(enemy, s.damage);
        Effects.spark(t.x, t.y, '#EAECF0', s.sign);
        if (f.eSlingshot && (f.eSlingshot.phase === 'latch' || f.eSlingshot.phase === 'jump')) {
          f.eSlingshot.hitWeb = true;
        }
        return false;
      }
    }

    if (s.left <= 1e-6) return false;
    if (s.cx < b.x - 80 || s.cx > b.x + b.w + 80 ||
        s.cy < b.y - 220 || s.cy > b.y + b.h + 220) return false;
    return true;
  },

  // 궁극기 거미줄: 사방으로 직선으로 쫙 뻗어 나가는 팽팽한 거미줄 줄기. 벽·바닥·발판에 꽂힌 뒤 잠깐 유지되다 사라짐
  stepUltWeb(s, enemy, map, dt) {
    const U = CHAMP7.ult;
    const b = map.bounds;

    if (s.stuck) {
      s.stickTimer -= dt;
      return s.stickTimer > 0;
    }

    const step = Math.min(U.speed * dt, s.left);
    s.left -= step;
    const prevY = s.cy;
    s.cx += Math.cos(Math.atan2(s.vy, s.vx)) * step;
    s.cy += Math.sin(Math.atan2(s.vy, s.vx)) * step;

    // 발판 윗면에 닿으면 꽂힌다
    for (const p of (map.platforms || [])) {
      const inX = s.cx > p.x && s.cx < p.x + p.w;
      if (inX && s.vy > 0 && prevY <= p.y && s.cy >= p.y) {
        s.cy = p.y;
        s.stuck = true;
        this.spawnWebSplat(s.owner, s.cx, s.cy, 20, 0.65);
        break;
      }
    }
    // 좌·우·천장·바닥 벽에 닿으면 꽂힌다
    if (!s.stuck) {
      if (s.cx <= b.x) { s.cx = b.x; s.stuck = true; }
      else if (s.cx >= b.x + b.w) { s.cx = b.x + b.w; s.stuck = true; }
      else if (s.cy <= b.y) { s.cy = b.y; s.stuck = true; }
      else if (s.cy >= b.y + b.h) { s.cy = b.y + b.h; s.stuck = true; }
      if (s.stuck) this.spawnWebSplat(s.owner, s.cx, s.cy, 20, 0.65);
    }

    // 선분 충돌 검사 (줄기 전체가 아니라 빠르게 뻗는 선분과 적 박스)
    if (!s.hitDone) {
      const t = this.center(enemy);
      const dx = s.cx - s.ox, dy = s.cy - s.oy;
      const lenSq = dx * dx + dy * dy || 1;
      const proj = Math.max(0, Math.min(1, ((t.x - s.ox) * dx + (t.y - s.oy) * dy) / lenSq));
      const px = s.ox + dx * proj, py = s.oy + dy * proj;
      const r = Math.max(enemy.w, enemy.h) * 0.42;
      if (Math.hypot(t.x - px, t.y - py) < r) {
        s.hitDone = true;
        const owner = s.owner;
        const sign = s.vx >= 0 ? 1 : -1;
        owner.kit.damage(enemy, s.damage);
        owner.kit.knockback(enemy, s.kb, sign);
        enemy.webSlow = Math.max(enemy.webSlow || 0, U.slowTime);
        enemy.webSlowOwner = owner;
        this.spawnWebSplat(owner, t.x, t.y, 24, 0.75);
        Effects.spark(t.x, t.y, '#FFFFFF', sign);
        // 맞은 적에게 꽂혀서 잠시 팽팽하게 남아있도록 처리
        s.cx = t.x; s.cy = t.y;
        s.stuck = true;
      }
    }

    if (s.left <= 1e-6 && !s.stuck) {
      s.stuck = true;
      s.stickTimer = Math.min(s.stickTimer, 0.16);
    }
    return true;
  },

  updateFx(dt, players) {
    if (!players) return;
    for (const f of players) {
      if (f.kit !== this) continue;
      f.fx = f.fx.filter(p => (p.life -= dt) > 0);
    }
  },

  // --- 그리기 도우미: 꼬인 거미줄 & 거미줄 덩어리/무늬 ---
  drawWebStrand(ctx, x1, y1, x2, y2, color = '#FFFFFF', wave = 3, width = 2.4) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const segs = Math.max(4, Math.min(12, Math.floor(len / 28)));

    // 1. 어두운 외곽선(가독성)
    ctx.strokeStyle = 'rgba(17, 17, 17, 0.45)';
    ctx.lineWidth = width + 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // 2. 팽팽한 메인 줄
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // 3. 꼬여 감기는 보조 거미줄
    ctx.strokeStyle = '#EAECF0';
    ctx.lineWidth = Math.max(1, width * 0.55);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i < segs; i++) {
      const k = i / segs;
      const off = (i % 2 ? wave : -wave);
      ctx.lineTo(x1 + dx * k + nx * off, y1 + dy * k + ny * off);
    }
    ctx.lineTo(x2, y2);
    ctx.stroke();
  },

  drawWebSplat(ctx, x, y, r, alpha = 0.85, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#F8F9FA';
    ctx.lineWidth = 1.6;
    const spokes = 8;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
    for (const ring of [0.42, 0.78]) {
      const rr = r * ring;
      ctx.beginPath();
      for (let i = 0; i <= spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else {
          const prevA = ((i - 1) / spokes) * Math.PI * 2;
          const midA = (prevA + a) / 2;
          ctx.quadraticCurveTo(Math.cos(midA) * rr * 0.72, Math.sin(midA) * rr * 0.72, px, py);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  },

  drawOver(ctx, f) {
    const cx = f.x, cy = f.y - f.h / 2;
    const hasVis = typeof ChampionVisuals !== 'undefined';
    const isAsset = hasVis && ChampionVisuals.mode === 'asset' && ChampionVisuals.hasAsset(this.name);

    ctx.save();
    // 기본 원형 모드(에셋 없음)에서만 간단한 거미줄 문양 표시 — 에셋 PNG 얼굴은 가리지 않는다
    if (!isAsset && (!hasVis || ChampionVisuals.mode === 'none')) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(a) * 18, cy - Math.sin(a) * 18);
        ctx.lineTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // 스파이더 센스(위험 감지 찌릿선)
    if (f.sensePulse > 0.05) {
      const p = f.sensePulse;
      const topY = cy - f.h / 2 - 6;
      ctx.globalAlpha = Math.min(1, p);
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.5;
      for (const side of [-1, 1]) {
        for (const angOff of [-0.4, 0.15]) {
          const a = -Math.PI / 2 + side * (0.7 + angOff);
          const r1 = 10;
          const r2 = 22 + Math.sin(performance.now() * 0.03) * 3;
          const mx = cx + Math.cos(a) * ((r1 + r2) / 2) + side * 3;
          const my = topY + Math.sin(a) * ((r1 + r2) / 2);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r1, topY + Math.sin(a) * r1);
          ctx.lineTo(mx, my);
          ctx.lineTo(cx + Math.cos(a) * r2, topY + Math.sin(a) * r2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  },

  drawShots(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;
      for (const s of f.shots) {
        if (s.kind === 'ultweb') {
          // 웹 블로섬: 스파이더맨에서 사방으로 쫙 뻗어 나가는 얇고 팽팽한 거미줄 줄기
          const fade = s.stuck ? Math.max(0, s.stickTimer / CHAMP7.ult.stickTime) : 1;
          ctx.globalAlpha = fade * 0.92;
          const hand = this.handPos(f, s.cx, s.cy);
          const sx = s.stuck ? s.ox : hand.x;
          const sy = s.stuck ? s.oy : hand.y;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(s.cx, s.cy);
          ctx.stroke();

          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = s.stuck ? 1.4 : 2.1;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(s.cx, s.cy);
          ctx.stroke();
          ctx.globalAlpha = 1;
          continue;
        }

        // Q/E 거미줄: 스파이더맨 손에서 투사체 끝까지 쭉 이어지는 연속 거미줄
        const hand = this.handPos(f, s.cx, s.cy);
        this.drawWebStrand(
          ctx, hand.x, hand.y, s.cx, s.cy,
          '#FFFFFF', s.kind === 'esling' ? 4 : 3, s.kind === 'esling' ? 2.8 : 2.3,
        );
        this.drawWebSplat(ctx, s.cx, s.cy, s.kind === 'esling' ? 9 : 8, 0.95, performance.now() * 0.01);
      }
    }
    ctx.restore();
  },

  // 슬링샷 잔상, 이어진 거미줄(Q/E), 거미줄 스플래터, 묶인 적 표현
  drawFx(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;
      const enemy = players.find(p => p !== f);

      // 1. E 슬링샷 이동 잔상
      if (f.afterimages?.length) {
        for (const a of f.afterimages) {
          const k = a.life / a.max;
          ctx.globalAlpha = k * 0.28;
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.arc(a.x, a.y - a.h / 2, a.h * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // 2. 바닥/벽/타격 거미줄 스플래터
      for (const fx of f.fx) {
        if (fx.kind === 'splat') {
          this.drawWebSplat(ctx, fx.x, fx.y, fx.radius, Math.min(1, fx.life / fx.max) * 0.78, fx.rot);
        }
      }

      // 3. Q(webSlam)에 묶인 적과 스파이더맨을 잇는 줄 + 거미줄 고치
      if (enemy?.webSlam && enemy.webSlam.owner === f) {
        const t = this.center(enemy);
        const hand = this.handPos(f, t.x, t.y);
        if (!f.hidden) {
          this.drawWebStrand(ctx, hand.x, hand.y, t.x, t.y, '#FFFFFF', 4, 2.8);
        }
        this.drawWebSplat(ctx, t.x, t.y, 28, 0.92, performance.now() * 0.002);
      }

      // 4. E(슬링샷 pull) 중 적과 스파이더맨을 잇는 팽팽한 거미줄
      if (f.eSlingshot?.phase === 'pull' && enemy) {
        const t = this.center(enemy);
        const hand = this.handPos(f, t.x, t.y);
        this.drawWebStrand(ctx, hand.x, hand.y, t.x, t.y, '#FFFFFF', 2, 3.2);
        this.drawWebSplat(ctx, t.x, t.y, 22, 0.85, 0);
      }

      // 5. 웹 블로섬 시전 중 스파이더맨 주변의 공중 회전 거미줄 아크
      if (f.webBlossom) {
        const c = this.center(f);
        const spin = f.webBlossom.spin || 0;
        ctx.save();
        ctx.translate(c.x, c.y);
        for (let i = 0; i < 3; i++) {
          const a = spin + i * (Math.PI * 2 / 3);
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 2.5 - i * 0.5;
          ctx.beginPath();
          ctx.arc(0, 0, 38 + i * 10, a, a + 1.5);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 6. 궁극기 거미줄에 둔화된 적에게 표시
      if (enemy?.webSlow > 0 && enemy.webSlowOwner === f) {
        const t = this.center(enemy);
        this.drawWebSplat(ctx, t.x, t.y, 22, 0.5, 0.4);
      }
    }
    ctx.restore();
  },

  onQHit() {},

  status(f) {
    const parts = [];
    if (f.webSlam) {
      parts.push(f.webSlam.phase === 'lift' ? '거미줄 끌어올림' : f.webSlam.phase === 'hang' ? '정점 포박' : '내동댕이');
    }
    if (f.webSlow > 0) parts.push('거미줄 둔화');
    if (f.webBlossom) parts.push('웹 블로섬');
    if (f.eSlingshot) {
      parts.push(f.eSlingshot.phase === 'pull' ? '슬링샷 돌진' : '거미줄 조준');
    }
    return parts.join('  ');
  },
};

ChampionKit.register(Spider);
