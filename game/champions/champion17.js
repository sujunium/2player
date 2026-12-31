// champion17.js — 독왕 (포션/독구름/맹독구슬/독안개). 수치는 CHAMP17에서 수정
const CHAMP17 = {
  maxHp: 100, w: 48, h: 64, moveSpeed: 225, jumpV: -760,
  passive: {
    dmgTakenAdd: 3,       // 모든 피해를 3만큼 더 받음
    speedPerDmg: 0.05,    // 독구름 대미지 * 5% 만큼 이동속도 증가
  },
  poison: {
    damage: 1,
    interval: 1.0,
    ticks: 2,             // 독: 1/초 대미지 2번 (중첩 X)
  },
  venom: {
    damage: 1,
    interval: 1.0,
    ticks: 2,             // 맹독: 1/초 대미지 2번 (중첩 O)
  },
  attack: {
    cd: 0.75,
    speedX: 430,
    speedY: -390,
    gravity: 1200,
    size: 14,
    cloudRadius: 86,
    cloudDuration: 4,
    cloudDamage: 1,
    cloudInterval: 0.5,   // 독구름: 1/0.5초 대미지
  },
  q: {
    cd: 7,
    count: 3,
    spreadDeg: 11,
    speed: 600,
    size: 14,
    maxLife: 6,
    shardCount: 3,
    shardDuration: 7,
    shardSize: 12,
    shardSpread: 18,
  },
  e: {
    cd: 10,
    count: 5,
    interval: 0.12,       // 연달아 던지는 간격(초)
    gravity: 1250,
    size: 14,
    // 사방으로 퍼지는 5개 포션 초기 속도
    vels: [
      { vx: -430, vy: -330 },
      { vx: -220, vy: -520 },
      { vx: 0,    vy: -580 },
      { vx: 220,  vy: -520 },
      { vx: 430,  vy: -330 },
    ],
  },
  ult: {
    cd: 26,
    radius: 260,
    duration: 6,
    slow: 0.3,            // 30% 둔화
    damage: 1,
    interval: 1.0,        // 독안개 안 1/초 대미지
  },
};

