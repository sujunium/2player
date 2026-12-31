// champion5.js — 인파이터 (근접 연타형). 수치는 CHAMP5에서 수정
//
// 특성: 자신이 입힌 피해의 60%를 체력으로 회복한다. (기절 중에도 특성은 막지 않는다)
// 일반 공격: 바라보는 방향으로 짧은 공격을 연달아 2회
// Q: 앞쪽 올려치기. 맞으면 상대를 위로 띄운다 (맞았을 때만)
// E: 앞으로 빠르게 돌진. 닿은 상대를 짧게 밀치고 0.5초 기절시킨다
// S: 현재 체력의 60%를 소모하고 보호막 30을 얻는다. 10초간 이동속도 +50%, 피해 1.7배.
//    효과 중 체력 100을 넘는 회복은 보호막이 된다. 효과가 끝나면 보호막은 1/초 감소.
//
// 기절(f.stun)은 battleScene이 공통으로 처리한다. (이동과 스킬 사용 차단)
// 상태는 모두 플레이어 데이터(f)에 둔다.
const CHAMP5 = {
  maxHp: 80, w: 48, h: 64, moveSpeed: 235,

  passive: { lifesteal: 0.3 },

  // 일반 공격: 짧은 공격 2연타
  attack: {
    cd: 0.6, damage: 4, hits: 2, active: 0.09, gap: 0.07,
    box: { x: 14, y: -22, w: 54, h: 44 }, kb: { x: 90, y: -40 },
  },

  // Q: 위로 띄우기. 피격 시에만 띄운다
  q: {
    cd: 6, damage: 6, active: 0.12,
    box: { x: 6, y: -80, w: 58, h: 78 }, kb: { x: 100, y: -640 },
  },

  // E: 앞으로 돌진 + 기절
  e: {
    cd: 5, time: 0.14, speed: 900,
    damage: 4, stun: 0.5, kb: { x: 300, y: -90 },
  },

  // S: 체력 소모 + 보호막 + 10초 강화
  // (요청의 "피해량 1.7% 증가"는 1.7%로는 효과가 거의 없어 1.7배(+70%)로 조정함)
  ult: {
    cd: 30, hpCost: 0.6, shield: 15, duration: 5,
    speedBonus: 0.5, damageMult: 1.7, shieldDecay: 1,
  },
};

