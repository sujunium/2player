// battleScene.js — 전투 장면
//
// 상태는 모두 이 장면이 소유한다. (players, pick, result, overTime, camera)
// 선택한 챔피언은 enter(params)로 받는다: { pick: [p1Index, p2Index], map }
// 전투 규칙/판정 코드는 기존 core.js와 같다.
// 결과 표시는 3단계에서 별도 장면으로 분리한다.

const PHYS = { gravity: 1800, jumpV: -760, maxFall: 1200, kbDecay: 8 };
const FALL_DAMAGE = 20;
const START_INVULN_DURATION = 1.5;   // 게임 시작 후 무적 시간(초)
const RESPAWN_INVULN_DURATION = 0.5; // 공허 리스폰 후 무적 시간(초)
const DEATH_CHARGE_DURATION = 0.45;  // 사망 시 흰색으로 부푸는 시간(초)
const DEATH_END_DELAY = 1.65;        // 결과 화면으로 넘어가기 전 대기 시간(초)
const SHIELD_VIS = 4;  // 체력바의 보호막 표시 배율
const INTRO_EMPTY_DURATION = 1.2;  // 아무것도 없는 맵만 보여주는 시간(초)
const INTRO_LOOK_DURATION = 1.5;   // 착지 후 두리번거리는 시간(초)
const FIGHT_BANNER_DURATION = 0.7; // FIGHT! 문구 유지 시간(초)
const NEUTRAL_INPUT = {
  left: false, right: false, up: false, jump: false, attack: false, attackHeld: false,
  skillQ: false, skillQHeld: false, skillE: false, ultimate: false, ultimateHeld: false,
};

