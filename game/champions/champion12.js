const HERMIT_E_IMG = new Image();
HERMIT_E_IMG.src = 'asset/검기.png';

// champion7.js — 은둔고수 (검기/발도형). 수치는 CHAMP12에서 수정
const CHAMP12 = {
  maxHp: 100, w: 48, h: 64,
  moveSpeed: 220, jumpV: -760,
  critChance: 0.30, critMult: 1.3,
  attack: { damage: 3, cd: 0.3, active: 0.12, kb: { x: 200, y: -150 },
            box: { x: 16, y: -22, w: 54, h: 44 } },
  enhanced: { damage: 6, cd: 0.3, active: 0.12, dash: 2600, kb: { x: 300, y: -200 },
              box: { x: 20, y: -22, w: 60, h: 44 } },
  q: { cd: 8, duration: 0.08, refund: 0.5, refundE: 0.8 },
  e: { cd: 6, speed: 800, range: 320, size:  302, damage: 4, kb: { x: 220, y: -160 } },
  ult: { cd: 30, duration: 2.4, delay: 1.2, stun: 2, bladeSpeed: 520, radius: 260, bladeSize: 18 },
};

const Hermit = {
  name: '은둔고수',
  info: '검기/발도형 · 체력 100',
  details() {
    const C = CHAMP12;
    return [
      `공격: 크게 베기 · 피해 ${C.attack.damage} (치명타 ${Math.round(C.critChance * 100)}%)`,
      `검기 3스택 시 공격이 돌진 베기로 변경`,
      `Q: 발도 보호막 ${C.q.duration}초 · 투사체 차단 시 Q쿨 ${Math.round(C.q.refund * 100)}% 회복`,
      `E: 검기 발사 · 피해 ${C.e.damage}`,
      `S: ${C.ult.duration}초 투명 · ${C.ult.delay}초 후 그림자 칼날 3방`,
    ];
  },

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP12, {
      stacks: 0, empowered: false, qShield: 0, invisible: false,
      ultElapsed: 0, shadows: null,
    });
  },

  speed(f, enemy) {
    let mult = 1;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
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
    }

    if (input.skillE && f.cd.e <= 0) {
      f.cd.e = C.e.cd;
      const c = this.center(f);
      f.shots.push({
        kind: 'esword', owner: f, sign: f.facing,
        cx: c.x, cy: c.y, w: C.e.size, h: C.e.size,
        vx: f.facing * C.e.speed, vy: 0, speed: C.e.speed,
        left: C.e.range, damage: C.e.damage, kb: C.e.kb, trail: [],
      });
      Effects.spark(c.x, c.y, f.color, f.facing);
    }

    if (input.ultimate && f.cd.ult <= 0) {
      f.cd.ult = C.ult.cd;
      f.ultTime = C.ult.duration;
      f.ultElapsed = 0;
      f.shadows = { spawned: false, blades: [], stunned: false };
    }
  },

  tick(f, enemy, dt) {
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);
    f.qShield = Math.max(0, f.qShield - dt);
    f.invisible = f.ultTime > 0;

    if (f.ultTime > 0) {
      f.ultTime = Math.max(0, f.ultTime - dt);
      f.ultElapsed = (f.ultElapsed || 0) + dt;
      if (f.shadows && !f.shadows.spawned && f.ultElapsed >= CHAMP12.ult.delay) {
        f.shadows.spawned = true;
        const c = this.center(enemy);
        const r = CHAMP12.ult.radius;
        for (let i = 0; i < 3; i++) {
          const ang = (i * 120) * Math.PI / 180;
          const sx = c.x + Math.cos(ang) * r;
          const sy = c.y + Math.sin(ang) * r;
          const dx = c.x - sx, dy = c.y - sy;
          const d = Math.hypot(dx, dy) || 1;
          f.shadows.blades.push({
            id: i, x: sx, y: sy,
            vx: (dx / d) * CHAMP12.ult.bladeSpeed,
            vy: (dy / d) * CHAMP12.ult.bladeSpeed,
            size: CHAMP12.ult.bladeSize, hit: false,
            left: r + 60, active: true,
          });
        }
      }
    }

    // 그림자 칼날 이동/적중
    if (f.shadows) {
      for (const bl of f.shadows.blades) {
        if (!bl.active) continue;
        const step = Math.min(CHAMP12.ult.bladeSpeed * dt, bl.left);
        bl.left -= step;
        const k = step / CHAMP12.ult.bladeSpeed;
        bl.x += bl.vx * k;
        bl.y += bl.vy * k;
        if (!bl.hit && Coords.overlap(
          { x: bl.x - bl.size / 2, y: bl.y - bl.size / 2, w: bl.size, h: bl.size },
          Coords.box(enemy))) {
          bl.hit = true;
          bl.active = false;
        }
        if (bl.left <= 1e-6) bl.active = false;
      }
      if (f.shadows.spawned && f.shadows.blades.every(b => b.hit) && !f.shadows.stunned) {
        f.shadows.stunned = true;
        enemy.stun = Math.max(enemy.stun || 0, CHAMP12.ult.stun);
        Effects.shakeReq = Math.max(Effects.shakeReq, 6);
      }
    }

    // Q 보호막: 적 투사체 차단
    if (f.qShield > 0) {
      const c = this.center(f);
      const shieldBox = { x: c.x - (f.w / 2 + 6), y: c.y - (f.h / 2 + 6), w: f.w + 12, h: f.h + 12 };
      enemy.shots = (enemy.shots || []).filter(s => {
        const sx = (s.cx != null) ? s.cx - s.w / 2 : s.x;
        const sy = (s.cy != null) ? s.cy - s.h / 2 : s.y;
        const shotBox = { x: sx, y: sy, w: s.w, h: s.h };
        if (!Coords.overlap(shotBox, shieldBox)) return true;
        const pct = (s.kind === 'esword') ? CHAMP12.q.refundE : CHAMP12.q.refund;
        f.cd.q = Math.max(0, f.cd.q * (1 - pct));
        Effects.spark(sx + s.w / 2, sy + s.h / 2, f.color, 1);
        return false;
      });
    }

    if (f.ultTime <= 0) {
      f.shadows = null;
      f.invisible = false;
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
        const box = { x: s.cx - s.w / 2, y: s.cy - s.h / 2, w: s.w, h: s.h };
        if (Coords.overlap(box, Coords.box(enemy))) {
          this.damage(enemy, s.damage);
          this.knockback(enemy, s.kb, s.sign);
          Effects.spark(enemy.x, enemy.y - enemy.h / 2, f.color, s.sign);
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
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 3;
      ctx.strokeRect(c.x - f.w / 2 - 6, c.y - f.h / 2 - 6, f.w + 12, f.h + 12);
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
        const ready = typeof Image !== "undefined" && HERMIT_E_IMG.complete && HERMIT_E_IMG.naturalWidth > 0;
        ctx.save();
        ctx.translate(s.cx, s.cy);
        if (s.sign < 0) ctx.scale(-1, 1);
        if (ready) {
          const drawW = 64;
          const drawH = drawW * HERMIT_E_IMG.naturalHeight / HERMIT_E_IMG.naturalWidth;
          ctx.globalAlpha = 0.92;
          ctx.drawImage(HERMIT_E_IMG, -drawW / 2, -drawH / 2, drawW, drawH);
        } else {
          ctx.strokeStyle = f.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-6, -8);
          ctx.lineTo(8, 0);
          ctx.lineTo(-6, 8);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (f.shadows) {
        for (const bl of f.shadows.blades) {
          if (!bl.active && !bl.hit) continue;
          ctx.save();
          ctx.globalAlpha = bl.hit ? 0.25 : 0.85;
          ctx.fillStyle = '#9aa0a6';
          ctx.fillRect(bl.x - 2, bl.y - bl.size / 2, 4, bl.size);
          ctx.restore();
        }
      }
    }
    ctx.globalAlpha = 1;
  },

  drawFx() {},

  status(f) {
    const parts = [];
    if (f.qShield > 0) parts.push(`보호막 ${f.qShield.toFixed(2)}`);
    if (f.ultTime > 0) parts.push(`투명 ${f.ultTime.toFixed(1)}`);
    if (f.empowered) parts.push('강화 준비');
    return parts.join('  ');
  },
};

ChampionKit.register(Hermit);
