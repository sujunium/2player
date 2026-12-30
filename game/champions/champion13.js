// champion13.js — 서부의 총잡이 (리볼버 탄창형). 수치는 CHAMP13에서 수정
const CHAMP13 = {
  maxHp: 90, w: 48, h: 64, moveSpeed: 230, jumpV: -760,
  ammoMax: 12,
  reloadHold: 0.3,
  reloadPer: 0.4,
  attack: { damage: 3, cd: 0.18, speed: 900, size: 6, range: 700, kb: { x: 120, y: -40 } },
  q: { cd: 6, speed: 620, duration: 0.18, ammoGain: 3 },
  e: { cd: 12, interval: 0.055, damageBonus: 1 },
  ult: { cd: 30, aimTime: 2, speed: 1800, damage: 12, turn: 10, range: 2000, size: 8, kb: { x: 260, y: -120 } },
};

const Gunslinger = {
  name: '서부의 총잡이',
  info: `리볼버 탄창형 · 체력 ${CHAMP13.maxHp}`,
  details() {
    const C = CHAMP13;
    return [
      `특성: 탄창 ${C.ammoMax}발 · 일반공격 1발 소모 · Q로 ${C.q.ammoGain}발 보충`,
      `공격: 리볼버 사격 · 피해 ${C.attack.damage} · 쿨 ${C.attack.cd}초`,
      `Q: 백스텝 리로드 · 탄환 ${C.q.ammoGain}발 보충 · 쿨 ${C.q.cd}초`,
      `E: 리드 스톰 · 짝수 탄환 필요 · 개당 피해 ${C.attack.damage + C.e.damageBonus}`,
      `S: 데드아이 · 조준 ${C.ult.aimTime}초 · 피해 ${C.ult.damage}`,
    ];
  },
  reset() {},

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP13, {
      stun: 0,
      ammo: CHAMP13.ammoMax,
      reload: null,
      reloadHold: 0,
      leadStorm: null,
      deadEye: null,
      backstep: null,
      shots: [],
      fx: [],
      casings: [],
    });
  },

  speed(f, enemy) {
    if (f.backstep && f.backstep.timer > 0) return 0;
    let mult = 1;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP13.moveSpeed * mult;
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

  cast(f, input, enemy) {
    const C = CHAMP13;

    if (f.reload && (input.attack || input.skillQ || input.skillE || input.ultimate)) {
      f.reload = null;
      f.reloadHold = 0;
    }

    if (f.leadStorm || f.deadEye) {
      // 연사/조준 중에는 일반 사격을 받지 않는다
    } else if (input.attack && f.cd.attack <= 0 && f.ammo > 0) {
      f.cd.attack = C.attack.cd;
      this.fireBullet(f, C.attack.damage);
      f.ammo = Math.max(0, f.ammo - 1);
    }

    if (input.skillQ && f.cd.q <= 0 && !f.backstep && !f.leadStorm && !f.deadEye) {
      f.cd.q = C.q.cd;
      f.backstep = { timer: C.q.duration, max: C.q.duration };
      f.ammo = Math.min(C.ammoMax, f.ammo + C.q.ammoGain);
      f.reload = null;
      f.reloadHold = 0;
      Effects.dust(f.x, f.y, 8);
    }

    if (input.skillE && f.cd.e <= 0 && !f.leadStorm && !f.deadEye && f.ammo > 0) {
      f.cd.e = C.e.cd;
      f.leadStorm = { left: f.ammo, timer: 0, interval: C.e.interval, damage: C.attack.damage + C.e.damageBonus };
      f.ammo = 0;
      f.reload = null;
      f.reloadHold = 0;
    }

    if (input.ultimate && f.cd.ult <= 0 && !f.deadEye && !f.leadStorm) {
      f.cd.ult = C.ult.cd;
      f.deadEye = { phase: 'aim', timer: C.ult.aimTime, max: C.ult.aimTime };
      f.reload = null;
      f.reloadHold = 0;
    }
  },

  tick(f, enemy, dt, input = {}) {
    const C = CHAMP13;
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);

    // 리드 스톰 연사
    if (f.leadStorm) {
      const ls = f.leadStorm;
      ls.timer -= dt;
      if (ls.timer <= 0 && ls.left > 0) {
        this.fireBullet(f, ls.damage, (Math.random() * 8 - 4), 1.5);
        ls.left--;
        ls.timer = ls.interval;
      }
      if (ls.left <= 0) f.leadStorm = null;
    }

    // 데드아이 조준/발사
    if (f.deadEye) {
      const de = f.deadEye;
      if (de.phase === 'aim') {
        de.timer -= dt;
        if (de.timer <= 0) {
          de.phase = 'fired';
          this.fireUltBullet(f, enemy);
        }
      }
      if (de.phase === 'fired') f.deadEye = null;
    }

    // 백스텝
    if (f.backstep) {
      const bs = f.backstep;
      bs.timer -= dt;
      if (bs.timer > 0) {
        f.kx = -f.facing * C.q.speed;
        if (Math.random() < 0.35) {
          f.fx.push({ type: 'afterimage', x: f.x, y: f.y, facing: f.facing, life: 0.18, max: 0.18 });
        }
      } else {
        Effects.dust(f.x, f.y, 10);
        f.backstep = null;
      }
    }

    // 장전 취소 조건
    if (f.reload && !f.reload.completing && input.attack) {
      f.reload = null;
      f.reloadHold = 0;
    }

    // 장전 처리
    if (f.reload) {
      if (f.reload.completing) {
        f.reload.completeTimer -= dt;
        if (f.reload.completeTimer <= 0) f.reload = null;
      } else {
        if (!input.attackHeld) {
          f.reload = null;
          f.reloadHold = 0;
        } else if (input.skillQ || input.skillE || input.ultimate) {
          f.reload = null;
          f.reloadHold = 0;
        } else {
          f.reload.progress += dt / C.reloadPer;
          if (f.reload.progress >= 1) {
            f.ammo = Math.min(C.ammoMax, f.ammo + 1);
            f.reload.progress = 0;
            if (f.ammo >= C.ammoMax) {
              f.reload.completing = true;
              f.reload.active = false;
              f.reload.completeTimer = 0.25;
              f.reload.progress = 1;
            }
          }
        }
      }
    } else {
      if (input.attackHeld && !f.leadStorm && !f.deadEye && !f.backstep) {
        if (f.ammo <= 0) {
          f.reload = { active: true, progress: 0, completing: false, completeTimer: 0 };
          f.reloadHold = 0;
        } else {
          f.reloadHold += dt;
          if (f.reloadHold >= C.reloadHold) {
            f.reload = { active: true, progress: 0, completing: false, completeTimer: 0 };
            f.reloadHold = 0;
          }
        }
      } else {
        f.reloadHold = 0;
      }
    }
  },

  fireBullet(f, damage, spreadDeg = 0, sizeMult = 1) {
    const C = CHAMP13;
    const c = this.center(f);
    const x = c.x + f.facing * 22;
    const y = c.y;
    const baseAng = f.facing === 1 ? 0 : Math.PI;
    const ang = baseAng + (spreadDeg * Math.PI / 180);
    f.shots.push({
      kind: "bullet", owner: f, x, y, w: C.attack.size * sizeMult, h: C.attack.size * sizeMult,
      vx: Math.cos(ang) * C.attack.speed, vy: Math.sin(ang) * C.attack.speed, speed: C.attack.speed,
      left: C.attack.range, damage, kb: C.attack.kb, trail: [],
    });
    f.fx.push({ type: 'muzzle', x, y, dir: f.facing, life: 0.07, max: 0.07 });
    f.fx.push({ type: 'smoke', x, y, dir: f.facing, vx: f.facing * 30, vy: -15, life: 0.22, max: 0.22, size: 6 });
    f.casings.push({
      x: f.x - f.facing * 6, y: f.y - f.h + 8,
      vx: -f.facing * (40 + Math.random() * 60), vy: -100 - Math.random() * 80,
      rot: Math.random() * Math.PI, spin: (Math.random() - 0.5) * 18,
      life: 0.9, max: 0.9,
    });
  },

  fireUltBullet(f, enemy) {
    const C = CHAMP13;
    const c = this.center(f);
    const t = this.center(enemy);
    const dx = t.x - c.x, dy = t.y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    f.shots.push({
      kind: 'deadeye', owner: f, x: c.x + f.facing * 22, y: c.y,
      w: C.ult.size, h: C.ult.size,
      vx: (dx / d) * C.ult.speed, vy: (dy / d) * C.ult.speed, speed: C.ult.speed,
      left: C.ult.range, damage: C.ult.damage, kb: C.ult.kb, homing: false,
      turn: C.ult.turn, trail: [], target: enemy,
    });
    f.fx.push({ type: 'muzzle', x: c.x + f.facing * 22, y: c.y, dir: f.facing, life: 0.12, max: 0.12, big: true });
    Effects.shakeReq = Math.max(Effects.shakeReq, 8);
  },

  updateAttack() {},

  updateShots(players, dt) {
    const b = World.map.bounds;
    for (const f of players) {
      if (f.kit !== this) continue;
      const enemy = players.find(p => p !== f);
      f.shots = f.shots.filter(s => this.stepShot(f, s, enemy, b, dt));
    }
  },

  stepShot(f, s, enemy, b, dt) {
    if (s.homing) {
      const target = s.target || enemy;
      const tx = target.x, ty = target.y - target.h / 2;
      const want = Math.atan2(ty - s.y, tx - s.x);
      let ang = Math.atan2(s.vy, s.vx);
      let diff = want - ang;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = (s.turn || CHAMP13.ult.turn) * dt;
      ang += Math.max(-turn, Math.min(turn, diff));
      s.vx = Math.cos(ang) * s.speed;
      s.vy = Math.sin(ang) * s.speed;
    }
    const step = Math.min(s.speed * dt, s.left);
    s.left -= step;
    const k = step / s.speed;
    s.x += s.vx * k;
    s.y += s.vy * k;
    s.trail.unshift({ x: s.x, y: s.y });
    if (s.trail.length > 8) s.trail.pop();

    const box = { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h };
    if (Coords.overlap(box, Coords.box(enemy))) {
      this.damage(enemy, s.damage);
      const sign = s.vx >= 0 ? 1 : -1;
      this.knockback(enemy, s.kb, sign);
      f.fx.push({ type: 'flash', x: s.x, y: s.y, life: 0.15, max: 0.15 });
      Effects.spark(enemy.x, enemy.y - enemy.h / 2, f.color, sign);
      Effects.shakeReq = Math.max(Effects.shakeReq, 4);
      return false;
    }
    if (s.left <= 1e-6) return false;
    if (s.x < b.x - 60 || s.x > b.x + b.w + 60 || s.y < b.y - 220 || s.y > b.y + b.h + 220) return false;
    return true;
  },

  updateFx(dt, players) {
    if (!players) return;
    for (const f of players) {
      if (f.kit !== this) continue;
      f.fx = f.fx.filter(p => {
        if (p.type === 'smoke') {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 20 * dt;
        }
        return (p.life -= dt) > 0;
      });
      f.casings = f.casings.filter(c => {
        c.vy += 1200 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.spin * dt;
        c.life -= dt;
        if (c.vy > 0) {
          for (const p of World.map.platforms) {
            if (c.x > p.x && c.x < p.x + p.w && c.y >= p.y && c.y - 6 <= p.y) {
              c.y = p.y;
              c.vy = -c.vy * 0.35;
              c.vx *= 0.6;
              c.spin *= 0.6;
              if (Math.abs(c.vy) < 30) c.vy = 0;
            }
          }
        }
        const bb = World.map.bounds;
        if (c.y > bb.y + bb.h + 40) return false;
        if (c.x < bb.x - 40 || c.x > bb.x + bb.w + 40) return false;
        return c.life > 0;
      });
    }
  },

  drawUnder() {},

  drawOver(ctx, f) {
    const C = CHAMP13;
    if (!f.reload) return;
    const cx = f.x, cy = f.y - f.h / 2, r = 26;
    const progress = f.reload.completing ? 1 : Math.min(1, f.reload.progress);
    ctx.save();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = f.color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${f.ammo} / ${C.ammoMax}`, cx, cy);
    ctx.restore();
  },

  drawShots(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;
      for (const s of f.shots) {
        if (s.trail && s.trail.length) {
          ctx.globalAlpha = 0.35;
          ctx.strokeStyle = f.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(s.trail[s.trail.length - 1].x, s.trail[s.trail.length - 1].y);
          for (let i = s.trail.length - 2; i >= 0; i--) ctx.lineTo(s.trail[i].x, s.trail[i].y);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = '#EAECF0';
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(2, s.w / 2), 0, Math.PI * 2);
        ctx.fill();
        if (s.kind === 'deadeye') {
          ctx.strokeStyle = f.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.w, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      if (f.deadEye && f.deadEye.phase === 'aim') {
        const enemy = players.find(p => p !== f);
        if (enemy) {
          const cx = enemy.x, cy = enemy.y - enemy.h / 2;
          const r = 34;
          const de = f.deadEye;
          const prog = 1 - (de.timer / de.max);
          ctx.strokeStyle = f.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx - 10, cy); ctx.lineTo(cx + 10, cy);
          ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy + 10);
          ctx.stroke();
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(cx, cy, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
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
        const k = p.life / p.max;
        const t = 1 - k;
        if (p.type === 'muzzle') {
          const len = p.big ? 18 : 12;
          ctx.globalAlpha = k;
          ctx.fillStyle = '#ffd43b';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.dir * len, p.y - len * 0.5);
          ctx.lineTo(p.x + p.dir * len, p.y + len * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (p.type === 'smoke') {
          ctx.globalAlpha = k * 0.55;
          ctx.fillStyle = '#9aa0a6';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 + 0.6 * t), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (p.type === 'afterimage') {
          ctx.globalAlpha = 0.22 * k;
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y - f.h / 2, f.h / 2 - 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (p.type === 'flash') {
          ctx.globalAlpha = k;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 18 * (1 + 2 * t), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      for (const c of f.casings) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, c.life / c.max);
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = '#b5a642';
        ctx.fillRect(-3, -2, 6, 4);
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  status(f) {
    const parts = [];
    parts.push(`탄 ${f.ammo}/${CHAMP13.ammoMax}`);
    if (f.reload) parts.push(f.reload.completing ? '장전 완료' : '장전 중');
    if (f.leadStorm) parts.push('리드 스톰');
    if (f.deadEye) parts.push('데드아이 조준');
    if (f.backstep && f.backstep.timer > 0) parts.push('백스텝');
    return parts.join('  ');
  },
};

ChampionKit.register(Gunslinger);
