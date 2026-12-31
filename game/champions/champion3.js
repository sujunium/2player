// champion3.js — 오리가미 (원거리 포킹형). 수치는 CHAMP3에서 수정
//
// 일반 공격은 1타가 빗나가면 2타 투척으로 이어진다. Q/E는 여러 발, S는 방향 지정 비행기.
//       모든 적중은 strike()로 처리하며, 치명타는 그 안에서 한 번만 판정한다.
//
// 상태는 모두 플레이어 데이터(f)에 둔다. (shots, fx, 공격/발사 큐)
// 1P와 2P가 같은 챔피언을 골라도 상태가 섞이지 않는다.
const CHAMP3 = {
  maxHp: 60, w: 48, h: 64, moveSpeed: 205,

  attack: {
    cd: 0.7, active: 0.14,
    // 1타: 종이 베기. 기존 챔피언 1과 같은 5방향(옆 좌/우, 대각 좌/우, 위)
    slash: {
      damage: 4,
      side: { box: { x: 16, y: -22, w: 56, h: 44 }, kb: { x: 200, y: -150 } },
      up:   { box: { x: -30, y: -84, w: 60, h: 56 }, kb: { x: 0, y: -400 } },
      diag: { box: { x: 8, y: -72, w: 54, h: 54 }, kb: { x: 170, y: -280 } },
    },
    // 2타: 종이 접기. 방향 지정형 투척 (자동 조준 없음)
    throw: { damage: 5, speed: 1020, range: 520, size: 18, kb: { x:0, y: 0 } },
  },

  // Q: 종이 표창을 여러 발 발사. 적 자동 조준 (발사 시점의 상대 위치로 방향 결정)
  q: { cd: 4, count: 6, interval: 0.08, speed: 660, range: 650, size: 18, damage: 3, kb: { x: 110, y: -80 } },

  // E: 후방 도약 + E 전용 표창. 한 번 꺾인 뒤 아주 잠시 적을 추적한다.
  e: {
    cd: 6, jumpV: -600, backV: 900,
    count: 5, interval: 0.07, speed: 720, range: 560, size: 18, damage: 5, kb: { x: 140, y: -100 },
    bendDist: 150, bendMin: 0.35, bendMax: 0.7,  // 꺾임: 150px 이동 후, 좌우 중 무작위로 0.35~0.7rad
    trackTime: 0.2, turn: 7.5,                   // 꺾인 뒤 0.2초 동안 적 추적 (초당 회전 한계 rad)
  },

  // S: 종이비행기. 바라보는 방향으로 발사 (자동 조준 없음)
  ult: { cd: 30, windup: 0.1, speed: 1100, range: 900, w: 46, h: 14, damage: 18, kb: { x: 460, y: -320 } },

  // 패시브: 예리한 종이 — 적중마다 25% 확률로 피해 1.5배 (추가 +50%)
  passive: { critChance: 0.25, critMult: 1.5 },
};