const PoisonKing = {
  name: '독왕',
  info: `독/구역 장악형 · 체력 ${CHAMP17.maxHp}`,
  details() {
    const C = CHAMP17;
    return [
      `특성: 독구름 위에서 이속 +(독구름 피해×5)% 증가 · 받는 모든 피해 +${C.passive.dmgTakenAdd}`,
      `공격: 포션 투척 · 땅에 깨지면 ${C.attack.cloudDuration}초간 독구름(${C.attack.cloudDamage}/${C.attack.cloudInterval}초) · 직격 시 독(${C.poison.damage}/초 ×${C.poison.ticks}, 중첩X)`,
      `Q: 맹독구슬 ${C.q.count}개 투척 · 구조물에 1회 튕기고 다음 충돌 시 파편(${C.q.shardDuration}초) 생성 · 밟으면 맹독(중첩O)`,
      `E: 사방에 포션 ${C.e.count}개 연속 투척 · 직격 시 맹독(중첩O), 땅에 깨지면 독구름`,
      `S: 주변을 독안개(${C.ult.duration}초)로 뒤덮음 · 적 ${Math.round(C.ult.slow * 100)}% 둔화 + 독 부여 + ${C.ult.damage}/초 피해`,
    ];
  },

  reset() {},

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP17, {
      dmgTakenAdd: CHAMP17.passive.dmgTakenAdd,
      clouds: [],      // { x, y, r, left, max, damage, interval, tickTimer, seed }
      shards: [],      // { x, y, left, max, size, phase }
      ultFog: null,    // { x, y, r, left, max, damage, interval, tickTimer, seed }
      eBurst: null,    // { left, timer, idx }
      shots: [],       // potion | orb
      fx: [],
    });
  },

  center(f) { return { x: f.x, y: f.y - f.h / 2 }; },

  circleOverlapBox(cx, cy, r, box) {
    const nx = Math.max(box.x, Math.min(cx, box.x + box.w));
    const ny = Math.max(box.y, Math.min(cy, box.y + box.h));
    const dx = cx - nx;
    const dy = cy - ny;
    return dx * dx + dy * dy <= r * r;
  },

  damage(target, amount) {
    if (amount <= 0) return;
    const absorbed = Math.min(target.shield, amount);
    target.shield -= absorbed;
    target.hp = Math.max(0, target.hp - (amount - absorbed));
  },

  // 독 효과 (중첩 X: 타이머/횟수 초기화)
  applyPoison(target) {
    target.poisonEffect = {
      timer: CHAMP17.poison.interval,
      ticks: CHAMP17.poison.ticks,
    };
  },

  // 맹독 효과 (중첩 O: 스택 추가)
  applyVenom(target) {
    if (!Array.isArray(target.venomStacks)) target.venomStacks = [];
    target.venomStacks.push({
      timer: CHAMP17.venom.interval,
      ticks: CHAMP17.venom.ticks,
    });
  },

  spawnCloud(f, x, y) {
    const C = CHAMP17.attack;
    f.clouds.push({
      x, y,
      r: C.cloudRadius,
      left: C.cloudDuration,
      max: C.cloudDuration,
      damage: C.cloudDamage,
      interval: C.cloudInterval,
      tickTimer: 0.05,
      seed: Math.random() * 100,
    });
    f.fx.push({ type: 'splash', x, y, color: '#69DB7C', r: 36, life: 0.3, max: 0.3 });
  },

  spawnPotion(f, vx, vy, isVenom = false) {
    const c = this.center(f);
    f.shots.push({
      kind: 'potion',
      owner: f,
      x: c.x + (vx >= 0 ? 10 : -10),
      y: c.y - 6,
      vx, vy,
      gravity: isVenom ? CHAMP17.e.gravity : CHAMP17.attack.gravity,
      size: isVenom ? CHAMP17.e.size : CHAMP17.attack.size,
      isVenom,
      rot: 0,
      spin: (vx >= 0 ? 1 : -1) * 9,
      life: 5,
    });
  },

  spawnShards(f, x, y, map) {
    const C = CHAMP17.q;
    const b = map?.bounds;
    for (let i = 0; i < C.shardCount; i++) {
      const ang = (Math.PI * 2 * i) / C.shardCount + Math.random() * 0.5;
      const dist = C.shardSpread * (0.6 + Math.random() * 0.7);
      let sx = x + Math.cos(ang) * dist;
      let sy = y + Math.sin(ang) * dist;
      if (b) {
        sx = Math.max(b.x + 12, Math.min(b.x + b.w - 12, sx));
        sy = Math.max(b.y + 12, Math.min(b.y + b.h - 12, sy));
      }
      f.shards.push({
        x: sx, y: sy,
        left: C.shardDuration,
        max: C.shardDuration,
        size: C.shardSize,
        phase: Math.random() * Math.PI * 2,
      });
    }
    f.fx.push({ type: 'splash', x, y, color: '#B197FC', r: 30, life: 0.28, max: 0.28 });
  },

  // 독왕 특성: 독구름 위에서 (독구름 대미지 * 5)% 이속 증가
  speed(f, enemy) {
    let bonus = 0;
    const box = Coords.box(f);
    for (const cl of f.clouds) {
      if (this.circleOverlapBox(cl.x, cl.y, cl.r, box)) {
        bonus = Math.max(bonus, cl.damage * CHAMP17.passive.speedPerDmg);
      }
    }
    if (f.ultFog && this.circleOverlapBox(f.ultFog.x, f.ultFog.y, f.ultFog.r, box)) {
      bonus = Math.max(bonus, f.ultFog.damage * CHAMP17.passive.speedPerDmg);
    }
    let mult = 1 + bonus;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP17.moveSpeed * Math.max(0.2, mult);
  },

  // 궁극기 독안개: 적 30% 둔화
  slowOn(f, enemy) {
    if (!f.ultFog) return 0;
    if (this.circleOverlapBox(f.ultFog.x, f.ultFog.y, f.ultFog.r, Coords.box(enemy))) {
      return CHAMP17.ult.slow;
    }
    return 0;
  },

  cast(f, input, enemy) {
    const C = CHAMP17;

    // 일반공격: 포션 투척
    if (input.attack && f.cd.attack <= 0) {
      f.cd.attack = C.attack.cd;
      this.spawnPotion(f, f.facing * C.attack.speedX, C.attack.speedY, false);
    }

    // Q스킬: 맹독구슬 3개를 적 방향으로 던짐
    if (input.skillQ && f.cd.q <= 0) {
      f.cd.q = C.q.cd;
      const c = this.center(f);
      const ec = this.center(enemy);
      const baseAng = Math.atan2(ec.y - c.y, ec.x - c.x);
      for (let i = 0; i < C.q.count; i++) {
        const offset = (i - (C.q.count - 1) / 2) * (C.q.spreadDeg * Math.PI / 180);
        const ang = baseAng + offset;
        f.shots.push({
          kind: 'orb',
          owner: f,
          x: c.x + Math.cos(ang) * 18,
          y: c.y + Math.sin(ang) * 18,
          vx: Math.cos(ang) * C.q.speed,
          vy: Math.sin(ang) * C.q.speed,
          size: C.q.size,
          bounces: 0,
          life: C.q.maxLife,
          trail: [],
        });
      }
      Effects.spark(c.x, c.y, '#9775FA', f.facing);
    }

    // E스킬: 사방에 포션 5개를 연달아 투척 (맹독 부여)
    if (input.skillE && f.cd.e <= 0 && !f.eBurst) {
      f.cd.e = C.e.cd;
      f.eBurst = { left: C.e.count, timer: 0, idx: 0 };
    }

    // 궁극기: 주변 범위를 독안개로 뒤덮음
    if (input.ultimate && f.cd.ult <= 0) {
      f.cd.ult = C.ult.cd;
      const c = this.center(f);
      f.ultFog = {
        x: c.x,
        y: c.y,
        r: C.ult.radius,
        left: C.ult.duration,
        max: C.ult.duration,
        damage: C.ult.damage,
        interval: C.ult.interval,
        tickTimer: 0.1,
        seed: Math.random() * 100,
      };
      Effects.shakeReq = Math.max(Effects.shakeReq, 7);
      f.fx.push({ type: 'splash', x: c.x, y: c.y, color: '#40C057', r: C.ult.radius * 0.5, life: 0.45, max: 0.45 });
    }
  },

  tick(f, enemy, dt) {
    // 쿨타임
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);

    // E스킬 연속 투척 처리
    if (f.eBurst) {
      f.eBurst.timer -= dt;
      if (f.eBurst.timer <= 0 && f.eBurst.left > 0) {
        const v = CHAMP17.e.vels[f.eBurst.idx % CHAMP17.e.vels.length];
        this.spawnPotion(f, v.vx, v.vy, true);
        f.eBurst.idx++;
        f.eBurst.left--;
        f.eBurst.timer = CHAMP17.e.interval;
      }
      if (f.eBurst.left <= 0) f.eBurst = null;
    }

    const eBox = Coords.box(enemy);

    // 독구름 업데이트 & 피해 판정 (1/0.5초)
    f.clouds = f.clouds.filter(cl => {
      cl.left -= dt;
      if (this.circleOverlapBox(cl.x, cl.y, cl.r, eBox)) {
        cl.tickTimer -= dt;
        if (cl.tickTimer <= 0) {
          cl.tickTimer = cl.interval;
          this.damage(enemy, cl.damage);
          Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#69DB7C', enemy.x >= cl.x ? 1 : -1);
        }
      } else {
        cl.tickTimer = Math.min(cl.tickTimer, 0.15);
      }
      return cl.left > 0;
    });

    // 궁극기 독안개 업데이트 & 독 부여 + 1/초 피해
    if (f.ultFog) {
      const fog = f.ultFog;
      fog.left -= dt;
      if (this.circleOverlapBox(fog.x, fog.y, fog.r, eBox)) {
        this.applyPoison(enemy);
        fog.tickTimer -= dt;
        if (fog.tickTimer <= 0) {
          fog.tickTimer = fog.interval;
          this.damage(enemy, fog.damage);
          Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#2B8A3E', enemy.x >= fog.x ? 1 : -1);
        }
      } else {
        fog.tickTimer = Math.min(fog.tickTimer, 0.2);
      }
      if (fog.left <= 0) f.ultFog = null;
    }

    // 맹독 파편 업데이트 & 적 접촉 시 맹독(중첩 O)
    f.shards = f.shards.filter(sh => {
      sh.left -= dt;
      sh.phase += dt * 4;
      if (this.circleOverlapBox(sh.x, sh.y, sh.size * 0.8, eBox)) {
        this.applyVenom(enemy);
        f.fx.push({ type: 'splash', x: sh.x, y: sh.y, color: '#9775FA', r: 22, life: 0.22, max: 0.22 });
        Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#9775FA', 1);
        return false;
      }
      return sh.left > 0;
    });

    // 적에게 걸린 독 효과 (중첩 X)
    if (enemy.poisonEffect) {
      enemy.poisonEffect.timer -= dt;
      if (enemy.poisonEffect.timer <= 0) {
        this.damage(enemy, CHAMP17.poison.damage);
        Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#69DB7C', 1);
        enemy.poisonEffect.ticks--;
        if (enemy.poisonEffect.ticks <= 0) {
          enemy.poisonEffect = null;
        } else {
          enemy.poisonEffect.timer = CHAMP17.poison.interval;
        }
      }
    }

    // 적에게 걸린 맹독 스택 (중첩 O)
    if (Array.isArray(enemy.venomStacks) && enemy.venomStacks.length > 0) {
      enemy.venomStacks = enemy.venomStacks.filter(st => {
        st.timer -= dt;
        if (st.timer <= 0) {
          this.damage(enemy, CHAMP17.venom.damage);
          Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#B197FC', 1);
          st.ticks--;
          if (st.ticks <= 0) return false;
          st.timer = CHAMP17.venom.interval;
        }
        return true;
      });
    }
  },

  updateAttack() {},

  // 맹독구슬 구조물 충돌 및 1회 반사 처리
  stepOrbCollision(s, prevX, prevY, map) {
    const b = map?.bounds;
    const r = s.size / 2;
    let hit = false;

    // 발판(구조물) 충돌
    for (const p of (map?.platforms || [])) {
      const box = { x: p.x, y: p.y, w: p.w, h: p.h || 18 };
      if (!this.circleOverlapBox(s.x, s.y, r, box)) continue;
      hit = true;
      const fromTop = prevY + r <= box.y + 4;
      const fromBottom = prevY - r >= box.y + box.h - 4;
      if (fromTop) {
        s.y = box.y - r;
        s.vy = -Math.abs(s.vy);
      } else if (fromBottom) {
        s.y = box.y + box.h + r;
        s.vy = Math.abs(s.vy);
      } else if (prevX < box.x + box.w / 2) {
        s.x = box.x - r;
        s.vx = -Math.abs(s.vx);
      } else {
        s.x = box.x + box.w + r;
        s.vx = Math.abs(s.vx);
      }
      break;
    }

    // 맵 경계(벽/천장/바닥) 충돌
    if (!hit && b) {
      if (s.x - r <= b.x) {
        s.x = b.x + r;
        s.vx = Math.abs(s.vx);
        hit = true;
      } else if (s.x + r >= b.x + b.w) {
        s.x = b.x + b.w - r;
        s.vx = -Math.abs(s.vx);
        hit = true;
      } else if (s.y - r <= b.y) {
        s.y = b.y + r;
        s.vy = Math.abs(s.vy);
        hit = true;
      } else if (s.y + r >= b.y + b.h) {
        s.y = b.y + b.h - r;
        s.vy = -Math.abs(s.vy);
        hit = true;
      }
    }

    return hit;
  },

  updateShots(players, dt) {
    const map = World.map;
    const b = map?.bounds;
    for (const f of players) {
      if (f.kit !== this) continue;
      const enemy = players.find(p => p !== f);
      if (!enemy) continue;
      const eBox = Coords.box(enemy);

      f.shots = f.shots.filter(s => {
        s.life -= dt;
        if (s.life <= 0) return false;

        if (s.kind === 'potion') {
          const prevY = s.y;
          s.vy += s.gravity * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.rot += s.spin * dt;

          // 적 직격: 독구름 X, 독(또는 E의 경우 맹독) 부여
          if (this.circleOverlapBox(s.x, s.y, s.size * 0.65, eBox)) {
            if (s.isVenom) {
              this.applyVenom(enemy);
              Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#B197FC', s.vx >= 0 ? 1 : -1);
            } else {
              this.applyPoison(enemy);
              Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#69DB7C', s.vx >= 0 ? 1 : -1);
            }
            f.fx.push({ type: 'splash', x: s.x, y: s.y, color: s.isVenom ? '#B197FC' : '#69DB7C', r: 24, life: 0.24, max: 0.24 });
            return false;
          }

          // 땅(발판) 충돌: 깨지며 독구름 생성
          const r = s.size / 2;
          for (const p of (map?.platforms || [])) {
            const overlapX = s.x + r > p.x && s.x - r < p.x + p.w;
            if (overlapX && s.vy >= 0 && prevY + r <= p.y + 8 && s.y + r >= p.y) {
              this.spawnCloud(f, s.x, p.y);
              return false;
            }
          }

          // 맵 바닥 경계 충돌
          if (b && s.y + r >= b.y + b.h) {
            this.spawnCloud(f, Math.max(b.x + 20, Math.min(b.x + b.w - 20, s.x)), b.y + b.h);
            return false;
          }

          if (b && (s.x < b.x - 160 || s.x > b.x + b.w + 160 || s.y > b.y + b.h + 240)) {
            return false;
          }
          return true;
        }

        if (s.kind === 'orb') {
          const prevX = s.x, prevY = s.y;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.trail.unshift({ x: s.x, y: s.y });
          if (s.trail.length > 8) s.trail.pop();

          if (this.stepOrbCollision(s, prevX, prevY, map)) {
            if (s.bounces < 1) {
              s.bounces++;
              f.fx.push({ type: 'splash', x: s.x, y: s.y, color: '#D0BFFF', r: 20, life: 0.2, max: 0.2 });
            } else {
              this.spawnShards(f, s.x, s.y, map);
              return false;
            }
          }
          return true;
        }

        return false;
      });
    }
  },

  updateFx(dt, players) {
    if (!players) return;
    for (const f of players) {
      if (f.kit !== this) continue;
      f.fx = f.fx.filter(p => (p.life -= dt) > 0);
    }
  },

  drawUnder(ctx, f) {
    const now = performance.now() * 0.001;

    // 궁극기 독안개 (배경 레이어)
    if (f.ultFog) {
      const fog = f.ultFog;
      const alpha = Math.min(1, fog.left / 0.8) * Math.min(1, (fog.max - fog.left + 0.15) / 0.35);
      ctx.save();
      ctx.globalAlpha = 0.34 * alpha;
      const grad = ctx.createRadialGradient(fog.x, fog.y, fog.r * 0.12, fog.x, fog.y, fog.r);
      grad.addColorStop(0, '#2B8A3E');
      grad.addColorStop(0.65, '#40C057');
      grad.addColorStop(1, 'rgba(43, 138, 62, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fog.x, fog.y, fog.r, 0, Math.PI * 2);
      ctx.fill();

      // 외곽 링
      ctx.globalAlpha = 0.55 * alpha;
      ctx.strokeStyle = '#69DB7C';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(fog.x, fog.y, fog.r, now * 0.4, now * 0.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 떠다니는 독안개 기포
      ctx.fillStyle = '#8CE99A';
      for (let i = 0; i < 8; i++) {
        const a = fog.seed + i * 0.8 + now * (0.25 + (i % 3) * 0.1);
        const dist = fog.r * (0.25 + (i % 4) * 0.18);
        const bx = fog.x + Math.cos(a) * dist;
        const by = fog.y + Math.sin(a * 0.9) * dist;
        ctx.globalAlpha = 0.28 * alpha;
        ctx.beginPath();
        ctx.arc(bx, by, 12 + (i % 3) * 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 일반/E 독구름
    for (const cl of f.clouds) {
      const alpha = Math.min(1, cl.left / 0.6);
      ctx.save();
      ctx.globalAlpha = 0.38 * alpha;
      const grad = ctx.createRadialGradient(cl.x, cl.y, 8, cl.x, cl.y, cl.r);
      grad.addColorStop(0, '#51CF66');
      grad.addColorStop(0.7, '#2F9E44');
      grad.addColorStop(1, 'rgba(47, 158, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cl.x, cl.y, cl.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.55 * alpha;
      ctx.strokeStyle = '#69DB7C';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cl.x, cl.y, cl.r, 0, Math.PI * 2);
      ctx.stroke();

      // 작은 독 거품
      ctx.fillStyle = '#B2F2BB';
      for (let i = 0; i < 4; i++) {
        const phase = now * 1.8 + cl.seed + i * 1.7;
        const bx = cl.x + Math.cos(phase * 0.6 + i) * cl.r * 0.55;
        const by = cl.y + Math.sin(phase) * cl.r * 0.35;
        ctx.globalAlpha = 0.35 * alpha;
        ctx.beginPath();
        ctx.arc(bx, by, 5 + (i % 2) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  },

  drawOver(ctx, f) {
    // 독왕 특성: 받는 피해 +3 표시나 독구름 가속 상태 표시
    const c = this.center(f);
    let inCloud = false;
    const box = Coords.box(f);
    for (const cl of f.clouds) {
      if (this.circleOverlapBox(cl.x, cl.y, cl.r, box)) { inCloud = true; break; }
    }
    if (!inCloud && f.ultFog && this.circleOverlapBox(f.ultFog.x, f.ultFog.y, f.ultFog.r, box)) {
      inCloud = true;
    }
    if (inCloud) {
      ctx.save();
      ctx.strokeStyle = '#69DB7C';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(c.x, c.y, f.w * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  },

  drawShots(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;
      const enemy = players.find(p => p !== f);

      // 적 머리 위 독 / 맹독 상태 표시
      if (enemy) {
        const labels = [];
        if (enemy.poisonEffect) labels.push(`독(${enemy.poisonEffect.ticks})`);
        if (Array.isArray(enemy.venomStacks) && enemy.venomStacks.length > 0) {
          labels.push(`맹독×${enemy.venomStacks.length}`);
        }
        if (labels.length > 0) {
          ctx.save();
          ctx.font = 'bold 13px Pretendard, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#111';
          const text = labels.join(' · ');
          ctx.strokeText(text, enemy.x, enemy.y - enemy.h - 14);
          ctx.fillStyle = enemy.venomStacks?.length ? '#D0BFFF' : '#69DB7C';
          ctx.fillText(text, enemy.x, enemy.y - enemy.h - 14);
          ctx.restore();
        }
      }

      // Q 파편
      for (const sh of f.shards) {
        const alpha = Math.min(1, sh.left / 1.0);
        const bob = Math.sin(sh.phase) * 2;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(sh.x, sh.y + bob);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#9775FA';
        ctx.strokeStyle = '#F3F0FF';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-sh.size / 2, -sh.size / 2, sh.size, sh.size);
        ctx.strokeRect(-sh.size / 2, -sh.size / 2, sh.size, sh.size);
        ctx.restore();
      }

      // 투사체 (포션 & 맹독구슬)
      for (const s of f.shots) {
        if (s.kind === 'potion') {
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot);
          // 포션 병 몸통
          ctx.fillStyle = s.isVenom ? '#9775FA' : '#51CF66';
          ctx.strokeStyle = '#111';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 2, s.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // 포션 병목
          ctx.fillStyle = '#DEE2E6';
          ctx.fillRect(-3.5, -s.size * 0.65, 7, 5);
          ctx.strokeRect(-3.5, -s.size * 0.65, 7, 5);
          ctx.restore();
        } else if (s.kind === 'orb') {
          // 궤적
          if (s.trail.length > 1) {
            ctx.globalAlpha = 0.4;
            ctx.strokeStyle = s.bounces > 0 ? '#E599F7' : '#9775FA';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(s.trail[s.trail.length - 1].x, s.trail[s.trail.length - 1].y);
            for (let i = s.trail.length - 2; i >= 0; i--) ctx.lineTo(s.trail[i].x, s.trail[i].y);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
          // 맹독구슬 본체
          ctx.fillStyle = s.bounces > 0 ? '#CC5DE8' : '#7950F2';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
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
        if (p.type === 'splash') {
          const k = p.life / p.max;
          ctx.globalAlpha = k;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 4 * k;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1 - k * 0.55), 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  status(f) {
    const parts = [];
    if (f.clouds.length > 0) parts.push(`독구름 ${f.clouds.length}`);
    if (f.shards.length > 0) parts.push(`파편 ${f.shards.length}`);
    if (f.ultFog) parts.push(`독안개 ${f.ultFog.left.toFixed(1)}`);
    parts.push(`받는피해 +${CHAMP17.passive.dmgTakenAdd}`);
    return parts.join('  ');
  },
};

ChampionKit.register(PoisonKing);
