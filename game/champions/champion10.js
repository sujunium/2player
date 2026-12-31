// champion10.js — 검성 (연격/검흔 표식형). 수치는 CHAMP10에서 수정
const SWORD10_IMG = new Image();
SWORD10_IMG.src = 'asset/swordmaster_weapon.png';

const CHAMP10 = {
  maxHp: 80, w: 48, h: 64, moveSpeed: 225, jumpV: -760,

  // 특성: 일반 공격 3회 적중 시 3번째 공격이 치명타(1.5배). 맞은 적에게 검흔 표식 4초.
  //       치명타가 터지면 0.8초 동안 일반 공격을 다시 못 한다
  attack: { damage: 3, critMult: 1.5, hitsForCrit: 3, markTime: 4, critLock: 0.8,
    cd: 0.4, active: 0.16, box: { x: 16, y: -34, w: 96, h: 68 }, kb: { x: 150, y: -80 } },

  // Q: 앞으로 빠르게 돌진. 30% 확률로 치명타
  q: { cd: 4, speed: 900, range: 230, damage: 6, critChance: 0.3, critMult: 1.8, size: 36 },

  // E: 3초간 집중. 동안 넉백 면역, 받는 피해 절반, 체력을 서서히 회복
  e: { duration: 3, healPerSec: 4, damageMult: 0.5, cd: 12 },

  // S(궁): 검흔 표식이 있는 적에게 순간이동. 3초 동안 사라져 칼날 9개를 날린다.
  //        끝나면 다시 나타나고 4초 동안 이동속도 -40%
  ult: { cd: 12, duration: 3, blades: 20, bladeDamage: 1, bladeSpeed: 1100, radius: 150,
    bladeSize: 14, selfSlow: 0.4, selfSlowTime: 4 },

  // 검 이미지(검성 무기.png) 기준 좌표: 1080x1080, 손잡이 (230, 860), 내용 중심 (540, 540), 기울기 -45도
  swordImg: { gripX: 230, gripY: 860, centerX: 540, centerY: 540, baseAngle: -Math.PI / 4 },
};

// 색: 칼날(밝은 강철), 피(검흔/치명타), 어두운 강철, 금색, 궁극기 파란 이펙트
const SWORD10 = {
  steel: '#E8EDF2', red: '#D64550', dark: '#2B3440', gold: '#E8C15A',
  blue: '#38BDF8', blueDeep: '#1D4ED8', blueLight: '#E0F2FE', cyan: '#67E8F9',
};

