// champion16.js — 오라 (Aura / 조각 수집 / 사인파 발산 / 눈 번개). 수치는 CHAMP16에서 수정
const CHAMP16 = {
  maxHp: 100, w: 48, h: 64, moveSpeed: 240, jumpV: -760,
  passive: {
    spawnInterval: 5,     // 5초마다 Aura 조각 1개 생성
    maxIdleShards: 40,    // 맵 위 최대 자연/대기 조각 수
    collectRadius: 38,    // 조각 획득 반경
    auraRange: 165,       // 근접 오라 피해 반경
    auraInterval: 2,      // 2초마다 ((Aura/4) 버림) 피해
  },
  emoji: {
    cd: 0.4,
    duration: 1.8,
    size: 86,
  },
  q: {
    cd: 6,
    pullRadius: 820,      // 주변 아우라 조각 끌어당김 반경
    speed: 720,           // 끌어당기는 속도
    damage: 4,            // 날아오는 일반 조각에 맞은 적 피해
    recalledDamage: 1,    // E로 발산한 조각을 Q로 회수할 때 맞은 적 피해
    hitRadius: 30,
    kb: { x: 140, y: -90 },
  },
  e: {
    cd: 8,
    baseCount: 2,         // 모은 갯수 + 2개 발산
    spawnOffset: 62,      // 오라 중심에서 떨어져 발산 시작하는 반경
    speed: 310,           // 발산 직진 속도
    maxDist: 280,         // 발산 후 멈추는 거리
    sinAmp: 22,           // 사인파 진폭
    sinFreq: 0.048,       // 사인파 주파수 (라디안/px)
    damage: 3,            // 적 피격 피해
    debuffAmount: 3,      // 입히는 모든 대미지 감소량
    debuffDuration: 2,    // 디버프 지속시간(초)
    hitRadius: 28,
    kb: { x: 130, y: -70 },
  },
  ult: {
    cd: 22,
    mult: 1.2,            // Aura * 1.2 (소수점 미만 버림)
    kb: { x: 260, y: -180 },
  },
};

const AURA_EMOJI = {
  p1: null,
  p2: null,
  get(f) {
    const isP1 = typeof PLAYER_COLORS !== 'undefined' ? f.color === PLAYER_COLORS[0] : true;
    const key = isP1 ? 'p1' : 'p2';
    if (!this[key]) {
      const img = new Image();
      img.src = isP1 ? 'asset/emoji/aura_p1.png' : 'asset/emoji/aura_p2.png';
      this[key] = img;
    }
    const img = this[key];
    return img.complete && img.naturalWidth > 0 ? img : null;
  },
};