const Origami = {
  name: '오리가미',
  info: '원거리 포킹형 · 체력 60 · 치명타',
  details() {
    const C = CHAMP3;
    return [
      `공격: 베기 후 빗나가면 투척 · 피해 ${C.attack.slash.damage}/${C.attack.throw.damage}`,
      `Q: 자동 조준 표창 ${C.q.count}발 · 피해 ${C.q.damage}/발`,
      `E: 후방 도약 + 잠시 추적하는 꺾이는 표창 ${C.e.count}발 · 피해 ${C.e.damage}/발`,
      `S: 바라보는 방향으로 비행기 · 피해 ${C.ult.damage}`,
      `특성: 적중 시 치명타 ${Math.round(C.passive.critChance * 100)}% · 피해 ×${C.passive.critMult}`,
    ];
  },
  reset() {},  // 챔피언 객체에는 상태를 두지 않는다

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP3, {
      qLeft: 0, qDelay: 0,
      eLeft: 0, eDelay: 0, eSign: 1,
      ultWind: 0, ultSign: 1,
    });
  },

  speed(f, enemy) {
    let mult = 1;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP3.moveSpeed * mult;
  },

  center(f) {
    return { x: f.x, y: f.y - f.h / 2 };
  },

  // 공격 시작 순간의 방향 결정 (기존 챔피언 1과 같은 방식)
  aim(f, input) {
    const h = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const sign = h || f.facing;
    if (input.up) return { type: h ? 'diag' : 'up', sign };
    return { type: 'side', sign };
  },

  // 진행 중인 1타의 판정 상자 (위치는 캐릭터를 따라가고 방향은 고정)
  hitbox(f) {
    const { type, sign } = f.attack;
    const b = CHAMP3.attack.slash[type].box;
    const c = this.center(f);
    let x = c.x + b.x;
    if (type !== 'up' && sign < 0) x = c.x - b.x - b.w;
    return { x, y: c.y + b.y, w: b.w, h: b.h };
  },

  // 피해 처리는 모두 여기서 한다. 치명타 판정도 여기서 한 번만 한다.
  strike(f, target, base, kb, sign) {
    const p = CHAMP3.passive;
    const crit = Math.random() < p.critChance;
    const damage = crit ? base * p.critMult : base;
    target._critNext = crit;  // 치명타면 노란색 피해량 표시
    Champ.damage(target, damage);  // 보호막 흡수 포함. 실제 체력은 이 순간 감소
    if (kb) Champ.knockback(target, kb, sign);
    Effects.spark(target.x, target.y - target.h / 2, f.color, sign);
    if (crit) this.critFx(f, target);
    return { crit, damage };
  },

  // 치명타 연출: 종이 파편 + 충격 링 + 문구 (일반 적중과 구별)
  critFx(f, target) {
    const x = target.x, y = target.y - target.h / 2;
    f.fx.push({ type: 'ring', x, y, r: 54, color: '#ffe066', life: 0.28, max: 0.28 });
    f.fx.push({ type: 'text', x, y: y - 36, vx: 0, vy: -26, g: 0, life: 0.55, max: 0.55 });
    for (let i = 0; i < 10 && f.fx.length < 160; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 140 + Math.random() * 220;
      f.fx.push({
        type: 'shard', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 520,
        rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 16,
        size: 5 + Math.random() * 5, life: 0.5, max: 0.5,
      });
    }
  },

  cast(f, input, enemy) {
    const C = CHAMP3;

    // 일반 공격 1타 시작. 진행 중인 공격이 있으면 새로 시작하지 않는다
    if (input.attack && f.cd.attack <= 0 && !f.attack) {
      f.cd.attack = C.attack.cd;
      f.attack = { ...this.aim(f, input), time: C.attack.active, hit: false };
      Effects.slash(f);
    }

    // Q: 종이 표창 여러 발 (첫 발은 즉시, 나머지는 짧은 간격으로)
    if (input.skillQ && f.cd.q <= 0) {
      f.cd.q = C.q.cd;
      this.fireQ(f, enemy);
      f.qLeft = C.q.count - 1;
      f.qDelay = C.q.interval;
    }

    // E: 후방 도약 + E 전용 표창. 별도 강화 상태는 만들지 않는다
    if (input.skillE && f.cd.e <= 0) {
      f.cd.e = C.e.cd;
      f.kx = -f.facing * C.e.backV;  // 바라보는 방향의 반대로 도약
      f.vy = C.e.jumpV;
      f.onGround = false;
      f.eSign = f.facing;
      this.fireE(f, f.eSign);
      f.eLeft = C.e.count - 1;
      f.eDelay = C.e.interval;
    }

    // S: 종이비행기. 짧은 준비 동작 뒤 바라보는 방향으로 발사
    if (input.ultimate && f.cd.ult <= 0) {
      f.cd.ult = C.ult.cd;
      f.ultSign = f.facing;
      f.ultWind = C.ult.windup;
    }
  },

  fireQ(f, enemy) {
    const C = CHAMP3.q;
    const c = this.center(f);
    const t = this.center(enemy);
    const dx = t.x - c.x, dy = t.y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    f.shots.push({
      kind: 'q', owner: f,
      cx: c.x, cy: c.y, w: C.size, h: C.size,
      vx: dx / d * C.speed, vy: dy / d * C.speed, speed: C.speed,
      left: C.range, damage: C.damage, kb: C.kb, sign: dx >= 0 ? 1 : -1,
      rot: 0, spin: 18, trail: [],
    });
  },

  fireE(f, sign) {
    const C = CHAMP3.e;
    const c = this.center(f);
    const spread = (Math.random() - 0.5) * 0.24;  // 세 표창의 발사 각도를 약간 분산
    const bend = (Math.random() < 0.5 ? -1 : 1) * (C.bendMin + Math.random() * (C.bendMax - C.bendMin));
    f.shots.push({
      kind: 'e', owner: f, sign,
      cx: c.x + sign * 14, cy: c.y, w: C.size, h: C.size,
      vx: sign * Math.cos(spread) * C.speed, vy: Math.sin(spread) * C.speed, speed: C.speed,
      left: C.range, damage: C.damage, kb: C.kb,
      rot: 0, spin: 22, trail: [],
      bent: false, traveled: 0, bendDist: C.bendDist, bendAngle: bend, bendAt: null,
      trackLeft: 0, turn: C.turn,
    });
  },

  // 일반 공격 2타: 1타에 쓴 종이를 접어 던진다 (1타의 방향 그대로, 자동 조준 없음)
  fireThrow(f, aim) {
    const C = CHAMP3.attack.throw;
    const c = this.center(f);
    let dx = 0, dy = 0;
    if (aim.type === 'side') dx = aim.sign;
    else if (aim.type === 'up') dy = -1;
    else { dx = aim.sign * Math.SQRT1_2; dy = -Math.SQRT1_2; }
    f.shots.push({
      kind: 'throw', owner: f, sign: aim.sign,
      cx: c.x, cy: c.y, w: C.size, h: C.size,
      vx: dx * C.speed, vy: dy * C.speed, speed: C.speed,
      left: C.range, damage: C.damage, kb: C.kb,
      rot: 0, spin: aim.sign * 10, trail: [],
    });
    f.fx.push({ type: 'fold', x: c.x + aim.sign * 18, y: c.y, sign: aim.sign, life: 0.22, max: 0.22 });
  },

  fireUlt(f) {
    const C = CHAMP3.ult;
    const c = this.center(f);
    const sign = f.ultSign;
    f.shots.push({
      kind: 'ult', owner: f, sign,
      cx: c.x + sign * 20, cy: c.y, w: C.w, h: C.h,
      vx: sign * C.speed, vy: 0, speed: C.speed,
      left: C.range, damage: C.damage, kb: C.kb,
      rot: 0, spin: 0, trail: [],
    });
    f.fx.push({ type: 'ring', x: c.x + sign * 20, y: c.y, r: 40, color: '#EAECF0', life: 0.2, max: 0.2 });
    Effects.shakeReq = Math.max(Effects.shakeReq, 5);
  },

  tick(f, enemy, dt) {
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);

    // Q 연속 발사
    if (f.qLeft > 0) {
      f.qDelay -= dt;
      while (f.qLeft > 0 && f.qDelay <= 0) {
        this.fireQ(f, enemy);
        f.qLeft--;
        f.qDelay += CHAMP3.q.interval;
      }
      if (f.qLeft <= 0) f.qDelay = 0;
    }

    // E 연속 발사 (E 전용 표창)
    if (f.eLeft > 0) {
      f.eDelay -= dt;
      while (f.eLeft > 0 && f.eDelay <= 0) {
        this.fireE(f, f.eSign);
        f.eLeft--;
        f.eDelay += CHAMP3.e.interval;
      }
      if (f.eLeft <= 0) f.eDelay = 0;
    }

    // S 준비 동작이 끝나면 발사
    if (f.ultWind > 0) {
      f.ultWind -= dt;
      if (f.ultWind <= 0) {
        f.ultWind = 0;
        this.fireUlt(f);
      }
    }
  },

  updateAttack(f, enemy, dt) {
    const a = f.attack;
    if (!a) return;

    if (!a.hit && Coords.overlap(this.hitbox(f), Coords.box(enemy))) {
      a.hit = true;
      const kb = CHAMP3.attack.slash[a.type].kb;
      this.strike(f, enemy, CHAMP3.attack.slash.damage, kb, a.sign);
      f.attack = null;  // 1타 적중: 2타(종이 접기)는 발동하지 않는다
      return;
    }

    a.time -= dt;
    if (a.time <= 1e-6) {
      f.attack = null;
      // 1타 빗나감: 이때만 2타(종이 접기)가 발동한다
      this.fireThrow(f, a);
    }
  },

  updateFx(dt, players) {
    if (!players) return;
    for (const f of players) {
      if (f.kit !== this) continue;  // 이 챔피언의 플레이어만
      f.fx = f.fx.filter(p => {
        if (p.vx !== undefined) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += p.g * dt;
          if (p.spin !== undefined) p.rot += p.spin * dt;
        }
        return (p.life -= dt) > 0;
      });
    }
  },

  // 플레이어마다 자기 투사체만 갱신한다 (1P/2P 독립)
  updateShots(players, dt) {
    const b = World.map.bounds;
    for (const f of players) {
      if (f.kit !== this) continue;  // 이 챔피언의 플레이어만
      const enemy = players.find(p => p !== f);
      f.shots = f.shots.filter(s => this.stepShot(f, s, enemy, b, dt));
    }
  },

  stepShot(f, s, enemy, b, dt) {
    // 잔상 기록
    s.trail.unshift({ x: s.cx, y: s.cy });
    const maxTrail = s.kind === 'ult' ? 9 : s.kind === 'e' ? 10 : s.kind === 'throw' ? 4 : 6;
    if (s.trail.length > maxTrail) s.trail.pop();

    if (s.spin) s.rot += s.spin * dt;

    // E 전용 표창: 이동 중 정확히 한 번 궤적을 꺾은 뒤 아주 잠시 적을 추적한다
    if (s.kind === 'e') {
      if (!s.bent) {
        s.traveled += s.speed * dt;
        if (s.traveled >= s.bendDist) {
          s.bent = true;
          const cos = Math.cos(s.bendAngle), sin = Math.sin(s.bendAngle);
          const vx = s.vx * cos - s.vy * sin;
          const vy = s.vx * sin + s.vy * cos;
          s.vx = vx;
          s.vy = vy;
          s.bendAt = { x: s.cx, y: s.cy };
          s.trackLeft = CHAMP3.e.trackTime;
          f.fx.push({ type: 'bend', x: s.cx, y: s.cy, life: 0.25, max: 0.25 });
        }
      } else if (s.trackLeft > 0 && enemy) {
        s.trackLeft = Math.max(0, s.trackLeft - dt);
        const t = this.center(enemy);
        const want = Math.atan2(t.y - s.cy, t.x - s.cx);
        let ang = Math.atan2(s.vy, s.vx);
        let diff = want - ang;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = s.turn * dt;
        ang += Math.max(-maxTurn, Math.min(maxTurn, diff));
        s.vx = Math.cos(ang) * s.speed;
        s.vy = Math.sin(ang) * s.speed;
        s.sign = s.vx >= 0 ? 1 : -1;
      }
    }

    const step = Math.min(s.speed * dt, s.left);
    s.left -= step;
    const k = step / s.speed;
    s.cx += s.vx * k;
    s.cy += s.vy * k;

    // 명중 판정: 표시 크기와 같은 상자
    const box = { x: s.cx - s.w / 2, y: s.cy - s.h / 2, w: s.w, h: s.h };
    if (Coords.overlap(box, Coords.box(enemy))) {
      this.strike(f, enemy, s.damage, s.kb, s.sign);
      if (s.kind === 'ult') {
        Effects.shakeReq = Math.max(Effects.shakeReq, 6);
        f.fx.push({ type: 'ring', x: s.cx, y: s.cy, r: 46, color: '#EAECF0', life: 0.25, max: 0.25 });
      } else if (s.kind === 'e') {
        f.fx.push({ type: 'ring', x: s.cx, y: s.cy, r: 26, color: '#EAECF0', life: 0.2, max: 0.2 });
      }
      return false;
    }

    // 유효 범위(거리/화면)를 벗어나면 제거
    if (s.left <= 1e-6) return false;
    if (s.cx < b.x - 60 || s.cx > b.x + b.w + 60 ||
        s.cy < b.y - 220 || s.cy > b.y + b.h + 220) return false;
    return true;
  },

  drawUnder() {},

  // S 준비 동작: 손앞에서 종이비행기가 접히는 표시
  drawOver(ctx, f) {
    if (f.ultWind <= 0) return;
    const c = this.center(f);
    const t = 1 - f.ultWind / CHAMP3.ult.windup;
    const hand = { x: c.x + f.ultSign * 20, y: c.y };
    ctx.save();
    ctx.globalAlpha = 0.6 + 0.4 * t;
    ctx.strokeStyle = '#EAECF0';
    ctx.lineWidth = 2;
    const r = 22 * (1 - t) + 6;
    ctx.beginPath();
    ctx.moveTo(hand.x - r, hand.y); ctx.lineTo(hand.x + r, hand.y);
    ctx.moveTo(hand.x, hand.y - r); ctx.lineTo(hand.x, hand.y + r);
    ctx.stroke();
    ctx.fillStyle = '#EAECF0';
    ctx.beginPath();
    ctx.moveTo(hand.x + f.ultSign * 10, hand.y);
    ctx.lineTo(hand.x - f.ultSign * 6, hand.y - 5);
    ctx.lineTo(hand.x - f.ultSign * 3, hand.y);
    ctx.lineTo(hand.x - f.ultSign * 6, hand.y + 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  drawTrail(ctx, s) {
    const n = s.trail.length;
    if (!n) return;
    if (s.kind === 'ult') {
      ctx.strokeStyle = '#EAECF0';
      ctx.lineWidth = 2;
      for (let i = 1; i < n; i++) {
        ctx.globalAlpha = 0.55 * (1 - i / n);
        ctx.beginPath();
        ctx.moveTo(s.trail[i - 1].x, s.trail[i - 1].y);
        ctx.lineTo(s.trail[i].x, s.trail[i].y);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = s.kind === 'e' ? '#FE7F2D' : '#EAECF0';
      const base = s.kind === 'e' ? 0.45 : s.kind === 'throw' ? 0.25 : 0.32;
      for (let i = 0; i < n; i++) {
        ctx.globalAlpha = base * (1 - i / n);
        ctx.beginPath();
        ctx.arc(s.trail[i].x, s.trail[i].y, Math.max(1, s.w / 2 * (1 - i / n) * 0.7), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  },

  // 회전하는 종이 표창 (사각 별 모양)
  drawStar(ctx, s, edge) {
    const r = s.w / 2;
    ctx.save();
    ctx.translate(s.cx, s.cy);
    ctx.rotate(s.rot);
    ctx.fillStyle = '#EAECF0';
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(0, r * 0.34);
      ctx.lineTo(-r, 0);
      ctx.lineTo(0, -r * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.rotate(Math.PI / 2);
    }
    ctx.restore();
  },

  // 접힌 종이 (2타 투척물)
  drawPaper(ctx, s) {
    ctx.save();
    ctx.translate(s.cx, s.cy);
    ctx.rotate(Math.atan2(s.vy, s.vx));
    ctx.fillStyle = '#EAECF0';
    ctx.strokeStyle = '#233D4D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(-8, -7); ctx.lineTo(-4, 0); ctx.lineTo(-8, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FE7F2D';
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(-4, 0);
    ctx.stroke();
    ctx.restore();
  },

  // 종이비행기 (S)
  drawPlane(ctx, s) {
    ctx.save();
    ctx.translate(s.cx, s.cy);
    ctx.rotate(Math.atan2(s.vy, s.vx));
    ctx.fillStyle = '#EAECF0';
    ctx.strokeStyle = '#233D4D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(22, 0); ctx.lineTo(-20, -6); ctx.lineTo(-11, 0); ctx.lineTo(-20, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FE7F2D';
    ctx.beginPath();
    ctx.moveTo(22, 0); ctx.lineTo(-11, 0);
    ctx.stroke();
    ctx.restore();
  },

  drawShots(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;  // 이 챔피언의 플레이어만
      for (const s of f.shots) {
        this.drawTrail(ctx, s);
        if (s.kind === 'throw') this.drawPaper(ctx, s);
        else if (s.kind === 'q') this.drawStar(ctx, s, '#233D4D');
        else if (s.kind === 'e') this.drawStar(ctx, s, '#FE7F2D');
        else if (s.kind === 'ult') this.drawPlane(ctx, s);
        // E 표창의 꺾인 지점 표시
        if (s.kind === 'e' && s.bent && s.bendAt) {
          ctx.save();
          ctx.globalAlpha = 0.8;
          ctx.strokeStyle = '#FE7F2D';
          ctx.lineWidth = 2;
          const b = s.bendAt;
          ctx.beginPath();
          ctx.moveTo(b.x - 5, b.y - 5); ctx.lineTo(b.x + 5, b.y + 5);
          ctx.moveTo(b.x + 5, b.y - 5); ctx.lineTo(b.x - 5, b.y + 5);
          ctx.stroke();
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
      if (f.kit !== this) continue;  // 이 챔피언의 플레이어만
      for (const p of f.fx) {
        const k = p.life / p.max;
        if (p.type === 'shard') {
          ctx.save();
          ctx.globalAlpha = Math.min(1, k * 1.4);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = k > 0.55 ? '#ffe066' : '#EAECF0';
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.8, p.size * 0.6);
          ctx.lineTo(-p.size * 0.6, p.size * 0.4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (p.type === 'ring') {
          ctx.globalAlpha = k;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2 + 5 * k;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1 - k) + 8, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === 'text') {
          ctx.globalAlpha = Math.min(1, k * 1.5);
          ctx.fillStyle = '#ffe066';
          ctx.font = 'bold 16px Pretendard, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('치명타!', p.x, p.y);
        } else if (p.type === 'fold') {
          // 종이가 접히며 투척되는 순간
          const t = 1 - k;
          ctx.globalAlpha = k;
          ctx.strokeStyle = '#EAECF0';
          ctx.lineWidth = 2;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.sign * t * 1.2);
          const r = 16 * (1 - t * 0.5);
          ctx.beginPath();
          ctx.moveTo(p.sign * r, 0);
          ctx.lineTo(-p.sign * r * 0.6, -r * 0.7);
          ctx.lineTo(-p.sign * r * 0.2, 0);
          ctx.lineTo(-p.sign * r * 0.6, r * 0.7);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        } else if (p.type === 'bend') {
          const r = 6 + 14 * (1 - k);
          ctx.globalAlpha = k;
          ctx.strokeStyle = '#FE7F2D';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  status() {
    return `치명타 ${Math.round(CHAMP3.passive.critChance * 100)}% · 추가 피해 +${Math.round((CHAMP3.passive.critMult - 1) * 100)}%`;
  },
};