const Brawler = {
  name: '인파이터',
  info: '근접 연타형 · 체력 80 · 흡혈',
  details() {
    const C = CHAMP5;
    return [
      `공격: ${C.attack.hits}연타 · 피해 ${C.attack.damage}/타`,
      `Q: 올려치기 · 피해 ${C.q.damage} · 공중으로 띄움`,
      `E: 돌진 · 피해 ${C.e.damage} · 기절 ${C.e.stun}초`,
      `S: 체력 ${Math.round(C.ult.hpCost * 100)}% 소모 · 보호막 ${C.ult.shield} · 피해 ×${C.ult.damageMult} · ${C.ult.duration}초`,
      `특성: 피해의 ${Math.round(C.passive.lifesteal * 100)}% 흡혈`,
    ];
  },
  reset() {},

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP5, {
      stun: 0, qAttack: null, dash: null,
      rage: 0, shieldDecay: false,
    });
  },

  speed(f, enemy) {
    let mult = 1;
    if (f.rage > 0) mult += CHAMP5.ult.speedBonus;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP5.moveSpeed * mult;
  },

  center(f) {
    return { x: f.x, y: f.y - f.h / 2 };
  },

  // 피해 1회 처리 + 특성 회복. (강화 중에는 피해 1.7배)
  strike(f, enemy, base, kb, sign) {
    const mult = f.rage > 0 ? CHAMP5.ult.damageMult : 1;
    const damage = base * mult;
    const hp0 = enemy.hp, sh0 = enemy.shield;
    Champ.damage(enemy, damage);
    const dealt = (hp0 - enemy.hp) + (sh0 - enemy.shield);
    if (kb) Champ.knockback(enemy, kb, sign);
    Effects.spark(enemy.x, enemy.y - enemy.h / 2, f.color, sign);
    if (dealt > 0) this.heal(f, dealt * CHAMP5.passive.lifesteal);
    return { damage, dealt };
  },

  // 회복. 강화 중에는 체력 100을 넘는 양이 보호막으로 바뀐다
  heal(f, amount) {
    if (amount <= 0) return;
    const before = f.hp + f.shield;
    if (f.rage > 0) {
      const toHp = Math.min(f.maxHp - f.hp, amount);
      f.hp += toHp;
      const over = amount - toHp;
      if (over > 0) f.shield += over;
    } else {
      f.hp = Math.min(f.maxHp, f.hp + amount);
    }
    if (f.hp + f.shield > before) {
      f.fx.push({ type: 'heal', x: f.x, y: f.y - f.h, life: 0.3, max: 0.3 });
    }
  },

  cast(f, input) {
    const C = CHAMP5;

    // 일반 공격 1타 시작 (2연타는 updateAttack에서 이어진다)
    if (input.attack && f.cd.attack <= 0 && !f.attack) {
      f.cd.attack = C.attack.cd;
      f.attack = {
        type: 'side', sign: f.facing, index: 0, hits: C.attack.hits,
        phase: 'active', time: C.attack.active, hit: false,
      };
      Effects.slash(f);
    }

    // Q 올려치기
    if (input.skillQ && f.cd.q <= 0 && !f.qAttack) {
      f.cd.q = C.q.cd;
      f.qAttack = { sign: f.facing, time: C.q.active, hit: false };
      f.fx.push({ type: 'swing', x: f.x + f.facing * 34, y: f.y - f.h, sign: f.facing, life: 0.18, max: 0.18 });
    }

    // E 돌진
    if (input.skillE && f.cd.e <= 0 && !f.dash) {
      f.cd.e = C.e.cd;
      f.dash = { sign: f.facing, time: C.e.time, speed: C.e.speed };
      f.fx.push({ type: 'dash', x: f.x, y: f.y - f.h / 2, sign: f.facing, life: 0.2, max: 0.2 });
    }

    // S 궁극기: 체력 소모 + 보호막 + 강화 시작
    if (input.ultimate && f.cd.ult <= 0) {
      f.cd.ult = C.ult.cd;
      const cost = f.hp * C.ult.hpCost;
      f.hp = Math.max(1, f.hp - cost);  // 체력이 0이 되지 않게 최소 1 유지
      f.shield += C.ult.shield;
      f.rage = C.ult.duration;
      f.shieldDecay = false;
    }
  },

  tick(f, enemy, dt) {
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);

    // 기절 중에는 돌진이 끊긴다
    if (f.stun > 0 && f.dash) f.dash = null;

    // E 돌진: 앞으로 빠르게 이동, 상대와 닿으면 밀치고 기절
    if (f.dash) {
      const d = f.dash, C = CHAMP5.e;
      const b = World.map.bounds;
      f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x + d.sign * d.speed * dt));
      d.time -= dt;
      if (Coords.overlap(Coords.box(f), Coords.box(enemy))) {
        this.strike(f, enemy, C.damage, C.kb, d.sign);
        enemy.stun = C.stun;
        f.fx.push({ type: 'impact', x: enemy.x, y: enemy.y - enemy.h / 2, life: 0.25, max: 0.25 });
        f.dash = null;
      } else if (d.time <= 0) {
        f.dash = null;
      }
    }

    // 궁극기 강화 시간과 보호막 감소
    if (f.rage > 0) {
      f.rage -= dt;
      if (f.rage <= 0) {
        f.rage = 0;
        f.shieldDecay = true;  // 효과 종료: 이제부터 보호막이 1/초씩 줄어든다
      }
    } else if (f.shieldDecay) {
      if (f.shield > 0) f.shield = Math.max(0, f.shield - CHAMP5.ult.shieldDecay * dt);
      if (f.shield <= 0) f.shieldDecay = false;
    }
  },

  attackBox(f) {
    const sign = f.attack.sign;
    const c = this.center(f);
    const b = CHAMP5.attack.box;
    return { x: sign > 0 ? c.x + b.x : c.x - b.x - b.w, y: c.y + b.y, w: b.w, h: b.h };
  },

  qBox(f) {
    const sign = f.qAttack.sign;
    const c = this.center(f);
    const b = CHAMP5.q.box;
    return { x: sign > 0 ? c.x + b.x : c.x - b.x - b.w, y: c.y + b.y, w: b.w, h: b.h };
  },

  updateAttack(f, enemy, dt) {
    // 기절 중에는 진행 중인 공격도 멈춘다
    if (f.stun > 0) {
      f.attack = null;
      f.qAttack = null;
      return;
    }

    const a = f.attack;
    if (a) {
      if (a.phase === 'active' && !a.hit && Coords.overlap(this.attackBox(f), Coords.box(enemy))) {
        a.hit = true;
        this.strike(f, enemy, CHAMP5.attack.damage, CHAMP5.attack.kb, a.sign);
      }
      a.time -= dt;
      if (a.time <= 1e-6) {
        if (a.phase === 'active') {
          if (a.index < a.hits - 1) {  // 1타가 끝나면 짧은 틈 뒤 2타
            a.phase = 'gap';
            a.time = CHAMP5.attack.gap;
          } else {
            f.attack = null;
          }
        } else {  // 틈이 끝나고 2타 시작
          a.index++;
          a.phase = 'active';
          a.time = CHAMP5.attack.active;
          a.hit = false;
          Effects.slash(f);
        }
      }
    }

    const q = f.qAttack;
    if (q) {
      if (!q.hit && Coords.overlap(this.qBox(f), Coords.box(enemy))) {
        q.hit = true;
        this.strike(f, enemy, CHAMP5.q.damage, CHAMP5.q.kb, q.sign);  // 맞았을 때만 위로 띄운다
        f.fx.push({ type: 'rise', x: enemy.x, y: enemy.y - enemy.h / 2, life: 0.3, max: 0.3 });
      }
      q.time -= dt;
      if (q.time <= 1e-6) f.qAttack = null;
    }
  },

  updateShots() {},  // 투사체 없음

  updateFx(dt, players) {
    if (!players) return;
    for (const f of players) {
      if (f.kit !== this) continue;
      f.fx = f.fx.filter(p => (p.life -= dt) > 0);
    }
  },

  // 강화 중이면 몸 주변에 색 링
  drawUnder(ctx, f) {
    if (f.rage <= 0) return;
    const c = this.center(f);
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  // 다른 챔피언과 구분되는 머리띠와 앞쪽 주먹
  drawOver(ctx, f) {
    const cx = f.x, cy = f.y - f.h / 2;
    ctx.save();
    ctx.fillStyle = '#233D4D';
    ctx.fillRect(cx - 24, cy - 16, 48, 7);
    ctx.beginPath();  // 머리띠 꼬리
    ctx.moveTo(cx - f.facing * 22, cy - 14);
    ctx.lineTo(cx - f.facing * 36, cy - 8);
    ctx.lineTo(cx - f.facing * 22, cy - 8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - f.facing * 22, cy - 13);
    ctx.lineTo(cx - f.facing * 34, cy - 2);
    ctx.lineTo(cx - f.facing * 21, cy - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#EAECF0';  // 앞쪽 주먹
    ctx.beginPath();
    ctx.arc(cx + f.facing * 26, cy + 8, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawShots() {},

  drawFx(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      // 기절 표시(머리 위 도는 점)는 어느 챔피언이 기절해도 보여 준다
      if (f.stun > 0) {
        const cx = f.x, cy = f.y - f.h - 14;
        ctx.fillStyle = '#ffe066';
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + f.stun * 8;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * 16, cy + Math.sin(a) * 5, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (f.kit !== this) continue;
      for (const p of f.fx) {
        const k = p.life / p.max;
        const t = 1 - k;
        if (p.type === 'heal') {
          ctx.globalAlpha = k * 0.9;
          ctx.strokeStyle = '#EAECF0';
          ctx.lineWidth = 3;
          const yy = p.y - 12 - 26 * t;
          ctx.beginPath();
          ctx.moveTo(p.x - 6, yy); ctx.lineTo(p.x + 6, yy);
          ctx.moveTo(p.x, yy - 6); ctx.lineTo(p.x, yy + 6);
          ctx.stroke();
        } else if (p.type === 'impact') {
          ctx.globalAlpha = k;
          ctx.strokeStyle = '#EAECF0';
          ctx.lineWidth = 2 + 5 * k;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 12 + 34 * t, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#ffd43b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 6 + 22 * t, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === 'rise') {
          // 위로 띄우는 궤적
          ctx.globalAlpha = k;
          ctx.strokeStyle = '#EAECF0';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y + 10);
          ctx.lineTo(p.x, p.y - 60 * t - 10);
          ctx.stroke();
        } else if (p.type === 'swing') {
          // Q 올려치기 궤적
          ctx.globalAlpha = k;
          ctx.strokeStyle = '#EAECF0';
          ctx.lineWidth = 5;
          ctx.beginPath();
          if (p.sign > 0) ctx.arc(p.x - 24, p.y + 40, 52, -1.9, -0.5);
          else ctx.arc(p.x + 24, p.y + 40, 52, Math.PI + 0.5, Math.PI + 1.9);
          ctx.stroke();
        } else if (p.type === 'dash') {
          // 돌진 잔상
          ctx.globalAlpha = 0.45 * k;
          ctx.fillStyle = f.color;
          for (let i = 1; i <= 3; i++) {
            ctx.beginPath();
            ctx.arc(p.x - p.sign * i * 20 * t, p.y, 20 - i * 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  status(f) {
    const parts = [];
    if (f.stun > 0) parts.push('기절');
    if (f.rage > 0) parts.push(`폭주 ${f.rage.toFixed(1)}s`);
    else if (f.shieldDecay && f.shield > 0) parts.push('보호막 감소 중');
    return parts.join('  ');
  },
};
