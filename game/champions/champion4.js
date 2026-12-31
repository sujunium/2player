// champion4.js — 폭탄마 (포물선 폭격형). 수치는 CHAMP4에서 수정
//
// 특성: 폭발 피해가 폭발 중심에서의 거리에 따라 달라진다.
//       폭발 중심에 가까울수록 최대 피해(maxDamage), 범위 끝에 가까울수록 최소 피해(minDamage).
//       (자기 폭탄에 자해 피해는 없다)
//
// 상태는 모두 플레이어 데이터(f)에 둔다. (bombs, mines, fx)
// 1P와 2P가 같은 챔피언을 골라도 상태가 섞이지 않는다.
const CHAMP4 = {
  maxHp: 70, w: 48, h: 64, moveSpeed: 200,
  gravity: 1400,  // 폭탄 포물선용 중력 (플레이어 중력과 별개)

  // 일반 공격: 상대를 겨냥해 던지는 폭탄. 땅에 닿으면 0.5초 뒤 폭발, 사람에 닿으면 즉시 폭발
  attack: {
    cd: 0.7, minDamage: 1, maxDamage: 2, vx: 330,
    radius: 130, kb: { x: 260, y: -260 }, fuse: 0.5, r: 9,
    color: '#FE7F2D', shake: 4,
  },

  // Q: 추적 폭탄. life 동안 상대를 따라가고, 시간이 끝나면 그 자리에서 폭발
  q: {
    cd: 6, minDamage: 5, maxDamage: 7, vx: 240, vy: -280, speed: 300, turn: 5, life: 1.5,
    radius: 130, kb: { x: 240, y: -180 }, r: 9, color: '#74c0fc', shake: 4,
  },

  // E: 지뢰. 제자리에 설치한다. 1초 동안 보이다가 투명해지며, 상대가 밟으면 즉시 폭발한다
  e: {
    cd: 7, life: 1.0, damage: 10, radius: 90, kb: { x: 240, y: -200 },
    trigger: { w: 44, h: 64 },  // 지뢰 바로 위 이 범위 안에 상대 몸이 닿으면 밟은 것
    r: 14, color: '#ffd43b', shake: 4,
  },

  // S: 대형 폭탄. 넓은 범위에서 거리 비례 피해
  ult: {
    cd: 30, minDamage: 10, maxDamage: 30, vx: 300,
    radius: 1000, kb: { x: 460, y: -320 }, fuse: 0.5, r: 15,
    color: '#ff6b6b', shake: 24, big: true,
  },
};

