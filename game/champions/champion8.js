// champion8.js — 도끼맨 (도끼 투척/회전형). 수치는 CHAMP8에서 수정
const AXE8_IMG = new Image();
AXE8_IMG.src = 'asset/Axe.png';

const CHAMP8 = {
  maxHp: 100, w: 48, h: 64, moveSpeed: 210, jumpV: -760,

  // 일반 공격: 도끼를 크게 휘두른다
  attack: { damage: 4, cd: 0.5, active: 0.14,
    box: { x: 20, y: -26, w: 64, h: 52 },
    pull: { x: -260, y: 0 } },

  // Q: 적 방향으로 도끼를 던진다. 사거리 끝에서 잠시 회전한 뒤 서서히 복귀한다
  q: { damage: 6, cd: 5, speed: 520, range: 300, size: 18, kb: { x: 180, y: -120 },
    hover: 0.7, spinThrow: 22, spinHover: 26, spinReturn: 28,
    returnStart: 140, returnAccel: 360, returnMax: 720 },

  // 도끼 이미지(Axe.png) 기준 좌표: 1080x1080, 내용 중심 (527, 556), 손잡이 아래 (480, 750)
  axeImg: { centerX: 527, centerY: 556, gripX: 480, gripY: 750 },

  // E: 도끼를 회전시키며 빠르게 회전. 5초. 이동속도 최대 +60%. 후 1초 기절
  e: { cd: 16, duration: 5, damage: 5, shieldDamage: 7, radius: 96,
    speedBonus: 0.6, stun: 1 },

  // S: 근처 적에게 1초 공포. 5초간 일반공격만 가능, 공격속도 2배, 타격 시 5 회복
  ult: { cd: 30, duration: 5, fearDuration: 1, fearRadius: 220, fearSpeed: 170,
    attackCdMult: 0.5, heal: 5 },
};

