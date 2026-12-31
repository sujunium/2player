// commandMapScene.js — 커맨드 맵 (연습 / DPS 측정 / 스킬 피해 로그)
//
// O 키 설정 화면에서 진입할 수 있다.
// 커맨드 맵 안에서 O 키를 누르면 더미 인형(디버프 적용 / 고정)과
// 스킬 쿨타임(원래대로 / 0초)을 설정할 수 있다.
// Esc 키를 누르면 선택 화면으로 돌아간다.

const COMMAND_MAP = {
  name: '커맨드 맵',
  theme: 'rooftop',
  bounds: { x: 0, y: 0, w: 960, h: 540 },
  platforms: [
    { x: 0,   y: 440, w: 960, h: 100 }, // 전체 바닥
    { x: 100, y: 310, w: 170, h: 16 },  // 좌측 연습 발판
    { x: 690, y: 310, w: 170, h: 16 },  // 우측 연습 발판
  ],
  spawns: [
    { x: 200, y: 440 }, // P1
    { x: 760, y: 440 }, // P2
  ],
  dummySpawn: { x: 480, y: 440 },
  camera: { minZoom: 1.0, maxZoom: 1.0, viewW: 960, viewH: 540 },
};

const DummyKit = ChampionKit.register({
  name: '더미 인형',
  info: '연습용 표적',
  details() { return []; },
  create(spawn, color) {
    return ChampionKit.createPlayer(this, spawn, color, { w: 48, h: 64, maxHp: 9999 }, {
      isDummy: true,
      facing: -1,
      onGround: true,
      stun: 0,
      burn: null,
      webSlow: 0,
      webSlowOwner: null,
      webSlam: null,
      swordMark: 0,
      slow: 0,
      dmgReduceTime: 0,
      dmgReduce: 0,
    });
  },
  speed() { return 0; },
  cast() {},
  tick() {},
  status() { return ''; },
  slowOn() { return 0; },
});

const DamageTracker = {
  active: false,
  attacker: null,
  playerIndex: -1,
  skill: '',
  windowSec: 5,
  maxLogs: 9,
  players: [
    { hits: [], total: 0, maxDps: 0 },
    { hits: [], total: 0, maxDps: 0 },
  ],
  logs: [],
  elapsed: 0,

  reset() {
    this.elapsed = 0;
    this.attacker = null;
    this.playerIndex = -1;
    this.skill = '';
    this.players = [
      { hits: [], total: 0, maxDps: 0 },
      { hits: [], total: 0, maxDps: 0 },
    ];
    this.logs = [];
  },

  setContext(attacker, playerIndex, skill) {
    this.attacker = attacker;
    this.playerIndex = playerIndex;
    this.skill = skill || '스킬';
  },

  clearContext() {
    this.attacker = null;
    this.playerIndex = -1;
    this.skill = '';
  },

  onDamage(target, hpLoss, absorbed, opts = {}) {
    if (!this.active) return;
    if (!target.isDummy) {
      if (!CommandMapScene.settings.allowPvp) return;
      if (target === this.attacker) return;
    }
    const total = hpLoss + absorbed;
    if (total < 0.05) return;
    const idx = this.playerIndex;
    if (idx !== 0 && idx !== 1) return;

    const skill = this.skill || '스킬';
    const stat = this.players[idx];
    const now = this.elapsed;
    stat.hits.push({ t: now, amount: total });
    stat.total += total;

    const dps = this.getDps(idx);
    if (dps > stat.maxDps) stat.maxDps = dps;

    const crit = !!opts.crit;
    const blocked = !crit && hpLoss < 0.05 && absorbed > 0.05;
    const targetLabel = target.isDummy ? '더미' : (target === CommandMapScene.players[0] ? 'P1' : 'P2');
    this.logs.unshift({
      playerIndex: idx,
      champName: this.attacker ? this.attacker.kit.name : `P${idx + 1}`,
      targetLabel,
      skill,
      amount: total,
      crit,
      blocked,
      t: now,
    });
    if (this.logs.length > this.maxLogs) this.logs.length = this.maxLogs;
  },

  prune(idx) {
    const cutoff = this.elapsed - this.windowSec;
    const hits = this.players[idx].hits;
    while (hits.length > 0 && hits[0].t < cutoff) hits.shift();
  },

  getDps(idx) {
    this.prune(idx);
    const hits = this.players[idx].hits;
    if (hits.length === 0) return 0;
    const sum = hits.reduce((acc, h) => acc + h.amount, 0);
    const span = Math.min(this.windowSec, Math.max(0.5, this.elapsed - hits[0].t + 0.1));
    return sum / span;
  },
};

