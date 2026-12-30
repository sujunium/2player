// champion10.js — 검성 (연격/검흔 표식형). 수치는 CHAMP10에서 수정
const CHAMP10 = {
  maxHp: 100, w: 48, h: 64, moveSpeed: 225, jumpV: -760,

  // 특성: 일반 공격 3회 적중 시 3번째 공격이 치명타(1.5배). 맞은 적에게 검흔 표식 4초.
  //       치명타가 터지면 2초 동안 일반 공격을 다시 못 한다
  attack: { damage: 3, critMult: 1.5, hitsForCrit: 3, markTime: 4, critLock: 2,
    cd: 0.4, active: 0.16, box: { x: 16, y: -34, w: 96, h: 68 }, kb: { x: 150, y: -80 } },

  // Q: 앞으로 빠르게 돌진. 30% 확률로 치명타
  q: { cd: 4, speed: 900, range: 230, damage: 6, critChance: 0.3, critMult: 1.5, size: 36 },

  // E: 토글. 켜져 있는 동안 체력을 서서히 회복(최대 5초). 켠 직후 2초 동안 다른 스킬 사용 불가
  e: { lock: 2, healPerSec: 4, maxDuration: 5, cd: 12 },

  // S(궁): 검흔 표식이 있는 적에게 순간이동. 3초 동안 사라져 칼날 10개를 날린다.
  //        끝나면 다시 나타나고 4초 동안 이동속도 -40%
  ult: { cd: 12, duration: 3, blades: 10, bladeDamage: 3, bladeSpeed: 900, radius: 150,
    bladeSize: 14, selfSlow: 0.4, selfSlowTime: 4 },
};

// 색: 칼날(밝은 강철), 피(검흔/치명타), 어두운 강철, 금색
const SWORD10 = { steel: '#E8EDF2', red: '#D64550', dark: '#2B3440', gold: '#E8C15A' };

