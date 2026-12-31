// champion7.js — 협객 (검기/발도형). 수치는 CHAMP12에서 수정
const CHAMP12 = {
  maxHp: 100, w: 48, h: 64,
  moveSpeed: 220, jumpV: -760,
  critChance: 0.30, critMult: 1.3,
  attack: { damage: 3, cd: 0.3, active: 0.12, kb: { x: 200, y: -150 },
            box: { x: 16, y: -22, w: 54, h: 44 } },
  enhanced: { damage: 6, cd: 0.3, active: 0.12, dash: 2600, kb: { x: 300, y: -200 },
              box: { x: 20, y: -22, w: 60, h: 44 } },
  q: {
    cd: 7, duration: 0.1, successCd: 2,
    counterSpeed: 1800, counterRange: 1200, counterSize: 18, counterDamage: 6,
    counterKb: { x: 260, y: -150 },
    meleeStun: 1.0, meleeDamage: 5,
    shieldRadius: 42,
  },
  e: {
    cd: 10, speed: 1050, range: 540,
    w: 76, h: 170,
    damage: 6, kb: { x:0, y: 0 },
  },
  ult: {
    minCd: 4, maxCd: 24,
    maxCharge: 1.5,
    minDist: 140, maxDist: 720,
    minDamage: 8, maxDamage: 28,
    slashHalfH: 48,
    kb: { x: 340, y: -180 },
    chargeMoveMult: 0.15,
  },
};

