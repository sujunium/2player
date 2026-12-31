// champion9.js — 프로즌 (냉기 중첩/고드름 원거리형). 수치는 CHAMP9에서 수정
const CHAMP9 = {
  maxHp: 95, w: 48, h: 64, moveSpeed: 205, jumpV: -760,

  // 냉기: 스택이 쌓이면 느려지고, 40스택에서 3초 빙결(기절) 후 0.3초 냉기 디버프 면역
  chill: { slowAt1: 10, slow1: 0.2, slowAt2: 25, slow2: 0.4, freezeAt: 40, freezeTime: 3, immuneTime: 0.3 },

  // 일반 공격: 작은 고드름 3개를 연달아 발사. 개당 -2~2도 반동
  attack: { damage: 2, chill: 4, cd: 0.65, gap: 0.07, count: 3,
    speed: 720, range: 360, size: 8, spreadDeg: 2 },

  // Q: 고드름 3개를 12도 간격으로 발사
  q: { damage: 4, chill: 3.4, cd: 5, count: 3, spreadDeg: 12,
    speed: 680, range: 400, size: 12 },

  // E: 적 주변 랜덤 위치에서 고드름 폭탄 폭발 -> 6조각이 60도 간격으로 발사 (Q와 같은 메커니즘/피해)
  e: { cd: 8, bombDelay: 0.4, minDist: 60, radius: 120, count: 6,
    damage: 4, chill: 3.4, speed: 720, range: 320, size: 12 },

  // S: 적 X의 천장에 고드름 판 생성. 0.5초 후 6조각이 랜덤 순서로 빠르게 낙하 (Q와 같은 피해)
  ult: { cd: 30, shards: 6, delay: 0.5, dropGap: 0.12, fallSpeed: 1500,
    damage: 4, chill: 3.4, size: 12, slabW: 190 },
};

// 색: #F0EFE0(밝은 얼음), #83D7EA(고드름), #4688BD(테두리), #304B8E(진한 얼음)
const ICE9 = { light: '#F0EFE0', cyan: '#83D7EA', blue: '#4688BD', deep: '#304B8E' };