const Sword = {
  name: '검성',
  info: `연격/검흔 표식형 · 체력 ${CHAMP10.maxHp}`,
  details() {
    const C = CHAMP10;
    return [
      `특성: 일반 공격 ${C.attack.hitsForCrit}회 적중 시 3번째가 치명타(${C.attack.critMult}배) · 검흔 표식 ${C.attack.markTime}초 · 치명타 후 ${C.attack.critLock}초 일반 공격 불가`,
      `공격: 크게 앞으로 베기 · 피해 ${C.attack.damage} · 쿨 ${C.attack.cd}초`,
      `Q: 앞으로 돌진 · 피해 ${C.q.damage} · ${Math.round(C.q.critChance * 100)}% 확률로 치명타`,
      `E: 토글 · 켜진 동안 초당 ${C.e.healPerSec} 회복(최대 ${C.e.maxDuration}초, 쿨 ${C.e.cd}초) · 켠 직후 ${C.e.lock}초 다른 스킬 불가`,
      `S: 검흔 표식 적에게 이동 후 3초 은신 · 칼날 ${C.ult.blades}개(개당 ${C.ult.bladeDamage}) · 끝나면 ${C.ult.selfSlowTime}초 이동속도 -${Math.round(C.ult.selfSlow * 100)}%`,
    ];
  },
  reset() {},

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP10, {
      stun: 0,
      traitHits: 0,
      dash: null,
      eOn: false, eLock: 0, eTime: 0,
      hidden: false,
      ult: null,
      ultHp: 0,
      selfSlow: 0,
      swordMark: 0,  // 이 캐릭터에게 남은 검흔 표식 시간(적이 나에게 남긴 것)
    });
  },

  // 40% 둔화: 적이 나에게 건 것 + 궁극기 후유증(자신)
  speed(f, enemy) {
    let mult = 1;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    if (f.selfSlow > 0) mult -= CHAMP10.ult.selfSlow;
    return CHAMP10.moveSpeed * Math.max(0.1, mult);
  },

  slowOn() { return 0; },

  center(f) { return { x: f.x, y: f.y - f.h / 2 }; },

  attackBox(f) {
    const a = f.attack;
    const b = CHAMP10.attack.box;
    const c = this.center(f);
    const sign = a ? a.sign : f.facing;
    let x = c.x + b.x;
    if (sign < 0) x = c.x - b.x - b.w;
    return { x, y: c.y + b.y, w: b.w, h: b.h };
  },

  damage(target, amount) {
    if (target.hidden && target.kit === this) return;
    const absorbed = Math.min(target.shield, amount);
    target.shield -= absorbed;
    target.hp = Math.max(0, target.hp - (amount - absorbed));
  },

  knockback(target, kb, sign, mult = 1) {
    target.kx = kb.x * sign * mult;
    target.vy = kb.y * mult;
    target.onGround = false;
  },

  // 은신 중에는 이동/중력/낙하 판정을 멈춘다 (battleScene.move가 이 메서드를 먼저 부른다)
  move(f) {
    if (!f.hidden) return false;
    f.vx = 0; f.vy = 0; f.kx = 0;
    return true;
  },

  cast(f, input, enemy) {
    const C = CHAMP10;

    // E: 토글 (다른 스킬 잠금 중에도 E는 항상 켜고 끌 수 있다)
    if (input.skillE) {
      if (f.eOn) {
        f.eOn = false;
        f.eTime = 0;
        f.cd.e = C.e.cd;
      } else if (f.cd.e <= 0) {
        f.eOn = true;
        f.eTime = C.e.maxDuration;
        f.eLock = C.e.lock;
      }
    }

    // 은신 중에는 아무것도 못 한다
    if (f.hidden) return;

    // 잠금 중에는 E를 제외한 스킬 불가
    const locked = f.eLock > 0;

    // 일반 공격: 크게 앞으로 베기
    if (input.attack && f.cd.attack <= 0 && !f.attack && !locked) {
      f.cd.attack = C.attack.cd;
      f.attack = { type: 'side', sign: f.facing, time: C.attack.active, hit: false };
      Effects.slash(f);
    }

    // Q: 앞으로 돌진
    if (input.skillQ && f.cd.q <= 0 && !f.dash && !locked) {
      f.cd.q = C.q.cd;
      f.dash = { dir: f.facing, left: C.q.range, hit: false, crit: Math.random() < C.q.critChance };
      f.eOn = f.eOn;  // 유지
    }

    // S: 검흔 표식이 있는 적에게 순간이동 후 칼날 난무
    if (input.ultimate && f.cd.ult <= 0 && !locked && !f.ult && (enemy.swordMark || 0) > 0) {
      f.cd.ult = C.ult.cd;
      enemy.swordMark = 0;
      f.facing = enemy.x >= f.x ? 1 : -1;
      // 적에게 순간이동
      f.x = enemy.x;
      f.y = enemy.y;
      f.vx = 0; f.vy = 0; f.kx = 0;
      f.dash = null;
      f.hidden = true;
      f.ultHp = f.hp;
      f.ult = { timer: C.ult.duration, spawned: 0, spawnGap: C.ult.duration / C.ult.blades };
    }
  },

  tick(f, enemy, dt) {
    const C = CHAMP10;
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);
    f.eLock = Math.max(0, f.eLock - dt);
    if (f.eLock < 1e-4) f.eLock = 0;
    f.selfSlow = Math.max(0, f.selfSlow - dt);
    if (f.selfSlow < 1e-4) f.selfSlow = 0;

    // E 회복 (최대 지속시간 지나면 자동 종료 + 쿨타임 적용)
    if (f.eOn && f.hp > 0) {
      f.hp = Math.min(f.maxHp, f.hp + C.e.healPerSec * dt);
      f.eTime -= dt;
      if (f.eTime <= 0) {
        f.eOn = false;
        f.eTime = 0;
        f.cd.e = C.e.cd;
      }
    }

    // Q 돌진
    if (f.dash) {
      const d = f.dash;
      const Q = C.q;
      const b = World.map.bounds;
      const step = Math.min(d.left, Q.speed * dt);
      const nx = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x + d.dir * step));
      const moved = Math.abs(nx - f.x);
      f.x = nx;
      f.vx = 0;
      f.kx = 0;
      d.left -= step;
      if (d.left <= 1e-6 || moved < step * 0.5) { f.dash = null; }
      else if (!d.hit) {
        const c = this.center(f);
        if (Coords.overlap({ x: c.x - Q.size / 2, y: c.y - Q.size / 2, w: Q.size, h: Q.size }, Coords.box(enemy))) {
          d.hit = true;
          f.traitHits++;
          if (f.traitHits >= C.attack.hitsForCrit) {
            d.crit = true;
            f.traitHits = 0;
            enemy.swordMark = C.attack.markTime;
            f.cd.attack = Math.max(f.cd.attack, C.attack.critLock);
          }
          const dmg = Q.damage * (d.crit ? Q.critMult : 1);
          enemy._critNext = d.crit;  // 치명타면 노란색 피해량 표시
          this.damage(enemy, dmg);
          this.knockback(enemy, C.attack.kb, d.dir);
          Effects.spark(enemy.x, enemy.y - enemy.h / 2, d.crit ? SWORD10.red : f.color, d.dir);
          if (d.crit) {
            f.fx.push({ type: 'crit', x: enemy.x, y: enemy.y - enemy.h, life: 0.5, max: 0.5 });
            Effects.shakeReq = Math.max(Effects.shakeReq, 4);
          }
          f.dash = null;
        }
      }
    }

    // S 은신 중 무적 유지 및 칼날 생성
    if (f.ult) {
      if (f.hp < f.ultHp) f.hp = f.ultHp;
      else f.ultHp = f.hp;
      const u = f.ult;
      u.timer -= dt;
      u.spawnGap -= dt;
      const U = C.ult;
      const ec = this.center(enemy);
      while (u.spawnGap <= 0 && u.spawned < U.blades) {
        const a = (u.spawned / U.blades) * Math.PI * 2 + Math.random() * 0.6;
        const sx = ec.x + Math.cos(a) * U.radius;
        const sy = ec.y + Math.sin(a) * U.radius;
        const dx = ec.x - sx, dy = ec.y - sy;
        const d = Math.hypot(dx, dy) || 1;
        f.shots.push({
          kind: 'blade', owner: f, x: sx, y: sy, w: U.bladeSize, h: U.bladeSize,
          vx: (dx / d) * U.bladeSpeed, vy: (dy / d) * U.bladeSpeed,
          speed: U.bladeSpeed, left: U.radius + 40,
          damage: U.bladeDamage, angle: Math.atan2(dy, dx),
        });
        u.spawned++;
        u.spawnGap += U.duration / U.blades;
      }
      if (u.timer <= 1e-4) {
        // 다시 나타난다
        f.ult = null;
        f.hidden = false;
        f.selfSlow = C.ult.selfSlowTime;
        f.vx = 0; f.vy = 0; f.kx = 0;
        const b = World.map.bounds;
        f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x));
      }
    }
  },

  updateAttack(f, enemy, dt) {
    const a = f.attack;
    if (!a) return;
    if (f.stun > 0) { f.attack = null; return; }

    if (!a.hit && Coords.overlap(this.attackBox(f), Coords.box(enemy))) {
      a.hit = true;
      const C = CHAMP10.attack;
      f.traitHits++;
      let crit = false;
      if (f.traitHits >= C.hitsForCrit) {
        // 3번째 적중: 치명타 + 검흔 표식 + 2초 일반 공격 잠금
        crit = true;
        f.traitHits = 0;
        enemy.swordMark = C.markTime;
        f.cd.attack = Math.max(f.cd.attack, C.critLock);
      }
      const dmg = C.damage * (crit ? C.critMult : 1);
      enemy._critNext = crit;  // 치명타면 노란색 피해량 표시
      this.damage(enemy, dmg);
      this.knockback(enemy, C.kb, a.sign);
      Effects.spark(enemy.x, enemy.y - enemy.h / 2, crit ? SWORD10.red : f.color, a.sign);
      if (crit) {
        f.fx.push({ type: 'crit', x: enemy.x, y: enemy.y - enemy.h, life: 0.6, max: 0.6 });
        Effects.shakeReq = Math.max(Effects.shakeReq, 5);
      }
    }
    a.time -= dt;
    if (a.time <= 1e-6) f.attack = null;
  },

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
          this.damage(enemy, s.damage);
          Effects.spark(enemy.x, enemy.y - enemy.h / 2, SWORD10.red, s.vx >= 0 ? 1 : -1);
          return false;
        }
        if (s.left <= 1e-6) return false;
        return s.x > b.x - 100 && s.x < b.x + b.w + 100 && s.y > b.y - 200 && s.y < b.y + b.h + 100;
      });
    }
  },

  updateFx(dt, players) {
    for (const p of players || []) {
      if (p.swordMark > 0) p.swordMark = Math.max(0, p.swordMark - dt);
    }
    for (const f of players || []) {
      if (f.kit !== this) continue;
      f.fx = f.fx.filter(p => (p.life -= dt) > 0);
    }
  },

  drawUnder(ctx, f) {
    const cx = f.x, cy = f.y - f.h / 2;
    if (f.eOn) {
      // 회복 중 표시
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = '#7ee08a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 38 + Math.sin(performance.now() / 160) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  },

  // 검 한 자루를 (x, y)에 angle 방향으로 그린다
  drawSword(ctx, x, y, angle, len, fill, edge) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    // 손잡이
    ctx.fillStyle = SWORD10.dark;
    ctx.fillRect(-len * 0.38, -2, len * 0.16, 4);
    // 칼날
    ctx.beginPath();
    ctx.moveTo(-len * 0.22, -3);
    ctx.lineTo(len * 0.3, -3);
    ctx.lineTo(len * 0.5, 0);
    ctx.lineTo(len * 0.3, 3);
    ctx.lineTo(-len * 0.22, 3);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  },

  drawOver(ctx, f) {
    if (f.hidden) return;
    const cx = f.x, cy = f.y - f.h / 2;
    ctx.save();
    if (f.attack) {
      // 베는 궤적 (보는 방향으로)
      const t = 1 - Math.max(0, f.attack.time) / CHAMP10.attack.active;
      const sign = f.attack.sign;
      ctx.globalAlpha = 0.6 + 0.4 * (1 - t);
      ctx.strokeStyle = SWORD10.steel;
      ctx.lineWidth = 5;
      ctx.beginPath();
      const a0 = sign > 0 ? -1.2 : Math.PI + 1.2;
      const a1 = sign > 0 ? 0.9 : Math.PI - 0.9;
      ctx.arc(cx, cy, 52, Math.min(a0, a0 + (a1 - a0) * t), Math.max(a0, a0 + (a1 - a0) * t));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // 손에 든 검
    const base = f.facing > 0 ? -0.9 : Math.PI + 0.9;
    const tilt = f.attack ? (f.attack.sign > 0 ? 1.3 : -1.3) : 0;
    this.drawSword(ctx, cx + f.facing * 22, cy + 8, base + tilt * (f.attack ? 1 - f.attack.time / CHAMP10.attack.active : 0), 52, SWORD10.steel, SWORD10.dark);
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  drawShots(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;
      for (const s of f.shots) {
        this.drawSword(ctx, s.x, s.y, s.angle, 34, SWORD10.steel, SWORD10.red);
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  drawFx(ctx, players) {
    if (!players) return;
    ctx.save();
    // 검흔 표식 (대상은 상대방일 수 있으므로 모든 플레이어를 그린다)
    for (const p of players) {
      if ((p.swordMark || 0) <= 0) continue;
      const cx = p.x, cy = p.y - p.h / 2;
      const k = p.swordMark / CHAMP10.attack.markTime;
      ctx.globalAlpha = 0.5 + 0.4 * k;
      ctx.strokeStyle = SWORD10.red;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy - 26); ctx.lineTo(cx + 26, cy + 26);
      ctx.moveTo(cx + 26, cy - 26); ctx.lineTo(cx - 26, cy + 26);
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = SWORD10.red;
      ctx.font = 'bold 12px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`검흔 ${p.swordMark.toFixed(1)}`, cx, p.y - p.h - 22);
    }
    for (const f of players) {
      if (f.kit !== this) continue;
      // 연격 표시 (일반 공격 적중 수 3칸)
      const cx = f.x, cy = f.y - f.h - 34;
      for (let i = 0; i < CHAMP10.attack.hitsForCrit; i++) {
        ctx.globalAlpha = i < f.traitHits ? 1 : 0.35;
        ctx.fillStyle = i < f.traitHits ? SWORD10.gold : SWORD10.dark;
        const px = cx + (i - 1) * 12;
        ctx.beginPath();
        ctx.moveTo(px, cy - 5); ctx.lineTo(px + 5, cy); ctx.lineTo(px, cy + 5); ctx.lineTo(px - 5, cy);
        ctx.closePath();
        ctx.fill();
      }
      // 치명타 표시
      for (const p of f.fx) {
        if (p.type !== 'crit') continue;
        const k = p.life / p.max, t = 1 - k;
        ctx.globalAlpha = k * 0.9;
        ctx.strokeStyle = SWORD10.red;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 20 + 40 * t, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = SWORD10.red;
        ctx.font = 'bold 16px Pretendard, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('치명타!', p.x, p.y - 24 - 24 * t);
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  onQHit() {},

  status(f) {
    const parts = [];
    if (f.hidden) parts.push('은신');
    if (f.eOn) parts.push('회복 중');
    if (f.eLock > 0) parts.push(`스킬 잠금 ${f.eLock.toFixed(1)}s`);
    if (f.selfSlow > 0) parts.push(`둔화 ${f.selfSlow.toFixed(1)}s`);
    if (f.swordMark > 0) parts.push(`검흔 ${f.swordMark.toFixed(1)}s`);
    if (f.traitHits > 0) parts.push(`연격 ${f.traitHits}/${CHAMP10.attack.hitsForCrit}`);
    return parts.join('  ');
  },
};

ChampionKit.register(Sword);