const Aura = {
  name: '오라',
  hpBarColor: '#8B5CF6',
  hpLabel: 'Aura',
  info: `Aura 전환 / 조각 수집 · 기본 Aura ${CHAMP16.maxHp}`,
  details() {
    const C = CHAMP16;
    return [
      `특성: 체력이 보라색 Aura로 전환(기본 ${C.maxHp}). ${C.passive.spawnInterval}초마다 맵에 조각 생성(획득 시 모은 Aura +1, 체력과 별개). 근처 적에게 2초마다 ⌊모은 Aura/4⌋ 피해`,
      `일반 공격: 아우라가 없어 공격하지 않음. 입력 시 전용 이모지 표시`,
      `Q: 주변 Aura 조각을 모두 빠르게 끌어당김. 적중 시 ${C.q.damage} 피해 (E 발산 조각은 ${C.q.recalledDamage} 피해) · 쿨 ${C.q.cd}초`,
      `E: 모은 Aura +${C.e.baseCount}개를 원형으로 사인파(sin) 발산. 적중 시 ${C.e.damage} 피해 + ${C.e.debuffDuration}초간 입히는 피해 ${C.e.debuffAmount} 감소. 재회수 가능 · 쿨 ${C.e.cd}초`,
      `S: 궁극기 · 적에게 ⌊모은 Aura × ${C.ult.mult}⌋ 피해의 번개 낙뢰 · 쿨 ${C.ult.cd}초`,
    ];
  },

  reset() {},

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP16, {
      jumpV: CHAMP16.jumpV,
      stun: 0,
      collected: 0,
      shards: [],
      shardSpawnTimer: CHAMP16.passive.spawnInterval,
      auraTickTimer: 0,
      emojiTimer: 0,
      eyePhase: Math.random() * 10,
      ultBolt: null,
      shots: [],
      fx: [],
    });
  },

  speed(f, enemy) {
    let mult = 1;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP16.moveSpeed * Math.max(0.25, mult);
  },

  slowOn() { return 0; },

  center(f) { return { x: f.x, y: f.y - f.h / 2 }; },

  damage(target, amount) {
    if (amount <= 0) return;
    const absorbed = Math.min(target.shield, amount);
    target.shield -= absorbed;
    target.hp = Math.max(0, target.hp - (amount - absorbed));
  },

  knockback(target, kb, sign) {
    if (!kb) return;
    target.kx = kb.x * sign;
    target.vy = kb.y;
    target.onGround = false;
  },

  collectShard(f, s) {
    f.collected += 1;
    f.fx.push({
      type: 'plus',
      x: f.x + (Math.random() - 0.5) * 24,
      y: f.y - f.h - 4,
      vy: -48,
      text: 'Aura +1',
      color: '#C4B5FD',
      life: 0.55,
      max: 0.55,
    });
    f.fx.push({
      type: 'ring',
      x: s.x,
      y: s.y,
      color: '#A78BFA',
      r: 22,
      life: 0.25,
      max: 0.25,
    });
  },

  spawnRandomShard(f) {
    const map = f.map || World.map;
    if (!map || !map.bounds) return;
    const b = map.bounds;
    const plats = map.platforms || [];
    let sx, sy;

    if (plats.length > 0 && Math.random() < 0.72) {
      const p = plats[Math.floor(Math.random() * plats.length)];
      const margin = Math.min(24, p.w * 0.2);
      sx = p.x + margin + Math.random() * Math.max(1, p.w - margin * 2);
      sy = p.y - 26 - Math.random() * 58;
    } else {
      sx = b.x + 80 + Math.random() * Math.max(1, b.w - 160);
      sy = b.y + 80 + Math.random() * Math.max(1, b.h - 200);
    }

    sx = Math.max(b.x + 36, Math.min(b.x + b.w - 36, sx));
    sy = Math.max(b.y + 36, Math.min(b.y + b.h - 36, sy));

    if (f.shards.length >= CHAMP16.passive.maxIdleShards) {
      const idleIdx = f.shards.findIndex(sh => sh.state === 'idle');
      if (idleIdx >= 0) f.shards.splice(idleIdx, 1);
    }

    f.shards.push({
      x: sx,
      y: sy,
      baseY: sy,
      bobPhase: Math.random() * Math.PI * 2,
      state: 'idle', // 'idle' | 'pulling' | 'outward'
      hitEnemy: false,
      trail: [],
      age: 0,
    });

    f.fx.push({ type: 'ring', x: sx, y: sy, color: '#8B5CF6', r: 28, life: 0.35, max: 0.35 });
  },

  cast(f, input, enemy) {
    const C = CHAMP16;
    const c = this.center(f);

    // 일반 공격: 공격 대신 이모지 출력
    if (input.attack && f.cd.attack <= 0) {
      f.cd.attack = C.emoji.cd;
      f.emojiTimer = C.emoji.duration;
      f.fx.push({ type: 'ring', x: c.x, y: c.y, color: '#C4B5FD', r: 44, life: 0.25, max: 0.25 });
    }

    // Q스킬: 주변의 모든 Aura 조각을 빠르게 끌어당김 (맞으면 4 피해)
    if (input.skillQ && f.cd.q <= 0) {
      f.cd.q = C.q.cd;
      for (const s of f.shards) {
        const dist = Math.hypot(s.x - c.x, s.y - c.y);
        if (dist <= C.q.pullRadius) {
          s.state = 'pulling';
          s.hitEnemy = false;
          s.trail = [{ x: s.x, y: s.y }];
        }
      }
      f.fx.push({ type: 'ring', x: c.x, y: c.y, color: '#A78BFA', r: 95, life: 0.32, max: 0.32 });
      Effects.shakeReq = Math.max(Effects.shakeReq, 3);
    }

    // E스킬: 모은 조각 + 5개를 원 방향으로 촘촘하게 사인파(sin) 발산
    if (input.skillE && f.cd.e <= 0) {
      f.cd.e = C.e.cd;
      const count = f.collected + C.e.baseCount;
      f.collected = 0;

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const sx = c.x + dx * C.e.spawnOffset;
        const sy = c.y + dy * C.e.spawnOffset;
        f.shards.push({
          x: sx,
          y: sy,
          startX: sx,
          startY: sy,
          baseY: sy,
          dx,
          dy,
          px: -dy, // 수직 벡터 (sin 진동 방향)
          py: dx,
          dist: 0,
          maxDist: C.e.maxDist,
          bobPhase: i * 0.4,
          state: 'outward',
          fromE: true,
          hitEnemy: false,
          trail: [{ x: sx, y: sy }],
          age: 0,
        });
      }

      f.fx.push({ type: 'ring', x: c.x, y: c.y, color: '#7C3AED', r: 86, life: 0.36, max: 0.36 });
      Effects.shakeReq = Math.max(Effects.shakeReq, 5);
    }

    // 궁극기: 모은 Aura * 1.2 (소수점 미만 버림) 피해를 적에게 입힘
    if (input.ultimate && f.cd.ult <= 0) {
      f.cd.ult = C.ult.cd;
      const dmg = Math.floor(f.collected * C.ult.mult);
      const ec = this.center(enemy);
      this.damage(enemy, dmg);
      const sign = enemy.x >= f.x ? 1 : -1;
      this.knockback(enemy, C.ult.kb, sign);

      f.ultBolt = {
        x1: c.x, y1: c.y,
        x2: ec.x, y2: ec.y,
        life: 0.55, max: 0.55,
      };
      f.fx.push({ type: 'ring', x: c.x, y: c.y, color: '#C4B5FD', r: 120, life: 0.45, max: 0.45 });
      f.fx.push({ type: 'ring', x: ec.x, y: ec.y, color: '#8B5CF6', r: 140, life: 0.5, max: 0.5 });
      Effects.spark(ec.x, ec.y, '#C4B5FD', sign);
      Effects.shakeReq = Math.max(Effects.shakeReq, 10);
    }
  },

  tick(f, enemy, dt) {
    const C = CHAMP16;
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);
    if (f.emojiTimer > 0) f.emojiTimer = Math.max(0, f.emojiTimer - dt);
    f.eyePhase += dt;

    if (f.ultBolt) {
      f.ultBolt.life -= dt;
      if (f.ultBolt.life <= 0) f.ultBolt = null;
    }

    // 5초마다 맵 곳곳에 Aura 조각 생성
    f.shardSpawnTimer -= dt;
    if (f.shardSpawnTimer <= 0) {
      f.shardSpawnTimer = C.passive.spawnInterval;
      this.spawnRandomShard(f);
    }

    // 근접 오라 피해: 상대 근처에서 2초마다 ⌊모은 Aura / 4⌋ 피해
    const c = this.center(f);
    const ec = this.center(enemy);
    const enemyDist = Math.hypot(ec.x - c.x, ec.y - c.y);
    if (enemyDist <= C.passive.auraRange) {
      f.auraTickTimer += dt;
      if (f.auraTickTimer >= C.passive.auraInterval) {
        f.auraTickTimer -= C.passive.auraInterval;
        const dmg = Math.floor(f.collected / 4);
        if (dmg > 0) {
          this.damage(enemy, dmg);
          Effects.spark(ec.x, ec.y, '#A78BFA', enemy.x >= f.x ? 1 : -1);
          f.fx.push({ type: 'ring', x: c.x, y: c.y, color: '#A78BFA', r: C.passive.auraRange, life: 0.35, max: 0.35 });
        }
      }
    } else {
      f.auraTickTimer = Math.max(0, f.auraTickTimer - dt * 0.35);
    }

    // 조각 이동 및 판정
    const b = (f.map || World.map)?.bounds;
    const kept = [];
    for (const s of f.shards) {
      s.age += dt;
      let removed = false;

      if (s.state === 'idle') {
        s.y = s.baseY + Math.sin(s.age * 3.2 + s.bobPhase) * 5;
        if (Math.hypot(s.x - c.x, s.y - c.y) <= C.passive.collectRadius) {
          this.collectShard(f, s);
          removed = true;
        }
      } else if (s.state === 'pulling') {
        const dx = c.x - s.x;
        const dy = c.y - s.y;
        const d = Math.hypot(dx, dy) || 1;
        const step = C.q.speed * dt;
        s.x += (dx / d) * Math.min(step, d);
        s.y += (dy / d) * Math.min(step, d);
        s.trail.unshift({ x: s.x, y: s.y });
        if (s.trail.length > 9) s.trail.pop();

        if (!s.hitEnemy && Math.hypot(s.x - ec.x, s.y - ec.y) <= C.q.hitRadius + enemy.w * 0.35) {
          s.hitEnemy = true;
          this.damage(enemy, s.fromE ? C.q.recalledDamage : C.q.damage);
          this.knockback(enemy, C.q.kb, enemy.x >= s.x ? 1 : -1);
          Effects.spark(ec.x, ec.y, '#C4B5FD', enemy.x >= s.x ? 1 : -1);
        }

        if (d <= C.passive.collectRadius * 0.9 || step >= d) {
          this.collectShard(f, s);
          removed = true;
        }
      } else if (s.state === 'outward') {
        s.dist += C.e.speed * dt;
        const wave = Math.sin(s.dist * C.e.sinFreq) * C.e.sinAmp;
        s.x = s.startX + s.dx * s.dist + s.px * wave;
        s.y = s.startY + s.dy * s.dist + s.py * wave;

        if (b) {
          s.x = Math.max(b.x + 18, Math.min(b.x + b.w - 18, s.x));
          s.y = Math.max(b.y + 18, Math.min(b.y + b.h - 18, s.y));
        }

        s.trail.unshift({ x: s.x, y: s.y });
        if (s.trail.length > 14) s.trail.pop();

        if (!s.hitEnemy && Math.hypot(s.x - ec.x, s.y - ec.y) <= C.e.hitRadius + enemy.w * 0.35) {
          s.hitEnemy = true;
          this.damage(enemy, C.e.damage);
          enemy.dmgOutReduce = C.e.debuffAmount;
          enemy.dmgOutReduceTime = C.e.debuffDuration;
          this.knockback(enemy, C.e.kb, enemy.x >= f.x ? 1 : -1);
          Effects.spark(ec.x, ec.y, '#8B5CF6', enemy.x >= f.x ? 1 : -1);
        }

        if (s.dist >= s.maxDist) {
          s.state = 'idle';
          s.baseY = s.y;
          s.trail = [];
        }
      }

      if (!removed) kept.push(s);
    }
    f.shards = kept;

    // 상시 보라색 오라 파티클
    if (Math.random() < 0.25) {
      f.fx.push({
        type: 'mote',
        x: f.x + (Math.random() - 0.5) * 44,
        y: f.y - Math.random() * f.h * 0.9,
        vy: -38 - Math.random() * 28,
        r: 2 + Math.random() * 2.5,
        life: 0.45,
        max: 0.45,
      });
    }
  },

  updateAttack() {},

  updateShots() {},

  updateFx(dt, players) {
    if (!players) return;
    for (const f of players) {
      if (f.kit !== this) continue;
      f.fx = f.fx.filter(p => {
        if (p.type === 'plus' || p.type === 'mote') p.y += p.vy * dt;
        return (p.life -= dt) > 0;
      });
    }
  },

  drawBolt(ctx, x1, y1, x2, y2, segs, jitter, color, width) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const bx = x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter;
      const by = y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter;
      ctx.lineTo(bx, by);
    }
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  },

  drawUnder(ctx, f) {
    const c = this.center(f);
    const pulse = 0.5 + 0.5 * Math.sin(f.eyePhase * 4.5);
    const charge = Math.min(1, f.auraTickTimer / CHAMP16.passive.auraInterval);

    ctx.save();
    // 근접 오라 범위 원
    ctx.globalAlpha = 0.14 + pulse * 0.08 + charge * 0.16;
    ctx.strokeStyle = '#A78BFA';
    ctx.lineWidth = 2.5 + charge * 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(c.x, c.y, CHAMP16.passive.auraRange, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 바닥 은은한 보라색 오라 글로우
    const grad = ctx.createRadialGradient(c.x, c.y, 12, c.x, c.y, 58 + pulse * 10);
    grad.addColorStop(0, 'rgba(139, 92, 246, 0.35)');
    grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 58 + pulse * 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawOver(ctx, f) {
    const c = this.center(f);
    const dir = f.facing >= 0 ? 1 : -1;

    // 항상 눈에서 번개를 내뿜는 이펙트
    const eyeY = c.y - 6;
    const eyes = [
      { x: c.x + dir * 3, y: eyeY },
      { x: c.x + dir * 13, y: eyeY },
    ];

    ctx.save();
    for (const eye of eyes) {
      // 빛나는 눈동자
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = '#A78BFA';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(eye.x, eye.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // 눈에서 뿜어져 나오는 번개 2갈래
      for (let b = 0; b < 2; b++) {
        const ang = (dir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.9;
        const len = 18 + Math.random() * 24;
        const tx = eye.x + Math.cos(ang) * len;
        const ty = eye.y + Math.sin(ang) * len - 4;
        this.drawBolt(ctx, eye.x, eye.y, tx, ty, 3, 9, '#A78BFA', 2.8);
        this.drawBolt(ctx, eye.x, eye.y, tx, ty, 3, 5, '#FFFFFF', 1.2);
      }
    }

    // 일반 공격 키 입력 시 이모지 팝업
    if (f.emojiTimer > 0) {
      const img = AURA_EMOJI.get(f);
      const t = 1 - f.emojiTimer / CHAMP16.emoji.duration;
      const alpha = t < 0.72 ? 1 : Math.max(0, (1 - t) / 0.28);
      const pop = t < 0.14 ? 0.45 + (t / 0.14) * 0.65 : (t < 0.24 ? 1.1 - ((t - 0.14) / 0.1) * 0.1 : 1);
      const floatY = Math.sin(t * Math.PI * 1.4) * 8 - t * 14;
      const size = CHAMP16.emoji.size * pop;

      ctx.globalAlpha = alpha;
      if (img) {
        ctx.drawImage(img, c.x - size / 2, f.y - f.h - size - 8 + floatY, size, size);
      }
    }
    ctx.restore();
  },

  drawShots(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;
      const enemy = players.find(p => p !== f);

      // 상대에게 E 디버프(피해 -3) 표시
      if (enemy && enemy.dmgOutReduceTime > 0 && enemy.dmgOutReduce > 0) {
        ctx.save();
        ctx.font = 'bold 13px Pretendard, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#111';
        const txt = `피해 -${enemy.dmgOutReduce} (${enemy.dmgOutReduceTime.toFixed(1)}s)`;
        ctx.strokeText(txt, enemy.x, enemy.y - enemy.h - 14);
        ctx.fillStyle = '#C4B5FD';
        ctx.fillText(txt, enemy.x, enemy.y - enemy.h - 14);
        ctx.restore();
      }

      // 궁극기 번개 낙뢰 연출
      if (f.ultBolt) {
        const b = f.ultBolt;
        const k = b.life / b.max;
        ctx.globalAlpha = Math.min(1, k * 1.3);
        this.drawBolt(ctx, b.x1, b.y1, b.x2, b.y2, 10, 26, '#7C3AED', 12 * k + 3);
        this.drawBolt(ctx, b.x1, b.y1, b.x2, b.y2, 10, 14, '#FFFFFF', 4 * k + 1);
        this.drawBolt(ctx, b.x2, b.y2 - 260, b.x2, b.y2, 9, 28, '#A78BFA', 14 * k + 4);
        this.drawBolt(ctx, b.x2, b.y2 - 260, b.x2, b.y2, 9, 14, '#FFFFFF', 5 * k + 1);
        ctx.globalAlpha = 1;
      }

      // Aura 조각들 (플레이어 색상으로 P1/P2 구분)
      const isP1 = typeof PLAYER_COLORS !== 'undefined' ? f.color === PLAYER_COLORS[0] : true;
      const shardFill = isP1 ? '#8B5CF6' : '#C026D3';
      const shardPullFill = isP1 ? '#BFDBFE' : '#FBCFE8';
      const shardTrail = isP1 ? '#93C5FD' : '#F9A8D4';
      const shardStroke = f.color || (isP1 ? '#3B82F6' : '#EF4444');
      for (const s of f.shards) {
        // 사인파 / 회수 잔상 트레일
        if (s.trail.length > 1) {
          ctx.globalAlpha = s.state === 'outward' ? 0.65 : 0.45;
          ctx.strokeStyle = s.state === 'outward' ? shardFill : shardTrail;
          ctx.lineWidth = s.state === 'outward' ? 3 : 3.5;
          ctx.beginPath();
          ctx.moveTo(s.trail[s.trail.length - 1].x, s.trail[s.trail.length - 1].y);
          for (let i = s.trail.length - 2; i >= 0; i--) {
            ctx.lineTo(s.trail[i].x, s.trail[i].y);
          }
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // 마름모꼴 Aura 조각
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.age * 2.5);
        ctx.fillStyle = s.state === 'pulling' ? shardPullFill : shardFill;
        ctx.strokeStyle = shardStroke;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(7, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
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
          ctx.arc(p.x, p.y, p.r * (1 - k * 0.45), 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === 'plus') {
          ctx.globalAlpha = k;
          ctx.font = 'bold 14px Pretendard, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, p.x, p.y);
        } else if (p.type === 'mote') {
          ctx.globalAlpha = k * 0.7;
          ctx.fillStyle = '#A78BFA';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  status(f) {
    const auraDmg = Math.floor(f.collected / 4);
    const ultDmg = Math.floor(f.collected * CHAMP16.ult.mult);
    return `모은 Aura ${f.collected}  근접 ${auraDmg}/2초  궁 ${ultDmg}`;
  },
};

ChampionKit.register(Aura);
