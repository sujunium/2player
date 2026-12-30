// selectScene.js — 격자식 챔피언 선택 (프로필 스냅샷, 스킬/스킨/크로마) → 맵 선택 (양끝 순환)
const CARD = { size: 270, gap: 300, y: 290 };
const GRID = { cols: 5, cellW: 82, cellH: 88, gapX: 8, gapY: 10, startY: 122 };

const SKIN_SLOTS = [
  { id: 'default', name: '기본 스킨', locked: false },
  { id: 'skin1', name: '스킨 1 (추후)', locked: true },
  { id: 'skin2', name: '스킨 2 (추후)', locked: true },
];

const CHROMA_SLOTS = [
  { id: 'default', name: '기본', color: null },
  { id: 'gold', name: '골드', color: '#FFB900' },
  { id: 'ruby', name: '루비', color: '#D10056' },
  { id: 'sapphire', name: '사파이어', color: '#007DCC' },
  { id: 'emerald', name: '에메랄드', color: '#10B981' },
];

const SelectScene = {
  click: null,
  thumbs: new Map(),
  portraits: new Map(),
  _portraitMode: null,

  enter(params = {}) {
    this.pick = params.pick ? [...params.pick] : [0, 1];
    this.ready = [false, false];
    this.skinIdx = params.skinIdx ? [...params.skinIdx] : [0, 0];
    this.chromaIdx = params.chromaIdx ? [...params.chromaIdx] : [0, 0];
    this.phase = 'champion';
    this.mapIndex = Math.max(0, MAPS.indexOf(params.map ?? MAPS[0]));
    this.scroll = this.mapIndex;
    this.click = null;

    MAPS.forEach((map, i) => {
      if (this.thumbs.has(map)) return;
      const img = new Image();
      img.src = map.thumb ?? `maps/map${i + 1}.png`;
      this.thumbs.set(map, img);
    });

    ArenaView.use(MAPS[0]);
    this.camera = ArenaView.createCamera(MAPS[0]);
    this.preview = MAPS[0].spawns.map((sp, i) => KITS[this.pick[i]].create(sp, PLAYER_COLORS[i]));
    KITS.forEach(k => k.reset());
    Effects.clear();
    Effects.shakeReq = 0;
    for (let i = 0; i < 120; i++) this.camera.update(this.preview, 1 / 60);

    this._onClick = (e) => {
      const c = canvas, r = c.getBoundingClientRect();
      this.click = {
        x: (e.clientX - r.left) * c.width / r.width,
        y: (e.clientY - r.top) * c.height / r.height,
      };
    };
    if (typeof canvas !== 'undefined' && canvas) canvas.addEventListener('click', this._onClick);
  },

  exit() {
    if (typeof canvas !== 'undefined' && canvas) canvas.removeEventListener('click', this._onClick);
  },

  // 캐릭터 실제 렌더링을 오프스크린 캔버스에 찍어 프로필 스냅샷으로 캐싱한다
  getPortrait(kit, color) {
    const mode = typeof ChampionVisuals !== 'undefined' ? ChampionVisuals.mode : 'none';
    if (this._portraitMode !== mode) {
      this.portraits.clear();
      this._portraitMode = mode;
    }
    // 에셋 이미지가 뒤늦게 로드될 수 있으므로 로드 상태를 키에 포함
    const assetImg = mode === 'asset' && typeof ChampionVisuals !== 'undefined'
      ? ChampionVisuals.getAsset({ kit, color })
      : null;
    const key = `${kit.name}_${color}_${mode}_${assetImg ? 'img' : 'vec'}`;
    if (this.portraits.has(key)) return this.portraits.get(key);

    const size = 120;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const g = off.getContext('2d');
    const fake = kit.create({ x: size / 2, y: size / 2 + 28 }, color);
    fake.onGround = true;
    fake.facing = 1;
    try {
      g.save();
      ArenaView.drawFighter(g, fake);
      kit.drawOver?.(g, fake);
      g.restore();
    } catch (e) { /* 안전 무시 */ }
    this.portraits.set(key, off);
    return off;
  },

  inRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  },

  // 격자 셀 위치
  gridCellRect(i) {
    const W = CONFIG.screen.baseW;
    const totalW = GRID.cols * GRID.cellW + (GRID.cols - 1) * GRID.gapX;
    const startX = (W - totalW) / 2;
    const col = i % GRID.cols;
    const row = Math.floor(i / GRID.cols);
    return {
      x: startX + col * (GRID.cellW + GRID.gapX),
      y: GRID.startY + row * (GRID.cellH + GRID.gapY),
      w: GRID.cellW,
      h: GRID.cellH,
    };
  },

  // 2D 격자 상/하/좌/우 이동
  moveGrid(idx, dx, dy) {
    const n = KITS.length;
    const cols = GRID.cols;
    const rows = Math.ceil(n / cols);
    let col = idx % cols;
    let row = Math.floor(idx / cols);

    if (dx !== 0) {
      let next = (idx + dx + n) % n;
      return next;
    }
    if (dy !== 0) {
      for (let step = 1; step <= rows; step++) {
        row = (row + dy + rows) % rows;
        const cand = row * cols + col;
        if (cand < n) return cand;
      }
    }
    return idx;
  },

  // 카드 i의 화면 위치와 크기 (맵 선택용)
  cardRect(i) {
    const off = i - this.scroll;
    const size = CARD.size * (1 + 0.1 * Math.max(0, 1 - Math.abs(off)));
    return { x: CONFIG.screen.baseW / 2 + off * CARD.gap - size / 2, y: CARD.y - size / 2, w: size, h: size };
  },

  start() {
    SceneManager.change(BattleScene, {
      pick: [...this.pick],
      map: MAPS[this.mapIndex],
      skinIdx: [...this.skinIdx],
      chromaIdx: [...this.chromaIdx],
    });
  },

  update(dt) {
    Effects.update(dt);
    World.theme.update(dt);
    KITS.forEach(k => k.updateFx(dt));

    const click = this.click;
    this.click = null;

    // 상단 우측 외형/커맨드 설정 버튼
    if (Input.justPressed('KeyO') || (click && this.inRect(click, { x: CONFIG.screen.baseW - 180, y: 16, w: 162, h: 34 }))) {
      SceneManager.change(SettingsScene, { returnTo: 'select', pick: this.pick, map: MAPS[this.mapIndex] });
      return;
    }

    // 상단 좌측 홈/뒤로 버튼
    if (click && this.inRect(click, { x: 18, y: 16, w: 140, h: 34 })) {
      if (this.phase === 'map') {
        this.phase = 'champion';
        this.ready = [false, false];
      } else {
        SceneManager.change(HomeScene);
      }
      return;
    }

    if (this.phase === 'champion') {
      if (Input.justPressed('Escape')) {
        SceneManager.change(HomeScene);
        return;
      }

      const controls = [
        { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', confirm: 'KeyF', skin: 'KeyQ', chroma: 'KeyE' },
        { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', confirm: 'Enter', skin: 'Period', chroma: 'Slash' },
      ];

      controls.forEach((c, i) => {
        if (!this.ready[i]) {
          const prev = this.pick[i];
          if (Input.justPressed(c.left))  this.pick[i] = this.moveGrid(this.pick[i], -1, 0);
          if (Input.justPressed(c.right)) this.pick[i] = this.moveGrid(this.pick[i], 1, 0);
          if (Input.justPressed(c.up))    this.pick[i] = this.moveGrid(this.pick[i], 0, -1);
          if (Input.justPressed(c.down))  this.pick[i] = this.moveGrid(this.pick[i], 0, 1);
          if (this.pick[i] !== prev) {
            Preferences.playUiBeep(520 + i * 60, 0.035);
            KITS[this.pick[i]].onSelect?.();
          }
          if (Input.justPressed(c.skin)) {
            this.skinIdx[i] = (this.skinIdx[i] + 1) % SKIN_SLOTS.length;
            Preferences.playUiBeep(600, 0.04);
          }
          if (Input.justPressed(c.chroma)) {
            this.chromaIdx[i] = (this.chromaIdx[i] + 1) % CHROMA_SLOTS.length;
            Preferences.playUiBeep(660, 0.04);
          }
        }
        if (Input.justPressed(c.confirm)) {
          this.ready[i] = !this.ready[i];
          Preferences.playUiBeep(this.ready[i] ? 720 : 400, 0.05);
          if (this.ready[i]) KITS[this.pick[i]].onSelect?.();
        }
      });

      // 마우스로 격자 클릭 시 아직 준비 전인 플레이어 선택 이동
      if (click) {
        const hit = KITS.findIndex((_, i) => this.inRect(click, this.gridCellRect(i)));
        if (hit >= 0) {
          const target = !this.ready[0] ? 0 : (!this.ready[1] ? 1 : -1);
          if (target >= 0) {
            this.pick[target] = hit;
            KITS[hit].onSelect?.();
          }
        }
      }

      this.preview = MAPS[0].spawns.map((sp, i) => KITS[this.pick[i]].create(sp, PLAYER_COLORS[i]));
      if (this.ready[0] && this.ready[1]) this.phase = 'map';
      return;
    }

    // --- 맵 선택 단계 (양 끝에서 반대 끝으로 순환) ---
    if (Input.justPressed('Escape')) {
      this.phase = 'champion';
      this.ready = [false, false];
      return;
    }
    this.scroll += (this.mapIndex - this.scroll) * (1 - Math.exp(-12 * dt));

    if (click) {
      const hit = MAPS.findIndex((_, i) => this.inRect(click, this.cardRect(i)));
      if (hit >= 0) {
        this.mapIndex = hit;
        this.start();
        return;
      }
    }

    const n = MAPS.length;
    for (const who of ['p1', 'p2']) {
      const k = CONFIG.keys[who];
      if (Input.justPressed(k.left)) {
        this.mapIndex = (this.mapIndex - 1 + n) % n;
        Preferences.playUiBeep(520, 0.04);
      }
      if (Input.justPressed(k.right)) {
        this.mapIndex = (this.mapIndex + 1) % n;
        Preferences.playUiBeep(520, 0.04);
      }
    }
    if (['p1', 'p2'].some(who => Input.justPressed(CONFIG.keys[who].attack))) this.start();
  },

  frame(dt) {
    this.camera.update(this.preview, dt);
  },

  wrapText(ctx, text, maxW) {
    const lines = [];
    let line = '';
    for (const ch of text) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxW && line.length > 0) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  },

  render(ctx) {
    const p = Preferences.getPalette();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ArenaView.draw(ctx, this.camera, this.preview, KITS);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = p.overlay;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    // 상단 컬러 포인트 라인
    ctx.fillStyle = p.accent;
    ctx.fillRect(0, 0, ctx.canvas.width, 4);

    ctx.textAlign = 'center';
    if (this.phase === 'champion') this.drawChampions(ctx, p);
    else this.drawMaps(ctx, p);
    this.drawHeaderBadges(ctx, p);
  },

  drawHeaderBadges(ctx, p) {
    const W = ctx.canvas.width;
    ctx.save();
    // 좌측: 홈으로 / 뒤로
    ctx.fillStyle = p.surface;
    ctx.fillRect(18, 16, 140, 34);
    ctx.strokeStyle = p.primary;
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 16, 140, 34);
    ctx.fillStyle = p.text;
    ctx.font = 'bold 13px Pretendard, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.phase === 'map' ? '[Esc] 캐릭터 선택' : '[Esc] 홈으로', 88, 38);

    // 우측: 외형 / 커맨드 설정
    const x = W - 180, y = 16, w = 162, h = 34;
    const label = ChampionVisuals.mode === 'none' ? '기본' : ChampionVisuals.mode === 'parts' ? '파츠' : '에셋';
    ctx.fillStyle = p.surface;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = p.text;
    ctx.fillText(`[O] 외형설정 · ${label}`, x + w / 2, y + 22);
    ctx.restore();
  },

  drawChampions(ctx, p) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;

    ctx.fillStyle = p.text;
    ctx.font = 'bold 30px SB Aggro, Pretendard, sans-serif';
    ctx.fillText('챔피언 선택', W / 2, 48);

    ctx.fillStyle = p.textMuted;
    ctx.font = '12px Pretendard, sans-serif';
    ctx.fillText('P1: WASD 이동 · F 확정 · Q 스킨 · E 크로마    |    P2: ↑↓←→ 이동 · Enter 확정 · . 스킨 · / 크로마', W / 2, 92);

    // 중앙 격자 (프로필 스냅샷)
    KITS.forEach((kit, i) => {
      const r = this.gridCellRect(i);
      const isP1 = this.pick[0] === i;
      const isP2 = this.pick[1] === i;
      const col = isP1 ? PLAYER_COLORS[0] : (isP2 ? PLAYER_COLORS[1] : p.textMuted);

      ctx.save();
      ctx.fillStyle = (isP1 || isP2) ? p.surfaceAlt : p.surface;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(r.x, r.y, r.w, r.h, 8) : ctx.rect(r.x, r.y, r.w, r.h);
      ctx.fill();

      // 캐릭터 프로필 스냅샷 그리기
      const img = this.getPortrait(kit, isP2 && !isP1 ? PLAYER_COLORS[1] : PLAYER_COLORS[0]);
      if (img) {
        ctx.drawImage(img, r.x + (r.w - 58) / 2, r.y + 4, 58, 58);
      }

      // 이름 라벨
      ctx.fillStyle = p.text;
      ctx.font = 'bold 11px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      const shortName = kit.name.length > 6 ? kit.name.slice(0, 6) + '…' : kit.name;
      ctx.fillText(shortName, r.x + r.w / 2, r.y + r.h - 9);

      // 선택 테두리
      if (isP1 && isP2) {
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = PLAYER_COLORS[0];
        ctx.strokeRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = PLAYER_COLORS[1];
        ctx.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
      } else if (isP1 || isP2) {
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = col;
        ctx.strokeRect(r.x, r.y, r.w, r.h);
      } else {
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = p.border;
        ctx.strokeRect(r.x, r.y, r.w, r.h);
      }

      // P1 / P2 배지
      if (isP1) {
        ctx.fillStyle = PLAYER_COLORS[0];
        ctx.fillRect(r.x + 3, r.y + 3, 22, 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText('P1', r.x + 14, r.y + 13);
      }
      if (isP2) {
        ctx.fillStyle = PLAYER_COLORS[1];
        ctx.fillRect(r.x + r.w - 25, r.y + 3, 22, 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText('P2', r.x + r.w - 14, r.y + 13);
      }
      ctx.restore();
    });

    // 좌측(P1) / 우측(P2) 상세 패널: 프로필 + 스킬 설명 + 스킨/크로마 창
    [0, 1].forEach(i => {
      const kit = KITS[this.pick[i]];
      const pw = 226, ph = 428;
      const px = i === 0 ? 16 : W - 16 - pw;
      const py = 100;
      const pc = PLAYER_COLORS[i];
      const chroma = CHROMA_SLOTS[this.chromaIdx[i]];
      const skin = SKIN_SLOTS[this.skinIdx[i]];

      ctx.save();
      ctx.fillStyle = p.surface;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(px, py, pw, ph, 12) : ctx.rect(px, py, pw, ph);
      ctx.fill();
      ctx.lineWidth = this.ready[i] ? 4 : 2;
      ctx.strokeStyle = this.ready[i] ? p.accent : pc;
      ctx.stroke();

      // 상단 헤더
      ctx.fillStyle = pc;
      ctx.fillRect(px + 2, py + 2, pw - 4, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`PLAYER ${i + 1}${this.ready[i] ? ' · 준비 완료' : ''}`, px + pw / 2, py + 21);

      // 큰 프로필 스냅샷 + 크로마 오라
      const cx = px + pw / 2, cy = py + 76;
      if (chroma.color) {
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = chroma.color;
        ctx.beginPath();
        ctx.arc(cx, cy, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      const portrait = this.getPortrait(kit, pc);
      if (portrait) ctx.drawImage(portrait, cx - 38, cy - 38, 76, 76);

      // 이름 & 기본 정보
      ctx.fillStyle = p.text;
      ctx.font = 'bold 20px SB Aggro, Pretendard, sans-serif';
      ctx.fillText(kit.name, cx, py + 132);
      ctx.fillStyle = p.textMuted;
      ctx.font = '11px Pretendard, sans-serif';
      const infoLines = this.wrapText(ctx, kit.info, pw - 20);
      ctx.fillText(infoLines[0] || '', cx, py + 149);

      // 구분선
      ctx.fillStyle = p.border;
      ctx.fillRect(px + 12, py + 160, pw - 24, 1);

      // 스킬 목록 (자동 줄바꿈)
      ctx.textAlign = 'left';
      ctx.fillStyle = p.accent;
      ctx.font = 'bold 12px Pretendard, sans-serif';
      ctx.fillText('스킬 정보', px + 14, py + 177);

      ctx.fillStyle = p.text;
      ctx.font = '11px Pretendard, sans-serif';
      let sy = py + 194;
      const maxSy = py + 324;
      for (const line of kit.details()) {
        if (sy > maxSy) break;
        const wrapped = this.wrapText(ctx, line, pw - 26);
        for (const wl of wrapped) {
          if (sy > maxSy) break;
          ctx.fillText(wl, px + 14, sy);
          sy += 14.5;
        }
        sy += 2;
      }

      // 하단 스킨 / 크로마 창
      const boxY = py + 334;
      ctx.fillStyle = p.surfaceAlt;
      ctx.fillRect(px + 10, boxY, pw - 20, 82);
      ctx.strokeStyle = p.border;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 10, boxY, pw - 20, 82);

      // 스킨 선택
      ctx.fillStyle = p.text;
      ctx.font = 'bold 11px Pretendard, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`스킨 [${i === 0 ? 'Q' : '.'}]`, px + 18, boxY + 18);
      ctx.textAlign = 'right';
      ctx.fillStyle = skin.locked ? p.textMuted : p.accent;
      ctx.fillText(`◀ ${skin.name} ▶`, px + pw - 18, boxY + 18);

      // 크로마 선택 (색상 스와치)
      ctx.textAlign = 'left';
      ctx.fillStyle = p.text;
      ctx.fillText(`크로마 [${i === 0 ? 'E' : '/'}]`, px + 18, boxY + 42);
      ctx.textAlign = 'right';
      ctx.fillStyle = p.textMuted;
      ctx.fillText(chroma.name, px + pw - 18, boxY + 42);

      CHROMA_SLOTS.forEach((ch, ci) => {
        const dx = px + 32 + ci * 38;
        const dy = boxY + 62;
        const active = ci === this.chromaIdx[i];
        ctx.fillStyle = ch.color || pc;
        ctx.beginPath();
        ctx.arc(dx, dy, active ? 11 : 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = active ? 3 : 1.5;
        ctx.strokeStyle = active ? '#FFFFFF' : p.border;
        ctx.stroke();
      });

      if (this.ready[i]) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(px + 2, py + 30, pw - 4, ph - 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = p.accent;
        ctx.font = 'bold 20px SB Aggro, Pretendard, sans-serif';
        ctx.fillText('READY!', cx, py + ph - 16);
      }

      ctx.restore();
    });

    // 하단 상태 문구
    ctx.textAlign = 'center';
    ctx.fillStyle = p.textMuted;
    ctx.font = '12px Pretendard, sans-serif';
    ctx.fillText('양쪽 플레이어가 모두 준비 완료하면 맵 선택 화면으로 이동합니다', W / 2, H - 14);
  },

  drawMaps(ctx, p) {
    const W = ctx.canvas.width;
    ctx.fillStyle = p.text;
    ctx.font = 'bold 36px SB Aggro, Pretendard, sans-serif';
    ctx.fillText('맵 선택', W / 2, 90);
    MAPS.forEach((map, i) => {
      const r = this.cardRect(i), img = this.thumbs.get(map), on = i === this.mapIndex;
      ctx.fillStyle = p.surface;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      if (img && img.complete && img.naturalWidth) {
        const s = Math.min((r.w - 16) / img.naturalWidth, (r.h - 16) / img.naturalHeight);
        const w = img.naturalWidth * s, h = img.naturalHeight * s;
        ctx.drawImage(img, r.x + (r.w - w) / 2, r.y + (r.h - h) / 2, w, h);
      }
      ctx.lineWidth = on ? 8 : 3;
      ctx.strokeStyle = on ? p.accent : p.border;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = on ? p.accent : p.text;
      ctx.font = 'bold 22px Pretendard, sans-serif';
      ctx.fillText(map.name, r.x + r.w / 2, r.y + r.h + 36);
    });
    ctx.fillStyle = p.textMuted;
    ctx.font = '15px Pretendard, sans-serif';
    ctx.fillText(`${this.mapIndex + 1} / ${MAPS.length}  ·  좌/우 끝에서 반대 끝으로 순환  ·  공격 키/클릭 시작`, W / 2, 502);
  },
};
