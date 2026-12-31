// champion15.js — 필멸자 (브레인 악셀 / 나무위키 / 리트 만점 시험지). 수치는 CHAMP15에서 수정
const CHAMP15 = {
  maxHp: 100, w: 48, h: 64, moveSpeed: 235, jumpV: -760,
  passive: {
    noHitTime: 4,
    healDuration: 0.5,
    healTotal: 12,
  },
  attack: {
    cd: 0.65,
    hpPct: 0.2,
    minDamage: 1,
    speed: 720,
    size: 26,
    range: 820,
    kb: { x: 160, y: -90 },
  },
  q: {
    cd: 9,
    damage: 4,
    invertDuration: 5,
    kb: { x: 120, y: -80 },
  },
  e: {
    cd: 8,
    mimicLife: 4.5,
  },
  ult: {
    cd: 24,
    count: 50,
    perSec: 10,        // 1초당 10개 생성 (총 5초)
    radius: 160,       // 적 위치 주변 원 범위
    fuse: 0.45,        // 생성 후 폭발까지 대기 시간
    blastRadius: 42,   // 작은 폭탄 폭발 반경
    bombSize: 10,
    damage: 2,
    kb: { x: 110, y: -90 },
  },
};

const JINWOO_AUDIO = {
  cache: {},
  play(file) {
    if (typeof Preferences !== 'undefined' && Preferences.playSfx) {
      Preferences.playSfx(file);
      return;
    }
    try {
      const src = 'asset/music/' + encodeURIComponent(file);
      let a = this.cache[file];
      if (!a) {
        a = new Audio(src);
        this.cache[file] = a;
      }
      a.currentTime = 0;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* 오디오 재생 불가 환경 무시 */ }
  },
};

