// battleScene.js — 전투 장면
//
// 상태는 모두 이 장면이 소유한다. (players, pick, result, overTime, camera)
// 선택한 챔피언은 enter(params)로 받는다: { pick: [p1Index, p2Index], map }
// 전투 규칙/판정 코드는 기존 core.js와 같다.
// 결과 표시는 3단계에서 별도 장면으로 분리한다.

const PHYS = { gravity: 1800, jumpV: -760, maxFall: 1200, kbDecay: 8 };
const FALL_DAMAGE = 20;
const SHIELD_VIS = 4;  // 체력바의 보호막 표시 배율
const NEUTRAL_INPUT = {
  left: false, right: false, up: false, jump: false, attack: false, attackHeld: false,
  skillQ: false, skillQHeld: false, skillE: false, ultimate: false,
};

const BattleScene = {
  enter(params = {}) {
    this.map = params.map ?? MAP1;
    this.pick = params.pick ? [...params.pick] : [0, 1];
    ArenaView.use(this.map);

    this.camera = ArenaView.createCamera(this.map);

    this.result = '';
    this.overTime = 0;

    this.reset();

    // 시작 시 카메라를 목표 위치에 미리 맞춘다
    for (let i = 0; i < 120; i++) this.camera.update(this.players, 1 / 60);
  },

  reset() {
    this.map.reset?.();
    this.players = this.map.spawns.map((sp, i) => KITS[this.pick[i]].create(sp, PLAYER_COLORS[i]));
    KITS.forEach(k => k.reset());
    Effects.clear();
    Effects.shakeReq = 0;
    this.overTime = 0;
    this.result = '';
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

    if (wasAir && f.onGround && fallSpeed > 250) Effects.dust(f.x, f.y, 10);  // 착지 먼지

    if (f.y > b.h + 200) {  // 낙하: 보호막 무시
      f.hp = Math.max(0, f.hp - FALL_DAMAGE);
      f.x = f.spawn.x; f.y = f.spawn.y;
      f.vx = 0; f.vy = 0; f.kx = 0;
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
      // 잠시 승자 배너를 보여 준 뒤 엔딩 화면(ResultScene)으로 이동
      if (this.overTime > 1.4) {
        SceneManager.change(ResultScene, {
          result: this.result,
          players: this.players,
          pick: this.pick,
          map: this.map,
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
    for (const f of this.players) {
      if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt);
      if (f.hitSquash > 0) f.hitSquash = Math.max(0, f.hitSquash - dt * 7);
    }

    const players = this.players;
    const inputs = [Input.read('p1'), Input.read('p2')];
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
    players.forEach((f, i) => f.kit.updateAttack(f, players[1 - i], dt));
    KITS.forEach(k => k.updateShots(players, dt));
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
    }
  },

  // 화면 갱신마다 1회: 카메라 보간
  frame(dt) {
    this.camera.update(this.players, dt);
  },

  drawHud(ctx, f, x, alignRight) {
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
    bar(f.red ?? f.hp, '#e03131');

    if (shield > 0) {
      const sw = width(shield);
      Effects.hatch(ctx, left(width(f.red ?? f.hp), sw), 20, sw, h);
    }

    const cd = v => (v > 0 ? v.toFixed(1) : 'OK');
    ctx.fillStyle = f.color;
    ctx.font = 'bold 14px Pretendard, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`HP ${Math.ceil(f.hp)}  보호막 ${f.shield.toFixed(1)}`, x, 62);
    ctx.fillText(`Q ${cd(f.cd.q)}  E ${cd(f.cd.e)}  궁 ${cd(f.cd.ult)}`, x, 82);
    ctx.fillText(f.kit.status(f), x, 102);
    ctx.textAlign = 'right';
    ctx.fillText(f.kit.name, x + w, 62);
  },

  render(ctx) {
    const players = this.players;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    ArenaView.draw(ctx, this.camera, players, KITS);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.drawHud(ctx, players[0], 20, false);
    this.drawHud(ctx, players[1], ctx.canvas.width - 260, true);
    if (this.result) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, ctx.canvas.height / 2 - 60, ctx.canvas.width, 90);
      ctx.fillStyle = PALETTE.orange;
      ctx.font = 'bold 48px SB Aggro, Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.result, ctx.canvas.width / 2, ctx.canvas.height / 2);
    }
  },
};