const Hermit = {
  name: '협객',
  info: '검기/발도형 · 체력 100',
  details() {
    const C = CHAMP12;
    return [
      `공격: 크게 베기 · 피해 ${C.attack.damage} (치명타 ${Math.round(C.critChance * 100)}%)`,
      `검기 3스택 시 공격이 돌진 베기로 변경`,
      `Q: 발도 상태 ${C.q.duration}초 · 근접 피격 시 적 기절 ${C.q.meleeStun}초/피해 ${C.q.meleeDamage} · 투사체 반격 발사체(피해 ${C.q.counterDamage}) + Q쿨 최대 ${C.q.successCd}초`,
      `E: 검기 발사 · 피해 ${C.e.damage}`,
      `S: 차징 후 점멸 돌진 베기 · 거리/피해(${C.ult.minDamage}~${C.ult.maxDamage})/쿨타임(${C.ult.minCd}~${C.ult.maxCd}초) 차징 비례`,
    ];
  },

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP12, {
      stacks: 0, empowered: false, qShield: 0, invisible: false,
      _qMeleeCountered: false, _countering: false,
      ultCharging: false, ultCharge: 0, ultSlashFx: null,
    });
  },

  speed(f, enemy) {
    let mult = 1;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    if (f.ultCharging) mult *= CHAMP12.ult.chargeMoveMult;
    return CHAMP12.moveSpeed * mult;
  },

  center(f) { return { x: f.x, y: f.y - f.h / 2 }; },

  aim(f, input) {
    const h = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const sign = h || f.facing;
    if (input.up) return { type: h ? 'diag' : 'up', sign };
    return { type: 'side', sign };
  },

  hitbox(f) {
    const a = f.attack;
    const cfg = (a && a.empowered) ? CHAMP12.enhanced : CHAMP12.attack;
    const b = cfg.box;
    const c = this.center(f);
    const type = a ? a.type : 'side';
    const sign = a ? a.sign : f.facing;
    let x = c.x + b.x;
    if (type !== 'up' && sign < 0) x = c.x - b.x - b.w;
    return { x, y: c.y + b.y, w: b.w, h: b.h };
  },

  damage(target, amount) {
    if (Math.random() < CHAMP12.critChance) amount *= CHAMP12.critMult;
    const absorbed = Math.min(target.shield, amount);
    target.shield -= absorbed;
    target.hp = Math.max(0, target.hp - (amount - absorbed));
  },

  knockback(target, kb, sign, mult = 1) {
    target.kx = kb.x * sign * mult;
    target.vy = kb.y * mult;
    target.onGround = false;
  },

  cast(f, input, enemy) {
    const C = CHAMP12;
    if (input.attack && f.cd.attack <= 0 && !f.attack) {
      f.cd.attack = C.attack.cd;
      const emp = !!f.empowered;
      if (emp) f.cd.attack = C.enhanced.cd;
      f.attack = { ...this.aim(f, input), time: emp ? C.enhanced.active : C.attack.active, hit: false, empowered: emp };
      Effects.slash(f);
      if (emp) f.kx = f.facing * C.enhanced.dash;
    }

    if (input.skillQ && f.cd.q <= 0) {
      f.cd.q = C.q.cd;
      f.qShield = C.q.duration;
      f._qMeleeCountered = false;
    }

    if (input.skillE && f.cd.e <= 0) {
      f.cd.e = C.e.cd;
      const c = this.center(f);
      f.shots.push({
        kind: 'esword', owner: f, sign: f.facing,
        cx: c.x + f.facing * 26, cy: c.y, w: C.e.w, h: C.e.h,
        vx: f.facing * C.e.speed, vy: 0, speed: C.e.speed,
        left: C.e.range, maxRange: C.e.range,
        damage: C.e.damage, kb: C.e.kb, trail: [],
      });
      Effects.spark(c.x + f.facing * 20, c.y, '#FFFFFF', f.facing);
      Effects.spark(c.x + f.facing * 24, c.y, f.color, f.facing);
      Effects.shakeReq = Math.max(Effects.shakeReq, 3);
    }

    if (input.ultimate && f.cd.ult <= 0 && !f.ultCharging) {
      f.ultCharging = true;
      f.ultCharge = 0;
    } else if (f.ultCharging && !input.ultimateHeld) {
      this.releaseUlt(f, enemy);
    }
  },

  fireCounterShot(f, enemy, originX, originY) {
    const ec = this.center(enemy);
    const dx = ec.x - originX;
    const dy = ec.y - originY;
    const d = Math.hypot(dx, dy) || 1;
    const speed = CHAMP12.q.counterSpeed;
    f.shots.push({
      kind: 'qCounter', owner: f, sign: dx >= 0 ? 1 : -1,
      cx: originX, cy: originY, w: CHAMP12.q.counterSize, h: CHAMP12.q.counterSize,
      vx: (dx / d) * speed, vy: (dy / d) * speed, speed,
      left: CHAMP12.q.counterRange, damage: CHAMP12.q.counterDamage,
      kb: CHAMP12.q.counterKb, trail: [],
    });
  },

  onIncomingDamage(f, amount, attacker) {
    if (f.qShield <= 0 || f._countering) return false;

    f.cd.q = Math.min(f.cd.q, CHAMP12.q.successCd);
    const c = this.center(f);

    if (f._damageSource === 'projectile') {
      if (attacker && attacker !== f) {
        this.fireCounterShot(f, attacker, c.x, c.y);
      }
      Effects.spark(c.x, c.y, f.color, f.facing);
      return true;
    }

    // 근접(비-투사체) 공격 발도: 적에게 기절 + 일정 피해 (동일 발도 중 1회)
    // 상대의 발도 반격 피해끼리는 맞반격(역피해/재귀)하지 않고 피해만 차단한다
    if (attacker && attacker._countering) return true;
    if (!f._qMeleeCountered) {
      f._qMeleeCountered = true;
      if (attacker && attacker !== f) {
        attacker.stun = Math.max(attacker.stun || 0, CHAMP12.q.meleeStun);
        f._countering = true;
        try {
          this.damage(attacker, CHAMP12.q.meleeDamage);
        } finally {
          f._countering = false;
        }
        Effects.spark(attacker.x, attacker.y - attacker.h / 2, '#FFD43B', f.facing);
        Effects.shakeReq = Math.max(Effects.shakeReq, 5);
      }
    }
    return true;
  },

  hasGroundBelow(x, footY, halfW) {
    const platforms = (World.map && World.map.platforms) || [];
    const checkHalf = Math.max(4, halfW * 0.6);
    return platforms.some(p =>
      x + checkHalf > p.x && x - checkHalf < p.x + p.w && p.y >= footY - 8
    );
  },

  resolveUltLanding(f, startX, targetX) {
    const halfW = f.w / 2;
    const footY = f.y;
    if (this.hasGroundBelow(targetX, footY, halfW)) return targetX;

    const dir = targetX >= startX ? 1 : -1;
    const dist = Math.abs(targetX - startX);
    const step = 8;
    for (let d = step; d < dist; d += step) {
      const cx = targetX - dir * d;
      if (this.hasGroundBelow(cx, footY, halfW)) return cx;
    }
    return startX;
  },

  releaseUlt(f, enemy) {
    const C = CHAMP12.ult;
    const t = Math.max(0, Math.min(1, (f.ultCharge || 0) / C.maxCharge));
    const dist = C.minDist + (C.maxDist - C.minDist) * t;
    const dmg = Math.round(C.minDamage + (C.maxDamage - C.minDamage) * t);
    const cd = C.minCd + (C.maxCd - C.minCd) * t;

    f.ultCharging = false;
    f.ultCharge = 0;
    f.cd.ult = cd;

    const startX = f.x;
    const centerY = f.y - f.h / 2;
    const sign = f.facing;
    const b = World.map.bounds;
    const endX = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, startX + sign * dist));
    const landX = this.resolveUltLanding(f, startX, endX);

    f.x = landX;
    f.vx = 0;
    f.kx = 0;
    f.invuln = Math.max(f.invuln || 0, 0.12);

    const minX = Math.min(startX, endX) - enemy.w * 0.25;
    const maxX = Math.max(startX, endX) + enemy.w * 0.25;
    const slashBox = {
      x: minX,
      y: centerY - C.slashHalfH,
      w: maxX - minX,
      h: C.slashHalfH * 2,
    };
    if (Coords.overlap(slashBox, Coords.box(enemy))) {
      this.damage(enemy, dmg);
      this.knockback(enemy, C.kb, sign, 0.8 + 0.5 * t);
      Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#FFD43B', sign);
      Effects.shakeReq = Math.max(Effects.shakeReq, 4 + 8 * t);
      if (typeof Effects !== 'undefined') Effects.hitstop = Math.max(Effects.hitstop || 0, 0.04 + 0.05 * t);
    }

    f.ultSlashFx = {
      x1: startX, y1: centerY, x2: endX, y2: centerY, landX,
      life: 0.35, max: 0.35, ratio: t, sign, h: f.h, w: f.w, color: f.color,
    };
  },

  tick(f, enemy, dt) {
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);
    f.qShield = Math.max(0, f.qShield - dt);
    f.invisible = false;

    if (f.ultCharging) {
      f.ultCharge = Math.min(CHAMP12.ult.maxCharge, (f.ultCharge || 0) + dt);
    }
    if (f.ultSlashFx) {
      f.ultSlashFx.life -= dt;
      if (f.ultSlashFx.life <= 0) f.ultSlashFx = null;
    }

    // Q 발도 상태(원형 보호막 이펙트): 적 투사체 차단 -> 고속 반격 발사체 발사 + Q 쿨타임 단축
    if (f.qShield > 0) {
      const c = this.center(f);
      const r = CHAMP12.q.shieldRadius;
      enemy.shots = (enemy.shots || []).filter(s => {
        const sx = (s.cx != null) ? s.cx - s.w / 2 : s.x;
        const sy = (s.cy != null) ? s.cy - s.h / 2 : s.y;
        const closestX = Math.max(sx, Math.min(c.x, sx + s.w));
        const closestY = Math.max(sy, Math.min(c.y, sy + s.h));
        const distSq = (c.x - closestX) ** 2 + (c.y - closestY) ** 2;
        if (distSq > r * r) return true;

        f.cd.q = Math.min(f.cd.q, CHAMP12.q.successCd);
        this.fireCounterShot(f, enemy, c.x, c.y);

        Effects.spark(sx + s.w / 2, sy + s.h / 2, f.color, 1);
        return false;
      });
    }
  },

  updateAttack(f, enemy, dt) {
    const a = f.attack;
    if (!a) return;
    if (!a.hit && Coords.overlap(this.hitbox(f), Coords.box(enemy))) {
      a.hit = true;
      const dmg = a.empowered ? CHAMP12.enhanced.damage : CHAMP12.attack.damage;
      const kb = a.empowered ? CHAMP12.enhanced.kb : CHAMP12.attack.kb;
      this.damage(enemy, dmg);
      this.knockback(enemy, kb, a.sign);
      Effects.spark(enemy.x, enemy.y - enemy.h / 2, f.color, a.sign);
      if (!a.empowered) {
        f.stacks = (f.stacks || 0) + 1;
        if (f.stacks >= 3) f.empowered = true;
      } else {
        f.stacks = 0;
        f.empowered = false;
      }
    }
    a.time -= dt;
    if (a.time <= 1e-6) {
      if (!a.hit) {
        f.stacks = 0;
        f.empowered = false;
      }
      f.attack = null;
    }
  },

  updateShots(players, dt) {
    const b = World.map.bounds;
    for (const f of players) {
      if (f.kit !== this) continue;
      const enemy = players.find(p => p !== f);
      f.shots = f.shots.filter(s => {
        const step = Math.min(s.speed * dt, s.left);
        s.left -= step;
        const k = step / s.speed;
        s.cx += s.vx * k;
        s.cy += s.vy * k;
        if (s.kind === 'qCounter') {
          s.trail.unshift({ x: s.cx, y: s.cy });
          if (s.trail.length > 6) s.trail.pop();
        } else if (s.kind === 'esword') {
          s.trail.unshift({ x: s.cx, y: s.cy });
          if (s.trail.length > 7) s.trail.pop();
        }
        const box = { x: s.cx - s.w / 2, y: s.cy - s.h / 2, w: s.w, h: s.h };
        if (Coords.overlap(box, Coords.box(enemy))) {
          this.damage(enemy, s.damage);
          this.knockback(enemy, s.kb, s.sign);
          Effects.spark(enemy.x, enemy.y - enemy.h / 2, f.color, s.sign);
          if (s.kind === 'esword') {
            Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#FFFFFF', s.sign);
            Effects.shakeReq = Math.max(Effects.shakeReq, 5);
          }
          return false;
        }
        if (s.left <= 1e-6) return false;
        if (s.cx < b.x - 60 || s.cx > b.x + b.w + 60 ||
            s.cy < b.y - 220 || s.cy > b.y + b.h + 220) return false;
        return true;
      });
    }
  },

  updateFx() {},

  drawUnder(ctx, f) {},

  drawOver(ctx, f) {
    if (f.qShield > 0) {
      const c = this.center(f);
      const r = CHAMP12.q.shieldRadius;
      ctx.save();
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.fillStyle = f.color;
      ctx.globalAlpha = 0.14;
      ctx.fill();
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // 궁극기 차징 표시: 예상 돌진 거리선 + 차징 게이지
    if (f.ultCharging) {
      const C = CHAMP12.ult;
      const t = Math.max(0, Math.min(1, (f.ultCharge || 0) / C.maxCharge));
      const c = this.center(f);
      const dist = C.minDist + (C.maxDist - C.minDist) * t;
      const b = World.map.bounds;
      const endX = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x + f.facing * dist));
      const landX = this.resolveUltLanding(f, f.x, endX);
      const chargeColor = t > 0.75 ? '#FF6B6B' : t > 0.4 ? '#FFD43B' : f.color;

      ctx.save();
      // 베기 전체 예상 경로 점선
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = chargeColor;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(endX, c.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // 베기 끝점 마커
      ctx.beginPath();
      ctx.arc(endX, c.y, 7 + 5 * t, 0, Math.PI * 2);
      ctx.stroke();

      // 허공 보정 시 실제 안전 착지 지점 표시
      if (Math.abs(landX - endX) > 1) {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = chargeColor;
        ctx.beginPath();
        ctx.arc(landX, c.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 캐릭터 주변 응축 오라
      ctx.globalAlpha = 0.35 + 0.35 * t;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 28 + 14 * (1 - t), 0, Math.PI * 2);
      ctx.stroke();

      // 머리 위 차징 게이지
      const gw = 56, gh = 6;
      const gx = f.x - gw / 2;
      const gy = f.y - f.h - 28;
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.fillStyle = chargeColor;
      ctx.fillRect(gx, gy, gw * t, gh);
      ctx.restore();
    }

    // 궁극기 점멸 돌진 베기 이펙트
    if (f.ultSlashFx) {
      const fx = f.ultSlashFx;
      const a = Math.max(0, fx.life / fx.max);
      const t = fx.ratio;
      ctx.save();
      // 잔상 실루엣 (실제 착지 지점 기준)
      const landX = fx.landX ?? fx.x2;
      const ghosts = 4;
      for (let i = 0; i < ghosts; i++) {
        const p = i / ghosts;
        const gx = fx.x1 + (landX - fx.x1) * p;
        ctx.globalAlpha = a * 0.25 * (0.4 + 0.6 * p);
        ctx.fillStyle = fx.color;
        ctx.fillRect(gx - fx.w / 2, fx.y1 - fx.h / 2, fx.w, fx.h);
      }
      // 발도 일섬 궤적
      ctx.globalAlpha = a * 0.95;
      ctx.strokeStyle = t > 0.75 ? '#FF6B6B' : '#FFD43B';
      ctx.lineWidth = (14 + 18 * t) * a;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx.x1, fx.y1);
      ctx.lineTo(fx.x2, fx.y2);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = (4 + 6 * t) * a;
      ctx.beginPath();
      ctx.moveTo(fx.x1, fx.y1);
      ctx.lineTo(fx.x2, fx.y2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = f.color;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`검기 ${f.stacks || 0}${f.empowered ? ' (강화)' : ''}`, f.x, f.y - f.h - 8);
    ctx.restore();
  },

  drawShots(ctx, players) {
    for (const f of players) {
      if (f.kit !== this) continue;
      for (const s of f.shots) {
        if (s.kind === 'qCounter') {
          if (s.trail.length > 1) {
            ctx.save();
            ctx.globalAlpha = 0.55;
            ctx.strokeStyle = '#FFD43B';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(s.trail[s.trail.length - 1].x, s.trail[s.trail.length - 1].y);
            for (let i = s.trail.length - 2; i >= 0; i--) ctx.lineTo(s.trail[i].x, s.trail[i].y);
            ctx.stroke();
            ctx.restore();
          }
          const ang = Math.atan2(s.vy, s.vx);
          ctx.save();
          ctx.translate(s.cx, s.cy);
          ctx.rotate(ang);
          ctx.fillStyle = '#FFF3BF';
          ctx.strokeStyle = '#FFD43B';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(s.w * 0.85, 0);
          ctx.lineTo(-s.w * 0.65, -s.h * 0.32);
          ctx.lineTo(-s.w * 0.35, 0);
          ctx.lineTo(-s.w * 0.65, s.h * 0.32);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          continue;
        }
        // E스킬: 크고 시원한 프로시저럴 초승달 검기 이펙트
        const rangeRatio = s.maxRange ? s.left / s.maxRange : 1;
        const fade = rangeRatio < 0.18 ? Math.max(0, rangeRatio / 0.18) : 1;
        const hw = s.w * 0.5;
        const hh = s.h * 0.5;

        const traceCrescent = (cx, cy, wHalf, hHalf, thick) => {
          ctx.beginPath();
          ctx.moveTo(cx - wHalf * 0.55, cy - hHalf);
          ctx.quadraticCurveTo(cx + wHalf * 1.15, cy, cx - wHalf * 0.55, cy + hHalf);
          ctx.quadraticCurveTo(cx + wHalf * (0.45 - thick), cy, cx - wHalf * 0.55, cy - hHalf);
          ctx.closePath();
        };

        // 1) 잔상 트레일
        if (s.trail && s.trail.length > 1) {
          for (let i = s.trail.length - 1; i >= 1; i--) {
            const p = 1 - i / s.trail.length;
            const tr = s.trail[i];
            ctx.save();
            ctx.translate(tr.x, tr.y);
            if (s.sign < 0) ctx.scale(-1, 1);
            ctx.globalAlpha = fade * p * 0.24;
            ctx.fillStyle = f.color;
            traceCrescent(0, 0, hw * (0.78 + 0.22 * p), hh * (0.86 + 0.14 * p), 0.34);
            ctx.fill();
            ctx.restore();
          }
        }

        // 2) 본체 초승달 검기 + 외곽 오라 + 코어 엣지 + 바람 궤적선
        ctx.save();
        ctx.translate(s.cx, s.cy);
        if (s.sign < 0) ctx.scale(-1, 1);

        // 외곽 글로우
        ctx.globalAlpha = fade * 0.38;
        ctx.fillStyle = f.color;
        traceCrescent(-2, 0, hw * 1.24, hh * 1.1, 0.48);
        ctx.fill();

        // 메인 검기 그라데이션 본체
        ctx.globalAlpha = fade * 0.94;
        const grad = ctx.createLinearGradient(-hw * 0.8, 0, hw * 1.1, 0);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        grad.addColorStop(0.45, f.color);
        grad.addColorStop(0.82, '#E6FCFF');
        grad.addColorStop(1, '#FFFFFF');
        ctx.fillStyle = grad;
        traceCrescent(0, 0, hw * 1.05, hh, 0.42);
        ctx.fill();

        // 선명한 앞날 하이라이트
        ctx.globalAlpha = fade;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-hw * 0.55, -hh);
        ctx.quadraticCurveTo(hw * 1.15, 0, -hw * 0.55, hh);
        ctx.stroke();

        // 바람을 가르는 속도선
        ctx.globalAlpha = fade * 0.65;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        const streaks = [
          { y: -hh * 0.58, len: hw * 1.7, x: -hw * 0.1 },
          { y: -hh * 0.22, len: hw * 2.2, x: hw * 0.15 },
          { y: hh * 0.18, len: hw * 2.0, x: hw * 0.1 },
          { y: hh * 0.56, len: hw * 1.6, x: -hw * 0.15 },
        ];
        for (const st of streaks) {
          ctx.beginPath();
          ctx.moveTo(st.x, st.y);
          ctx.lineTo(st.x - st.len, st.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  },

  drawFx() {},

  status(f) {
    const parts = [];
    if (f.qShield > 0) parts.push(`발도 ${f.qShield.toFixed(2)}`);
    if (f.ultCharging) parts.push(`차징 ${Math.round(((f.ultCharge || 0) / CHAMP12.ult.maxCharge) * 100)}%`);
    if (f.empowered) parts.push('강화 준비');
    return parts.join('  ');
  },
};

ChampionKit.register(Hermit);