const Bomber = {
  name: '폭탄마',
  info: `포물선 폭격형 · 체력 ${CHAMP4.maxHp}`,
  details() {
  const C = CHAMP4;
  const skillLines = [
    `일반 공격: 상대 겨냥 폭탄 · 반경 ${C.attack.radius} · 피해 ${C.attack.minDamage}–${C.attack.maxDamage}`,
    `Q: ${C.q.life}초 추적 폭탄 · 반경 ${C.q.radius} · 피해 ${C.q.minDamage}–${C.q.maxDamage}`,
    `E: 지뢰 · 반경 ${C.e.radius} · 피해 ${C.e.damage} · 숨은 뒤에도 작동`,
    `S: 상대 겨냥 대형 폭탄 · 반경 ${C.ult.radius} · 피해 ${C.ult.minDamage}–${C.ult.maxDamage}`,
  ];
  const fixedLines = ['특성: 폭발 중심에 가까울수록 피해 증가'];
  return [...skillLines, ...fixedLines];
  },  // 챔피언 객체에는 상태를 두지 않는다

  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, CHAMP4, { bombs: [], mines: [] });
  },

  speed(f, enemy) {
    let mult = 1;
    mult -= enemy.kit.slowOn?.(enemy, f) ?? 0;
    return CHAMP4.moveSpeed * mult;
  },

  center(f) {
    return { x: f.x, y: f.y - f.h / 2 };
  },

  cast(f, input, enemy) {
    const C = CHAMP4;

    if (input.attack && f.cd.attack <= 0) {
      f.cd.attack = C.attack.cd;
      this.throwBomb(f, C.attack, 'basic', enemy);
    }

    if (input.skillQ && f.cd.q <= 0) {
      f.cd.q = C.q.cd;
      this.throwQ(f, C.q, enemy);
    }

    if (input.skillE && f.cd.e <= 0) {
      f.cd.e = C.e.cd;
      f.mines.push({ x: f.x, y: f.y, life: C.e.life, max: C.e.life, def: C.e });
    }

    if (input.ultimate && f.cd.ult <= 0) {
      f.cd.ult = C.ult.cd;
      this.throwBomb(f, C.ult, 'ult', enemy);
    }
  },

  // 상대를 겨냥해 던진다: 상대 위치에 닿도록 날아가는 시간과 속도를 계산한다
  throwBomb(f, def, kind, enemy) {
    const c = this.center(f);
    const t = this.center(enemy);
    const dir = t.x >= c.x ? 1 : -1;
    const x0 = c.x + dir * 22;
    const dx = t.x - x0, dy = t.y - c.y;
    // 날아가는 시간: 기존 수평 속도(def.vx) 기준 거리로 정하고, 너무 짧거나 길지 않게 제한
    const flight = Math.max(0.4, Math.min(0.9, Math.abs(dx) / def.vx));
    const vx = dx / flight;
    const vy = (dy - 0.5 * CHAMP4.gravity * flight * flight) / flight;
    f.bombs.push({
      kind, owner: f, def, sign: dir,
      x: x0, y: c.y,
      vx, vy,
      r: def.r, state: 'fly', fuse: 0, rot: 0, trail: [],
    });
  },

  throwQ(f, def, enemy) {
    const c = this.center(f);
    f.bombs.push({
      kind: 'q', owner: f, def, sign: f.facing,
      x: c.x + f.facing * 18, y: c.y - 8,
      vx: f.facing * def.vx, vy: def.vy,
      r: def.r, state: 'home', fuse: 0, life: def.life, rot: 0, trail: [],
    });
  },

  tick(f, enemy, dt) {
    for (const k in f.cd) f.cd[k] = Math.max(0, f.cd[k] - dt);
  },

  // 근접 판정 없음 (폭탄은 updateShots에서 처리)
  updateAttack() {},

  // 폭발: 범위 안의 상대에게 피해. 피해는 폭발 중심에서의 거리에 반비례한다 (가까울수록 큼)
  explode(f, enemy, x, y, def) {
    // 상대 피해 (폭발 지점과 상대 판정 상자의 최단 거리)
    const ebox = Coords.box(enemy);
    const nx = Math.max(ebox.x, Math.min(x, ebox.x + ebox.w));
    const ny = Math.max(ebox.y, Math.min(y, ebox.y + ebox.h));
    const dist = Math.hypot(x - nx, y - ny);
    if (dist <= def.radius) {
      const sign = enemy.x >= x ? 1 : -1;
      // 특성: 폭발 거리에 따른 피해 (중심 = maxDamage, 범위 끝 = minDamage)
      let dmg = def.damage;
      if (def.maxDamage !== undefined) {
        const k = 1 - Math.min(1, dist / def.radius);
        dmg = def.minDamage + (def.maxDamage - def.minDamage) * k;
      }
      Champ.damage(enemy, dmg);
      Champ.knockback(enemy, def.kb, sign);
    }

    // 연출
    f.fx.push({
      type: 'blast', x, y, r: def.radius, color: def.color, big: !!def.big,
      life: def.big ? 0.45 : 0.35, max: def.big ? 0.45 : 0.35,
    });
    Effects.shakeReq = Math.max(Effects.shakeReq, def.shake);
    if (def.big) {
      Effects.shockwave(x, y, { maxR: Math.min(def.radius, 620), life: 0.6, color: '#FFD43B', width: 26 });
      Effects.requestHitstop(0.075);
    }
    Effects.spark(x, y, def.color, 1);
  },

  // 플레이어마다 자기 폭탄/지뢰만 갱신한다 (1P/2P 독립)
  updateShots(players, dt) {
    const b = World.map.bounds;
    for (const f of players) {
      if (f.kit !== this) continue;
      const enemy = players.find(p => p !== f);
      f.bombs = f.bombs.filter(s => this.stepBomb(f, enemy, s, b, dt));
      f.mines = f.mines.filter(m => this.stepMine(f, enemy, m, dt));
    }
  },

  stepBomb(f, enemy, s, b, dt) {
    const C = CHAMP4;
    const def = s.def;
    const ebox = Coords.box(enemy);
    const box = { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 };

    if (s.kind === 'q') {
      // 추적: 속도 방향을 상대 쪽으로 조금씩 돌린다
      const t = this.center(enemy);
      const want = Math.atan2(t.y - s.y, t.x - s.x);
      let ang = Math.atan2(s.vy, s.vx);
      let diff = want - ang;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = def.turn * dt;
      ang += Math.max(-turn, Math.min(turn, diff));
      s.vx = Math.cos(ang) * def.speed;
      s.vy = Math.sin(ang) * def.speed;

      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += 6 * dt;
      s.trail.unshift({ x: s.x, y: s.y });
      if (s.trail.length > 8) s.trail.pop();

      if (Coords.overlap(box, ebox)) { this.explode(f, enemy, s.x, s.y, def); return false; }
      if (s.life <= 0) { this.explode(f, enemy, s.x, s.y, def); return false; }  // 시간 초과: 그 자리에서 폭발
      return true;
    }

    // 일반/궁극기: 포물선
    if (s.state === 'fly') {
      s.vy += C.gravity * dt;
      s.rot += s.sign * 5 * dt;
      const prevBottom = s.y + s.r;
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      if (s.vy >= 0) {
        for (const p of World.map.platforms) {
          if (s.x + s.r > p.x && s.x - s.r < p.x + p.w && prevBottom <= p.y && s.y + s.r >= p.y) {
            s.y = p.y - s.r;  // 발판 위에 착지
            s.vx = 0;
            s.vy = 0;
            s.state = 'fuse';
            s.fuse = def.fuse;
            break;
          }
        }
      }
      if (s.x < b.x - 40 || s.x > b.x + b.w + 40 || s.y > b.y + b.h + 120) return false;
    } else {
      s.fuse -= dt;  // 착지 후 폭발 대기
    }

    // 사람에 닿으면 즉시 폭발 (발사한 본인 제외)
    if (Coords.overlap(box, ebox)) {
      this.explode(f, enemy, s.x, s.y, def);
      return false;
    }
    if (s.state === 'fuse' && s.fuse <= 0) {
      this.explode(f, enemy, s.x, s.y, def);
      return false;
    }
    return true;
  },

  stepMine(f, enemy, m, dt) {
    // 나는 밟아도 터지지 않고, 상대가 밟아야 터진다.
    // 지뢰 바로 위(서 있는 상대의 몸이 닿는 높이)만 '밟음'으로 본다.
    const t = m.def.trigger;
    const box = { x: m.x - t.w / 2, y: m.y - t.h, w: t.w, h: t.h + 6 };
    if (Coords.overlap(box, Coords.box(enemy))) {
      this.explode(f, enemy, m.x, m.y - 8, m.def);
      return false;
    }
    // 1초가 지나면 투명해질 뿐 사라지지 않는다. 투명해진 뒤에도 밟으면 터진다.
    m.life = Math.max(0, m.life - dt);
    return true;
  },

  updateFx(dt, players) {
    if (!players) return;
    for (const f of players) {
      if (f.kit !== this) continue;
      f.fx = f.fx.filter(p => {
        if (p.vx !== undefined) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += p.g * dt;
        }
        return (p.life -= dt) > 0;
      });
    }
  },

  drawUnder() {},

  // 다른 챔피언(동그란 몸)과 구분되는 고글
  drawOver(ctx, f) {
    const cx = f.x, cy = f.y - f.h / 2;
    ctx.save();
    ctx.fillStyle = '#111111';
    ctx.fillRect(cx - 18, cy - 10, 36, 7);
    ctx.beginPath();
    ctx.arc(cx - 8, cy - 6, 6, 0, Math.PI * 2);
    ctx.arc(cx + 8, cy - 6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EAECF0';
    ctx.beginPath();
    ctx.arc(cx - 10, cy - 8, 2, 0, Math.PI * 2);
    ctx.arc(cx + 6, cy - 8, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawTrail(ctx, s) {
    const n = s.trail.length;
    if (!n) return;
    ctx.fillStyle = s.def.color;
    for (let i = 0; i < n; i++) {
      ctx.globalAlpha = 0.4 * (1 - i / n);
      ctx.beginPath();
      ctx.arc(s.trail[i].x, s.trail[i].y, Math.max(1, s.r * 0.7 * (1 - i / n)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  drawBomb(ctx, s) {
    const r = s.r;
    const def = s.def;
    ctx.save();
    ctx.translate(s.x, s.y);

    // 폭발 대기 중이면 깜빡이는 빛
    if (s.state === 'fuse') {
      const on = Math.floor(s.fuse * 16) % 2 === 0;
      ctx.globalAlpha = on ? 0.55 : 0.2;
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.rotate(s.rot || 0);
    ctx.fillStyle = '#1b1b1b';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#EAECF0';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(-r * 0.35, -r * 0.35, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // 심지와 불꽃
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r * 0.3, -r * 0.8);
    ctx.quadraticCurveTo(r * 0.8, -r * 1.3, r * 0.5, -r * 1.5);
    ctx.stroke();
    ctx.fillStyle = s.state === 'fuse' && Math.floor(s.fuse * 16) % 2 === 0 ? '#EAECF0' : def.color;
    ctx.beginPath();
    ctx.arc(r * 0.5, -r * 1.5, r * 0.28 + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  drawMine(ctx, m) {
    const blink = Math.floor(m.life * 10) % 2 === 0;
    ctx.save();
    // 수명 동안 보이다가 끝나면 투명해진다 (투명해진 뒤에도 밟으면 터진다)
    ctx.globalAlpha = Math.min(1, Math.max(0, m.life * 4));
    if (ctx.globalAlpha <= 0) { ctx.restore(); return; }
    ctx.translate(m.x, m.y - 6);
    ctx.fillStyle = '#1b1b1b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#EAECF0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = blink ? m.def.color : '#FE7F2D';
    ctx.beginPath();
    ctx.arc(0, -4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  drawShots(ctx, players) {
    if (!players) return;
    ctx.save();
    for (const f of players) {
      if (f.kit !== this) continue;
      for (const m of f.mines) this.drawMine(ctx, m);
      for (const s of f.bombs) {
        if (s.kind === 'q') this.drawTrail(ctx, s);
        this.drawBomb(ctx, s);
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
        if (p.type === 'blast') {
          const rr = p.r * (0.3 + 0.7 * t);
          ctx.globalAlpha = 0.35 * k;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.9 * k;
          ctx.strokeStyle = '#EAECF0';
          ctx.lineWidth = p.big ? 6 : 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.big ? 8 : 4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr * 0.72, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === 'puff') {
          ctx.globalAlpha = k;
          ctx.strokeStyle = '#EAECF0';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8 + 22 * t, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  status() {
    return '';
  },
};
