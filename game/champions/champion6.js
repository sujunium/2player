// champion6.js — 드론 조종사. 드론이 따라다니며 공격한다.
const CHAMP6 = {
  maxHp: 75, w: 48, h: 64, moveSpeed: 180, jumpV: -760,
  batteryMax: 100,
  droneOffsetX: 24, droneOffsetY: 18,

  attack: { cd: 1.5, damage: 5, speed: 850, size: 12, batteryGain: 7, gap: 0.12 },
  q: { cd: 4, batteryCost: 10, bullets: 10, damage: 2, speed: 950, cone: (14 * Math.PI) / 180, size: 8 },
  e: { cd: 6, damage: 5, stun: 2, droneStun: 3, speed: 900, time: 2.6667 },
  ult: { cd: 30, damagePerSec: 5, length: 480, thickness: 520, slow: 0.15, drainPerSec: 10 },
};

const Drone = {
  name: '드론 조종사',
  info: `드론 운용형 · 체력 ${CHAMP6.maxHp} · 배터리 100`,
  details() {
    const C = CHAMP6;
    return [
      `공격: 드론 발사체 2연발 · 피해 ${C.attack.damage}/발 · 배터리 +${C.attack.batteryGain}/발`,
      `Q: 배터리 ${C.q.batteryCost} 소모 · 총알 ${C.q.bullets}발 · 피해 ${C.q.damage}/발 · 원뿔 ${Math.round(C.q.cone * 180 / Math.PI)}도`,
      `E: 드론 돌진 · 피해 ${C.e.damage} · 기절 ${C.e.stun}초 · 드론 기절 ${C.e.droneStun}초`,
      `S: 레이저 · 피해 ${C.ult.damagePerSec}/초 · 사거리 ${C.ult.range} · 이동속도 -${Math.round(C.ult.slow * 100)}%`,
      `특성: 드론이 플레이어 뒤/위를 따라다님 · 배터리 최대 100`,
    ];
  },

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP6, {
      jumpV: CHAMP6.jumpV,
      battery: 0,
      drone: { x: spawn.x, y: spawn.y - 64 },
      droneStun: 0,
      droneDash: null,
      laser: null,
      attackQueue: 0,
      attackTimer: 0,
      qQueue: 0,
      qTimer: 0,
      qShotIndex: 0,
      qBaseAngle: 0,
    });
  },

  speed(f, enemy) {
    let mult = 1;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP6.moveSpeed * mult;
  },

  slowOn(self, victim) {
    if (self.laser && self.laser.active) {
      const d = self.drone;
      const dx = victim.x - d.x;
      const dy = (victim.y - victim.h / 2) - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dirX = dx / dist, dirY = dy / dist;
      const along = dist;
      const across = Math.abs(dx * dirY - dy * dirX);
      if (along >= 0 && along <= CHAMP6.ult.length && across <= CHAMP6.ult.thickness / 2) return CHAMP6.ult.slow;
    }
    return 0;
  },

  center(f) {
    return { x: f.x, y: f.y - f.h / 2 };
  },

  muzzle(f) {
    return { x: f.x + f.facing * (f.w / 2 + 12), y: f.y - f.h / 2 };
  },

  droneMuzzle(f) {
    return { x: f.drone.x, y: f.drone.y };
  },

  fireNormal(f) {
    const C = CHAMP6.attack;
    const m = this.muzzle(f);
    f.shots.push({
      owner: f, sign: f.facing, x: m.x, y: m.y, w: C.size, h: C.size,
      speed: C.speed, damage: C.damage, batteryGain: C.batteryGain,
      vx: f.facing * C.speed, vy: 0, life: 1.6,
    });
    f.fx.push({ type: 'flash', x: m.x, y: m.y, r: C.size * 1.6, color: '#74c0fc', life: 0.12, max: 0.12 });
  },

  cast(f, input, enemy) {
    const C = CHAMP6;
    if (f.droneStun > 0) return;

    // 일반 공격: 드론 발사체 2연발
    if (input.attack && f.cd.attack <= 0) {
      f.cd.attack = C.attack.cd;
      this.fireNormal(f);
      f.attackQueue = 1;
      f.attackTimer = C.attack.gap;
    }

    // Q: 배터리 소모 기관총
    if (input.skillQ && f.cd.q <= 0 && f.battery >= C.q.batteryCost) {
      f.cd.q = C.q.cd;
      f.battery = Math.max(0, f.battery - C.q.batteryCost);
      const d = f.drone;
      f.qQueue = C.q.bullets;
      f.qTimer = 0;
      f.qShotIndex = 0;
      f.qBaseAngle = Math.atan2((enemy.y - enemy.h / 2) - d.y, enemy.x - d.x);
      f.fx.push({ type: 'flash', x: d.x, y: d.y, r: 18, color: '#ffd43b', life: 0.15, max: 0.15 });
    }

    // E: 드론 돌진
    if (input.skillE && f.cd.e <= 0) {
      f.cd.e = C.e.cd;
      f.droneDash = { t: 0, hit: false, target: enemy, timeout: C.e.time };
    }

    // S: 레이저 시작
    if (input.ultimate && f.cd.ult <= 0 && f.battery > 0) {
      f.cd.ult = C.ult.cd;
      f.laser = { active: true, time: 0 };
    }
  },

  tick(f, enemy, dt) {
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);

    f.droneStun = Math.max(0, f.droneStun - dt);

    // 드론 위치 따라가기 (E스킬 중에는 플레이어 움직임에 영향받지 않음)
    if (!f.droneDash) {
      const targetX = f.x - f.facing * CHAMP6.droneOffsetX;
      const targetY = f.y - f.h - CHAMP6.droneOffsetY;
      const dx = targetX - f.drone.x;
      const dy = targetY - f.drone.y;
      // 포털 등으로 멀리 떨어진 경우 즉시 복귀
      if (Math.hypot(dx, dy) > 200) {
        f.drone.x = targetX;
        f.drone.y = targetY;
      } else {
        f.drone.x += dx / 10;
        f.drone.y += dy / 10;
      }
    }

    // 2연발 두 번째 발사
    if (f.attackQueue > 0) {
      f.attackTimer -= dt;
      if (f.attackTimer <= 0) {
        this.fireNormal(f);
        f.attackQueue--;
        f.attackTimer = CHAMP6.attack.gap;
      }
    }

    // Q 기관총: 0.05초마다 한 발씩
    if (f.qQueue > 0) {
      f.qTimer -= dt;
      if (f.qTimer <= 0) {
        const d = f.drone;
        const t = f.qShotIndex / (CHAMP6.q.bullets - 1 || 1);
        const ang = f.qBaseAngle - CHAMP6.q.cone / 2 + t * CHAMP6.q.cone;
        f.shots.push({
          owner: f, sign: f.facing, x: d.x, y: d.y, w: CHAMP6.q.size, h: CHAMP6.q.size,
          speed: CHAMP6.q.speed, damage: CHAMP6.q.damage, batteryGain: 0, q: true,
          vx: Math.cos(ang) * CHAMP6.q.speed, vy: Math.sin(ang) * CHAMP6.q.speed, life: 1.4,
        });
        f.qShotIndex++;
        f.qQueue--;
        f.qTimer = 0.05;
      }
    }

    // E 드론 돌진
    if (f.droneDash) {
      const d = f.droneDash;
      d.t += dt;
      const t = d.target;
      const tx = t.x;
      const ty = t.y - t.h / 2;
      const dx = tx - f.drone.x;
      const dy = ty - f.drone.y;
      const dist = Math.hypot(dx, dy);
      const step = CHAMP6.e.speed * dt;
      // E스킬 중에만 나오는 비행 이펙트 (링/글로우 제외)
      for (let i = 0; i < 3; i++) {
        f.fx.push({ type: 'bit', x: f.drone.x + (Math.random() - 0.5) * 8, y: f.drone.y + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120,
          r: 2 + Math.random() * 4, color: i % 2 ? '#74c0fc' : '#ffd43b', life: 0.35, max: 0.35 });
      }
      if (dist <= step || dist < 16 || d.t > CHAMP6.e.time) {
        if (!d.hit && dist < 60) {
          d.hit = true;
          Champ.damage(t, CHAMP6.e.damage);
          t.stun = CHAMP6.e.stun;
          f.droneStun = CHAMP6.e.droneStun;
          // 드론 즉시 복귀 후 기절
          f.drone.x = f.x - f.facing * CHAMP6.droneOffsetX;
          f.drone.y = f.y - f.h - CHAMP6.droneOffsetY;
          f.fx.push({ type: 'impact', x: t.x, y: t.y - t.h / 2, life: 0.25, max: 0.25 });
          Effects.shakeReq = Math.max(Effects.shakeReq, 4);
        }
        // 드론 복귀
        f.drone.x = f.x - f.facing * CHAMP6.droneOffsetX;
        f.drone.y = f.y - f.h - CHAMP6.droneOffsetY;
        f.droneDash = null;
      } else {
        f.drone.x += (dx / dist) * step;
        f.drone.y += (dy / dist) * step;
      }
    }

    // 레이저 (적 추적)
    if (f.laser && f.laser.active) {
      f.laser.time += dt;
      const drain = CHAMP6.ult.drainPerSec * dt;
      f.battery = Math.max(0, f.battery - drain);
      const d = f.drone;
      const ex = enemy.x;
      const ey = enemy.y - enemy.h / 2;
      const dx = ex - d.x;
      const dy = ey - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dirX = dx / dist;
      const dirY = dy / dist;
      f.laser.dir = { x: dirX, y: dirY };
      // 적이 레이저 사거리 안에 있는지 (두께 고려)
      const along = dist;
      const across = Math.abs(dx * dirY - dy * dirX);
      if (along >= 0 && along <= CHAMP6.ult.length && across <= CHAMP6.ult.thickness / 2) {
        Champ.damage(enemy, CHAMP6.ult.damagePerSec * dt);
      }
      if (f.battery <= 0) f.laser.active = false;
    }
  },

  updateAttack() {},

  updateShots(players, dt) {
    const b = World.map.bounds;
    for (const owner of players) {
      if (owner.kit !== this) continue;
      owner.shots = owner.shots.filter(s => {
        if (s.vx !== undefined) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
        } else {
          s.x += s.sign * s.speed * dt;
        }
        s.life -= dt;
        const target = players.find(p => p !== s.owner);
        const box = { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h };
        if (Coords.overlap(box, Coords.box(target))) {
          Champ.damage(target, s.damage);
          Champ.knockback(target, { x: 80, y: -60 }, s.sign || 1);
          if (s.batteryGain) s.owner.battery = Math.min(CHAMP6.batteryMax, s.owner.battery + s.batteryGain);
          const x = target.x, y = target.y - target.h / 2;
          owner.fx.push({ type: 'ring', x, y, r: s.w * 1.6 + 12, color: '#74c0fc', life: 0.2, max: 0.2 });
          return false;
        }
        if (s.life <= 0) return false;
        return s.x > b.x - 50 && s.x < b.x + b.w + 50 && s.y > b.y - 50 && s.y < b.y + b.h + 50;
      });
    }
  },

  burst(f, x, y, color, count) {
    for (let i = 0; i < count && f.fx.length < 150; i++) {
      f.fx.push({ type: 'bit', x, y, vx: (Math.random() - 0.5) * 200, vy: (Math.random() - 0.5) * 200, r: 2 + Math.random() * 3, color, life: 0.4, max: 0.4 });
    }
  },

  updateFx(dt, players) {
    for (const f of players || []) {
      if (f.kit !== this) continue;
      for (const p of f.fx) p.life -= dt;
      f.fx = f.fx.filter(p => p.life > 0);
      for (const p of f.fx) {
        if (p.type === 'bit') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 400 * dt; }
      }
    }
  },

  drawUnder(ctx, f) {
    // 드론 그림자/ aura
  },

  drawOver(ctx, f) {
    ctx.save();
    // 드론 본체
    ctx.fillStyle = f.droneStun > 0 ? '#888' : '#74c0fc';
    ctx.beginPath();
    ctx.arc(f.drone.x, f.drone.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    ctx.stroke();
    // 프로펠러
    const spin = (performance.now() / 60) % (Math.PI * 2);
    ctx.strokeStyle = '#EAECF0';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const a = spin + i * Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(f.drone.x + Math.cos(a) * 12, f.drone.y + Math.sin(a) * 12);
      ctx.lineTo(f.drone.x - Math.cos(a) * 12, f.drone.y - Math.sin(a) * 12);
      ctx.stroke();
    }
    // 배터리 바
    const bw = 40, bh = 5;
    const bx = f.drone.x - bw / 2, by = f.drone.y - 20;
    ctx.fillStyle = '#111';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(bx, by, bw * (f.battery / 100), bh);
  
    // 레이저 (적 추적, 두께 10배)
    if (f.laser && f.laser.active) {
      const dir = f.laser.dir || { x: f.facing, y: 0 };
      const endX = f.drone.x + dir.x * CHAMP6.ult.length;
      const endY = f.drone.y + dir.y * CHAMP6.ult.length;
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#ff4d4d';
      ctx.lineWidth = CHAMP6.ult.thickness / 8;
      ctx.beginPath();
      ctx.moveTo(f.drone.x, f.drone.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = '#ff8787';
      ctx.lineWidth = CHAMP6.ult.thickness / 16;
      ctx.beginPath();
      ctx.moveTo(f.drone.x, f.drone.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  },

  drawShots(ctx, players) {
    for (const f of players) if (f.kit === this) for (const s of f.shots) {
      ctx.save();
      ctx.fillStyle = s.q ? '#ffd43b' : '#74c0fc';
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  },

  drawFx(ctx, players) {
    for (const f of players) if (f.kit === this) for (const p of f.fx) {
      const k = p.life / p.max;
      ctx.globalAlpha = k;
      if (p.type === 'bit') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.r * k), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'flash') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1.2 - k * 0.4), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 - k) + 4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.type === 'impact') {
        ctx.fillStyle = '#ff4d4d';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 12 * (1 - k) + 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  },

  status(f) {
    const parts = [`배터리 ${Math.round(f.battery)}`];
    if (f.droneStun > 0) parts.push(`드론 기절 ${f.droneStun.toFixed(1)}`);
    if (f.laser && f.laser.active) parts.push('레이저');
    return parts.join('  ');
  },
};