const KimJinwoo = {
  name: '필멸자',
  info: `브레인 악셀 / 나무위키 · 체력 ${CHAMP15.maxHp}`,
  details() {
    const C = CHAMP15;
    return [
      `특성: ${C.passive.noHitTime}초 동안 피해·디버프 미피격 시 ${C.passive.healDuration}초 동안 체력 ${C.passive.healTotal} 회복`,
      `공격: 리트 만점 시험지 · 적 현재 체력의 ${Math.round(C.attack.hpPct * 100)}% 피해 · 쿨 ${C.attack.cd}초`,
      `Q: 브레인 악셀 · 전역 적 이동키 ${C.q.invertDuration}초 반전 + 피해 ${C.q.damage} · 쿨 ${C.q.cd}초`,
      `E: 나무위키! · 상대가 마지막으로 쓴 스킬 복사(궁극기·특성 제외) · 쿨 ${C.e.cd}초`,
      `S: 브레인 풀악셀 · 적 주변 원에 초당 ${C.ult.perSec}개씩 ${C.ult.count}개 미니폭탄(개당 피해 ${C.ult.damage})`,
    ];
  },

  onSelect() {
    JINWOO_AUDIO.play('sfx_jinwoo.mp3');
  },

  reset() {},

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP15, {
      jumpV: CHAMP15.jumpV,
      stun: 0,
      invertMove: 0,
      noDamageTime: 0,
      prevHp: CHAMP15.maxHp,
      healTimer: 0,
      ultQueue: null,     // { left, timer, interval }
      bombs: [],          // 생성된 작은 폭탄들
      mimics: [],         // 나무위키!로 복제한 스킬 실행 객체
      wikiFlash: 0,
      shots: [],
      fx: [],
    });
  },

  speed(f, enemy) {
    let mult = 1;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP15.moveSpeed * Math.max(0.25, mult);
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
    const C = CHAMP15;

    // 일반공격: 적 방향으로 리트 만점 시험지 발사 (현재 체력의 20%)
    if (input.attack && f.cd.attack <= 0) {
      f.cd.attack = C.attack.cd;
      const c = this.center(f);
      const t = this.center(enemy);
      const dx = t.x - c.x;
      const dy = t.y - c.y;
      const d = Math.hypot(dx, dy) || 1;
      f.facing = dx >= 0 ? 1 : -1;
      f.shots.push({
        kind: 'leetPaper',
        owner: f,
        x: c.x + f.facing * 20,
        y: c.y,
        w: C.attack.size,
        h: C.attack.size * 1.15,
        vx: (dx / d) * C.attack.speed,
        vy: (dy / d) * C.attack.speed,
        speed: C.attack.speed,
        left: C.attack.range,
        rot: (Math.random() - 0.5) * 0.3,
        spin: f.facing * 5.5,
        kb: C.attack.kb,
        trail: [],
      });
    }

    // Q스킬: 브레인 악셀 — 적 위치 무관 5초간 이동키 반전 + 피해 4
    if (input.skillQ && f.cd.q <= 0) {
      f.cd.q = C.q.cd;
      JINWOO_AUDIO.play('accel_ko.mp3');
      enemy.invertMove = Math.max(enemy.invertMove ?? 0, C.q.invertDuration);
      this.damage(enemy, C.q.damage);
      const sign = enemy.x >= f.x ? 1 : -1;
      this.knockback(enemy, C.q.kb, sign);
      f.fx.push({ type: 'ring', x: f.x, y: f.y - f.h / 2, color: '#FFD43B', r: 70, life: 0.3, max: 0.3 });
      f.fx.push({ type: 'ring', x: enemy.x, y: enemy.y - enemy.h / 2, color: '#FF6B6B', r: 64, life: 0.35, max: 0.35 });
      Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#FFD43B', sign);
      Effects.shakeReq = Math.max(Effects.shakeReq, 4);
    }

    // E스킬: 나무위키! — 상대가 마지막으로 사용한 스킬 따라하기 (궁극기·특성 제외)
    if (input.skillE && f.cd.e <= 0) {
      f.cd.e = C.e.cd;
      JINWOO_AUDIO.play('namuwiki.mp3');
      f.wikiFlash = 0.7;
      f.fx.push({ type: 'ring', x: f.x, y: f.y - f.h / 2, color: '#00A495', r: 72, life: 0.32, max: 0.32 });
      this.castWikiMimic(f, enemy);
    }

    // 궁극기: 브레인 풀악셀 — 적 주변 원에 1초당 10개씩 총 50개 미니 폭탄 생성 후 폭발
    if (input.ultimate && f.cd.ult <= 0) {
      f.cd.ult = C.ult.cd;
      JINWOO_AUDIO.play('full_accel.mp3');
      f.ultTime = C.ult.count / C.ult.perSec;
      f.ultQueue = {
        left: C.ult.count,
        timer: 0,
        interval: 1 / C.ult.perSec,
      };
      f.fx.push({ type: 'ring', x: f.x, y: f.y - f.h / 2, color: '#FF6B6B', r: 90, life: 0.4, max: 0.4 });
      Effects.shakeReq = Math.max(Effects.shakeReq, 6);
    }
  },

  castWikiMimic(f, enemy) {
    const last = enemy.lastSkill;
    if (!last || !last.kit || last.kit === this) return;
    const slot = last.slot;
    if (slot !== 'q' && slot !== 'e') return;

    try {
      const m = last.kit.create({ x: f.x, y: f.y }, f.color);
      m.x = f.x;
      m.y = f.y;
      m.vx = f.vx;
      m.vy = f.vy;
      m.facing = f.facing;
      m.onGround = f.onGround;
      m.map = f.map;
      m.spawn = { x: f.x, y: f.y };
      m.cd = { attack: 99, q: 0, e: 0, ult: 99 };
      m.hp = f.hp;
      m.shield = 0;

      const fakeInput = {
        left: false, right: false, up: false, jump: false,
        attack: false, attackHeld: false,
        skillQ: slot === 'q', skillQHeld: false,
        skillE: slot === 'e',
        ultimate: false, ultimateHeld: false,
      };
      last.kit.cast(m, fakeInput, enemy);

      // 방어형(보호막) 스킬을 복사한 경우 필멸자에게 보호막을 이전
      if (m.shield > 0) {
        f.shield += m.shield;
        m.shield = 0;
      }

      f.mimics.push({ player: m, kit: last.kit, life: CHAMP15.e.mimicLife, slot, label: last.kit.name });
    } catch (e) { /* 특수 조건 스킬 예외 방지 */ }
  },

  tick(f, enemy, dt) {
    const C = CHAMP15;
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);
    if (f.wikiFlash > 0) f.wikiFlash = Math.max(0, f.wikiFlash - dt);

    // --- 특성: 4초간 피해/디버프 없이 버티면 0.5초 동안 체력 회복 ---
    const tookDamage = f.hp < (f.prevHp ?? f.hp) - 0.01;
    const hasDebuff = (f.stun > 0) || (f.invertMove > 0) || ((enemy.kit.slowOn?.(enemy, f) ?? 0) > 0);
    if (tookDamage || hasDebuff) {
      f.noDamageTime = 0;
    } else if (f.healTimer <= 0) {
      f.noDamageTime = (f.noDamageTime ?? 0) + dt;
      if (f.noDamageTime >= C.passive.noHitTime) {
        f.noDamageTime = 0;
        f.healTimer = C.passive.healDuration;
        JINWOO_AUDIO.play('accel_en.mp3');
        f.fx.push({ type: 'ring', x: f.x, y: f.y - f.h / 2, color: '#51CF66', r: 66, life: 0.35, max: 0.35 });
      }
    }

    if (f.healTimer > 0) {
      const step = Math.min(dt, f.healTimer);
      f.healTimer = Math.max(0, f.healTimer - dt);
      const healAmt = (C.passive.healTotal / C.passive.healDuration) * step;
      f.hp = Math.min(f.maxHp, f.hp + healAmt);
      if (Math.random() < 0.55) {
        f.fx.push({
          type: 'heal',
          x: f.x + (Math.random() - 0.5) * 38,
          y: f.y - Math.random() * f.h,
          vy: -45 - Math.random() * 35,
          life: 0.35, max: 0.35,
        });
      }
    }
    f.prevHp = f.hp;

    // --- 궁극기: 브레인 풀악셀 미니 폭탄 순차 생성 (초당 10개, 총 50개) ---
    if (f.ultQueue) {
      const q = f.ultQueue;
      q.timer -= dt;
      f.ultTime = Math.max(0, q.left * q.interval);
      while (q.timer <= 0 && q.left > 0) {
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * C.ult.radius;
        const bx = enemy.x + Math.cos(ang) * dist;
        const by = (enemy.y - enemy.h / 2) + Math.sin(ang) * dist;
        f.bombs.push({
          x: bx, y: by,
          fuse: C.ult.fuse, maxFuse: C.ult.fuse,
        });
        q.left--;
        q.timer += q.interval;
      }
      if (q.left <= 0) {
        f.ultQueue = null;
        f.ultTime = 0;
      }
    }

    // 미니 폭탄 폭발 판정
    if (f.bombs.length > 0) {
      f.bombs = f.bombs.filter(b => {
        b.fuse -= dt;
        if (b.fuse <= 0) {
          const ex = enemy.x;
          const ey = enemy.y - enemy.h / 2;
          const dist = Math.hypot(ex - b.x, ey - b.y);
          if (dist <= C.ult.blastRadius + enemy.h / 2) {
            this.damage(enemy, C.ult.damage);
            const sign = ex >= b.x ? 1 : -1;
            this.knockback(enemy, C.ult.kb, sign);
          }
          f.fx.push({ type: 'boom', x: b.x, y: b.y, r: C.ult.blastRadius, life: 0.22, max: 0.22 });
          return false;
        }
        return true;
      });
    }

    // --- 나무위키! 복제 스킬 업데이트 ---
    if (f.mimics.length > 0) {
      f.mimics = f.mimics.filter(mc => {
        mc.life -= dt;
        try {
          const m = mc.player;
          m.map = f.map;
          const prevShield = m.shield;
          mc.kit.tick(m, enemy, dt, { left: false, right: false, up: false, jump: false, attack: false, attackHeld: false, skillQ: false, skillQHeld: false, skillE: false, ultimate: false, ultimateHeld: false });
          if (m.shield > prevShield) {
            f.shield += (m.shield - prevShield);
            m.shield = prevShield;
          }
          mc.kit.updateAttack(m, enemy, dt);
          mc.kit.updateShots([m, enemy], dt);
          mc.kit.updateFx(dt, [m, enemy]);
        } catch (e) { return false; }
        return mc.life > 0;
      });
    }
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
    const step = Math.min(s.speed * dt, s.left);
    s.left -= step;
    const k = step / s.speed;
    s.x += s.vx * k;
    s.y += s.vy * k;
    s.rot += s.spin * dt;
    s.trail.unshift({ x: s.x, y: s.y });
    if (s.trail.length > 8) s.trail.pop();

    const box = { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h };
    if (Coords.overlap(box, Coords.box(enemy))) {
      const dmg = Math.max(CHAMP15.attack.minDamage, enemy.hp * CHAMP15.attack.hpPct);
      this.damage(enemy, dmg);
      const sign = s.vx >= 0 ? 1 : -1;
      this.knockback(enemy, s.kb, sign);
      Effects.spark(enemy.x, enemy.y - enemy.h / 2, '#FF6B6B', sign);
      Effects.shakeReq = Math.max(Effects.shakeReq, 4);
      return false;
    }
    if (s.left <= 1e-6) return false;
    if (s.x < b.x - 100 || s.x > b.x + b.w + 100 || s.y < b.y - 200 || s.y > b.y + b.h + 200) return false;
    return true;
  },

  updateFx(dt, players) {
    if (!players) return;
    for (const f of players) {
      if (f.kit !== this) continue;
      f.fx = f.fx.filter(p => {
        if (p.type === 'heal') p.y += p.vy * dt;
        return (p.life -= dt) > 0;
      });
    }
  },

  drawUnder(ctx, f) {
    // 특성 4초 게이지 (체력 회복 준비도)
    const p = Math.min(1, (f.noDamageTime ?? 0) / CHAMP15.passive.noHitTime);
    if (p > 0.05) {
      ctx.save();
      ctx.strokeStyle = f.healTimer > 0 ? '#51CF66' : 'rgba(81, 207, 102, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(f.x, f.y - f.h / 2, f.h / 2 + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
      ctx.stroke();
      ctx.restore();
    }
  },

  drawOver(ctx, f) {
    const cx = f.x;
    const cy = f.y - f.h / 2;
    ctx.save();
    // 나무위키! 발동 배지
    if (f.wikiFlash > 0) {
      ctx.globalAlpha = Math.min(1, f.wikiFlash * 1.8);
      ctx.fillStyle = '#00A495';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.fillRect(cx - 34, cy - f.h / 2 - 26, 68, 20);
      ctx.strokeRect(cx - 34, cy - f.h / 2 - 26, 68, 20);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 11px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('나무위키!', cx, cy - f.h / 2 - 12);
    }
    ctx.restore();
  },

  drawShots(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;
      const enemy = players.find(p => p !== f);

      // 이동키 반전 상태 표시 (상대 머리 위)
      if (enemy && enemy.invertMove > 0) {
        const ex = enemy.x;
        const ey = enemy.y - enemy.h - 16;
        ctx.fillStyle = '#FFD43B';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 3;
        ctx.font = 'bold 14px Pretendard, sans-serif';
        ctx.textAlign = 'center';
        const txt = `⇄ ${enemy.invertMove.toFixed(1)}s`;
        ctx.strokeText(txt, ex, ey);
        ctx.fillText(txt, ex, ey);
      }

      // 리트 만점 시험지 투사체
      for (const s of f.shots) {
        if (s.trail.length > 1) {
          ctx.globalAlpha = 0.25;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(s.trail[s.trail.length - 1].x, s.trail[s.trail.length - 1].y);
          for (let i = s.trail.length - 2; i >= 0; i--) ctx.lineTo(s.trail[i].x, s.trail[i].y);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#212529';
        ctx.lineWidth = 1.8;
        ctx.fillRect(-11, -14, 22, 28);
        ctx.strokeRect(-11, -14, 22, 28);
        // 시험지 줄
        ctx.strokeStyle = '#ADB5BD';
        ctx.lineWidth = 1;
        for (let ly = -5; ly <= 9; ly += 4) {
          ctx.beginPath(); ctx.moveTo(-7, ly); ctx.lineTo(7, ly); ctx.stroke();
        }
        // 빨간 만점 표기
        ctx.fillStyle = '#E03131';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('100', 0, -7);
        ctx.strokeStyle = '#E03131';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, -1, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 궁극기 미니 폭탄들
      for (const b of f.bombs) {
        const k = b.fuse / b.maxFuse;
        const flash = Math.sin(b.fuse * 45) > 0;
        ctx.fillStyle = flash ? '#FF6B6B' : '#212529';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, CHAMP15.ult.bombSize / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 폭발 예고 링
        ctx.globalAlpha = 0.25 + 0.35 * (1 - k);
        ctx.strokeStyle = '#FF8787';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, CHAMP15.ult.blastRadius * (1 - k * 0.65), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // 나무위키! 복제 스킬 이펙트/투사체
      for (const mc of f.mimics) {
        try {
          mc.kit.drawShots(ctx, [mc.player, enemy]);
          mc.kit.drawFx(ctx, [mc.player, enemy]);
        } catch (e) { /* 안전 무시 */ }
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
        if (p.type === 'ring') {
          ctx.globalAlpha = k;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 4 * k;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1 - k * 0.5), 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === 'heal') {
          ctx.globalAlpha = k;
          ctx.fillStyle = '#51CF66';
          ctx.font = 'bold 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('+', p.x, p.y);
        } else if (p.type === 'boom') {
          ctx.globalAlpha = k * 0.85;
          ctx.fillStyle = k > 0.5 ? '#FFD43B' : '#FF6B6B';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (0.45 + 0.55 * (1 - k)), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  status(f) {
    const parts = [];
    if (f.healTimer > 0) parts.push('악셀 회복 중');
    else parts.push(`악셀 ${(f.noDamageTime ?? 0).toFixed(1)}/${CHAMP15.passive.noHitTime}s`);
    if (f.ultQueue) parts.push(`풀악셀 ${f.ultQueue.left}개 남음`);
    if (f.mimics.length > 0) parts.push(`나무위키: ${f.mimics[f.mimics.length - 1].label}`);
    return parts.join('  ');
  },
};

ChampionKit.register(KimJinwoo);