const CommandMapScene = {
  // 커맨드 맵 설정값 (O 설정창과 공유)
  settings: {
    dummyMode: 'debuff',   // 'debuff' | 'fixed'
    zeroCooldown: false,   // false (원래대로) | true (쿨타임 0)
    targetMode: 'dummy',   // 'dummy' (더미만/상대 무시) | 'player' (상대 플레이어) | 'nearest' (가까운 대상)
    allowPvp: false,       // false (상대 공격 불가) | true (상대 공격 가능)
  },

  getTarget(playerIndex) {
    const f = this.players[playerIndex];
    const other = this.players[1 - playerIndex];
    const mode = this.settings.targetMode;
    if (mode === 'player') return other;
    if (mode === 'nearest') {
      const dd = Math.hypot(this.dummy.x - f.x, this.dummy.y - f.y);
      const dp = Math.hypot(other.x - f.x, other.y - f.y);
      return dp < dd ? other : this.dummy;
    }
    return this.dummy;
  },

  enter(params = {}) {
    this.map = COMMAND_MAP;
    this.returnMap = params.returnMap ?? MAPS[0];
    this.pick = params.pick ? [...params.pick] : [0, 1];

    ArenaView.use(this.map);
    this.camera = ArenaView.createCamera(this.map);

    this.reset();
    DamageTracker.active = true;

    for (let i = 0; i < 60; i++) this.camera.update(this.players, 1 / 60);
  },

  exit() {
    DamageTracker.active = false;
    DamageTracker.clearContext();
  },

  reset() {
    this.map.reset?.();
    this.players = this.map.spawns.map((sp, i) => {
      const f = KITS[this.pick[i]].create(sp, PLAYER_COLORS[i]);
      f._lastSkill = '기본 공격';
      f._lastSkillTime = 0;
      return f;
    });
    this.players[1].facing = -1;
    this.dummy = DummyKit.create({ ...this.map.dummySpawn }, '#94A3B8');
    KITS.forEach(k => k.reset());
    Effects.clear();
    Effects.shakeReq = 0;
    DamageTracker.reset();
    DamageTracker.active = true;
  },

  clearDummyDebuffs() {
    const d = this.dummy;
    d.stun = 0;
    d.burn = null;
    d.webSlow = 0;
    d.webSlowOwner = null;
    d.webSlam = null;
    d.swordMark = 0;
    d.slow = 0;
    d.dmgReduceTime = 0;
    d.dmgReduce = 0;
  },

  lockDummy() {
    const d = this.dummy;
    d.x = d.spawn.x;
    d.y = d.spawn.y;
    d.vx = 0;
    d.vy = 0;
    d.kx = 0;
    d.onGround = true;
    this.clearDummyDebuffs();
  },

  move(f, enemy, input, dt) {
    if (f.isDummy && this.settings.dummyMode === 'fixed') {
      this.lockDummy();
      return;
    }
    if (f.kit.move && f.kit.move(f, enemy, input, dt, this)) return;

    const b = this.map.bounds;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) f.facing = dir;
    const speed = f.kit.speed(f, enemy) * (f.moveMult ?? 1);
    f.vx = dir * speed;

    if (input.jump && f.onGround) {
      f.vy = f.jumpV ?? PHYS.jumpV;
      f.scaleX = 0.78;
      f.scaleY = 1.28;
      Effects.dust(f.x, f.y, 6);
    }
    const gravity = this.map.gravity ?? PHYS.gravity;
    f.vy = Math.min(f.vy + gravity * dt, PHYS.maxFall);

    const prevY = f.y;
    const wasAir = !f.onGround;
    const fallSpeed = f.vy;

    f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x + (f.vx + f.kx) * dt));
    f.kx *= Math.exp(-PHYS.kbDecay * dt);
    f.y += f.vy * dt;
    f.onGround = false;

    for (const p of this.map.platforms) {
      const overlapX = f.x + f.w / 2 > p.x && f.x - f.w / 2 < p.x + p.w;
      if (overlapX && f.vy >= 0 && prevY <= p.y && f.y >= p.y) {
        f.y = p.y;
        f.vy = 0;
        f.onGround = true;
      }
    }

    if (wasAir && f.onGround && fallSpeed > 120) {
      const amt = Math.min(1, Math.max(0.25, fallSpeed / 650));
      f.scaleX = 1 + 0.34 * amt;
      f.scaleY = 1 - 0.26 * amt;
    }
    if (wasAir && f.onGround && fallSpeed > 250) Effects.dust(f.x, f.y, 10);

    if (f.y > b.h + 120) {
      f.x = f.spawn.x;
      f.y = f.spawn.y;
      f.vx = 0; f.vy = 0; f.kx = 0;
    }
  },

  detectInputSkill(f, input) {
    if (input.ultimate && (f.cd.ult <= 0 || this.settings.zeroCooldown)) return '궁극기';
    if (input.skillQ && (f.cd.q <= 0 || this.settings.zeroCooldown)) return 'Q 스킬';
    if (input.skillE && (f.cd.e <= 0 || this.settings.zeroCooldown)) return 'E 스킬';
    if (input.attack && (f.cd.attack <= 0 || this.settings.zeroCooldown)) return '기본 공격';
    return null;
  },

  inferActiveSkill(f) {
    if (f.ultTime > 0 || f.ult || f.ultActive) return '궁극기';
    if (f.dash) return 'Q 스킬';
    if (f.attack) return '기본 공격';
    return f._lastSkill || '기본 공격';
  },

  updateBars(f, dt) {
    f.red ??= f.hp;
    f.white ??= f.hp;
    f.log ??= [];
    f.log.push(f.hp);
    const past = f.log.length > 30 ? f.log.shift() : f.log[0];
    const k = 1 - Math.exp(-10 * dt);
    f.red += (f.hp - f.red) * k;
    f.white += (past - f.white) * k;
    f.shieldBar ??= 0;
    f.shieldBar += (f.shield - f.shieldBar) * k;
  },

  update(dt) {
    // Esc로 커맨드 맵 나가기
    if (Input.justPressed('Escape')) {
      SceneManager.change(SelectScene, { pick: this.pick, map: this.returnMap });
      return;
    }

    // O로 커맨드 맵 설정 열기
    if (Input.justPressed('KeyO')) {
      SceneManager.change(SettingsScene, {
        pausedScene: this,
        commandMode: true,
        pick: this.pick,
        map: this.returnMap,
      });
      return;
    }

    // R로 더미/로그 빠른 초기화
    if (Input.justPressed('KeyR')) {
      this.reset();
      return;
    }

    DamageTracker.active = true;
    DamageTracker.elapsed += dt;

    const all = [...this.players, this.dummy];
    all.forEach(f => this.updateBars(f, dt));
    Effects.update(dt);
    World.theme.update(dt);
    KITS.forEach(k => k.updateFx(dt, all));

    if (Effects.hitstop > 0) {
      Effects.hitstop = Math.max(0, Effects.hitstop - dt);
      if (Effects.shakeReq) {
        this.camera.shake(Effects.shakeReq);
        Effects.shakeReq = 0;
      }
      return;
    }

    const scaleRecover = 1 - Math.exp(-13 * dt);
    for (const f of all) {
      if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt);
      if (f.hitSquash > 0) f.hitSquash = Math.max(0, f.hitSquash - dt * 7);
      f.scaleX = (f.scaleX ?? 1) + (1 - (f.scaleX ?? 1)) * scaleRecover;
      f.scaleY = (f.scaleY ?? 1) + (1 - (f.scaleY ?? 1)) * scaleRecover;
    }

    const players = this.players;
    const dummy = this.dummy;
    const inputs = [Input.read('p1'), Input.read('p2')];
    if (typeof Emotes !== 'undefined') {
      Emotes.update(players, dt);
      if (inputs[0].emote) Emotes.trigger(players[0], 'p1');
      if (inputs[1].emote) Emotes.trigger(players[1], 'p2');
    }

    // 쿨타임 0 옵션 적용
    if (this.settings.zeroCooldown) {
      for (const f of players) {
        f.cd.attack = 0;
        f.cd.q = 0;
        f.cd.e = 0;
        f.cd.ult = 0;
      }
    }

    // 더미 고정 모드일 경우 이동/디버프 차단
    if (this.settings.dummyMode === 'fixed') {
      this.lockDummy();
    } else if (dummy.stun > 0) {
      dummy.stun = Math.max(0, dummy.stun - dt);
    }

    const canAct = players.map(f => {
      if (!(f.stun > 0)) return true;
      f.stun = Math.max(0, f.stun - dt);
      return false;
    });

    players.forEach(f => { f._noDamage = !this.settings.allowPvp; });
    dummy._noDamage = false;

    const targets = [this.getTarget(0), this.getTarget(1)];
    const updatedSameKitPair = new Set();

    players.forEach((f, i) => {
      f.map = this.map;
      const target = targets[i];
      const inp = canAct[i] ? inputs[i] : NEUTRAL_INPUT;
      const typed = this.detectInputSkill(f, inp);
      if (typed) {
        f._lastSkill = typed;
        f._lastSkillTime = DamageTracker.elapsed;
      }

      DamageTracker.setContext(f, i, this.inferActiveSkill(f));
      f.kit.tick(f, target, dt, inp);
      this.move(f, target, inp, dt);

      if (canAct[i]) {
        const castSkill = this.detectInputSkill(f, inp) || f._lastSkill;
        DamageTracker.setContext(f, i, castSkill);
        f.kit.cast(f, inp, target);
      }

      DamageTracker.setContext(f, i, '기본 공격');
      f.kit.updateAttack(f, target, dt);

      DamageTracker.setContext(f, i, f._lastSkill || 'Q 스킬');
      if (target === dummy) {
        KITS.forEach(k => k.updateShots([f, dummy], dt));
      } else {
        const kit = f.kit;
        const pairBothSame = players[0].kit === players[1].kit && targets[0] === players[1] && targets[1] === players[0];
        if (!pairBothSame || !updatedSameKitPair.has(kit)) {
          if (pairBothSame) updatedSameKitPair.add(kit);
          KITS.forEach(k => k.updateShots([f, target], dt));
        }
      }

      DamageTracker.clearContext();
    });

    // 더미 물리 처리 (고정 모드면 제자리 고정, 디버프 모드면 넉백/중력 적용)
    if (this.settings.dummyMode === 'fixed') {
      this.lockDummy();
    } else {
      this.move(dummy, players[0], NEUTRAL_INPUT, dt);
    }

    // 더미 체력은 0 이하가 되면 즉시 회복해서 무한 연습 가능
    if (dummy.hp <= 0) {
      dummy.hp = dummy.maxHp;
      dummy.red = dummy.maxHp;
      dummy.white = dummy.maxHp;
    }

    // PvP 허용 시 플레이어 체력이 0이 되어도 커맨드 맵이 끝나지 않게 즉시 회복
    if (this.settings.allowPvp) {
      for (const f of players) {
        if (f.hp <= 0) {
          f.hp = f.maxHp;
          f.red = f.maxHp;
          f.white = f.maxHp;
        }
      }
    }

    // 쿨타임 0 옵션이 켜져 있으면 사용 직후에도 0 유지
    if (this.settings.zeroCooldown) {
      for (const f of players) {
        f.cd.attack = 0;
        f.cd.q = 0;
        f.cd.e = 0;
        f.cd.ult = 0;
      }
    }

    if (Effects.shakeReq) {
      this.camera.shake(Effects.shakeReq);
      Effects.shakeReq = 0;
    }
    all.forEach(f => Effects.watch(f));
  },

  frame(dt) {
    this.camera.update(this.players, dt);
  },

  drawDummy(ctx, d) {
    const r = d.h / 2;
    const cy = d.y - r;
    const sq = d.hitSquash ?? 0;

    ctx.save();
    if (sq > 0.01) {
      ctx.translate(d.x, cy);
      ctx.scale(1 + sq * 0.16, 1 - sq * 0.14);
      ctx.translate(-d.x, -cy);
    }

    // 바닥 받침대
    ctx.fillStyle = '#334155';
    ctx.fillRect(d.x - 18, d.y - 8, 36, 8);

    // 더미 몸체
    ctx.beginPath();
    ctx.arc(d.x, cy, r - 3, 0, Math.PI * 2);
    ctx.fillStyle = '#64748B';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();

    // 표적 과녁 원
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(d.x, cy, r - 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(d.x, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#F97316';
    ctx.fill();

    // 십자선
    ctx.beginPath();
    ctx.moveTo(d.x - 14, cy);
    ctx.lineTo(d.x + 14, cy);
    ctx.moveTo(d.x, cy - 14);
    ctx.lineTo(d.x, cy + 14);
    ctx.stroke();

    if (d.hitFlash > 0) {
      ctx.beginPath();
      ctx.arc(d.x, cy, r - 3, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = Math.min(0.85, d.hitFlash / 0.09);
      ctx.fill();
    }
    ctx.restore();

    // 머리 위 상태 표시
    const tags = [];
    if (this.settings.dummyMode === 'fixed') {
      tags.push('고정');
    } else {
      if (d.stun > 0) tags.push(`기절 ${d.stun.toFixed(1)}s`);
      if (d.burn && d.burn.ticks > 0) tags.push('화상');
      if (d.webSlow > 0) tags.push(`둔화 ${d.webSlow.toFixed(1)}s`);
      if (d.swordMark > 0) tags.push(`검흔 ${d.swordMark.toFixed(1)}s`);
    }
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px Pretendard, sans-serif';
    ctx.fillStyle = this.settings.dummyMode === 'fixed' ? '#38BDF8' : '#FDE047';
    ctx.fillText(tags.length ? `더미 · ${tags.join(' / ')}` : '더미', d.x, d.y - d.h - 10);
    ctx.restore();
  },

  drawPlayerPanel(ctx, f, idx, x) {
    const w = 228, h = 98;
    const dps = DamageTracker.getDps(idx);
    const stat = DamageTracker.players[idx];
    const who = idx === 1 ? 'p2' : 'p1';

    ctx.save();
    ctx.fillStyle = 'rgba(11, 21, 28, 0.84)';
    ctx.fillRect(x, 12, w, h);
    ctx.strokeStyle = f.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 12, w, h);

    ctx.textAlign = 'left';
    ctx.fillStyle = f.color;
    ctx.font = 'bold 14px Pretendard, sans-serif';
    ctx.fillText(`P${idx + 1} · ${f.kit.name}`, x + 10, 32);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFD43B';
    ctx.font = 'bold 18px Pretendard, sans-serif';
    ctx.fillText(`DPS ${dps.toFixed(1)}`, x + w - 10, 33);

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(234,236,240,0.9)';
    ctx.font = '12px Pretendard, sans-serif';
    ctx.fillText(`누적 피해 ${Math.round(stat.total)}   최대 ${stat.maxDps.toFixed(1)}`, x + 10, 56);

    ArenaView.drawSkillBoxes(ctx, f, who, x + 10, 66, {
      size: 28,
      gap: 8,
      zeroCooldown: this.settings.zeroCooldown,
    });

    const status = f.kit.status(f);
    if (status) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#A5D8FF';
      ctx.font = '11px Pretendard, sans-serif';
      ctx.fillText(status, x + w - 10, 88);
    }
    ctx.restore();
  },

  drawTopBadge(ctx, W) {
    const bw = 458, bh = 32, bx = (W - bw) / 2, by = 12;
    const dummyLabel = this.settings.dummyMode === 'fixed' ? '고정' : '디버프';
    const cdLabel = this.settings.zeroCooldown ? '0초' : '원래';
    const targetLabel = this.settings.targetMode === 'player' ? '상대'
      : this.settings.targetMode === 'nearest' ? '가까운 대상' : '더미만';
    const pvpLabel = this.settings.allowPvp ? '가능' : '불가';

    ctx.save();
    ctx.fillStyle = 'rgba(11, 21, 28, 0.88)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = PALETTE.orange;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.white;
    ctx.font = 'bold 11px Pretendard, sans-serif';
    ctx.fillText(
      `더미:${dummyLabel} | 쿨:${cdLabel} | 조준:${targetLabel} | PvP:${pvpLabel} | [O]설정 [R]초기화 [Esc]나가기`,
      W / 2, by + 20
    );
    ctx.restore();
  },

  drawDamageLog(ctx, W, H) {
    const pw = 368, ph = 84, px = (W - pw) / 2, py = H - ph - 8;
    const logs = DamageTracker.logs;

    ctx.save();
    ctx.fillStyle = 'rgba(11, 21, 28, 0.84)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(234,236,240,0.3)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px, py, pw, ph);

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(234,236,240,0.7)';
    ctx.font = 'bold 11px Pretendard, sans-serif';
    ctx.fillText('스킬 데미지 로그 (최신 순)', px + 10, py + 15);

    if (logs.length === 0) {
      ctx.fillStyle = 'rgba(234,236,240,0.45)';
      ctx.font = '12px Pretendard, sans-serif';
      ctx.fillText('더미 또는 상대를 공격하면 스킬별 피해가 표시됩니다.', px + 10, py + 44);
      ctx.restore();
      return;
    }

    const visible = logs.slice(0, 4);
    visible.forEach((entry, i) => {
      const y = py + 32 + i * 16;
      const pColor = PLAYER_COLORS[entry.playerIndex];
      const tag = entry.crit ? ' (치명!)' : entry.blocked ? ' (막힘)' : '';
      const amtColor = entry.crit ? '#FFD43B' : entry.blocked ? '#FF9F1C' : '#FFFFFF';

      ctx.textAlign = 'left';
      ctx.fillStyle = pColor;
      ctx.font = 'bold 12px Pretendard, sans-serif';
      ctx.fillText(`[P${entry.playerIndex + 1} · ${entry.champName}]`, px + 10, y);

      ctx.fillStyle = 'rgba(234,236,240,0.92)';
      ctx.font = '12px Pretendard, sans-serif';
      ctx.fillText(`${entry.skill} → ${entry.targetLabel || '더미'}`, px + 118, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = amtColor;
      ctx.font = 'bold 12px Pretendard, sans-serif';
      ctx.fillText(`${Math.max(1, Math.round(entry.amount))}${tag}`, px + pw - 10, y);
    });
    ctx.restore();
  },

  render(ctx) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    const all = [...this.players, this.dummy];

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(0, 0, W, H);

    // 무대 + 플레이어 + 더미 렌더링
    ctx.save();
    this.camera.apply(ctx);
    World.theme.drawBackground(ctx, this.camera);
    World.theme.drawPlatforms(ctx);

    // 연습장 격자 오버레이 (은은하게)
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.map.bounds.w; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 440);
      ctx.stroke();
    }
    ctx.restore();

    for (const f of this.players) if (!f.hidden) f.kit.drawUnder(ctx, f);
    this.drawDummy(ctx, this.dummy);
    for (const f of this.players) {
      if (f.hidden) continue;
      ArenaView.drawFighter(ctx, f);
      f.kit.drawOver(ctx, f);
    }
    const t0 = this.getTarget(0);
    const t1 = this.getTarget(1);
    if (this.settings.targetMode === 'player') {
      KITS.forEach(k => k.drawShots(ctx, this.players));
      KITS.forEach(k => k.drawFx(ctx, this.players));
    } else if (this.settings.targetMode === 'dummy') {
      for (const f of this.players) {
        f.kit.drawShots(ctx, [f, this.dummy]);
        f.kit.drawFx(ctx, [f, this.dummy]);
      }
    } else {
      const drawnKits = new Set();
      this.players.forEach((f, i) => {
        const target = i === 0 ? t0 : t1;
        if (target === this.dummy) {
          f.kit.drawShots(ctx, [f, this.dummy]);
          f.kit.drawFx(ctx, [f, this.dummy]);
        } else {
          const samePair = this.players[0].kit === this.players[1].kit && t0 === this.players[1] && t1 === this.players[0];
          if (!samePair || !drawnKits.has(f.kit)) {
            if (samePair) drawnKits.add(f.kit);
            f.kit.drawShots(ctx, [f, target]);
            f.kit.drawFx(ctx, [f, target]);
          }
        }
      });
    }
    Effects.draw(ctx);
    ctx.restore();

    // HUD
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.drawPlayerPanel(ctx, this.players[0], 0, 16);
    this.drawPlayerPanel(ctx, this.players[1], 1, W - 244);
    this.drawTopBadge(ctx, W);
    this.drawDamageLog(ctx, W, H);
  },
};
