// settingsScene.js — 외형 설정 / 커맨드 맵 설정 장면
//
// 선택 화면이나 전투 화면에서 O 키로 진입할 수 있다.
// 일반 설정에서는 "커맨드 맵 입장" 버튼으로 커맨드 맵에 들어갈 수 있다.
// 커맨드 맵 안에서 O 키를 누르면 더미 인형(디버프 적용 / 고정),
// 스킬 쿨타임(원래대로 / 쿨타임 0), 조준 대상(더미만 / 상대 / 가까운 대상),
// 상대 플레이어 공격(PvP 불가 / 가능)을 설정할 수 있다.

const SettingsScene = {
  OPTIONS: [
    { id: 'none', title: '기본', desc: '악세사리 없는 원래 원형 디자인' },
    { id: 'parts', title: '파츠 착용', desc: '발밑 팀 링 + 13종 벡터 실루엣/장비' },
    { id: 'asset', title: '에셋 착용', desc: '직접 만든 PNG 이미지 (미등록은 기본 원형)' },
  ],
  click: null,

  enter(params = {}) {
    this.returnTo = params.returnTo ?? 'select';
    this.returnParams = { pick: params.pick, map: params.map, mode: params.mode };
    this.pausedScene = params.pausedScene ?? null;
    this.commandMode = !!params.commandMode;
    this.savedCanvasW = canvas.width;
    this.savedCanvasH = canvas.height;
    canvas.width = CONFIG.screen.baseW;
    canvas.height = CONFIG.screen.baseH;

    this.previewIdx = params.pick ? [...params.pick] : [0, 1];
    this.modeIdx = Math.max(0, this.OPTIONS.findIndex(o => o.id === ChampionVisuals.mode));
    this.click = null;

    this._onClick = (e) => {
      const r = canvas.getBoundingClientRect();
      this.click = {
        x: (e.clientX - r.left) * canvas.width / r.width,
        y: (e.clientY - r.top) * canvas.height / r.height,
      };
    };
    canvas.addEventListener('click', this._onClick);
  },

  exit() {
    canvas.removeEventListener('click', this._onClick);
  },

  inRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  },

  cardRect(i) {
    const W = CONFIG.screen.baseW;
    if (this.commandMode) {
      const cardW = 246, cardH = 62, gap = 28;
      const totalW = cardW * 3 + gap * 2;
      const startX = (W - totalW) / 2;
      return { x: startX + i * (cardW + gap), y: 80, w: cardW, h: cardH };
    }
    const cardW = 246, cardH = 112, gap = 28;
    const totalW = cardW * 3 + gap * 2;
    const startX = (W - totalW) / 2;
    return { x: startX + i * (cardW + gap), y: 122, w: cardW, h: cardH };
  },

  commandOptionRects() {
    const W = CONFIG.screen.baseW;
    const gap = 14;
    const row2W = 190, rowH = 54;
    const leftX = 48;
    const rightX = W / 2 + 24;

    const targetW = 128;
    const targetStartX = (W - (targetW * 3 + gap * 2)) / 2;

    return {
      // 상단 좌측: 더미 인형 상태
      dummyDebuff: { x: leftX, y: 192, w: row2W, h: rowH },
      dummyFixed:  { x: leftX + row2W + gap, y: 192, w: row2W, h: rowH },
      // 상단 우측: 스킬 쿨타임
      cdNormal:    { x: rightX, y: 192, w: row2W, h: rowH },
      cdZero:      { x: rightX + row2W + gap, y: 192, w: row2W, h: rowH },
      // 중단: 조준 대상 (3개)
      targetDummy:   { x: targetStartX, y: 292, w: targetW, h: rowH },
      targetPlayer:  { x: targetStartX + targetW + gap, y: 292, w: targetW, h: rowH },
      targetNearest: { x: targetStartX + (targetW + gap) * 2, y: 292, w: targetW, h: rowH },
      // 하단: 상대 플레이어 공격 (PvP)
      pvpOff: { x: (W - (row2W * 2 + gap)) / 2, y: 386, w: row2W, h: rowH },
      pvpOn:  { x: (W - (row2W * 2 + gap)) / 2 + row2W + gap, y: 386, w: row2W, h: rowH },
    };
  },

  bottomButtons() {
    const W = CONFIG.screen.baseW;
    const bw = 190, bh = 42, gap = 24;
    const totalW = bw * 2 + gap;
    const startX = (W - totalW) / 2;
    return {
      close: { x: startX, y: 462, w: bw, h: bh },
      secondary: { x: startX + bw + gap, y: 462, w: bw, h: bh },
    };
  },

  setDummyMode(mode) {
    CommandMapScene.settings.dummyMode = mode;
    if (mode === 'fixed' && this.pausedScene && this.pausedScene.lockDummy) {
      this.pausedScene.lockDummy();
    }
  },

  setZeroCooldown(flag) {
    CommandMapScene.settings.zeroCooldown = flag;
    if (flag && this.pausedScene && this.pausedScene.players) {
      for (const f of this.pausedScene.players) {
        f.cd.attack = 0; f.cd.q = 0; f.cd.e = 0; f.cd.ult = 0;
      }
    }
  },

  setTargetMode(mode) {
    CommandMapScene.settings.targetMode = mode;
  },

  setAllowPvp(flag) {
    CommandMapScene.settings.allowPvp = flag;
    if (this.pausedScene && this.pausedScene.players) {
      for (const f of this.pausedScene.players) f._noDamage = !flag;
    }
  },

  enterCommandMap() {
    const pick = [...this.previewIdx];
    const returnMap = this.returnParams.map ?? MAPS[0];
    this.pausedScene = null;
    SceneManager.change(CommandMapScene, { pick, returnMap });
  },

  exitCommandMap() {
    const pick = [...this.previewIdx];
    const map = this.returnParams.map ?? MAPS[0];
    this.pausedScene = null;
    SceneManager.change(SelectScene, { pick, map, mode: this.returnParams.mode });
  },

  close() {
    if (this.pausedScene) {
      const target = this.pausedScene;
      const w = this.savedCanvasW;
      const h = this.savedCanvasH;
      this.pausedScene = null;
      SceneManager.resume(target, () => {
        canvas.width = w;
        canvas.height = h;
      });
      return;
    }
    SceneManager.change(SelectScene, this.returnParams);
  },

  update() {
    const click = this.click;
    this.click = null;

    if (Input.justPressed('Escape') || Input.justPressed('KeyO') ||
        Input.justPressed('Enter') || Input.justPressed('Space')) {
      this.close();
      return;
    }

    if (Input.justPressed('ArrowLeft') || Input.justPressed('KeyA')) {
      this.modeIdx = (this.modeIdx + this.OPTIONS.length - 1) % this.OPTIONS.length;
      ChampionVisuals.mode = this.OPTIONS[this.modeIdx].id;
    }
    if (Input.justPressed('ArrowRight') || Input.justPressed('KeyD')) {
      this.modeIdx = (this.modeIdx + 1) % this.OPTIONS.length;
      ChampionVisuals.mode = this.OPTIONS[this.modeIdx].id;
    }

    if (this.commandMode) {
      if (Input.justPressed('Digit1')) this.setDummyMode('debuff');
      if (Input.justPressed('Digit2')) this.setDummyMode('fixed');
      if (Input.justPressed('Digit3')) this.setZeroCooldown(false);
      if (Input.justPressed('Digit4')) this.setZeroCooldown(true);
      if (Input.justPressed('Digit5')) this.setTargetMode('dummy');
      if (Input.justPressed('Digit6')) this.setTargetMode('player');
      if (Input.justPressed('Digit7')) this.setTargetMode('nearest');
      if (Input.justPressed('Digit8')) this.setAllowPvp(false);
      if (Input.justPressed('Digit9')) this.setAllowPvp(true);
      if (Input.justPressed('KeyX')) {
        this.exitCommandMap();
        return;
      }
    } else {
      // 미리보기 챔피언 변경 (Q: P1, E: P2)
      if (Input.justPressed('KeyQ')) {
        this.previewIdx[0] = (this.previewIdx[0] + 1) % KITS.length;
      }
      if (Input.justPressed('KeyE')) {
        this.previewIdx[1] = (this.previewIdx[1] + 1) % KITS.length;
      }
      // 커맨드 맵 빠른 입장
      if (Input.justPressed('KeyC')) {
        this.enterCommandMap();
        return;
      }
    }

    if (click) {
      const hit = this.OPTIONS.findIndex((_, i) => this.inRect(click, this.cardRect(i)));
      if (hit >= 0) {
        this.modeIdx = hit;
        ChampionVisuals.mode = this.OPTIONS[hit].id;
      }

      if (this.commandMode) {
        const rects = this.commandOptionRects();
        if (this.inRect(click, rects.dummyDebuff)) this.setDummyMode('debuff');
        if (this.inRect(click, rects.dummyFixed)) this.setDummyMode('fixed');
        if (this.inRect(click, rects.cdNormal)) this.setZeroCooldown(false);
        if (this.inRect(click, rects.cdZero)) this.setZeroCooldown(true);
        if (this.inRect(click, rects.targetDummy)) this.setTargetMode('dummy');
        if (this.inRect(click, rects.targetPlayer)) this.setTargetMode('player');
        if (this.inRect(click, rects.targetNearest)) this.setTargetMode('nearest');
        if (this.inRect(click, rects.pvpOff)) this.setAllowPvp(false);
        if (this.inRect(click, rects.pvpOn)) this.setAllowPvp(true);
      }

      const btns = this.bottomButtons();
      if (this.inRect(click, btns.close)) {
        this.close();
        return;
      }
      if (this.inRect(click, btns.secondary)) {
        if (this.commandMode) this.exitCommandMap();
        else this.enterCommandMap();
      }
    }
  },

  drawToggleCard(ctx, rect, active, title, desc, accentColor) {
    ctx.fillStyle = active ? '#1e3a52' : PALETTE.navy;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.lineWidth = active ? 4 : 2;
    ctx.strokeStyle = active ? accentColor : 'rgba(234,236,240,0.35)';
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

    ctx.textAlign = 'center';
    ctx.fillStyle = active ? accentColor : PALETTE.white;
    ctx.font = 'bold 16px Pretendard, sans-serif';
    ctx.fillText(title, rect.x + rect.w / 2, rect.y + 24);

    ctx.fillStyle = 'rgba(234,236,240,0.78)';
    ctx.font = '11px Pretendard, sans-serif';
    ctx.fillText(desc, rect.x + rect.w / 2, rect.y + 42);
  },

  render(ctx) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b151c';
    ctx.fillRect(0, 0, W, H);

    // 제목
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.white;
    ctx.font = 'bold 34px SB Aggro, Pretendard, sans-serif';
    ctx.fillText(this.commandMode ? '커맨드 맵 설정' : '외형 설정', W / 2, this.commandMode ? 52 : 74);

    // 3개 외형 모드 카드
    this.OPTIONS.forEach((opt, i) => {
      const r = this.cardRect(i);
      const selected = i === this.modeIdx;
      ctx.fillStyle = selected ? '#1e3a52' : PALETTE.navy;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.lineWidth = selected ? 5 : 2;
      ctx.strokeStyle = selected ? PALETTE.orange : 'rgba(234,236,240,0.4)';
      ctx.strokeRect(r.x, r.y, r.w, r.h);

      ctx.fillStyle = selected ? PALETTE.orange : PALETTE.white;
      ctx.font = this.commandMode ? 'bold 17px SB Aggro, Pretendard, sans-serif' : 'bold 24px SB Aggro, Pretendard, sans-serif';
      ctx.fillText(opt.title, r.x + r.w / 2, this.commandMode ? r.y + 27 : r.y + 46);

      ctx.fillStyle = 'rgba(234,236,240,0.85)';
      ctx.font = this.commandMode ? '11px Pretendard, sans-serif' : '13px Pretendard, sans-serif';
      ctx.fillText(opt.desc, r.x + r.w / 2, this.commandMode ? r.y + 47 : r.y + 78);
    });

    if (this.commandMode) {
      const rects = this.commandOptionRects();
      const s = CommandMapScene.settings;

      // 상단 좌측: 더미 인형 상태
      ctx.fillStyle = 'rgba(234,236,240,0.9)';
      ctx.font = 'bold 15px Pretendard, sans-serif';
      ctx.fillText('더미 인형 상태  (1 / 2)', rects.dummyDebuff.x + 197, 178);
      this.drawToggleCard(ctx, rects.dummyDebuff, s.dummyMode === 'debuff',
        '디버프 적용 [1]', '기절·화상·둔화·넉백 적용', '#FDE047');
      this.drawToggleCard(ctx, rects.dummyFixed, s.dummyMode === 'fixed',
        '고정 [2]', '위치 고정 · 디버프 면역', '#38BDF8');

      // 상단 우측: 스킬 쿨타임
      ctx.fillStyle = 'rgba(234,236,240,0.9)';
      ctx.font = 'bold 15px Pretendard, sans-serif';
      ctx.fillText('스킬 쿨타임  (3 / 4)', rects.cdNormal.x + 197, 178);
      this.drawToggleCard(ctx, rects.cdNormal, !s.zeroCooldown,
        '원래대로 [3]', '기본 쿨타임 적용', PALETTE.orange);
      this.drawToggleCard(ctx, rects.cdZero, s.zeroCooldown,
        '쿨타임 0 [4]', '대기시간 0초', '#63E6BE');

      // 중단: 조준 대상 (스파이더맨 E 등 타겟팅 스킬 포함)
      ctx.fillStyle = 'rgba(234,236,240,0.9)';
      ctx.font = 'bold 15px Pretendard, sans-serif';
      ctx.fillText('조준 대상 설정  (5 / 6 / 7)', W / 2, 278);
      this.drawToggleCard(ctx, rects.targetDummy, s.targetMode === 'dummy',
        '더미만 [5]', '상대 플레이어 무시', '#63E6BE');
      this.drawToggleCard(ctx, rects.targetPlayer, s.targetMode === 'player',
        '상대 조준 [6]', '상대 플레이어 겨냥', '#F472B6');
      this.drawToggleCard(ctx, rects.targetNearest, s.targetMode === 'nearest',
        '가까운 대상 [7]', '더미/상대 자동 선택', '#A78BFA');

      // 하단: 상대 플레이어 공격 가능 여부
      ctx.fillStyle = 'rgba(234,236,240,0.9)';
      ctx.font = 'bold 15px Pretendard, sans-serif';
      ctx.fillText('상대 플레이어 공격 (PvP)  (8 / 9)', W / 2, 372);
      this.drawToggleCard(ctx, rects.pvpOff, !s.allowPvp,
        '공격 불가 [8]', '플레이어 피해 무시', '#94A3B8');
      this.drawToggleCard(ctx, rects.pvpOn, s.allowPvp,
        '공격 가능 [9]', '플레이어도 타격·로그 기록', '#FB7185');
    } else {
      // 실시간 미리보기 영역
      const px = 140, py = 262, pw = W - 280, ph = 178;
      ctx.fillStyle = '#12222d';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = 'rgba(234,236,240,0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, pw, ph);

      ctx.fillStyle = 'rgba(234,236,240,0.65)';
      ctx.font = '13px Pretendard, sans-serif';
      ctx.fillText('미리보기  (Q / E 로 챔피언 변경)', W / 2, py + 24);

      const floorY = py + 122;
      [0, 1].forEach(i => {
        const kit = KITS[this.previewIdx[i]];
        const fx = W * (i ? 0.65 : 0.35);
        const fake = kit.create({ x: fx, y: floorY }, PLAYER_COLORS[i]);
        fake.onGround = true;
        fake.facing = i === 0 ? 1 : -1;

        ctx.save();
        ArenaView.drawFighter(ctx, fake);
        ctx.restore();

        const hasImg = ChampionVisuals.hasAsset(kit.name);
        ctx.fillStyle = PLAYER_COLORS[i];
        ctx.font = 'bold 16px Pretendard, sans-serif';
        ctx.fillText(`P${i + 1} · ${kit.name}`, fx, floorY + 26);
        ctx.fillStyle = hasImg ? '#63E6BE' : 'rgba(234,236,240,0.5)';
        ctx.font = '12px Pretendard, sans-serif';
        ctx.fillText(hasImg ? '에셋 등록됨' : '에셋 미등록', fx, floorY + 44);
      });
    }

    // 하단 버튼 2개
    const btns = this.bottomButtons();
    ctx.fillStyle = PALETTE.orange;
    ctx.fillRect(btns.close.x, btns.close.y, btns.close.w, btns.close.h);
    ctx.fillStyle = '#111';
    ctx.font = 'bold 17px Pretendard, sans-serif';
    ctx.fillText('적용 · 돌아가기', btns.close.x + btns.close.w / 2, btns.close.y + 27);

    ctx.fillStyle = this.commandMode ? '#334155' : '#1E3A52';
    ctx.fillRect(btns.secondary.x, btns.secondary.y, btns.secondary.w, btns.secondary.h);
    ctx.strokeStyle = this.commandMode ? '#F87171' : '#38BDF8';
    ctx.lineWidth = 2;
    ctx.strokeRect(btns.secondary.x, btns.secondary.y, btns.secondary.w, btns.secondary.h);
    ctx.fillStyle = this.commandMode ? '#FCA5A5' : '#7DD3FC';
    ctx.font = 'bold 16px Pretendard, sans-serif';
    ctx.fillText(
      this.commandMode ? '커맨드 맵 나가기 [X]' : '커맨드 맵 입장 [C]',
      btns.secondary.x + btns.secondary.w / 2,
      btns.secondary.y + 27
    );

    ctx.fillStyle = 'rgba(234,236,240,0.6)';
    ctx.font = '12px Pretendard, sans-serif';
    ctx.fillText(
      this.commandMode
        ? '1/2 더미 · 3/4 쿨타임 · 5/6/7 조준 · 8/9 PvP · O/Esc/Enter 돌아가기 · X 나가기'
        : 'A/D 또는 ←/→ 외형 선택 · C 커맨드 맵 입장 · O / Esc / Enter 돌아가기',
      W / 2, H - 14
    );
  },
};