const BattleScene = {
  enter(params = {}) {
    this.map = params.map ?? MAP1;
    this.pick = params.pick ? [...params.pick] : [0, 1];
    this.mode = params.mode || 'normal';
    this.isBossMode = this.mode === 'boss';
    this.bossPick = params.bossPick ?? null;
    ArenaView.use(this.map);

    this.camera = ArenaView.createCamera(this.map);

    this.result = '';
    this.overTime = 0;

    this.reset();
    this.startIntro();
    if (typeof Preferences !== 'undefined' && Preferences.switchBgm) {
      Preferences.switchBgm('battle', { restart: true });
    }
  },

  findIntroGroundY(f) {
    const platforms = this.map.platforms || [];
    let bestY = Infinity;
    for (const p of platforms) {
      const overlapX = f.spawn.x + f.w / 2 > p.x && f.spawn.x - f.w / 2 < p.x + p.w;
      if (overlapX && p.y >= f.spawn.y - 4 && p.y < bestY) {
        bestY = p.y;
      }
    }
    return bestY !== Infinity ? bestY : f.spawn.y;
  },

  startIntro() {
    // 각 캐릭터 바로 아래의 가장 가까운 땅(발판) y좌표를 착지 지점으로 계산
    for (const f of this.players) {
      f.introGroundY = this.findIntroGroundY(f);
    }

    // 카메라가 빈 맵(착지 구역)을 비추도록 앵커를 먼저 잡는다
    const spawnAnchors = this.players.map(f => ({
      x: f.spawn.x, y: f.introGroundY, w: f.w, h: f.h,
    }));
    for (let i = 0; i < 120; i++) this.camera.update(spawnAnchors, 1 / 60);

    // 캐릭터는 화면 위쪽(하늘)에 숨겨 두어 처음엔 맵만 보이게 한다
    for (const f of this.players) {
      f.introFacing = f.facing;
      f.y = f.introGroundY - 520;
      f.vy = 0;
      f.onGround = false;
      f.introLanded = false;
      f.introFlailing = false;
      f.introFlailTime = 0;
    }

    this.intro = {
      stage: 'empty', // 'empty' -> 'drop' -> 'look' -> 'done'
      elapsed: 0,
      spawnAnchors,
      barRatio: 1,
    };
    this.fightBanner = 0;
  },

  skipIntro() {
    if (!this.intro || this.intro.stage === 'done') return;
    for (const f of this.players) {
      const groundY = f.introGroundY ?? f.spawn.y;
      f.x = f.spawn.x;
      f.y = groundY;
      f.vy = 0;
      f.onGround = true;
      f.facing = f.introFacing ?? f.facing;
      f.introFlailing = false;
      if (!f.introLanded) {
        f.introLanded = true;
        f.scaleX = 1.3;
        f.scaleY = 0.74;
        Effects.dust(f.x, f.y, 12);
      }
    }
    this.intro.stage = 'done';
    this.fightBanner = FIGHT_BANNER_DURATION;
    for (const f of this.players) f.invuln = Math.max(f.invuln ?? 0, START_INVULN_DURATION);
  },

  reset() {
    this.map.reset?.();
    if (this.isBossMode && typeof BossMode !== 'undefined') {
      this.bossKit = BossMode.pickBossKit(this.pick, this.bossPick);
      const sp = BossMode.getCoopSpawns(this.map);
      const p1 = KITS[this.pick[0]].create(sp.p1, PLAYER_COLORS[0]);
      const p2 = KITS[this.pick[1]].create(sp.p2, PLAYER_COLORS[1]);
      const boss = BossMode.createBoss(this.bossKit, sp.boss);
      p1.facing = 1;
      p2.facing = 1;
      boss.facing = -1;
      p1._attacker = boss;
      p2._attacker = boss;
      boss._attacker = null;
      p1._enemy = boss;
      p2._enemy = boss;
      boss._enemy = p1;
      this.players = [p1, p2, boss];
      this.boss = boss;
      this.bossTimeLimit = boss.bossProfile.timeLimit;
      this.bossTimeRemaining = this.bossTimeLimit;
    } else {
      this.bossKit = null;
      this.boss = null;
      this.bossTimeLimit = 0;
      this.bossTimeRemaining = 0;
      this.players = this.map.spawns.map((sp, i) => KITS[this.pick[i]].create(sp, PLAYER_COLORS[i]));
      if (this.players.length >= 2) {
        this.players[0]._attacker = this.players[1];
        this.players[1]._attacker = this.players[0];
      }
    }
    KITS.forEach(k => k.reset());
    Effects.clear();
    Effects.shakeReq = 0;
    this.overTime = 0;
    this.result = '';
    this.matchTime = 0;
    this._statsRecorded = false;
  },

  move(f, enemy, input, dt) {
    if (f.kit.move && f.kit.move(f, enemy, input, dt, this)) return;
    const b = this.map.bounds;
    f.portalCd = Math.max(0, (f.portalCd ?? 0) - dt);
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) f.facing = dir;
    const speed = f.kit.speed(f, enemy) * (f.moveMult ?? 1);
    const onIce = !!f.onGround && (this.map.platforms || []).some(p =>
      p.ice && Math.abs(f.y - p.y) < 4 &&
      f.x + f.w / 2 > p.x && f.x - f.w / 2 < p.x + p.w);
    if (onIce) {
      const target = dir * speed;
      const rate = dir !== 0 ? 6 : 0.4;
      f.vx += (target - f.vx) * (1 - Math.exp(-rate * dt));
    } else {
      f.vx = dir * speed;
    }
    if (input.jump && f.onGround) {
      f.vy = f.jumpV ?? PHYS.jumpV;
      f.scaleX = 0.78;
      f.scaleY = 1.28;
      Effects.dust(f.x, f.y, 6);
    }
    const gravity = this.map.gravity ?? PHYS.gravity;
    f.vy = Math.min(f.vy + gravity * dt, PHYS.maxFall);

    const prevY = f.y;
    const wasAir = !f.onGround, fallSpeed = f.vy;
    f.x = Math.max(b.x + f.w / 2, Math.min(b.x + b.w - f.w / 2, f.x + (f.vx + f.kx) * dt));
    f.kx *= Math.exp(-PHYS.kbDecay * dt);  // 넉백은 점점 약해짐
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

    // 차원문: 닿으면 대응하는 차원문으로 순간이동한다
    if (this.map.portals && f.portalCd <= 0) {
      const idx = this.map.portals.findIndex(pt => {
        const overlapX = f.x + f.w / 2 > pt.x && f.x - f.w / 2 < pt.x + pt.w;
        const overlapY = f.y > pt.y && f.y - f.h < pt.y + pt.h;
        if (!overlapX || !overlapY) return false;
        const isFloorPortal = pt.y + pt.h >= b.h - 20;
        if (!isFloorPortal && f.onGround) return false;
        return true;
      });
      if (idx >= 0 && f.lastPortal !== idx) {
        const target = this.map.portals[this.map.portals[idx].pair];
        f.x = target.x + target.w / 2;
        f.y = target.y + target.h;
        f.vx = 0; f.vy = 0; f.kx = 0; f.onGround = false;
        f.portalCd = 1.5;
        f.lastPortal = this.map.portals[idx].pair;
        Effects.dust(f.x, f.y, 10);
      }
    }
    if (!this.map.portals || !this.map.portals.some(pt =>
      f.x + f.w / 2 > pt.x && f.x - f.w / 2 < pt.x + pt.w &&
      f.y > pt.y && f.y - f.h < pt.y + pt.h)) {
      f.lastPortal = null;
    }

    if (wasAir && f.onGround && fallSpeed > 120) {
      const amt = Math.min(1, Math.max(0.25, fallSpeed / 650));
      f.scaleX = 1 + 0.34 * amt;
      f.scaleY = 1 - 0.26 * amt;
    }
    if (wasAir && f.onGround && fallSpeed > 250) Effects.dust(f.x, f.y, 10);  // 착지 먼지

    // 발밑에 땅이 없는 상태로 떨어지면(추락/낙사 위기) 허우적거리는 손을 켠다
    const hasGroundBelow = (this.map.platforms || []).some(p =>
      f.x + f.w / 2 > p.x && f.x - f.w / 2 < p.x + p.w && p.y >= f.y - 4
    );
    if (!f.onGround && f.vy > 80 && !hasGroundBelow) {
      f.introFlailing = true;
      f.introFlailTime = (f.introFlailTime ?? 0) + dt;
    } else {
      f.introFlailing = false;
    }

    if (f.y > b.h + 200) {  // 낙하: 보호막 무시
      f._isEnvDamage = true;
      f.hp = Math.max(0, f.hp - FALL_DAMAGE);
      f._isEnvDamage = false;
      f.x = f.spawn.x; f.y = f.spawn.y;
      f.vx = 0; f.vy = 0; f.kx = 0;
      f.introFlailing = false;
      f.invuln = Math.max(f.invuln ?? 0, RESPAWN_INVULN_DURATION);
    }
  },

  // 빨강은 바로, 흰색은 0.5초 늦게, 보호막은 부드럽게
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
    if (Input.justPressed('KeyO')) {
      SceneManager.change(SettingsScene, { pausedScene: this, pick: this.pick, map: this.map });
      return;
    }
    this.players.forEach(f => this.updateBars(f, dt));
    Effects.update(dt);
    World.theme.update(dt);
    KITS.forEach(k => k.updateFx(dt, this.players));

    if (this.result) {
      this.overTime += dt;
      for (const f of this.players) {
        if (!f._dying || f._deathPopped) continue;
        f._deathTimer = (f._deathTimer ?? 0) + dt;
        if (f._deathTimer >= DEATH_CHARGE_DURATION) {
          f._deathPopped = true;
          f.hidden = true;
          Effects.deathPop(f);
        }
      }
      if (Effects.shakeReq) {
        this.camera.shake(Effects.shakeReq);
        Effects.shakeReq = 0;
      }
      // 흰색 -> 뻥! 폭발 연출과 승자 배너를 보여 준 뒤 엔딩 화면(ResultScene)으로 이동
      if (this.overTime > DEATH_END_DELAY) {
        SceneManager.change(ResultScene, {
          result: this.result,
          players: this.players,
          pick: this.pick,
          map: this.map,
          mode: this.mode,
          bossKit: this.bossKit,
          bossPick: this.bossPick,
          boss: this.boss,
          clearTime: this.matchTime,
          timeLimit: this.bossTimeLimit,
        });
      }
      return;
    }

    // 히트스톱(타격 경직): 물리/입력을 잠깐 멈추고 이펙트와 흔들림만 진행
    if (Effects.hitstop > 0) {
      Effects.hitstop = Math.max(0, Effects.hitstop - dt);
      if (Effects.shakeReq) {
        this.camera.shake(Effects.shakeReq);
        Effects.shakeReq = 0;
      }
      return;
    }

    // 타격 플래시 & 스쿼시/스트레치 감쇠
    const scaleRecover = 1 - Math.exp(-13 * dt);
    for (const f of this.players) {
      if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt);
      if (f.hitSquash > 0) f.hitSquash = Math.max(0, f.hitSquash - dt * 7);
      f.scaleX = (f.scaleX ?? 1) + (1 - (f.scaleX ?? 1)) * scaleRecover;
      f.scaleY = (f.scaleY ?? 1) + (1 - (f.scaleY ?? 1)) * scaleRecover;
    }

    // 입장 연출: 빈 맵 보여주기 -> 하늘에서 떨어져 흰색 피격 모션 -> 두리번두리번 -> FIGHT!
    if (this.intro && this.intro.stage !== 'done') {
      if (Input.justPressed('KeyF') || Input.justPressed('Enter') || Input.justPressed('NumpadEnter')) {
        this.skipIntro();
        return;
      }

      this.intro.elapsed += dt;
      if (this.intro.stage === 'empty') {
        if (this.intro.elapsed >= INTRO_EMPTY_DURATION) {
          this.intro.stage = 'drop';
          this.intro.elapsed = 0;
        }
        return;
      }

      if (this.intro.stage === 'drop') {
        const gravity = 1100;
        let allLanded = true;
        for (const f of this.players) {
          if (f.introLanded) continue;
          const groundY = f.introGroundY ?? f.spawn.y;
          f.introFlailing = false;
          f.vy = Math.min((f.vy ?? 0) + gravity * dt, 620);
          f.y += f.vy * dt;
          if (f.y >= groundY) {
            f.y = groundY;
            f.vy = 0;
            f.onGround = true;
            f.introLanded = true;
            f.introFlailing = false;
            // 실제로 다치지는 않지만 착지 충격으로 흰색 피격 애니메이션 재생
            f.hitFlash = 0.22;
            f.hitSquash = 1.0;
            f.scaleX = 1.38;
            f.scaleY = 0.66;
            Effects.dust(f.x, f.y, 14);
            this.camera.shake(4);
          } else {
            allLanded = false;
          }
        }
        if (allLanded) {
          this.intro.stage = 'look';
          this.intro.elapsed = 0;
        }
        return;
      }

      if (this.intro.stage === 'look') {
        this.intro.barRatio = Math.max(0, 1 - this.intro.elapsed / INTRO_LOOK_DURATION);
        const t = this.intro.elapsed;
        // 착지 후 부드러운 회전 스쿼시와 함께 좌우로 두리번두리번
        this.players.forEach((f, i) => {
          const base = f.introFacing ?? (i === 0 ? 1 : -1);
          const offset = i * 0.12;
          let targetFacing = base;
          if (t < 0.24) targetFacing = base;
          else if (t < 0.62 + offset) targetFacing = -base;
          else if (t < 1.02 + offset) targetFacing = base;
          else if (t < 1.28) targetFacing = -base;
          else targetFacing = base;

          if (f.facing !== targetFacing) {
            f.facing = targetFacing;
            // 고개를 돌릴 때 가로로 살짝 줄었다가 펴지며 부드러운 전환감 부여
            f.scaleX = 0.58;
            f.scaleY = 1.08;
          }
          // 두리번거리는 동안 미세한 좌우 흔들림
          const swayFade = Math.max(0, 1 - t / INTRO_LOOK_DURATION);
          f.x = f.spawn.x + Math.sin((t - offset) * 6.5) * 3.5 * swayFade;
        });

        if (t >= INTRO_LOOK_DURATION) {
          this.players.forEach((f, i) => {
            f.x = f.spawn.x;
            f.facing = f.introFacing ?? (i === 0 ? 1 : -1);
          });
          this.intro.stage = 'done';
          this.fightBanner = FIGHT_BANNER_DURATION;
          for (const f of this.players) f.invuln = Math.max(f.invuln ?? 0, START_INVULN_DURATION);
        }
        return;
      }
    }

    if (this.fightBanner > 0) {
      this.fightBanner = Math.max(0, this.fightBanner - dt);
    }

    for (const f of this.players) {
      if (f.invuln > 0) f.invuln = Math.max(0, f.invuln - dt);
      if (f.dmgOutReduceTime > 0) {
        f.dmgOutReduceTime = Math.max(0, f.dmgOutReduceTime - dt);
        if (f.dmgOutReduceTime <= 0) f.dmgOutReduce = 0;
      }
    }

    const players = this.players;
    this.matchTime = (this.matchTime || 0) + dt;

    if (this.isBossMode && this.boss) {
      const [p1, p2, boss] = players;
      const humans = [p1, p2];
      this.bossTimeRemaining = Math.max(0, this.bossTimeRemaining - dt);

      // 협동 부활 처리: 한 명 사망 시 일정 시간 뒤 체력 50%로 부활
      for (const h of humans) {
        if (h._coopDead) {
          h._reviveTimer = Math.max(0, (h._reviveTimer ?? 0) - dt);
          if (h._reviveTimer <= 0) {
            h._coopDead = false;
            h.hidden = false;
            h._dying = false;
            h._deathPopped = false;
            h.hp = Math.round(h.maxHp * 0.5);
            h.shield = 0;
            h.x = h.spawn.x;
            h.y = h.spawn.y;
            h.vx = 0; h.vy = 0; h.kx = 0;
            h.invuln = 1.5;
            Effects.dust(h.x, h.y, 12);
            Effects.ring(h.x, h.y - h.h / 2, h.color, 55, 0.3, 4);
          }
        }
      }

      const bossTarget = BossMode.pickTarget(boss, humans, dt);
      p1._enemy = boss;
      p2._enemy = boss;
      boss._enemy = bossTarget;

      const inputs = [
        p1._coopDead ? { ...NEUTRAL_INPUT } : Input.read('p1'),
        p2._coopDead ? { ...NEUTRAL_INPUT } : Input.read('p2'),
        BossMode.think(boss, bossTarget, humans, this.map, dt, this.bossTimeRemaining),
      ];
      if (typeof Emotes !== 'undefined') {
        Emotes.update(humans, dt);
        if (inputs[0].emote && !p1._coopDead) Emotes.trigger(p1, 'p1');
        if (inputs[1].emote && !p2._coopDead) Emotes.trigger(p2, 'p2');
      }

      players.forEach((f, i) => {
        if (f._coopDead) return;
        if (f.invertMove > 0) {
          f.invertMove = Math.max(0, f.invertMove - dt);
          const tmp = inputs[i].left;
          inputs[i].left = inputs[i].right;
          inputs[i].right = tmp;
        }
      });

      const canAct = players.map(f => {
        if (f._coopDead) return false;
        if (!(f.stun > 0)) return true;
        f.stun = Math.max(0, f.stun - dt);
        return false;
      });

      const enemies = [boss, boss, bossTarget];
      players.forEach(f => { f.map = this.map; });
      players.forEach((f, i) => {
        if (f._coopDead) return;
        boss._activeAttackerIdx = i < 2 ? i : -1;
        f.kit.tick(f, enemies[i], dt, canAct[i] ? inputs[i] : NEUTRAL_INPUT);
      });
      players.forEach((f, i) => {
        if (f._coopDead) return;
        boss._activeAttackerIdx = i < 2 ? i : -1;
        this.move(f, enemies[i], canAct[i] ? inputs[i] : NEUTRAL_INPUT, dt);
        if (canAct[i]) {
          if (inputs[i].skillQ && f.cd.q <= 0) f.lastSkill = { slot: 'q', kit: f.kit };
          else if (inputs[i].skillE && f.cd.e <= 0) f.lastSkill = { slot: 'e', kit: f.kit };
          f.kit.cast(f, inputs[i], enemies[i]);
        }
      });
      players.forEach((f, i) => {
        if (f._coopDead) return;
        boss._activeAttackerIdx = i < 2 ? i : -1;
        enemies[i]._damageSource = 'melee';
        f.kit.updateAttack(f, enemies[i], dt);
        enemies[i]._damageSource = null;
      });

      // 투사체 업데이트: 아군 오폭 방지(P1/P2 -> 보스만 타격, 보스 -> 가장 가까운 생존 플레이어)
      boss._activeAttackerIdx = 0;
      boss._damageSource = 'projectile';
      p1.kit.updateShots([p1, boss], dt);
      boss._activeAttackerIdx = 1;
      p2.kit.updateShots([p2, boss], dt);
      boss._damageSource = null;
      boss._activeAttackerIdx = -1;
      let bossShotTarget = bossTarget;
      const aliveHumans = humans.filter(h => !h._coopDead && h.hp > 0);
      if (aliveHumans.length === 2 && boss.shots.length > 0) {
        const s0 = boss.shots[0];
        const sx = s0.x + (s0.w || 0) / 2, sy = s0.y + (s0.h || 0) / 2;
        const d0 = Math.hypot(aliveHumans[0].x - sx, (aliveHumans[0].y - aliveHumans[0].h / 2) - sy);
        const d1 = Math.hypot(aliveHumans[1].x - sx, (aliveHumans[1].y - aliveHumans[1].h / 2) - sy);
        bossShotTarget = d0 <= d1 ? aliveHumans[0] : aliveHumans[1];
      }
      bossShotTarget._damageSource = 'projectile';
      boss.kit.updateShots([boss, bossShotTarget], dt);
      bossShotTarget._damageSource = null;

      const activePlayers = players.filter(f => !f._coopDead);
      this.map.update?.(activePlayers, dt);
      this.map.checkFall?.(activePlayers, this.camera.getView(), FALL_DAMAGE);
      if (Effects.shakeReq) {
        this.camera.shake(Effects.shakeReq);
        Effects.shakeReq = 0;
      }
      activePlayers.forEach(f => Effects.watch(f));

      // 플레이어 사망 감지 (한 명 사망 -> 부활 대기, 전원 사망 -> 패배)
      for (const h of humans) {
        if (!h._coopDead && h.hp <= 0) {
          h._coopDead = true;
          h._reviveTimer = BOSS_REVIVE_TIME;
          h.hidden = true;
          Effects.deathPop(h);
        }
      }

      if (boss.hp <= 0) {
        this.result = '보스 토벌 성공!';
        boss._dying = true;
        boss._deathTimer = 0;
        boss._deathPopped = false;
        boss.hitFlash = 0;
      } else if (p1._coopDead && p2._coopDead) {
        this.result = '보스전 패배';
      } else if (this.bossTimeRemaining <= 0) {
        this.result = '시간 초과! 패배';
      }
      return;
    }

    const inputs = [Input.read('p1'), Input.read('p2')];
    if (typeof Emotes !== 'undefined') {
      Emotes.update(players, dt);
      if (inputs[0].emote) Emotes.trigger(players[0], 'p1');
      if (inputs[1].emote) Emotes.trigger(players[1], 'p2');
    }
    // 이동키 반전(f.invertMove > 0): 좌우 입력을 바꾼다
    players.forEach((f, i) => {
      if (f.invertMove > 0) {
        f.invertMove = Math.max(0, f.invertMove - dt);
        const tmp = inputs[i].left;
        inputs[i].left = inputs[i].right;
        inputs[i].right = tmp;
      }
    });
    // 기절(f.stun > 0): 이동과 스킬 사용만 막는다. 중력, 넉백, 특성은 그대로 동작한다
    const canAct = players.map(f => {
      if (!(f.stun > 0)) return true;
      f.stun = Math.max(0, f.stun - dt);
      return false;
    });
    // 지난 틱의 쿨타임/지속시간을 먼저 흘린 뒤 이번 입력을 처리
    players.forEach(f => f.map = this.map);
    players.forEach((f, i) => f.kit.tick(f, players[1 - i], dt, canAct[i] ? inputs[i] : NEUTRAL_INPUT));
    players.forEach((f, i) => {
      this.move(f, players[1 - i], canAct[i] ? inputs[i] : NEUTRAL_INPUT, dt);
      if (canAct[i]) {
        // 마지막으로 사용한 비-궁극기 스킬(Q/E)을 기록 (나무위키! 복사용)
        if (inputs[i].skillQ && f.cd.q <= 0) f.lastSkill = { slot: 'q', kit: f.kit };
        else if (inputs[i].skillE && f.cd.e <= 0) f.lastSkill = { slot: 'e', kit: f.kit };
        f.kit.cast(f, inputs[i], players[1 - i]);
      }
    });
    players.forEach((f, i) => {
      players[1 - i]._damageSource = 'melee';
      f.kit.updateAttack(f, players[1 - i], dt);
      players[1 - i]._damageSource = null;
    });
    players.forEach(f => { f._damageSource = 'projectile'; });
    KITS.forEach(k => k.updateShots(players, dt));
    players.forEach(f => { f._damageSource = null; });
    this.map.update?.(players, dt);  // 올라간 만큼 발판 생성 (수직 맵) / 특수 지형
    this.map.checkFall?.(players, this.camera.getView(), FALL_DAMAGE);
    if (Effects.shakeReq) {
      this.camera.shake(Effects.shakeReq);
      Effects.shakeReq = 0;
    }
    players.forEach(f => Effects.watch(f));

    const [a, b] = players;
    if (a.hp <= 0 || b.hp <= 0) {
      this.result = a.hp <= 0 && b.hp <= 0 ? '무승부' : a.hp <= 0 ? 'P2 승리' : 'P1 승리';
      if (!this._statsRecorded && typeof Stats !== 'undefined') {
        this._statsRecorded = true;
        Stats.recordMatch(this.pick, this.result, this.matchTime);
      }
      for (const f of players) {
        if (f.hp <= 0) {
          f._dying = true;
          f._deathTimer = 0;
          f._deathPopped = false;
          f.hitFlash = 0;
        }
      }
    }
  },

  // 화면 갱신마다 1회: 카메라 보간
  frame(dt) {
    if (this.intro && this.intro.stage !== 'done') {
      this.camera.update(this.intro.spawnAnchors, dt);
      return;
    }
    const camTargets = this.isBossMode
      ? this.players.filter(f => !f._coopDead)
      : this.players;
    this.camera.update(camTargets.length > 0 ? camTargets : this.players, dt);
  },

  drawHud(ctx, f, x, alignRight) {
    const who = alignRight ? 'p2' : 'p1';
    const w = 240, h = 22;
    const shield = f.shieldBar > 0.05 ? f.shieldBar * SHIELD_VIS : 0;
    const total = Math.max(f.maxHp, f.hp + shield);
    const width = v => w * Math.max(0, v) / total;
    const left = (start, bw) => (alignRight ? x + w - start - bw : x + start);
    const bar = (value, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(left(0, width(value)), 20, width(value), h);
    };

    ctx.fillStyle = PALETTE.white;  // 체력바 틀
    ctx.fillRect(x - 3, 17, w + 6, h + 6);
    ctx.fillStyle = PALETTE.navy;
    ctx.fillRect(x, 20, w, h);
    bar(f.white ?? f.hp, '#fff');
    bar(f.red ?? f.hp, f.kit.hpBarColor ?? '#e03131');

    if (shield > 0) {
      const sw = width(shield);
      Effects.hatch(ctx, left(width(f.red ?? f.hp), sw), 20, sw, h);
    }

    ctx.fillStyle = f.color;
    ctx.font = 'bold 14px Pretendard, sans-serif';
    ctx.textAlign = 'left';
    if (f._coopDead) {
      ctx.fillStyle = '#F87171';
      ctx.fillText(`쓰러짐 · 부활 ${(f._reviveTimer ?? 0).toFixed(1)}s`, x, 62);
    } else {
      ctx.fillText(`${f.kit.hpLabel ?? 'HP'} ${Math.ceil(f.hp)}  보호막 ${f.shield.toFixed(1)}`, x, 62);
    }
    ctx.fillStyle = f.color;
    ctx.textAlign = 'right';
    ctx.fillText(f.kit.name, x + w, 62);

    const boxSize = 34, boxGap = 10;
    const totalBoxW = boxSize * 3 + boxGap * 2;
    const boxX = alignRight ? x + w - totalBoxW : x;
    ArenaView.drawSkillBoxes(ctx, f, who, boxX, 72, { size: boxSize, gap: boxGap });

    const status = f.kit.status(f);
    if (status) {
      ctx.fillStyle = f.color;
      ctx.font = 'bold 13px Pretendard, sans-serif';
      ctx.textAlign = alignRight ? 'right' : 'left';
      ctx.fillText(status, alignRight ? x + w : x, 124);
    }
  },

  render(ctx) {
    const players = this.players;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    ArenaView.draw(ctx, this.camera, players, KITS);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const inIntro = this.intro && this.intro.stage !== 'done';
    if (!inIntro || this.intro.stage === 'look') {
      this.drawHud(ctx, players[0], 20, false);
      this.drawHud(ctx, players[1], ctx.canvas.width - 260, true);
      if (this.isBossMode && this.boss && typeof BossMode !== 'undefined') {
        BossMode.drawBossHud(ctx, this.boss, this.bossTimeRemaining, this.bossTimeLimit);
      }
    }

    if (inIntro) {
      const w = ctx.canvas.width, h = ctx.canvas.height;
      const barH = Math.round(44 * (this.intro.barRatio ?? 0));
      if (barH > 0) {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, barH);
        ctx.fillRect(0, h - barH, w, barH);
      }

      if (this.intro.stage === 'empty' || this.intro.stage === 'drop') {
        if (this.intro.stage === 'empty' && this.map.name) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.font = 'bold 20px SB Aggro, Pretendard, sans-serif';
          ctx.textAlign = 'left';
          const title = this.isBossMode && this.bossKit
            ? `${this.map.name} · BOSS: ${this.bossKit.name} (${this.bossTimeLimit}초)`
            : this.map.name;
          ctx.fillText(title, 24, Math.max(28, barH - 14));
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.font = 'bold 13px Pretendard, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('[F] 또는 [Enter] 로 스킵', w - 24, h - 16);
      } else if (this.intro.stage === 'look' && this.intro.elapsed >= INTRO_LOOK_DURATION * 0.55) {
        const p = (this.intro.elapsed - INTRO_LOOK_DURATION * 0.55) / (INTRO_LOOK_DURATION * 0.45);
        const scale = 1 + Math.max(0, 0.25 * (1 - p * 2.5));
        ctx.save();
        ctx.translate(w / 2, h / 2 - 10);
        ctx.scale(scale, scale);
        ctx.font = 'bold 54px SB Aggro, Pretendard, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillText('READY', 3, 4);
        ctx.fillStyle = PALETTE.white;
        ctx.fillText('READY', 0, 0);
        ctx.restore();
      }
    } else if (this.fightBanner > 0) {
      const p = 1 - this.fightBanner / FIGHT_BANNER_DURATION;
      const alpha = Math.max(0, 1 - Math.pow(p, 1.8));
      const scale = 1 + p * 0.25;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2 - 10);
      ctx.scale(scale, scale);
      ctx.font = 'bold 64px SB Aggro, Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillText('FIGHT!', 4, 5);
      ctx.fillStyle = PALETTE.orange;
      ctx.fillText('FIGHT!', 0, 0);
      ctx.restore();
    }
    if (this.result) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, ctx.canvas.height / 2 - 60, ctx.canvas.width, 90);
      ctx.fillStyle = PALETTE.orange;
      ctx.font = 'bold 48px SB Aggro, Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.result, ctx.canvas.width / 2, ctx.canvas.height / 2);
    }
  },

  exit() {
    World.theme?.stop?.();
    if (typeof Preferences !== 'undefined' && Preferences.switchBgm) {
      Preferences.switchBgm('menu');
    }
  },
};