const Ice = {
  name: '프로즌',
  info: `냉기 중첩형 · 체력 ${CHAMP9.maxHp}`,
  details() {
    const C = CHAMP9;
    return [
      `특성: 적중 시 냉기 +스택 · ${C.chill.slowAt1}스택 이동속도 -${Math.round(C.chill.slow1 * 100)}% · ${C.chill.slowAt2}스택 -${Math.round(C.chill.slow2 * 100)}% · ${C.chill.freezeAt}스택 ${C.chill.freezeTime}초 빙결`,
      `공격: 작은 고드름 ${C.attack.count}연발 · 피해 ${C.attack.damage}/개 · 냉기 +${C.attack.chill}/개 · 반동 ±${C.attack.spreadDeg}도`,
      `Q: 고드름 ${C.q.count}개를 ${C.q.spreadDeg}도 간격으로 발사 · 피해 ${C.q.damage}/개 · 냉기 +${C.q.chill}/개`,
      `E: 적 주변 랜덤 위치에 고드름 폭탄 · 폭발 시 ${C.e.count}조각이 ${360 / C.e.count}도 간격으로 발사 · 피해 ${C.e.damage}/개 · 냉기 +${C.e.chill}/개`,
      `S: 적 머리 위 천장에 고드름 판 ${C.ult.shards}조각 · ${C.ult.delay}초 후 랜덤 순서로 낙하 · 피해 ${C.ult.damage}/개 · 냉기 +${C.ult.chill}/개`,
    ];
  },
  reset() {},

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP9, {
      stun: 0,
      chill: 0, iceFreeze: 0, iceImmune: 0,
      attackQueue: 0, attackTimer: 0,
      bombs: [], ultSlabs: [],
    });
  },

  speed(f, enemy) {
    let mult = 1;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP9.moveSpeed * mult;
  },

  // 냉기 스택에 따른 둔화
  slowOn(self, victim) {
    const c = victim.chill || 0;
    if (victim.iceFreeze > 0) return 0;
    if (c >= CHAMP9.chill.slowAt2) return CHAMP9.chill.slow2;
    if (c >= CHAMP9.chill.slowAt1) return CHAMP9.chill.slow1;
    return 0;
  },

  center(f) { return { x: f.x, y: f.y - f.h / 2 }; },

  damage(target, amount) {
    const absorbed = Math.min(target.shield, amount);
    target.shield -= absorbed;
    target.hp = Math.max(0, target.hp - (amount - absorbed));
  },

  // 냉기 스택 부여. 40스택이 되면 3초 빙결(기절) 후 스택 초기화 (빙결 중/면역 중에는 무시)
  applyChill(target, amount) {
    if (target.iceFreeze > 0 || target.iceImmune > 0) return;
    const C = CHAMP9.chill;
    target.chill = (target.chill || 0) + amount;
    if (target.chill >= C.freezeAt) {
      target.chill = 0;
      target.iceFreeze = Math.max(target.iceFreeze || 0, C.freezeTime);
      target.stun = Math.max(target.stun || 0, C.freezeTime);
    }
  },

  iceHit(owner, target, damage, chill) {
    this.damage(target, damage);
    this.applyChill(target, chill);
    const x = target.x, y = target.y - target.h / 2;
    owner.fx.push({ type: 'ring', x, y, r: 16, life: 0.2, max: 0.2 });
    Effects.spark(x, y, ICE9.cyan, target.x >= owner.x ? 1 : -1);
  },

  muzzle(f) {
    return { x: f.x + f.facing * (f.w / 2 + 10), y: f.y - f.h / 2 };
  },

  pushShot(f, x, y, angle, stats, kind, len) {
    f.shots.push({
      kind, owner: f, x, y, w: stats.size, h: stats.size,
      vx: Math.cos(angle) * stats.speed, vy: Math.sin(angle) * stats.speed,
      speed: stats.speed, left: stats.range,
      damage: stats.damage, chill: stats.chill,
      angle, len: len || 22,
    });
  },

  fireNormalOne(f) {
    const A = CHAMP9.attack;
    const m = this.muzzle(f);
    const deg = (Math.random() * 2 - 1) * A.spreadDeg;
    const ang = (f.facing > 0 ? 0 : Math.PI) + deg * Math.PI / 180;
    this.pushShot(f, m.x, m.y, ang, A, 'small', 15);
  },

  fireQ(f, enemy) {
    const Q = CHAMP9.q;
    const c = this.center(f);
    const ec = this.center(enemy);
    const base = Math.atan2(ec.y - c.y, ec.x - c.x);
    const step = Q.spreadDeg * Math.PI / 180;
    for (let i = 0; i < Q.count; i++) {
      const ang = base + (i - (Q.count - 1) / 2) * step;
      this.pushShot(f, c.x, c.y, ang, Q, 'icicle', 24);
    }
  },

  fireShards(f, x, y, base) {
    const E = CHAMP9.e;
    for (let i = 0; i < E.count; i++) {
      const ang = base + i * (Math.PI * 2 / E.count);
      this.pushShot(f, x, y, ang, E, 'shard', 22);
    }
  },

  cast(f, input, enemy) {
    const C = CHAMP9;
    if (f.stun > 0) return;

    // 일반 공격: 작은 고드름 3연발 (첫 발은 즉시)
    if (input.attack && f.cd.attack <= 0) {
      f.cd.attack = C.attack.cd;
      this.fireNormalOne(f);
      f.attackQueue = C.attack.count - 1;
      f.attackTimer = C.attack.gap;
    }

    // Q: 고드름 3개를 12도 간격으로 발사
    if (input.skillQ && f.cd.q <= 0) {
      f.cd.q = C.q.cd;
      this.fireQ(f, enemy);
    }

    // E: 적 주변 랜덤 위치에 고드름 폭탄
    if (input.skillE && f.cd.e <= 0) {
      f.cd.e = C.e.cd;
      const b = World.map.bounds;
      const ec = this.center(enemy);
      const a = Math.random() * Math.PI * 2;
      const d = C.e.minDist + Math.random() * (C.e.radius - C.e.minDist);
      const x = Math.max(b.x + 20, Math.min(b.x + b.w - 20, ec.x + Math.cos(a) * d));
      const y = Math.max(b.y + 20, Math.min(b.y + b.h - 20, ec.y + Math.sin(a) * d));
      f.bombs.push({ x, y, timer: C.e.bombDelay, max: C.e.bombDelay });
    }

    // S: 적 X의 천장에 고드름 판 생성
    if (input.ultimate && f.cd.ult <= 0) {
      f.cd.ult = C.ult.cd;
      const b = World.map.bounds;
      const w = C.ult.slabW;
      const x = Math.max(b.x + w / 2 + 10, Math.min(b.x + b.w - w / 2 - 10, enemy.x));
      const slots = [];
      for (let i = 0; i < C.ult.shards; i++) {
        slots.push(x - w / 2 + (i + 0.5) * (w / C.ult.shards));
      }
      const order = slots.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      f.ultSlabs.push({ x, y: b.y, w, slots, order, idx: 0, timer: C.ult.delay, gap: 0 });
    }
  },

  tick(f, enemy, dt) {
    const C = CHAMP9;
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);

    // 일반 공격 연발
    if (f.attackQueue > 0) {
      f.attackTimer -= dt;
      if (f.attackTimer <= 0) {
        this.fireNormalOne(f);
        f.attackQueue--;
        f.attackTimer = C.attack.gap;
      }
    }

    // E 폭탄: 시간이 되면 6조각 폭발
    if (f.bombs.length) {
      const alive = [];
      for (const b of f.bombs) {
        b.timer -= dt;
        if (b.timer <= 0) {
          this.fireShards(f, b.x, b.y, 0);
          f.fx.push({ type: 'ring', x: b.x, y: b.y, r: 46, life: 0.3, max: 0.3 });
          Effects.shakeReq = Math.max(Effects.shakeReq, 3);
        } else alive.push(b);
      }
      f.bombs = alive;
    }

    // S 고드름 판: 0.5초 후 랜덤 순서로 한 조각씩 낙하
    if (f.ultSlabs.length) {
      const alive = [];
      for (const s of f.ultSlabs) {
        if (s.timer > 0) {
          s.timer -= dt;
          alive.push(s);
          continue;
        }
        s.gap -= dt;
        if (s.gap <= 0 && s.idx < s.order.length) {
          const sx = s.slots[s.order[s.idx]];
          f.shots.push({
            kind: 'drop', owner: f, x: sx, y: s.y + 28, w: C.ult.size, h: C.ult.size,
            vx: 0, vy: C.ult.fallSpeed, speed: C.ult.fallSpeed, left: World.map.bounds.h + 300,
            damage: C.ult.damage, chill: C.ult.chill, angle: Math.PI / 2, len: 24,
          });
          s.idx++;
          s.gap = C.ult.dropGap;
        }
        if (s.idx < s.order.length) alive.push(s);
      }
      f.ultSlabs = alive;
    }
  },

  updateAttack() {},

  updateShots(players, dt) {
    const b = World.map.bounds;
    for (const owner of players) {
      if (owner.kit !== this) continue;
      const enemy = players.find(p => p !== owner);
      owner.shots = owner.shots.filter(s => {
        const step = Math.min(s.speed * dt, s.left);
        s.x += (s.vx / s.speed) * step;
        s.y += (s.vy / s.speed) * step;
        s.left -= step;

        if (Coords.overlap(
          { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h },
          Coords.box(enemy)
        )) {
          this.iceHit(owner, enemy, s.damage, s.chill);
          return false;
        }
        if (s.left <= 1e-6) return false;
        const m = 80;
        return s.x > b.x - m && s.x < b.x + b.w + m && s.y > b.y - 220 && s.y < b.y + b.h + m;
      });
    }
  },

  updateFx(dt, players) {
    // 빙결 지속 시간 및 빙결 해제 후 면역 시간: 모든 플레이어에 대해 1프레임에 한 번만 줄인다
    for (const p of players || []) {
      if (p.iceImmune > 0) p.iceImmune = Math.max(0, p.iceImmune - dt);
      if (p.iceFreeze > 0) {
        p.iceFreeze = Math.max(0, p.iceFreeze - dt);
        if (p.iceFreeze <= 0) {
          p.chill = 0;
          p.iceImmune = CHAMP9.chill.immuneTime;
        }
      }
    }
    for (const f of players || []) {
      if (f.kit !== this) continue;
      f.fx = f.fx.filter(p => (p.life -= dt) > 0);
    }
  },

  drawIcicle(ctx, x, y, angle, len, thick, bright) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(len, 0);
    ctx.lineTo(-len * 0.25, thick);
    ctx.lineTo(-len * 0.6, 0);
    ctx.lineTo(-len * 0.25, -thick);
    ctx.closePath();
    ctx.fillStyle = bright ? ICE9.light : ICE9.cyan;
    ctx.fill();
    ctx.strokeStyle = ICE9.blue;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(len * 0.7, 0);
    ctx.lineTo(-len * 0.3, 0);
    ctx.strokeStyle = ICE9.light;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  },

  drawUnder() {},

  drawOver(ctx, f) {
    // 손 위에 작은 냉기 오라
    const cx = f.x, cy = f.y - f.h / 2;
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = ICE9.cyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + f.facing * 20, cy + 2, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  drawShots(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;

      // E 고드름 폭탄 (터지기 전 경고)
      for (const b of f.bombs) {
        const k = 1 - b.timer / b.max;
        const r = 10 + 18 * k;
        ctx.globalAlpha = 0.35 + 0.4 * k;
        ctx.fillStyle = ICE9.cyan;
        ctx.beginPath();
        ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = ICE9.light;
        ctx.lineWidth = 2;
        ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + k * 3;
          ctx.beginPath();
          ctx.moveTo(b.x + Math.cos(a) * (r + 2), b.y + Math.sin(a) * (r + 2));
          ctx.lineTo(b.x + Math.cos(a) * (r + 10), b.y + Math.sin(a) * (r + 10));
          ctx.stroke();
        }
      }

      // S 고드름 판
      for (const s of f.ultSlabs) {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = ICE9.deep;
        ctx.fillRect(s.x - s.w / 2, s.y, s.w, 16);
        ctx.fillStyle = ICE9.cyan;
        ctx.fillRect(s.x - s.w / 2, s.y, s.w, 10);
        ctx.strokeStyle = ICE9.blue;
        ctx.lineWidth = 2;
        ctx.strokeRect(s.x - s.w / 2, s.y, s.w, 16);
        // 아직 떨어지지 않은 조각
        for (let j = s.idx; j < s.order.length; j++) {
          const sx = s.slots[s.order[j]];
          this.drawIcicle(ctx, sx, s.y + 30, Math.PI / 2, 14, 5, false);
        }
      }

      // 날아가는 고드름/조각
      for (const s of f.shots) {
        const ang = Math.atan2(s.vy, s.vx);
        ctx.globalAlpha = 1;
        if (s.kind === 'small') {
          this.drawIcicle(ctx, s.x, s.y, ang, s.len, 4, true);
        } else if (s.kind === 'drop') {
          this.drawIcicle(ctx, s.x, s.y, ang, s.len, 6, true);
        } else {
          this.drawIcicle(ctx, s.x, s.y, ang, s.len, 6, false);
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  // 빙결된 캐릭터를 얼음 덩어리로 덮는다
  drawFreeze(ctx, p) {
    const cx = p.x, cy = p.y - p.h / 2;
    const r = p.h / 2;
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = ICE9.cyan;
    ctx.beginPath();
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 ? r + 12 : r + 4;
      const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = ICE9.light;
    ctx.lineWidth = 2;
    ctx.stroke();
    // 얼음 갈라진 선
    ctx.strokeStyle = ICE9.deep;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.3, cy + Math.sin(a) * r * 0.3);
      ctx.lineTo(cx + Math.cos(a + 0.3) * (r + 8), cy + Math.sin(a + 0.3) * (r + 8));
      ctx.stroke();
    }
    ctx.restore();
  },

  drawFx(ctx, players) {
    if (!players) return;
    ctx.save();
    // 냉기 스택 / 빙결 표시 (대상은 상대방일 수 있으므로 모든 플레이어를 그린다)
    for (const p of players) {
      if (p.iceFreeze > 0) {
        this.drawFreeze(ctx, p);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = ICE9.light;
        ctx.font = 'bold 12px Pretendard, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('빙결', p.x, p.y - p.h - 22);
      } else if ((p.chill || 0) > 0) {
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = ICE9.cyan;
        ctx.font = 'bold 12px Pretendard, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`냉기 ${Math.floor(p.chill)}`, p.x, p.y - p.h - 22);
      }
    }
    // 이펙트 링
    for (const f of players) {
      if (f.kit !== this) continue;
      for (const p of f.fx) {
        if (p.type !== 'ring') continue;
        const k = p.life / p.max;
        ctx.globalAlpha = k * 0.9;
        ctx.strokeStyle = ICE9.light;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1.2 - k * 0.6), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  onQHit() {},

  status(f) {
    const parts = [];
    if (f.iceFreeze > 0) parts.push(`빙결 ${f.iceFreeze.toFixed(1)}s`);
    else if (f.chill > 0) parts.push(`냉기 ${Math.floor(f.chill)}`);
    if (f.bombs.length) parts.push('고드름 폭탄');
    if (f.ultSlabs.length) parts.push('고드름 낙하');
    return parts.join('  ');
  },
};

ChampionKit.register(Ice);