const Sword = {
  name: '검성',
  info: `연격/검흔 표식형 · 체력 ${CHAMP10.maxHp}`,
  details() {
    const C = CHAMP10;
    return [
      `특성: 일반 공격 ${C.attack.hitsForCrit}회 적중 시 3번째가 치명타(${C.attack.critMult}배) · 검흔 표식 ${C.attack.markTime}초 · 치명타 후 ${C.attack.critLock}초 일반 공격 불가`,
      `공격: 크게 앞으로 베기 · 피해 ${C.attack.damage} · 쿨 ${C.attack.cd}초`,
      `Q: 앞으로 돌진 · 피해 ${C.q.damage} · ${Math.round(C.q.critChance * 100)}% 확률로 치명타`,
      `E: ${C.e.duration}초 집중 · 이동 불가 · 넉백 면역 · 받는 피해 -${Math.round((1 - C.e.damageMult) * 100)}% · 초당 ${C.e.healPerSec} 회복 (쿨 ${C.e.cd}초)`,
      `S: 검흔 표식 적에게 이동 후 3초 은신 · 칼날 ${C.ult.blades}개(개당 ${C.ult.bladeDamage}) · 끝나면 ${C.ult.selfSlowTime}초 이동속도 -${Math.round(C.ult.selfSlow * 100)}%`,
    ];
  },
  reset() {},

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP10, {
      stun: 0,
      traitHits: 0,
      dash: null,
      eTime: 0,
      hidden: false,
      ult: null,
      ultHp: 0,
      selfSlow: 0,
      swordMark: 0,  // 이 캐릭터에게 남은 검흔 표식 시간(적이 나에게 남긴 것)
    });
  },

  // 40% 둔화: 적이 나에게 건 것 + 궁극기 후유증(자신). E 집중 중에는 이동 불가
  speed(f, enemy) {
    if (f.eTime > 0) return 0;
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
    if (target.kit === this && target.eTime > 0) amount *= CHAMP10.e.damageMult;
    const absorbed = Math.min(target.shield, amount);
    target.shield -= absorbed;
    target.hp = Math.max(0, target.hp - (amount - absorbed));
  },

  knockback(target, kb, sign, mult = 1) {
    if (target.kit === this && target.eTime > 0) return;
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

    // 은신 중에는 아무것도 못 한다
    if (f.hidden) return;

    // E: 3초 집중 (이동 불가 + 넉백 면역 + 받는 피해 절반 + 회복)
    if (input.skillE && f.cd.e <= 0 && f.eTime <= 0) {
      f.eTime = C.e.duration;
      f.vx = 0; f.kx = 0; f.dash = null;
    }

    // 일반 공격: 크게 앞으로 베기
    if (input.attack && f.cd.attack <= 0 && !f.attack) {
      f.cd.attack = C.attack.cd;
      f.attack = { type: 'side', sign: f.facing, time: C.attack.active, hit: false };
    }

    // Q: 앞으로 돌진
    if (input.skillQ && f.cd.q <= 0 && !f.dash) {
      f.cd.q = C.q.cd;
      f.dash = { dir: f.facing, left: C.q.range, hit: false, crit: Math.random() < C.q.critChance };
    }

    // S: 검흔 표식이 있는 적에게 순간이동 후 칼날 난무
    if (input.ultimate && f.cd.ult <= 0 && !f.ult && (enemy.swordMark || 0) > 0) {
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
    f.selfSlow = Math.max(0, f.selfSlow - dt);
    if (f.selfSlow < 1e-4) f.selfSlow = 0;

    // E 집중 회복 (3초 동안 이동 불가 유지, 끝나면 남은 쿨타임 시작)
    if (f.eTime > 0) {
      f.vx = 0; f.kx = 0; f.dash = null;
      if (f.hp > 0) f.hp = Math.min(f.maxHp, f.hp + C.e.healPerSec * dt);
      f.eTime = Math.max(0, f.eTime - dt);
      if (f.eTime < 1e-4) {
        f.eTime = 0;
        f.cd.e = Math.max(0, C.e.cd - C.e.duration);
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
          trail: [{ x: sx, y: sy }],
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
        if (!s.trail) s.trail = [];
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 9) s.trail.shift();
        if (Coords.overlap(
          { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h },
          Coords.box(enemy)
        )) {
          this.damage(enemy, s.damage);
          const dir = s.vx >= 0 ? 1 : -1;
          Effects.spark(s.x, s.y, SWORD10.blue, dir);
          Effects.spark(enemy.x, enemy.y - enemy.h / 2, SWORD10.cyan, -dir);
          Effects.shakeReq = Math.max(Effects.shakeReq, 3);
          const shards = [];
          for (let i = 0; i < 10; i++) {
            const pa = Math.random() * Math.PI * 2;
            const ps = 90 + Math.random() * 210;
            shards.push({
              x: s.x, y: s.y,
              vx: Math.cos(pa) * ps, vy: Math.sin(pa) * ps,
              size: 2.5 + Math.random() * 4,
              color: i % 3 === 0 ? SWORD10.blueLight : (i % 2 === 0 ? SWORD10.cyan : SWORD10.blue),
            });
          }
          owner.fx.push({
            type: 'ultHit',
            x: enemy.x, y: enemy.y - enemy.h / 2,
            hx: s.x, hy: s.y,
            angle: s.angle,
            life: 0.42, max: 0.42,
            shards,
          });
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
      for (const p of f.fx) {
        p.life -= dt;
        if (p.type === 'ultHit' && p.shards) {
          for (const sh of p.shards) {
            sh.x += sh.vx * dt;
            sh.y += sh.vy * dt;
            sh.vx *= 0.92;
            sh.vy *= 0.92;
          }
        }
      }
      f.fx = f.fx.filter(p => p.life > 0);
    }
  },

  drawUnder(ctx, f) {
    const cx = f.x, cy = f.y - f.h / 2;
    if (f.eTime > 0) {
      // 집중 중 이펙트: 오라 + 회전 보호막 링 + 남은 시간 게이지 + 상승하는 회복 입자
      const now = performance.now() / 1000;
      const k = Math.max(0, Math.min(1, f.eTime / CHAMP10.e.duration));
      const pulse = Math.sin(now * 6) * 2.5;
      const r = 40 + pulse;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 부드러운 초록빛 방사형 오라
      const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, r + 14);
      aura.addColorStop(0, 'rgba(134, 239, 172, 0.22)');
      aura.addColorStop(0.6, 'rgba(34, 197, 94, 0.12)');
      aura.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
      ctx.fill();

      // 회전하는 외곽 분할 보호막 링
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(now * 1.4);
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < 4; i++) {
        const a0 = i * (Math.PI / 2) + 0.18;
        ctx.beginPath();
        ctx.arc(0, 0, r + 7, a0, a0 + Math.PI / 2 - 0.36);
        ctx.stroke();
      }
      ctx.restore();

      // 내부 은은한 베이스 링 + 남은 시간 게이지
      ctx.shadowColor = '#22C55E';
      ctx.shadowBlur = 12;
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = '#86EFAC';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#BBF7D0';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      ctx.stroke();

      // 발밑에서 위로 떠오르는 회복 입자
      ctx.shadowBlur = 6;
      for (let i = 0; i < 6; i++) {
        const t = (now * 0.9 + i / 6) % 1;
        const px = cx + Math.sin(now * 2.5 + i * 1.7) * (20 + (i % 3) * 8);
        const py = f.y - 4 - t * (f.h + 22);
        const alpha = Math.sin(t * Math.PI) * 0.85;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = i % 2 === 0 ? '#86EFAC' : '#DCFCE7';
        ctx.beginPath();
        ctx.arc(px, py, 2.2 + (1 - t) * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
    ctx.globalAlpha = 1;
  },

  swordImgReady() {
    return typeof Image !== 'undefined' && SWORD10_IMG.complete && SWORD10_IMG.naturalWidth > 0;
  },

  // 검성 무기.png를 (x, y)에 angle(0 = 오른쪽) 방향으로 그린다. pivot: 이미지 안 기준점
  drawSwordImg(ctx, x, y, angle, scale, pivotX, pivotY, flip) {
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.rotate(angle - CHAMP10.swordImg.baseAngle);
    ctx.scale(scale, scale);
    ctx.drawImage(SWORD10_IMG, -pivotX, -pivotY);
    ctx.restore();
  },

  drawOver(ctx, f) {
    if (f.hidden) return;
    const cx = f.x, cy = f.y - f.h / 2;
    const I = CHAMP10.swordImg;
    const sign = f.attack ? f.attack.sign : f.facing;
    const hx = cx + sign * 24;
    const hy = cy + 14;
    ctx.save();
    if (f.attack) {
      // 일반 공격 베기 이펙트: 손잡이에서 칼끝까지 휘두르는 전체 범위를 채우는 검기
      const rawT = 1 - Math.max(0, f.attack.time) / CHAMP10.attack.active;
      const t = 1 - Math.pow(1 - rawT, 2.2); // 빠르게 베고 부드럽게 감속
      const startA = -1.05;
      const endA = 0.95;
      const curA = startA + (endA - startA) * t;
      const fade = 0.25 + 0.75 * (1 - rawT * 0.7);
      const innerR = 8;    // 손잡이/코등이 부근
      const outerR = 56;   // scale 0.052 * 손잡이~칼끝(1071px) ≈ 55.7px

      ctx.save();
      ctx.translate(hx, hy);
      if (sign < 0) ctx.scale(-1, 1);
      ctx.globalCompositeOperation = 'lighter';

      // 휘두르는 전체 범위 부채꼴 그라데이션 (손잡이 쪽은 은은하게, 칼날 쪽은 선명하게)
      const grad = ctx.createRadialGradient(0, 0, innerR, 0, 0, outerR + 3);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
      grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.45)');
      grad.addColorStop(0.82, 'rgba(103, 232, 249, 0.75)');
      grad.addColorStop(1, 'rgba(224, 242, 254, 0.95)');

      ctx.beginPath();
      ctx.arc(0, 0, outerR, startA, curA);
      ctx.arc(0, 0, innerR, curA, startA, true);
      ctx.closePath();
      ctx.globalAlpha = 0.65 * fade;
      ctx.shadowColor = SWORD10.blue;
      ctx.shadowBlur = 12;
      ctx.fillStyle = grad;
      ctx.fill();

      // 범위 내부를 가로지르는 결(속도감 선)
      ctx.shadowBlur = 0;
      ctx.strokeStyle = SWORD10.blueLight;
      ctx.lineWidth = 1.5 * fade;
      for (const r of [24, 38, 48]) {
        ctx.globalAlpha = 0.35 * fade;
        ctx.beginPath();
        ctx.arc(0, 0, r, startA, curA);
        ctx.stroke();
      }

      // 칼끝 외곽을 따라 흐르는 날카로운 흰색 선
      ctx.beginPath();
      ctx.arc(0, 0, outerR, startA, curA);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5 * fade;
      ctx.lineCap = 'round';
      ctx.shadowColor = SWORD10.cyan;
      ctx.shadowBlur = 8;
      ctx.globalAlpha = 0.95 * fade;
      ctx.stroke();

      ctx.restore();

      // 손에 든 검 (궤적 위에 그려 칼날이 선두를 가르도록)
      if (this.swordImgReady()) {
        this.drawSwordImg(ctx, hx, hy, curA, 0.052, I.gripX, I.gripY, sign < 0);
      }
    } else if (this.swordImgReady()) {
      // 대기 자세: 손잡이 위치 고정, 칼날을 위쪽 대각선으로 세움
      this.drawSwordImg(ctx, hx, hy, -0.58, 0.05, I.gripX, I.gripY, sign < 0);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  drawShots(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;
      for (const s of f.shots) {
        // 궤적 (화려한 파란빛 꼬리)
        if (s.trail && s.trail.length > 1) {
          ctx.lineCap = 'round';
          for (let i = 1; i < s.trail.length; i++) {
            const p0 = s.trail[i - 1], p1 = s.trail[i];
            const k = i / (s.trail.length - 1);
            ctx.globalAlpha = k * 0.45;
            ctx.strokeStyle = SWORD10.blueDeep;
            ctx.lineWidth = 14 * k;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            ctx.globalAlpha = k * 0.85;
            ctx.strokeStyle = SWORD10.blue;
            ctx.lineWidth = 7 * k;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            ctx.globalAlpha = k * 0.95;
            ctx.strokeStyle = SWORD10.blueLight;
            ctx.lineWidth = 2.5 * k;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
        }

        // 날아가는 파란 검기 본체
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.shadowColor = SWORD10.blue;
        ctx.shadowBlur = 18;

        // 외곽 글로우 오라
        const grad = ctx.createLinearGradient(-34, 0, 26, 0);
        grad.addColorStop(0, 'rgba(29, 78, 216, 0)');
        grad.addColorStop(0.5, SWORD10.blue);
        grad.addColorStop(0.85, SWORD10.cyan);
        grad.addColorStop(1, SWORD10.blueLight);

        ctx.globalAlpha = 0.95;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(28, 0);
        ctx.quadraticCurveTo(6, -12, -32, 0);
        ctx.quadraticCurveTo(6, 12, 28, 0);
        ctx.closePath();
        ctx.fill();

        // 중앙 날카로운 코어
        ctx.fillStyle = SWORD10.blueLight;
        ctx.beginPath();
        ctx.moveTo(24, 0);
        ctx.lineTo(-10, -4);
        ctx.lineTo(-22, 0);
        ctx.lineTo(-10, 4);
        ctx.closePath();
        ctx.fill();

        // 측면 작은 빛 고리
        ctx.shadowBlur = 10;
        ctx.strokeStyle = SWORD10.cyan;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.ellipse(-6, 0, 6, 11, 0, -Math.PI * 0.65, Math.PI * 0.65);
        ctx.stroke();

        ctx.restore();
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
        if (p.type === 'ultHit') {
          const k = Math.max(0, p.life / p.max), t = 1 - k;
          const x = p.hx ?? p.x, y = p.hy ?? p.y;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.shadowColor = SWORD10.blue;
          ctx.shadowBlur = 20;

          // 중심 섬광
          if (k > 0.45) {
            const flash = (k - 0.45) / 0.55;
            ctx.globalAlpha = flash * 0.9;
            const rg = ctx.createRadialGradient(x, y, 2, x, y, 42 * (1 - flash * 0.3));
            rg.addColorStop(0, SWORD10.blueLight);
            rg.addColorStop(0.4, SWORD10.cyan);
            rg.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = rg;
            ctx.beginPath();
            ctx.arc(x, y, 42, 0, Math.PI * 2);
            ctx.fill();
          }

          // 퍼지는 이중 충격파 링
          ctx.globalAlpha = k * 0.9;
          ctx.strokeStyle = SWORD10.blue;
          ctx.lineWidth = 5 * k;
          ctx.beginPath();
          ctx.arc(x, y, 12 + 58 * t, 0, Math.PI * 2);
          ctx.stroke();

          ctx.globalAlpha = k * 0.75;
          ctx.strokeStyle = SWORD10.blueLight;
          ctx.lineWidth = 2.5 * k;
          ctx.beginPath();
          ctx.arc(x, y, 6 + 38 * t, 0, Math.PI * 2);
          ctx.stroke();

          // 십자/대각 베기 섬광 (칼날 진행 방향 기준)
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(p.angle || 0);
          const len = 32 + 58 * t;
          const w = 10 * k;
          ctx.globalAlpha = k;
          ctx.fillStyle = SWORD10.blueLight;
          ctx.beginPath();
          ctx.moveTo(-len, 0);
          ctx.lineTo(0, -w);
          ctx.lineTo(len, 0);
          ctx.lineTo(0, w);
          ctx.closePath();
          ctx.fill();

          ctx.rotate(Math.PI / 2);
          const len2 = len * 0.6;
          ctx.globalAlpha = k * 0.8;
          ctx.fillStyle = SWORD10.cyan;
          ctx.beginPath();
          ctx.moveTo(-len2, 0);
          ctx.lineTo(0, -w * 0.7);
          ctx.lineTo(len2, 0);
          ctx.lineTo(0, w * 0.7);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // 튀는 파란 파편
          if (p.shards) {
            ctx.shadowBlur = 10;
            for (const sh of p.shards) {
              ctx.globalAlpha = k;
              ctx.fillStyle = sh.color;
              ctx.beginPath();
              ctx.arc(sh.x, sh.y, sh.size * (0.4 + 0.6 * k), 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
          continue;
        }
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

  skillActive(f, slot) {
    if (slot === 'e' && f.eTime > 0) return { left: f.eTime, max: CHAMP10.e.duration };
    return null;
  },

  status(f) {
    const parts = [];
    if (f.hidden) parts.push('은신');
    if (f.eTime > 0) parts.push(`집중 ${f.eTime.toFixed(1)}s`);
    if (f.selfSlow > 0) parts.push(`둔화 ${f.selfSlow.toFixed(1)}s`);
    if (f.swordMark > 0) parts.push(`검흔 ${f.swordMark.toFixed(1)}s`);
    if (f.traitHits > 0) parts.push(`연격 ${f.traitHits}/${CHAMP10.attack.hitsForCrit}`);
    return parts.join('  ');
  },
};

ChampionKit.register(Sword);