const Axe = {
  name: '도끼맨',
  info: '도끼 투척/회전형 · 체력 100',
  details() {
    const C = CHAMP8;
    return [
      `공격: 도끼 휘두르기 · 피해 ${C.attack.damage} · 적을 끌어옴`,
      `Q: 도끼 투척(자동 조준) · 피해 ${C.q.damage} · 사거리 ${C.q.range} 후 되돌아옴`,
      `E: 회전 · ${C.e.duration}초 · 피해 ${C.e.damage}/초 · 보호막 ${C.e.shieldDamage}/초 · 속도 +${Math.round(C.e.speedBonus * 100)}% · 후 기절 ${C.e.stun}초`,
      `S: 공포 · 반경 ${C.ult.fearRadius} · ${C.ult.fearDuration}초 · ${C.ult.duration}초간 공격속도 2배 · 타격 시 ${C.ult.heal} 회복`,
    ];
  },
  reset() {},

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP8, {
      stun: 0,
      spin: 0, spinElapsed: 0,
      ultMode: 0,
      fearTime: 0,
      // 도끼 오브젝트: 손에 들기(held), 날아가기(throwing), 머물기(hovering), 복귀(returning)
      axe: { state: 'held', x: spawn.x, y: spawn.y - CHAMP8.h / 2, angle: 0 },
    });
  },

  speed(f, enemy) {
    let mult = 1;
    if (f.spin > 0) {
      const t = Math.min(1, f.spinElapsed / CHAMP8.e.duration);
      mult += CHAMP8.e.speedBonus * t;
    }
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP8.moveSpeed * mult;
  },

  slowOn() { return 0; },

  center(f) { return { x: f.x, y: f.y - f.h / 2 }; },

  attackBox(f) {
    const a = f.attack;
    const b = CHAMP8.attack.box;
    const c = this.center(f);
    const sign = a ? a.sign : f.facing;
    let x = c.x + b.x;
    if (sign < 0) x = c.x - b.x - b.w;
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

  heal(f, amount) {
    if (amount <= 0) return;
    f.hp = Math.min(f.maxHp, f.hp + amount);
    f.fx.push({ type: 'heal', x: f.x, y: f.y - f.h, life: 0.3, max: 0.3 });
  },

  cast(f, input, enemy) {
    const C = CHAMP8;

    // 기절 중에는 스킬 사용 불가 (battleScene이 이미 막지만 안전장치)
    if (f.stun > 0) return;

    // 회전 중에는 다른 스킬 사용 불가
    if (f.spin > 0) {
      // 회전 중 공격도 사용 불가
      return;
    }

    // 궁극기 중에는 Q/E 사용 불가 (일반 공격만 허용)
    const ultActive = f.ultMode > 0;

    // 일반 공격: 도끼 휘두르기 (스킬 중에는 사용 불가)
    if (input.attack && f.cd.attack <= 0 && !f.attack) {
      const cd = ultActive ? C.attack.cd * C.ult.attackCdMult : C.attack.cd;
      f.cd.attack = cd;
      f.attack = { type: 'side', sign: f.facing, time: C.attack.active, hit: false };
    }

    // Q: 도끼 투척 (자동 조준). 궁극기/회전 중에는 사용 불가
    if (input.skillQ && f.cd.q <= 0 && !ultActive && f.axe.state === 'held') {
      f.cd.q = C.q.cd;
      const c = this.center(f);
      const ec = this.center(enemy);
      const dx = ec.x - c.x;
      const dy = ec.y - c.y;
      const d = Math.hypot(dx, dy) || 1;
      // 사거리 제한: 적이 멀면 사거리 끝을 목표로 한다
      const reach = Math.min(d, C.q.range);
      // 손에 들고 있던 도끼 오브젝트를 그대로 던진다
      const s = f.axe;
      s.state = 'throwing';
      s.x = c.x; s.y = c.y;
      s.w = C.q.size; s.h = C.q.size;
      s.targetX = c.x + (dx / d) * reach;
      s.targetY = c.y + (dy / d) * reach;
      s.angle = Math.atan2(dy, dx);
      s.speed = C.q.speed;
      s.hoverTimer = 0;
      s.damage = C.q.damage;
      s.hit = false;
      if (!f.shots.includes(s)) f.shots.push(s);
      Effects.dust(c.x + f.facing * 20, c.y + 10, 4);
    }

    // E: 회전 시작
    if (input.skillE && f.cd.e <= 0 && !ultActive) {
      f.cd.e = C.e.cd;
      f.spin = C.e.duration;
      f.spinElapsed = 0;
    }

    // S: 공포 + 5초 강화
    if (input.ultimate && f.cd.ult <= 0 && f.spin <= 0) {
      f.cd.ult = C.ult.cd;
      f.ultMode = C.ult.duration;
      const c = this.center(f);
      const ec = this.center(enemy);
      if (Math.hypot(c.x - ec.x, c.y - ec.y) <= C.ult.fearRadius) {
        enemy.fearTime = Math.max(enemy.fearTime || 0, C.ult.fearDuration);
        enemy.stun = Math.max(enemy.stun || 0, C.ult.fearDuration);
      }
    }
  },

  tick(f, enemy, dt) {
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);

    // 회전 처리
    if (f.spin > 0) {
      f.spinElapsed = Math.min(CHAMP8.e.duration, f.spinElapsed + dt);
      f.spin -= dt;
      if (f.spin <= 0) {
        f.spin = 0;
        f.stun = Math.max(f.stun, CHAMP8.e.stun);
      } else {
        // 회전 중 피해 (범위 내)
        const c = this.center(f);
        const ec = this.center(enemy);
        if (Math.hypot(c.x - ec.x, c.y - ec.y) <= CHAMP8.e.radius) {
          const rate = enemy.shield > 0 ? CHAMP8.e.shieldDamage : CHAMP8.e.damage;
          this.damage(enemy, rate * dt);
        }
      }
    }

    // 궁극기 강화 시간
    if (f.ultMode > 0) {
      f.ultMode = Math.max(0, f.ultMode - dt);
    }

    // 적이 공포 상태면 지속 시간을 줄이고 밀어낸다
    if (enemy.fearTime > 0) {
      enemy.fearTime = Math.max(0, enemy.fearTime - dt);
      const c = this.center(f);
      const ec = this.center(enemy);
      const sign = ec.x >= c.x ? 1 : -1;
      enemy.kx = sign * CHAMP8.ult.fearSpeed;
      enemy.vx = 0;
    }
  },

  updateAttack(f, enemy, dt) {
    const a = f.attack;
    if (!a) return;
    if (f.stun > 0) { f.attack = null; return; }

    if (!a.hit && Coords.overlap(this.attackBox(f), Coords.box(enemy))) {
      a.hit = true;
      this.damage(enemy, CHAMP8.attack.damage);
      // 특성: 밀치지 않고 적을 끌어온다
      enemy.kx = CHAMP8.attack.pull.x * a.sign;
      if (enemy.vy < CHAMP8.attack.pull.y) enemy.vy = CHAMP8.attack.pull.y;
      Effects.spark(enemy.x, enemy.y - enemy.h / 2, f.color, a.sign);
      // 궁극기 중: 회복
      if (f.ultMode > 0) this.heal(f, CHAMP8.ult.heal);
    }
    a.time -= dt;
    if (a.time <= 1e-6) f.attack = null;
  },

  updateShots(players, dt) {
    for (const owner of players) {
      if (owner.kit !== this) continue;
      const enemy = players.find(p => p !== owner);
      const Q = CHAMP8.q;
      owner.shots = owner.shots.filter(s => {
        if (s.state === 'throwing') {
          // 날아가기: 목표 지점까지
          const dx = s.targetX - s.x;
          const dy = s.targetY - s.y;
          const dist = Math.hypot(dx, dy);
          s.angle += Q.spinThrow * dt;
          if (dist <= s.speed * dt) {
            s.x = s.targetX;
            s.y = s.targetY;
            s.state = 'hovering';
            s.hoverTimer = Q.hover;
          } else {
            s.x += (dx / dist) * s.speed * dt;
            s.y += (dy / dist) * s.speed * dt;
          }
        } else if (s.state === 'hovering') {
          // 목표 지점에서 회전하며 잠시 머문다
          s.angle += Q.spinHover * dt;
          s.hoverTimer -= dt;
          if (s.hoverTimer <= 0) {
            s.state = 'returning';
            s.speed = Q.returnStart;
          }
        } else {
          // 되돌아오기: 소유자 쪽으로 서서히 가속
          const c = this.center(owner);
          const dx = c.x - s.x;
          const dy = c.y - s.y;
          const dist = Math.hypot(dx, dy) || 1;
          s.angle -= Q.spinReturn * dt;
          s.speed = Math.min(Q.returnMax, s.speed + Q.returnAccel * dt);
          if (dist <= s.speed * dt + 20) { s.state = 'held'; return false; }
          s.x += (dx / dist) * s.speed * dt;
          s.y += (dy / dist) * s.speed * dt;
        }

        if (!s.hit && Coords.overlap(
          { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h },
          Coords.box(enemy)
        )) {
          s.hit = true;
          this.damage(enemy, s.damage);
          this.knockback(enemy, Q.kb, s.x < enemy.x ? 1 : -1);
          Effects.spark(enemy.x, enemy.y - enemy.h / 2, owner.color, 1);
          // 맞으면 바로 복귀를 시작한다
          if (s.state !== 'returning') {
            s.state = 'returning';
            s.speed = Q.returnStart;
          }
        }

        const b = World.map.bounds;
        if (s.x < b.x - 80 || s.x > b.x + b.w + 80 ||
            s.y < b.y - 80 || s.y > b.y + b.h + 80) return false;
        return true;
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
    if (f.spin > 0) {
      const c = this.center(f);
      const t = Math.min(1, f.spinElapsed / CHAMP8.e.duration);
      ctx.save();
      ctx.globalAlpha = 0.18 + 0.12 * t;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(c.x, c.y, CHAMP8.e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (f.ultMode > 0) {
      const c = this.center(f);
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, c.y, CHAMP8.ult.fearRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  },

  axeImgReady() {
    return typeof Image !== 'undefined' && AXE8_IMG.complete && AXE8_IMG.naturalWidth > 0;
  },

  // Axe.png를 (x, y)에 angle(0 = 도끼날이 위) 방향으로 그린다. pivot: 이미지 안 기준점
  drawAxeImg(ctx, x, y, angle, scale, pivotX, pivotY, flip) {
    const I = CHAMP8.axeImg;
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.drawImage(AXE8_IMG, -pivotX, -pivotY);
    ctx.restore();
  },

  // 도끼 하나를 (x, y)에 angle 방향으로 그린다 (E 회전용, 이미지가 없을 때 대체용)
  drawAxe(ctx, x, y, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = '#EAECF0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(22, 0);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(14, -4);
    ctx.quadraticCurveTo(34, -22, 36, 0);
    ctx.quadraticCurveTo(34, 22, 14, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#adb5bd';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  },

  drawOver(ctx, f) {
    const cx = f.x, cy = f.y - f.h / 2;
    const I = CHAMP8.axeImg;
    const ready = this.axeImgReady();
    if (f.spin > 0) {
      const t = f.spinElapsed;
      const a0 = t * 18;
      ctx.save();
      // 회전 궤적
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 52, a0, a0 + Math.PI * 1.4);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // 도끼 두 자루가 몸 주위를 돈다 (E 스킬은 기존 이펙트 유지)
      for (let i = 0; i < 2; i++) {
        const a = a0 + i * Math.PI;
        this.drawAxe(ctx, cx + Math.cos(a) * 52, cy + Math.sin(a) * 52, a + Math.PI / 2, f.color);
      }
      ctx.restore();
      return;
    }
    if (f.attack && f.axe.state === 'held' && ready) {
      // 일반 공격: Axe.png를 플레이어가 보는 방향으로 휘두른다
      const t = 1 - Math.max(0, f.attack.time) / CHAMP8.attack.active;
      const sign = f.attack.sign;
      const swing = -0.8 + 2.7 * t;
      const hx = cx + sign * 24;
      const hy = cy + 6;
      this.drawAxeImg(ctx, hx, hy, swing, 0.16, I.gripX, I.gripY, sign < 0);
      return;
    }
    if (f.axe.state === 'held' && ready) {
      // 손에 든 도끼: Axe.png (Q로 던진 동안에는 그리지 않는다)
      this.drawAxeImg(ctx, cx + f.facing * 24, cy + 6, 0.5, 0.15, I.gripX, I.gripY, f.facing < 0);
      return;
    }
    if (f.axe.state !== 'held') return;
    ctx.save();
    // 이미지 로드 전 대체 그림
    ctx.strokeStyle = '#EAECF0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + f.facing * 18, cy + 6);
    ctx.lineTo(cx + f.facing * 34, cy - 10);
    ctx.stroke();
    ctx.fillStyle = '#adb5bd';
    ctx.fillRect(cx + f.facing * 30 - 6, cy - 16, 12, 12);
    ctx.restore();
  },

  drawShots(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;
      for (const s of f.shots) {
        if (this.axeImgReady()) {
          // 날아가는 도끼: Axe.png를 회전시킨다
          ctx.globalAlpha = 1;
          const I = CHAMP8.axeImg;
          this.drawAxeImg(ctx, s.x, s.y, s.angle, 0.13, I.centerX, I.centerY, false);
        } else {
          ctx.fillStyle = f.color;
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.w / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#EAECF0';
          ctx.lineWidth = 2;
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
    // 공포 상태 표시
    for (const f of players) {
      if (f.fearTime > 0) {
        const cx = f.x, cy = f.y - f.h - 16;
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = '#c0392b';
        ctx.font = 'bold 12px Pretendard, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('공포', cx, cy);
      }
    }
    for (const f of players) {
      if (f.kit !== this) continue;
      for (const p of f.fx) {
        if (p.type === 'heal') {
          const k = p.life / p.max;
          const t = 1 - k;
          ctx.globalAlpha = k * 0.9;
          ctx.strokeStyle = '#EAECF0';
          ctx.lineWidth = 3;
          const yy = p.y - 12 - 26 * t;
          ctx.beginPath();
          ctx.moveTo(p.x - 6, yy); ctx.lineTo(p.x + 6, yy);
          ctx.moveTo(p.x, yy - 6); ctx.lineTo(p.x, yy + 6);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  status(f) {
    const parts = [];
    if (f.stun > 0) parts.push('기절');
    if (f.spin > 0) parts.push(`회전 ${f.spin.toFixed(1)}s`);
    if (f.ultMode > 0) parts.push(`공포 ${f.ultMode.toFixed(1)}s`);
    if (f.fearTime > 0) parts.push(`공포상태 ${f.fearTime.toFixed(1)}s`);
    return parts.join('  ');
  },
};

ChampionKit.register(Axe);