// map14.js — 특급 열차 (실내 객실 + 기차 위 실외, 바다→숲→사막→설국 순환 및 터널 암전/충돌 기믹)
const MAP14 = {
  name: '특급 열차',
  theme: 'train',
  bounds: { x: 0, y: 0, w: 960, h: 540 },
  ROOF_Y: 268,
  MID_Y: 376,
  FLOOR_Y: 484,

  // 줄 간격 108px로 모든 챔피언이 실내 바닥 ↔ 선반 ↔ 기차 지붕을 자유롭게 오르내릴 수 있다.
  // 지붕 중앙 해치(420~540)와 양끝 연결 통로(0~80, 880~960)로 터널 경고 시 빠르게 객실로 대피 가능.
  platforms: [
    { x: 80,  y: 268, w: 340, h: 18, roof: true },
    { x: 540, y: 268, w: 340, h: 18, roof: true },
    { x: 16,  y: 376, w: 68,  h: 14, vestibule: true },
    { x: 190, y: 376, w: 170, h: 14, rack: true },
    { x: 600, y: 376, w: 170, h: 14, rack: true },
    { x: 876, y: 376, w: 68,  h: 14, vestibule: true },
    { x: 0,   y: 484, w: 960, h: 56, floor: true },
  ],
  spawns: [{ x: 260, y: 484 }, { x: 700, y: 484 }],
  camera: { minZoom: 1.0, maxZoom: 1.3 },

  BIOMES: ['sea', 'forest', 'desert', 'snow'],
  BIOME_LABELS: {
    sea: '푸른 바다',
    forest: '초록 숲',
    desert: '붉은 사막',
    snow: '하얀 설국',
  },
  TIMING: {
    firstCruise: 8.5,
    cruise: 10.0,
    warning: 3.2,
    enter: 0.62,
    inside: 4.8,
    exit: 0.62,
  },

  biomeIndex: 0,
  phase: 'cruise',       // 'cruise' | 'warning' | 'enter' | 'inside' | 'exit'
  phaseTime: 0,
  phaseDur: 8.5,
  darkness: 0,           // 0(밝음) ~ 1(완전 암전)
  exitFlash: 0,          // 터널 탈출 시 빛 번짐
  tunnelFrontX: 1120,    // 터널 입구 벽 선단 X (우→좌로 휩쓸고 지나감)
  tunnelBackX: 1120,     // 터널 출구 벽 선단 X
  bannerTimer: 0,
  bannerBiome: 0,
  _warnBeepStep: -1,

  currentBiome() {
    return this.BIOMES[this.biomeIndex] || 'sea';
  },

  warningRemaining() {
    if (this.phase !== 'warning') return 0;
    return Math.max(0, this.phaseDur - this.phaseTime);
  },

  reset() {
    this.biomeIndex = 0;
    this.phase = 'cruise';
    this.phaseTime = 0;
    this.phaseDur = this.TIMING.firstCruise;
    this.darkness = 0;
    this.exitFlash = 0;
    this.tunnelFrontX = this.bounds.w + 140;
    this.tunnelBackX = this.bounds.w + 140;
    this.bannerTimer = 2.4;
    this.bannerBiome = 0;
    this._warnBeepStep = -1;
  },

  // 기차 위(실외)에서 터널 윗부분에 부딪혔을 때 뒤로 날아가 허공 낙하 판정으로 이어짐
  blastPlayer(f) {
    if (!f || f._tunnelBlast || f._dying || f.hp <= 0) return;
    f._tunnelBlast = {
      x: f.x,
      y: Math.min(f.y, this.ROOF_Y),
      vx: -2350,
      vy: -260,
      timer: 0,
      maxDur: 0.44,
    };
    f.stun = Math.max(f.stun ?? 0, 0.55);
    f.hitFlash = 0.24;
    f.hitSquash = 1.0;
    f.introFlailing = true;
    f.onGround = false;
    if (f.dash) f.dash = null;

    if (typeof Effects !== 'undefined') {
      Effects.shakeReq = Math.max(Effects.shakeReq, 11);
      Effects.requestHitstop?.(0.055);
      Effects.crossFlash?.(f.x, f.y - f.h / 2, '#FFFFFF', 82, 0.18);
      Effects.ring?.(f.x, f.y - f.h / 2, '#FFC349', 96, 0.28, 7);
      Effects.spark?.(f.x, f.y - f.h / 2, '#FF8C42', -1);
    }
    if (typeof Preferences !== 'undefined' && Preferences.playUiBeep) {
      Preferences.playUiBeep(170, 0.14);
    }
  },

  updateBlasts(players, dt) {
    const fallDmg = typeof FALL_DAMAGE !== 'undefined' ? FALL_DAMAGE : 20;
    const respawnInvuln = typeof RESPAWN_INVULN_DURATION !== 'undefined' ? RESPAWN_INVULN_DURATION : 0.5;

    for (const f of players || []) {
      const b = f._tunnelBlast;
      if (!b) continue;
      b.timer += dt;
      b.vy += 900 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      f.x = b.x;
      f.y = b.y;
      f.vx = b.vx;
      f.vy = b.vy;
      f.kx = 0;
      f.onGround = false;
      f.introFlailing = true;
      f.introFlailTime = (f.introFlailTime ?? 0) + dt * 1.4;

      if (b.x < -85 || b.timer >= b.maxDur) {
        f._tunnelBlast = null;
        // 허공에 떨어진 판정: 객실 스폰으로 복귀 + 보호막 무시 낙하 피해
        f.x = f.spawn.x;
        f.y = f.spawn.y;
        f.vx = 0;
        f.vy = 0;
        f.kx = 0;
        f.stun = 0;
        f.onGround = true;
        f.introFlailing = false;
        f._isEnvDamage = true;
        f.hp = Math.max(0, f.hp - fallDmg);
        f._isEnvDamage = false;
        f.invuln = Math.max(f.invuln ?? 0, respawnInvuln);
        if (typeof Effects !== 'undefined') {
          Effects.dust?.(f.x, f.y, 12);
        }
      }
    }
  },

  update(players, dt = 1 / 60) {
    this.phaseTime += dt;
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);

    const T = this.TIMING;
    const W = this.bounds.w;

    if (this.phase === 'cruise') {
      this.darkness = 0;
      this.exitFlash = 0;
      if (this.phaseTime >= this.phaseDur) {
        this.phase = 'warning';
        this.phaseTime = 0;
        this.phaseDur = T.warning;
        this._warnBeepStep = -1;
      }
    } else if (this.phase === 'warning') {
      this.darkness = 0;
      const remain = Math.max(0, this.phaseDur - this.phaseTime);
      const sec = Math.ceil(remain);
      if (sec <= 3 && sec >= 1 && sec !== this._warnBeepStep) {
        this._warnBeepStep = sec;
        if (typeof Preferences !== 'undefined' && Preferences.playUiBeep) {
          Preferences.playUiBeep(sec === 1 ? 980 : 760, 0.065);
        }
      }
      if (this.phaseTime >= this.phaseDur) {
        this.phase = 'enter';
        this.phaseTime = 0;
        this.phaseDur = T.enter;
        this.tunnelFrontX = W + 140;
        if (typeof Effects !== 'undefined') {
          Effects.shakeReq = Math.max(Effects.shakeReq, 5.5);
        }
      }
    } else if (this.phase === 'enter') {
      const p = Math.min(1, this.phaseTime / this.phaseDur);
      this.tunnelFrontX = (W + 140) - p * (W + 280);
      // 터널이 차체를 덮는 순간 급속히 캄캄해짐
      this.darkness = Math.min(1, Math.max(0, (p - 0.18) / 0.65));

      for (const f of players || []) {
        if (f._tunnelBlast || f._dying || f.hp <= 0) continue;
        const onRoof = f.y <= this.ROOF_Y + 12 || (f.y - f.h * 0.55) < this.ROOF_Y;
        const archHit = f.x + f.w * 0.3 >= this.tunnelFrontX - 18;
        if (onRoof && archHit) {
          this.blastPlayer(f);
        }
      }

      if (this.phaseTime >= this.phaseDur) {
        this.phase = 'inside';
        this.phaseTime = 0;
        this.phaseDur = T.inside;
        this.darkness = 1;
        // 캄캄한 터널 안에서 다음 배경으로 전환
        this.biomeIndex = (this.biomeIndex + 1) % this.BIOMES.length;
      }
    } else if (this.phase === 'inside') {
      this.darkness = 1;
      for (const f of players || []) {
        if (f._tunnelBlast || f._dying || f.hp <= 0) continue;
        if (f.y <= this.ROOF_Y + 8) {
          // 터널 안에서 기차 지붕 위로 올라간 경우 즉시 터널 천장에 충돌
          this.blastPlayer(f);
        } else if (f.y > this.ROOF_Y + 12 && f.y - f.h < this.ROOF_Y + 4 && f.vy < 0) {
          // 객실 안에서 점프하다가 실수로 지붕 위로 뚫고 나가지 않도록 천장 막음
          f.y = this.ROOF_Y + f.h + 4;
          f.vy = Math.max(60, -f.vy * 0.2);
        }
      }

      if (this.phaseTime >= this.phaseDur) {
        this.phase = 'exit';
        this.phaseTime = 0;
        this.phaseDur = T.exit;
        this.tunnelBackX = W + 140;
        this.bannerBiome = this.biomeIndex;
        this.bannerTimer = 2.6;
        if (typeof Effects !== 'undefined') {
          Effects.shakeReq = Math.max(Effects.shakeReq, 3.5);
        }
      }
    } else if (this.phase === 'exit') {
      const p = Math.min(1, this.phaseTime / this.phaseDur);
      this.tunnelBackX = (W + 140) - p * (W + 280);
      this.darkness = Math.max(0, 1 - p * 1.45);
      this.exitFlash = Math.sin(Math.min(1, p * 1.15) * Math.PI) * 0.5;

      if (this.phaseTime >= this.phaseDur) {
        this.phase = 'cruise';
        this.phaseTime = 0;
        this.phaseDur = T.cruise;
        this.darkness = 0;
        this.exitFlash = 0;
      }
    }

    this.updateBlasts(players, dt);
  },
};
