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

// 5각형 스탯 축 (시계방향: 상단부터)
const STAT_LABELS = ['유지력', '기동성', '피해량', '난이도', '고점'];

// 챔피언별 5개 평가치 (1~5): [유지력, 기동성, 피해량, 난이도, 고점]
const CHAMPION_STATS = {
  '삼손': [4, 3, 3, 2, 3],
  '썬더': [2, 2, 5, 3, 4],
  '오리가미': [2, 4, 4, 3, 4],
  '폭탄마': [2, 2, 5, 3, 4],
  '인파이터': [4, 4, 4, 3, 4],
  '팔콘': [3, 3, 4, 3, 4],
  '스파이더맨': [2, 5, 3, 4, 5],
  'X': [4, 3, 4, 3, 4],
  '프로즌': [3, 2, 3, 4, 4],
  '검성': [4, 4, 5, 5, 5],
  '불': [4, 4, 4, 5, 5],
  '협객': [4, 4, 4, 4, 5],
  '건슬링어': [2, 3, 5, 4, 5],
  '아이언맨': [4, 5, 5, 5, 5],
  '필멸자': [5, 2, 4, 5, 5],
  '오라': [5, 3, 5, 3, 5],
};

// 스킬 설명이 길어 전용 창으로 띄울 복잡도 판단용 상수
const SKILL_PANEL_COMPACT_MAX_H = 148;
// 양쪽 확정 후 맵 선택으로 넘어가기 위한 꾹 누르기 시간(초)
const HOLD_DURATION = 0.95;
const HOLD_CANCEL_THRESHOLD = 0.22;
// 픽창 배경 맵 자동 전환 주기 및 페이드 시간(초)
const BG_CYCLE_INTERVAL = 5.5;
const BG_FADE_DURATION = 0.35;
// 선택 전(미선택) 격자 셀의 기본 회색 프로필 색상
const UNSELECTED_PORTRAIT_COLOR = '#BDBDBD';

const SelectScene = {
  click: null,
  thumbs: new Map(),
  portraits: new Map(),
  _portraitMode: null,

  enter(params = {}) {
    this.mode = params.mode || 'normal';
    this.pick = params.pick ? [...params.pick] : [0, 1];
    this.bossPick = (params.bossPick !== undefined && params.bossPick !== null && params.bossPick >= 0 && params.bossPick < KITS.length)
      ? params.bossPick
      : this.randomChampSlot();
    this.ready = [false, false];
    this.skinIdx = params.skinIdx ? [...params.skinIdx] : [0, 0];
    this.chromaIdx = params.chromaIdx ? [...params.chromaIdx] : [0, 0];
    this.phase = 'champion';
    this.mapIndex = Math.max(0, MAPS.indexOf(params.map ?? MAPS[0]));
    this.scroll = this.mapIndex;
    this.click = null;
    this.cursorPulse = 0;
    this.cursorPos = this.pick.map((idx, i) => {
      const r = this.gridCellRect(idx);
      const inset = i === 1 && this.pick[0] === this.pick[1] ? 3 : 0;
      return { x: r.x + inset, y: r.y + inset, w: r.w - inset * 2, h: r.h - inset * 2 };
    });
    const br = this.gridCellRect(this.bossPick);
    this.bossCursorPos = { x: br.x, y: br.y, w: br.w, h: br.h };
    this.radarValues = this.pick.map(idx => {
      const kit = KITS[idx];
      return kit ? [...this.getStats(kit)] : [3, 3, 3, 3, 3];
    });
    this.holdProgress = [0, 0];
    this.holdTime = [0, 0];
    this.holdIgnore = [false, false];
    this.holdKeyDown = [false, false];
    this.holdKeyTime = [0, 0];

    MAPS.forEach((map, i) => {
      if (this.thumbs.has(map)) return;
      const img = new Image();
      img.src = map.thumb ?? `maps/map${i + 1}.png`;
      this.thumbs.set(map, img);
    });

    const initialBg = params.map ? this.mapIndex : Math.floor(Math.random() * MAPS.length);
    this.bgTimer = 0;
    this.bgFade = { active: false, phase: 'idle', alpha: 0, targetIndex: initialBg };
    this.applyBackgroundMap(initialBg);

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

  randomChampSlot() {
    return KITS.length;
  },

  isRandomChamp(idx) {
    return idx === this.randomChampSlot();
  },

  randomMapSlot() {
    return MAPS.length;
  },

  isRandomMap(idx) {
    return idx === this.randomMapSlot();
  },

  previewKitIndex(playerIdx) {
    const idx = this.pick[playerIdx];
    return idx >= 0 && idx < KITS.length ? idx : playerIdx % KITS.length;
  },

  applyBackgroundMap(index) {
    const n = MAPS.length;
    if (n === 0) return;
    const idx = ((index % n) + n) % n;
    this.bgMapIndex = idx;
    const map = MAPS[idx];
    const baseW = CONFIG.screen.baseW;
    const baseH = CONFIG.screen.baseH;
    if (typeof canvas !== 'undefined' && canvas) {
      canvas.width = baseW;
      canvas.height = baseH;
    }

    ArenaView.use(map);
    const preset = { ...CONFIG.cameraPresets.normal, ...map.camera, viewW: baseW, viewH: baseH };
    const coverZoom = Math.max(baseW / map.bounds.w, baseH / map.bounds.h);
    preset.minZoom = Math.max(preset.minZoom ?? 1, coverZoom);
    preset.maxZoom = Math.max(preset.maxZoom ?? 1, preset.minZoom);
    const camera = new (map.cameraType === 'vertical' ? VerticalCamera : Camera)(preset);
    camera.setBounds(map.bounds);
    this.camera = camera;

    this.preview = map.spawns.map((sp, i) => KITS[this.previewKitIndex(i)].create(sp, PLAYER_COLORS[i]));
    KITS.forEach(k => k.reset());
    Effects.clear();
    Effects.shakeReq = 0;
    for (let i = 0; i < 120; i++) this.camera.update(this.preview, 1 / 60);
  },

  requestBackgroundMap(index) {
    const n = MAPS.length;
    if (n <= 1) return;
    const target = ((index % n) + n) % n;
    if (this.bgFade.active) {
      this.bgFade.targetIndex = target;
      return;
    }
    if (target === this.bgMapIndex) return;
    this.bgFade.active = true;
    this.bgFade.phase = 'out';
    this.bgFade.targetIndex = target;
  },

  pickNextRandomMap() {
    const n = MAPS.length;
    if (n <= 1) return this.bgMapIndex;
    let next = Math.floor(Math.random() * n);
    if (next === this.bgMapIndex) next = (next + 1) % n;
    return next;
  },

  updateBackground(dt) {
    if (this.phase === 'champion' || this.isRandomMap(this.mapIndex)) {
      if (!this.bgFade.active) {
        this.bgTimer += dt;
        if (this.bgTimer >= BG_CYCLE_INTERVAL) {
          this.bgTimer = 0;
          this.requestBackgroundMap(this.pickNextRandomMap());
        }
      }
    } else if (this.phase === 'map') {
      this.bgTimer = 0;
      if (this.mapIndex !== this.bgMapIndex && (!this.bgFade.active || this.bgFade.targetIndex !== this.mapIndex)) {
        this.requestBackgroundMap(this.mapIndex);
      }
    }

    const fade = this.bgFade;
    if (!fade.active) return;
    const step = dt / BG_FADE_DURATION;
    if (fade.phase === 'out') {
      fade.alpha = Math.min(1, fade.alpha + step);
      if (fade.alpha >= 1) {
        this.applyBackgroundMap(fade.targetIndex);
        fade.phase = 'in';
      }
    } else if (fade.phase === 'in') {
      fade.alpha = Math.max(0, fade.alpha - step);
      if (fade.alpha <= 0) {
        fade.alpha = 0;
        fade.phase = 'idle';
        fade.active = false;
      }
    }
  },

  // 캐릭터 실제 렌더링을 오프스크린 캔버스에 찍어 프로필 스냅샷으로 캐싱한다
  getPortrait(kit, color) {
    const mode = typeof ChampionVisuals !== 'undefined' ? ChampionVisuals.mode : 'none';
    if (this._portraitMode !== mode) {
      this.portraits.clear();
      this._portraitMode = mode;
    }
    const isNeutral = color === UNSELECTED_PORTRAIT_COLOR;
    // 에셋 이미지가 뒤늦게 로드될 수 있으므로 로드 상태를 키에 포함
    const profileImg = isNeutral && mode === 'asset' && typeof ChampionVisuals !== 'undefined'
      ? ChampionVisuals.getProfile(kit.name)
      : null;
    const assetImg = !isNeutral && mode === 'asset' && typeof ChampionVisuals !== 'undefined'
      ? ChampionVisuals.getAsset({ kit, color })
      : null;
    const key = `${kit.name}_${color}_${mode}_${profileImg ? 'prof' : (assetImg ? 'img' : 'vec')}`;
    if (this.portraits.has(key)) return this.portraits.get(key);

    const size = 120;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const g = off.getContext('2d');
    const fake = kit.create({ x: size / 2, y: size / 2 + 28 }, color);
    fake.onGround = true;
    fake.facing = 1;
    if (profileImg) {
      const r = fake.h / 2;
      const cy = fake.y - r;
      const drawH = r * 2;
      const drawW = drawH * (profileImg.naturalWidth / profileImg.naturalHeight);
      g.drawImage(profileImg, fake.x - drawW / 2, cy - drawH / 2, drawW, drawH);
    } else {
      if (isNeutral) fake._skipAsset = true;
      try {
        g.save();
        ArenaView.drawFighter(g, fake);
        kit.drawOver?.(g, fake);
        g.restore();
      } catch (e) { /* 안전 무시 */ }
    }
    this.portraits.set(key, off);
    return off;
  },

  inRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  },

  // 선택 인덱스(0..KITS.length-1 = 챔피언, KITS.length = 랜덤) ↔ 격자 슬롯(0 = 맨 위 왼쪽 랜덤, 1.. = 챔피언)
  gridSlotForPick(pickIdx) {
    return this.isRandomChamp(pickIdx) ? 0 : pickIdx + 1;
  },

  pickForGridSlot(slot) {
    return slot === 0 ? this.randomChampSlot() : slot - 1;
  },

  // 격자 셀 위치
  gridCellRect(pickIdx) {
    const slot = this.gridSlotForPick(pickIdx);
    const W = CONFIG.screen.baseW;
    const totalW = GRID.cols * GRID.cellW + (GRID.cols - 1) * GRID.gapX;
    const startX = (W - totalW) / 2;
    const col = slot % GRID.cols;
    const row = Math.floor(slot / GRID.cols);
    return {
      x: startX + col * (GRID.cellW + GRID.gapX),
      y: GRID.startY + row * (GRID.cellH + GRID.gapY),
      w: GRID.cellW,
      h: GRID.cellH,
    };
  },

  // 2D 격자 상/하/좌/우 이동 (맨 위 왼쪽 슬롯 0이 랜덤 선택)
  moveGrid(idx, dx, dy) {
    const n = KITS.length + 1;
    const cols = GRID.cols;
    const rows = Math.ceil(n / cols);
    const slot = this.gridSlotForPick(idx);
    let col = slot % cols;
    let row = Math.floor(slot / cols);

    if (dx !== 0) {
      const nextSlot = (slot + dx + n) % n;
      return this.pickForGridSlot(nextSlot);
    }
    if (dy !== 0) {
      for (let step = 1; step <= rows; step++) {
        row = (row + dy + rows) % rows;
        const cand = row * cols + col;
        if (cand < n) return this.pickForGridSlot(cand);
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
    const resolvedPick = this.pick.map(idx =>
      this.isRandomChamp(idx) ? Math.floor(Math.random() * KITS.length) : idx
    );
    const resolvedMapIdx = this.isRandomMap(this.mapIndex)
      ? Math.floor(Math.random() * MAPS.length)
      : this.mapIndex;
    const resolvedBossPick = (this.mode === 'boss' && !this.isRandomChamp(this.bossPick))
      ? this.bossPick
      : null;
    SceneManager.change(BattleScene, {
      mode: this.mode,
      pick: resolvedPick,
      bossPick: resolvedBossPick,
      map: MAPS[resolvedMapIdx],
      skinIdx: [...this.skinIdx],
      chromaIdx: [...this.chromaIdx],
    });
  },

  update(dt) {
    Effects.update(dt);
    World.theme.update(dt);
    KITS.forEach(k => k.updateFx(dt));
    this.updateBackground(dt);

    const click = this.click;
    this.click = null;

    // 상단 우측 외형/커맨드 설정 버튼
    if (Input.justPressed('KeyO') || (click && this.inRect(click, { x: CONFIG.screen.baseW - 180, y: 16, w: 162, h: 34 }))) {
      const safePick = [this.previewKitIndex(0), this.previewKitIndex(1)];
      const safeMap = this.isRandomMap(this.mapIndex) ? MAPS[this.bgMapIndex] : MAPS[this.mapIndex];
      SceneManager.change(SettingsScene, { returnTo: 'select', mode: this.mode, pick: safePick, map: safeMap });
      return;
    }

    // 상단 좌측 홈/뒤로 버튼
    if (click && this.inRect(click, { x: 18, y: 16, w: 140, h: 34 })) {
      if (this.phase === 'map') {
        this.phase = this.mode === 'boss' ? 'boss' : 'champion';
        if (this.phase === 'champion') {
          this.ready = [false, false];
          this.holdProgress = [0, 0];
          this.holdTime = [0, 0];
          this.holdIgnore = [false, false];
          this.holdKeyDown = [false, false];
          this.holdKeyTime = [0, 0];
        }
      } else if (this.phase === 'boss') {
        this.phase = 'champion';
        this.ready = [false, false];
        this.holdProgress = [0, 0];
        this.holdTime = [0, 0];
        this.holdIgnore = [false, false];
        this.holdKeyDown = [false, false];
        this.holdKeyTime = [0, 0];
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

      const bothReadyBefore = this.ready[0] && this.ready[1];

      if (!bothReadyBefore) {
        controls.forEach((c, i) => {
          if (!this.ready[i]) {
            const prev = this.pick[i];
            if (Input.justPressed(c.left))  this.pick[i] = this.moveGrid(this.pick[i], -1, 0);
            if (Input.justPressed(c.right)) this.pick[i] = this.moveGrid(this.pick[i], 1, 0);
            if (Input.justPressed(c.up))    this.pick[i] = this.moveGrid(this.pick[i], 0, -1);
            if (Input.justPressed(c.down))  this.pick[i] = this.moveGrid(this.pick[i], 0, 1);
            if (this.pick[i] !== prev) {
              Preferences.playUiBeep(520 + i * 60, 0.035);
              if (!this.isRandomChamp(this.pick[i])) KITS[this.pick[i]].onSelect?.();
            }
          }
          if (Input.justPressed(c.skin)) {
            this.skinIdx[i] = (this.skinIdx[i] + 1) % SKIN_SLOTS.length;
            Preferences.playUiBeep(600, 0.04);
          }
          if (Input.justPressed(c.chroma)) {
            this.chromaIdx[i] = (this.chromaIdx[i] + 1) % CHROMA_SLOTS.length;
            Preferences.playUiBeep(660, 0.04);
          }
          if (Input.justPressed(c.confirm)) {
            this.ready[i] = !this.ready[i];
            Preferences.playUiBeep(this.ready[i] ? 720 : 400, 0.05);
            if (this.ready[i]) {
              if (!this.isRandomChamp(this.pick[i])) KITS[this.pick[i]].onSelect?.();
              if (this.ready[0] && this.ready[1]) {
                // 양쪽 확정을 만든 바로 그 키 입력으로는 꾹 누르기가 시작되지 않도록 무시
                this.holdIgnore[i] = true;
                this.holdProgress = [0, 0];
                this.holdTime = [0, 0];
              }
            }
          }
        });
      } else {
        // 양쪽 모두 준비 완료: 각자 확정 키(P1: F, P2: Enter)를 꾹 눌러 각자의 반원을 채워야 함.
        // 두 반원이 모두 채워지면(한 원 완성) 맵 선택으로 이동.
        // 짧게 탭하면 해당 플레이어의 준비 완료가 취소됨.
        let cancelled = false;
        controls.forEach((c, i) => {
          if (Input.justPressed(c.skin)) {
            this.skinIdx[i] = (this.skinIdx[i] + 1) % SKIN_SLOTS.length;
            Preferences.playUiBeep(600, 0.04);
          }
          if (Input.justPressed(c.chroma)) {
            this.chromaIdx[i] = (this.chromaIdx[i] + 1) % CHROMA_SLOTS.length;
            Preferences.playUiBeep(660, 0.04);
          }

          const isDown = Input.isDown(c.confirm);
          if (!isDown) {
            this.holdIgnore[i] = false;
            if (this.holdKeyDown[i]) {
              const heldFor = this.holdKeyTime[i];
              this.holdKeyDown[i] = false;
              this.holdKeyTime[i] = 0;
              if (heldFor < HOLD_CANCEL_THRESHOLD) {
                this.ready[i] = false;
                this.holdProgress = [0, 0];
                this.holdTime = [0, 0];
                this.holdKeyDown = [false, false];
                this.holdKeyTime = [0, 0];
                cancelled = true;
                Preferences.playUiBeep(400, 0.05);
                return;
              }
            }
          } else if (!this.holdIgnore[i]) {
            if (!this.holdKeyDown[i]) {
              this.holdKeyDown[i] = true;
              this.holdKeyTime[i] = 0;
            }
            this.holdKeyTime[i] += dt;
          }
        });

        if (!cancelled) {
          const deadzone = 0.06;
          [0, 1].forEach(i => {
            const holding = Input.isDown(controls[i].confirm) && !this.holdIgnore[i];
            if (holding) {
              this.holdTime[i] += dt;
              this.holdProgress[i] = Math.min(1, Math.max(0, (this.holdTime[i] - deadzone) / HOLD_DURATION));
            } else {
              this.holdTime[i] = 0;
              this.holdProgress[i] = Math.max(0, this.holdProgress[i] - dt * 3.0);
            }
          });

          if (this.holdProgress[0] >= 1 && this.holdProgress[1] >= 1) {
            Preferences.playUiBeep(840, 0.09);
            this.holdProgress = [0, 0];
            this.holdTime = [0, 0];
            this.holdIgnore = [false, false];
            this.holdKeyDown = [false, false];
            this.holdKeyTime = [0, 0];
            this.phase = this.mode === 'boss' ? 'boss' : 'map';
            return;
          }
        }
      }

      // 마우스로 격자 클릭 시 아직 준비 전인 플레이어 선택 이동 (마지막 칸은 랜덤)
      if (click) {
        const totalSlots = KITS.length + 1;
        let hit = -1;
        for (let s = 0; s < totalSlots; s++) {
          if (this.inRect(click, this.gridCellRect(s))) { hit = s; break; }
        }
        if (hit >= 0) {
          const target = !this.ready[0] ? 0 : (!this.ready[1] ? 1 : -1);
          if (target >= 0) {
            this.pick[target] = hit;
            if (!this.isRandomChamp(hit)) KITS[hit].onSelect?.();
          }
        }
      }

      const bgMap = MAPS[this.bgMapIndex] || MAPS[0];
      this.preview = bgMap.spawns.map((sp, i) => KITS[this.previewKitIndex(i)].create(sp, PLAYER_COLORS[i]));
      this.cursorPulse += dt;
      const ease = 1 - Math.exp(-16 * dt);
      const radarEase = 1 - Math.exp(-14 * dt);
      const samePick = this.pick[0] === this.pick[1];
      [0, 1].forEach(i => {
        const kit = this.isRandomChamp(this.pick[i]) ? null : KITS[this.pick[i]];
        const targetStats = kit ? this.getStats(kit) : [3, 3, 3, 3, 3];
        if (!this.radarValues[i]) this.radarValues[i] = [...targetStats];
        for (let k = 0; k < 5; k++) {
          this.radarValues[i][k] += (targetStats[k] - this.radarValues[i][k]) * radarEase;
        }
        const r = this.gridCellRect(this.pick[i]);
        const inset = i === 1 && samePick ? 3 : 0;
        const tx = r.x + inset;
        const ty = r.y + inset;
        const tw = r.w - inset * 2;
        const th = r.h - inset * 2;
        const cur = this.cursorPos[i];
        cur.x += (tx - cur.x) * ease;
        cur.y += (ty - cur.y) * ease;
        cur.w += (tw - cur.w) * ease;
        cur.h += (th - cur.h) * ease;
      });
      return;
    }

    // --- 보스 선택 단계 (보스전 전용) ---
    if (this.phase === 'boss') {
      if (Input.justPressed('Escape')) {
        this.phase = 'champion';
        this.ready = [false, false];
        this.holdProgress = [0, 0];
        this.holdTime = [0, 0];
        this.holdIgnore = [false, false];
        this.holdKeyDown = [false, false];
        this.holdKeyTime = [0, 0];
        return;
      }

      const prev = this.bossPick;
      if (Input.justPressed('KeyA') || Input.justPressed('ArrowLeft'))  this.bossPick = this.moveGrid(this.bossPick, -1, 0);
      if (Input.justPressed('KeyD') || Input.justPressed('ArrowRight')) this.bossPick = this.moveGrid(this.bossPick, 1, 0);
      if (Input.justPressed('KeyW') || Input.justPressed('ArrowUp'))    this.bossPick = this.moveGrid(this.bossPick, 0, -1);
      if (Input.justPressed('KeyS') || Input.justPressed('ArrowDown'))  this.bossPick = this.moveGrid(this.bossPick, 0, 1);
      if (this.bossPick !== prev) {
        Preferences.playUiBeep(560, 0.04);
        if (!this.isRandomChamp(this.bossPick)) KITS[this.bossPick].onSelect?.();
      }

      if (click) {
        const confirmBtn = { x: CONFIG.screen.baseW - 16 - 226 + 16, y: 100 + 428 - 54, w: 226 - 32, h: 38 };
        if (this.inRect(click, confirmBtn)) {
          Preferences.playUiBeep(780, 0.06);
          this.phase = 'map';
          return;
        }
        const totalSlots = KITS.length + 1;
        for (let s = 0; s < totalSlots; s++) {
          if (this.inRect(click, this.gridCellRect(s))) {
            if (this.bossPick === s) {
              Preferences.playUiBeep(780, 0.06);
              this.phase = 'map';
              return;
            }
            this.bossPick = s;
            Preferences.playUiBeep(560, 0.04);
            if (!this.isRandomChamp(s)) KITS[s].onSelect?.();
            break;
          }
        }
      }

      if (Input.justPressed('KeyF') || Input.justPressed('Enter') || Input.justPressed('Space')) {
        Preferences.playUiBeep(780, 0.06);
        this.phase = 'map';
        return;
      }

      this.cursorPulse += dt;
      const ease = 1 - Math.exp(-16 * dt);
      const r = this.gridCellRect(this.bossPick);
      this.bossCursorPos.x += (r.x - this.bossCursorPos.x) * ease;
      this.bossCursorPos.y += (r.y - this.bossCursorPos.y) * ease;
      this.bossCursorPos.w += (r.w - this.bossCursorPos.w) * ease;
      this.bossCursorPos.h += (r.h - this.bossCursorPos.h) * ease;
      return;
    }

    // --- 맵 선택 단계 (양 끝에서 반대 끝으로 순환) ---
    if (Input.justPressed('Escape')) {
      this.phase = this.mode === 'boss' ? 'boss' : 'champion';
      if (this.phase === 'champion') {
        this.ready = [false, false];
        this.holdProgress = [0, 0];
        this.holdTime = [0, 0];
        this.holdIgnore = [false, false];
        this.holdKeyDown = [false, false];
        this.holdKeyTime = [0, 0];
      }
      return;
    }
    this.scroll += (this.mapIndex - this.scroll) * (1 - Math.exp(-12 * dt));

    const totalMaps = MAPS.length + 1;
    if (click) {
      let hit = -1;
      for (let i = 0; i < totalMaps; i++) {
        if (this.inRect(click, this.cardRect(i))) { hit = i; break; }
      }
      if (hit >= 0) {
        this.mapIndex = hit;
        this.start();
        return;
      }
    }

    for (const who of ['p1', 'p2']) {
      const k = CONFIG.keys[who];
      if (Input.justPressed(k.left)) {
        this.mapIndex = (this.mapIndex - 1 + totalMaps) % totalMaps;
        Preferences.playUiBeep(520, 0.04);
      }
      if (Input.justPressed(k.right)) {
        this.mapIndex = (this.mapIndex + 1) % totalMaps;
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

  getStats(kit) {
    if (!kit) return [3, 3, 3, 3, 3];
    if (Array.isArray(kit.ratings) && kit.ratings.length === 5) return kit.ratings;
    return CHAMPION_STATS[kit.name] || [3, 3, 3, 3, 3];
  },

  parseSkillLine(raw) {
    const line = String(raw || '').trim();
    const idx = line.indexOf(':');
    if (idx > 0 && idx <= 12) {
      return { tag: line.slice(0, idx).trim(), body: line.slice(idx + 1).trim() };
    }
    return { tag: null, body: line };
  },

  getTagColor(tag, p) {
    if (!tag) return p.primary;
    if (tag.includes('특성')) return '#D97706';
    if (tag.includes('일반 공격') || tag === '공격') return '#475569';
    if (tag === 'Q') return '#0284C7';
    if (tag === 'E') return '#059669';
    if (tag === 'S' || tag.includes('궁극기')) return '#D10056';
    if (tag === '불') return '#EA580C';
    if (tag === '물') return '#0284C7';
    if (tag === '돌') return '#64748B';
    if (tag === '바람') return '#10B981';
    if (tag.startsWith('Mk ')) return tag.includes('VII') ? '#D97706' : '#DC2626';
    return p.primary;
  },

  measureSkillLayout(ctx, rawLines, maxW, fontSize, lineH, gapAfter) {
    ctx.font = `${fontSize}px Pretendard, sans-serif`;
    const entries = [];
    let totalH = 0;
    for (const raw of rawLines) {
      const { tag, body } = this.parseSkillLine(raw);
      let tagW = 0;
      if (tag) {
        ctx.font = `bold ${Math.max(9, fontSize - 1)}px Pretendard, sans-serif`;
        tagW = Math.ceil(ctx.measureText(tag).width) + 12;
      }
      ctx.font = `${fontSize}px Pretendard, sans-serif`;
      const textMaxW = tag ? Math.max(80, maxW - tagW - 8) : maxW;
      const wrapped = this.wrapText(ctx, body, textMaxW);
      const blockH = Math.max(1, wrapped.length) * lineH;
      entries.push({ tag, tagW, wrapped, blockH });
      totalH += blockH + gapAfter;
    }
    return { entries, totalH: Math.max(0, totalH - gapAfter) };
  },

  drawSkillEntries(ctx, p, x, y, maxW, layout, fontSize, lineH, gapAfter) {
    let sy = y;
    for (const entry of layout.entries) {
      let textX = x;
      if (entry.tag) {
        const badgeH = Math.max(13, fontSize + 3);
        const badgeY = sy - badgeH + 3;
        ctx.fillStyle = this.getTagColor(entry.tag, p);
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x, badgeY, entry.tagW, badgeH, 4) : ctx.rect(x, badgeY, entry.tagW, badgeH);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `bold ${Math.max(9, fontSize - 1)}px Pretendard, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(entry.tag, x + entry.tagW / 2, sy + 0.5);
        textX = x + entry.tagW + 6;
      }

      ctx.fillStyle = p.text;
      ctx.font = `${fontSize}px Pretendard, sans-serif`;
      ctx.textAlign = 'left';
      for (let li = 0; li < entry.wrapped.length; li++) {
        ctx.fillText(entry.wrapped[li], textX, sy + li * lineH);
      }
      sy += entry.blockH + gapAfter;
    }
  },

  drawRadarChart(ctx, p, cx, cy, radius, values, targetValues, color) {
    const count = 5;
    const angleFor = idx => -Math.PI / 2 + (idx * Math.PI * 2) / count;

    ctx.save();
    // 5단계 동심 오각형 격자
    for (let lvl = 5; lvl >= 1; lvl--) {
      const r = radius * (lvl / 5);
      ctx.beginPath();
      for (let k = 0; k < count; k++) {
        const a = angleFor(k);
        const vx = cx + Math.cos(a) * r;
        const vy = cy + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fillStyle = lvl % 2 === 1
        ? (p.isLight ? 'rgba(15,23,42,0.04)' : 'rgba(255,255,255,0.04)')
        : (p.isLight ? 'rgba(15,23,42,0.015)' : 'rgba(255,255,255,0.015)');
      ctx.fill();
      ctx.lineWidth = lvl === 5 ? 1.5 : 1;
      ctx.strokeStyle = lvl === 5 ? p.border : (p.isLight ? 'rgba(15,23,42,0.12)' : 'rgba(248,250,252,0.12)');
      ctx.stroke();
    }

    // 중심에서 각 꼭짓점으로 축 선
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.isLight ? 'rgba(15,23,42,0.14)' : 'rgba(248,250,252,0.14)';
    for (let k = 0; k < count; k++) {
      const a = angleFor(k);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      ctx.stroke();
    }

    // 스탯 폴리곤 (부드럽게 보간된 값 사용)
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const a = angleFor(k);
      const val = Math.max(0.2, Math.min(5, values[k] ?? 3));
      const r = radius * (val / 5);
      const vx = cx + Math.cos(a) * r;
      const vy = cy + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = color;
    ctx.stroke();

    // 꼭짓점 도트
    for (let k = 0; k < count; k++) {
      const a = angleFor(k);
      const val = Math.max(0.2, Math.min(5, values[k] ?? 3));
      const r = radius * (val / 5);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    }

    // 축 라벨 + 수치
    ctx.textAlign = 'center';
    for (let k = 0; k < count; k++) {
      const a = angleFor(k);
      const labelR = radius + 21;
      const lx = cx + Math.cos(a) * labelR;
      const ly = cy + Math.sin(a) * labelR;
      const score = targetValues[k] ?? 3;
      const yOff = k === 0 ? -2 : (k === 2 || k === 3 ? 2 : 0);

      ctx.fillStyle = p.text;
      ctx.font = 'bold 10.5px Pretendard, sans-serif';
      ctx.fillText(STAT_LABELS[k], lx, ly + yOff);

      ctx.fillStyle = p.accent;
      ctx.font = 'bold 9.5px Pretendard, sans-serif';
      ctx.fillText(`${score}/5`, lx, ly + yOff + 11);
    }
    ctx.restore();
  },

  drawDedicatedSkillWindow(ctx, p, i, kit, rawLines) {
    const W = ctx.canvas.width;
    const pc = PLAYER_COLORS[i];
    const chroma = CHROMA_SLOTS[this.chromaIdx[i]];
    const skin = SKIN_SLOTS[this.skinIdx[i]];

    const dw = 448;
    const dx = i === 0 ? 16 : W - 16 - dw;
    const dy = 96;
    const dh = 432;
    const padX = 16;
    const contentW = dw - padX * 2;
    const bodyTop = dy + 116;
    const bodyBottom = dy + dh - 50;
    const availH = bodyBottom - bodyTop;

    // 폰트/줄간격을 자동 조정하여 어떤 긴 스킬 설명도 절대 깨지거나 잘리지 않게 한다
    const presets = [
      { font: 12, lineH: 17, gap: 9 },
      { font: 11.5, lineH: 15.5, gap: 7 },
      { font: 11, lineH: 14.5, gap: 6 },
      { font: 10.5, lineH: 13.5, gap: 5 },
      { font: 10, lineH: 12.5, gap: 4 },
    ];
    let chosen = presets[presets.length - 1];
    let layout = null;
    for (const pr of presets) {
      const m = this.measureSkillLayout(ctx, rawLines, contentW, pr.font, pr.lineH, pr.gap);
      layout = m;
      chosen = pr;
      if (m.totalH <= availH) break;
    }

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = p.surface;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(dx, dy, dw, dh, 14) : ctx.rect(dx, dy, dw, dh);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.lineWidth = 4;
    ctx.strokeStyle = p.accent;
    ctx.stroke();

    // 헤더
    ctx.fillStyle = pc;
    ctx.fillRect(dx + 2, dy + 2, dw - 4, 30);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px Pretendard, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`PLAYER ${i + 1} · 스킬 상세 (전용 창)`, dx + 14, dy + 21);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFE066';
    const bothReady = this.ready[0] && this.ready[1];
    ctx.fillText(
      bothReady
        ? `탭: 취소 · 꾹: 이동 (${i === 0 ? 'F' : 'Enter'})`
        : `취소: ${i === 0 ? 'F' : 'Enter'}`,
      dx + dw - 14, dy + 21
    );

    // 초상화 + 이름 + 기본 정보
    const portrait = this.getPortrait(kit, pc);
    if (portrait) ctx.drawImage(portrait, dx + 16, dy + 38, 54, 54);
    ctx.textAlign = 'left';
    ctx.fillStyle = p.text;
    ctx.font = 'bold 20px SB Aggro, Pretendard, sans-serif';
    ctx.fillText(kit.name, dx + 78, dy + 60);
    ctx.fillStyle = p.textMuted;
    ctx.font = '11px Pretendard, sans-serif';
    const infoLines = this.wrapText(ctx, kit.info, dw - 190);
    ctx.fillText(infoLines[0] || '', dx + 78, dy + 78);

    // READY 배지
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(dx + dw - 104, dy + 46, 88, 28, 14) : ctx.rect(dx + dw - 104, dy + 46, 88, 28);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 13px SB Aggro, Pretendard, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('READY!', dx + dw - 60, dy + 65);

    // 구분선
    ctx.fillStyle = p.border;
    ctx.fillRect(dx + 14, dy + 96, dw - 28, 1);

    // 스킬 본문 (배지 포함, 절대 잘리지 않음)
    this.drawSkillEntries(ctx, p, dx + padX, bodyTop, contentW, layout, chosen.font, chosen.lineH, chosen.gap);

    // 하단 스킨/크로마 요약 바
    const fy = dy + dh - 40;
    ctx.fillStyle = p.surfaceAlt;
    ctx.fillRect(dx + 10, fy, dw - 20, 30);
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(dx + 10, fy, dw - 20, 30);

    ctx.textAlign = 'left';
    ctx.fillStyle = p.text;
    ctx.font = 'bold 11px Pretendard, sans-serif';
    ctx.fillText(`스킨 [${i === 0 ? 'Q' : '.'}]: ${skin.name}`, dx + 18, fy + 19);
    ctx.textAlign = 'right';
    ctx.fillStyle = p.textMuted;
    ctx.fillText(`크로마 [${i === 0 ? 'E' : '/'}]: ${chroma.name}`, dx + dw - 18, fy + 19);

    ctx.restore();
  },

  render(ctx) {
    const p = Preferences.getPalette();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ArenaView.draw(ctx, this.camera, this.preview, KITS);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.bgFade && this.bgFade.alpha > 0) {
      ctx.globalAlpha = this.bgFade.alpha;
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = p.overlay;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    // 상단 컬러 포인트 라인
    ctx.fillStyle = p.accent;
    ctx.fillRect(0, 0, ctx.canvas.width, 4);

    ctx.textAlign = 'center';
    if (this.phase === 'champion') this.drawChampions(ctx, p);
    else if (this.phase === 'boss') this.drawBossSelect(ctx, p);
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
    ctx.fillText(
      this.phase === 'map'
        ? (this.mode === 'boss' ? '[Esc] 보스 선택' : '[Esc] 캐릭터 선택')
        : this.phase === 'boss' ? '[Esc] 캐릭터 선택' : '[Esc] 홈으로',
      88, 38
    );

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

    // 보스전 모드 배지
    if (this.mode === 'boss') {
      const bossLabel = this.isRandomChamp(this.bossPick)
        ? '랜덤'
        : (KITS[this.bossPick]?.name || '랜덤');
      const bw = 300, bh = 26;
      const bx = (W - bw) / 2, by = 12;
      ctx.fillStyle = '#9333EA';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 13) : ctx.rect(bx, by, bw, bh);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FBBF24';
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px Pretendard, sans-serif';
      ctx.fillText(
        this.phase === 'map'
          ? `⚔ 2P 협동 보스전 · 보스: ${bossLabel}`
          : '⚔ 2P 협동 보스전 · 보스 직접 선택 가능',
        W / 2, by + 17
      );
    }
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
    const bothReady = this.ready[0] && this.ready[1];
    if (!bothReady) {
      ctx.fillText('P1: WASD 이동 · F 확정 · Q 스킨 · E 크로마    |    P2: ↑↓←→ 이동 · Enter 확정 · . 스킨 · / 크로마', W / 2, 92);
    } else {
      ctx.save();
      const bw = 540, bh = 26, bx = (W - bw) / 2, by = 64;
      ctx.fillStyle = p.surface;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 13) : ctx.rect(bx, by, bw, bh);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.accent;
      ctx.stroke();

      ctx.fillStyle = p.accent;
      ctx.font = 'bold 12px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('양쪽 준비 완료!  P1 [F] + P2 [Enter] 함께 꾹 눌러 원 완성  ·  짧게 탭: 취소', W / 2, by + 17);
      ctx.restore();
    }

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

      // 캐릭터 프로필 스냅샷 그리기 (미선택 시 회색 프로필)
      const portraitColor = isP1
        ? PLAYER_COLORS[0]
        : (isP2 ? PLAYER_COLORS[1] : UNSELECTED_PORTRAIT_COLOR);
      const img = this.getPortrait(kit, portraitColor);
      if (img) {
        ctx.drawImage(img, r.x + (r.w - 58) / 2, r.y + 4, 58, 58);
      }

      // 이름 라벨
      ctx.fillStyle = p.text;
      ctx.font = 'bold 11px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      const shortName = kit.name.length > 6 ? kit.name.slice(0, 6) + '…' : kit.name;
      ctx.fillText(shortName, r.x + r.w / 2, r.y + r.h - 9);

      // 기본 셀 테두리
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = p.border;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(r.x, r.y, r.w, r.h, 8) : ctx.rect(r.x, r.y, r.w, r.h);
      ctx.stroke();
      ctx.restore();
    });

    // 랜덤 챔피언 셀
    {
      const ri = this.randomChampSlot();
      const r = this.gridCellRect(ri);
      const isP1 = this.pick[0] === ri;
      const isP2 = this.pick[1] === ri;

      ctx.save();
      ctx.fillStyle = (isP1 || isP2) ? p.surfaceAlt : p.surface;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(r.x, r.y, r.w, r.h, 8) : ctx.rect(r.x, r.y, r.w, r.h);
      ctx.fill();

      // 물음표 원형 배지
      const cx = r.x + r.w / 2, cy = r.y + 34;
      ctx.fillStyle = p.isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.accent;
      ctx.stroke();

      ctx.fillStyle = p.accent;
      ctx.font = 'bold 28px SB Aggro, Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', cx, cy + 10);

      // 이름 라벨
      ctx.fillStyle = p.accent;
      ctx.font = 'bold 11px Pretendard, sans-serif';
      ctx.fillText('랜덤', r.x + r.w / 2, r.y + r.h - 9);

      // 기본 셀 테두리
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = p.accent;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(r.x, r.y, r.w, r.h, 8) : ctx.rect(r.x, r.y, r.w, r.h);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 부드럽게 이동하는 P1 / P2 선택 테두리 및 배지 (모든 셀 위에 그려 가려지지 않게 함)
    const pulse = 0.5 + 0.5 * Math.sin(this.cursorPulse * 5);
    [0, 1].forEach(i => {
      const cur = this.cursorPos[i];
      if (!cur) return;
      const col = PLAYER_COLORS[i];
      const isReady = this.ready[i];

      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = isReady ? 14 : 6 + pulse * 6;
      ctx.lineWidth = isReady ? 4 : 3.5;
      ctx.strokeStyle = col;
      ctx.beginPath();
      const radius = Math.max(4, 8 - (i === 1 && this.pick[0] === this.pick[1] ? 2 : 0));
      ctx.roundRect ? ctx.roundRect(cur.x, cur.y, cur.w, cur.h, radius) : ctx.rect(cur.x, cur.y, cur.w, cur.h);
      ctx.stroke();
      ctx.restore();

      // P1 / P2 배지 (선택 테두리를 따라 부드럽게 이동)
      ctx.save();
      ctx.fillStyle = col;
      ctx.textAlign = 'center';
      ctx.font = 'bold 9px sans-serif';
      if (i === 0) {
        ctx.fillRect(cur.x + 3, cur.y + 3, 22, 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('P1', cur.x + 14, cur.y + 13);
      } else {
        ctx.fillRect(cur.x + cur.w - 25, cur.y + 3, 22, 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('P2', cur.x + cur.w - 14, cur.y + 13);
      }
      ctx.restore();
    });

    // 좌측(P1) / 우측(P2) 상세 패널: 선택 전 5각형 스탯 / 선택 후 스킬 설명창 (+ 복잡한 챔피언은 전용 창)
    const pendingDedicated = [];
    [0, 1].forEach(i => {
      const isRand = this.isRandomChamp(this.pick[i]);
      const kit = isRand ? null : KITS[this.pick[i]];
      const pw = 226, ph = 428;
      const px = i === 0 ? 16 : W - 16 - pw;
      const py = 100;
      const pc = PLAYER_COLORS[i];
      const chroma = CHROMA_SLOTS[this.chromaIdx[i]];
      const skin = SKIN_SLOTS[this.skinIdx[i]];
      const isReady = this.ready[i];

      // 확정 상태일 때 기본 패널에 깔끔하게 들어가는지 미리 측정
      let skillLines = null;
      let compactLayout = null;
      if (isReady && !isRand) {
        skillLines = kit.details();
        compactLayout = this.measureSkillLayout(ctx, skillLines, pw - 26, 10.5, 13.5, 4);
        if (compactLayout.totalH > SKILL_PANEL_COMPACT_MAX_H) {
          pendingDedicated.push({ i, kit, skillLines });
          return;
        }
      }

      ctx.save();
      ctx.fillStyle = p.surface;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(px, py, pw, ph, 12) : ctx.rect(px, py, pw, ph);
      ctx.fill();
      ctx.lineWidth = isReady ? 4 : 2;
      ctx.strokeStyle = isReady ? p.accent : pc;
      ctx.stroke();

      // 상단 헤더
      ctx.fillStyle = pc;
      ctx.fillRect(px + 2, py + 2, pw - 4, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`PLAYER ${i + 1}${isReady ? ' · 준비 완료' : ''}`, px + pw / 2, py + 21);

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
      if (isRand) {
        ctx.fillStyle = p.isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.08)';
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = p.accent;
        ctx.stroke();
        ctx.fillStyle = p.accent;
        ctx.font = 'bold 42px SB Aggro, Pretendard, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('?', cx, cy + 15);
      } else {
        const portrait = this.getPortrait(kit, pc);
        if (portrait) ctx.drawImage(portrait, cx - 38, cy - 38, 76, 76);
      }

      // 이름 & 기본 정보
      ctx.fillStyle = p.text;
      ctx.font = 'bold 20px SB Aggro, Pretendard, sans-serif';
      ctx.fillText(isRand ? '랜덤' : kit.name, cx, py + 132);
      ctx.fillStyle = p.textMuted;
      ctx.font = '11px Pretendard, sans-serif';
      const infoLines = this.wrapText(ctx, isRand ? '전투 시작 시 무작위 챔피언 배정' : kit.info, pw - 20);
      ctx.fillText(infoLines[0] || '', cx, py + 149);

      // 구분선
      ctx.fillStyle = p.border;
      ctx.fillRect(px + 12, py + 160, pw - 24, 1);

      if (isRand) {
        ctx.textAlign = 'center';
        ctx.fillStyle = p.accent;
        ctx.font = 'bold 14px SB Aggro, Pretendard, sans-serif';
        ctx.fillText('RANDOM PICK', cx, py + 216);

        ctx.fillStyle = p.text;
        ctx.font = '12px Pretendard, sans-serif';
        ctx.fillText(`총 ${KITS.length}종의 챔피언 중`, cx, py + 244);
        ctx.fillText('하나가 무작위로 선택됩니다.', cx, py + 264);

        ctx.fillStyle = p.textMuted;
        ctx.font = '10.5px Pretendard, sans-serif';
        ctx.fillText(isReady ? '배정은 전투 시작 시 공개됩니다!' : `[${i === 0 ? 'F' : 'Enter'}] 눌러 랜덤 확정`, cx, py + 308);
      } else if (!isReady) {
        // 선택 전(휙휙 넘길 때): 5각형 스탯 레이더 차트 표시
        const targetStats = this.getStats(kit);
        const smoothStats = this.radarValues[i] || targetStats;
        this.drawRadarChart(ctx, p, cx, py + 244, 52, smoothStats, targetStats, pc);

        ctx.textAlign = 'center';
        ctx.fillStyle = p.textMuted;
        ctx.font = '10.5px Pretendard, sans-serif';
        ctx.fillText(`[${i === 0 ? 'F' : 'Enter'}] 확정 시 스킬 정보 표시`, cx, py + 324);
      } else {
        // 선택 후(확정): 일반 챔피언 스킬 정보 표시
        ctx.textAlign = 'left';
        ctx.fillStyle = p.accent;
        ctx.font = 'bold 12px Pretendard, sans-serif';
        ctx.fillText('스킬 정보', px + 14, py + 177);

        this.drawSkillEntries(ctx, p, px + 13, py + 194, pw - 26, compactLayout, 10.5, 13.5, 4);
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

      if (isReady) {
        ctx.textAlign = 'center';
        ctx.fillStyle = p.accent;
        ctx.font = 'bold 12px SB Aggro, Pretendard, sans-serif';
        ctx.fillText('READY!', px + pw - 38, py + 177);
      }

      ctx.restore();
    });

    // 복잡한 스킬을 가진 챔피언이 확정된 경우 전용 확장 창을 최상단에 그려 깨짐/겹침 방지
    for (const item of pendingDedicated) {
      this.drawDedicatedSkillWindow(ctx, p, item.i, item.kit, item.skillLines);
    }

    // 양쪽 확정 후 각자 반원을 채우는 원형 진행 바
    if (this.holdProgress[0] > 0.01 || this.holdProgress[1] > 0.01) {
      this.drawHoldRing(ctx, p);
    }

    // 하단 상태 문구
    ctx.textAlign = 'center';
    ctx.fillStyle = p.textMuted;
    ctx.font = '12px Pretendard, sans-serif';
    ctx.fillText(
      bothReady
        ? '스킬을 확인한 뒤 P1(F)과 P2(Enter)가 각자 반원을 끝까지 채우면 맵 선택으로 이동합니다'
        : '양쪽 플레이어가 모두 준비 완료하면 맵 선택 안내가 표시됩니다',
      W / 2, H - 14
    );
  },

  drawHoldRing(ctx, p) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    const cx = W / 2;
    const cy = H / 2;
    const r = 48;
    const p1 = Math.max(0, Math.min(1, this.holdProgress[0]));
    const p2 = Math.max(0, Math.min(1, this.holdProgress[1]));
    const totalPct = Math.round(((p1 + p2) / 2) * 100);

    ctx.save();
    // 배경 원 (반투명 + 섀도우)
    ctx.shadowColor = 'rgba(0,0,0,0.58)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = p.isLight ? 'rgba(255,255,255,0.96)' : 'rgba(11,18,32,0.93)';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // 트랙 원
    ctx.lineWidth = 9;
    ctx.strokeStyle = p.isLight ? 'rgba(15,23,42,0.14)' : 'rgba(248,250,252,0.18)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // 상단/하단 반원 구분 눈금
    ctx.strokeStyle = p.isLight ? 'rgba(15,23,42,0.3)' : 'rgba(248,250,252,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r - 6);
    ctx.lineTo(cx, cy - r + 6);
    ctx.moveTo(cx, cy + r - 6);
    ctx.lineTo(cx, cy + r + 6);
    ctx.stroke();

    // P1 왼쪽 반원 (6시 → 시계 방향 → 12시, 아래에서 위로 상승)
    if (p1 > 0.005) {
      ctx.save();
      ctx.shadowColor = PLAYER_COLORS[0];
      ctx.shadowBlur = p1 >= 1 ? 16 : 10;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.strokeStyle = PLAYER_COLORS[0];
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI / 2, Math.PI / 2 + Math.PI * p1, false);
      ctx.stroke();
      ctx.restore();
    }

    // P2 오른쪽 반원 (6시 → 반시계 방향 → 12시, 아래에서 위로 상승)
    if (p2 > 0.005) {
      ctx.save();
      ctx.shadowColor = PLAYER_COLORS[1];
      ctx.shadowBlur = p2 >= 1 ? 16 : 10;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.strokeStyle = PLAYER_COLORS[1];
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI / 2, Math.PI / 2 - Math.PI * p2, true);
      ctx.stroke();
      ctx.restore();
    }

    // 중앙 퍼센트 및 P1 / P2 상태 표시
    ctx.textAlign = 'center';
    ctx.fillStyle = p.text;
    ctx.font = 'bold 17px SB Aggro, Pretendard, sans-serif';
    ctx.fillText(`${totalPct}%`, cx, cy + 4);

    ctx.font = 'bold 10.5px Pretendard, sans-serif';
    ctx.fillStyle = p1 >= 1 ? PLAYER_COLORS[0] : (p1 > 0.01 ? PLAYER_COLORS[0] : p.textMuted);
    ctx.fillText(p1 >= 1 ? 'P1 ✓' : 'P1', cx - 18, cy + 22);
    ctx.fillStyle = p2 >= 1 ? PLAYER_COLORS[1] : (p2 > 0.01 ? PLAYER_COLORS[1] : p.textMuted);
    ctx.fillText(p2 >= 1 ? 'P2 ✓' : 'P2', cx + 18, cy + 22);

    // 하단 캡션 배지
    const cw = 188, ch = 26;
    ctx.fillStyle = p.surface;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(cx - cw / 2, cy + r + 23, cw, ch, 13) : ctx.rect(cx - cw / 2, cy + r + 23, cw, ch);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.accent;
    ctx.stroke();

    ctx.fillStyle = p.text;
    ctx.font = 'bold 11.5px Pretendard, sans-serif';
    ctx.fillText('양쪽 반원을 함께 채워주세요!', cx, cy + r + 40);
    ctx.restore();
  },

  drawBossSelect(ctx, p) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    const bossColor = typeof BOSS_COLOR !== 'undefined' ? BOSS_COLOR : '#9333EA';

    ctx.fillStyle = '#FBBF24';
    ctx.font = 'bold 30px SB Aggro, Pretendard, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('보스 캐릭터 선택', W / 2, 68);

    ctx.fillStyle = p.textMuted;
    ctx.font = '12px Pretendard, sans-serif';
    ctx.fillText('WASD / 방향키 / 클릭으로 보스 선택  ·  F / Enter / Space 확정 후 맵 선택으로 이동', W / 2, 92);

    // 중앙 격자 (챔피언 선택과 동일)
    KITS.forEach((kit, i) => {
      const r = this.gridCellRect(i);
      const isBoss = this.bossPick === i;

      ctx.save();
      ctx.fillStyle = isBoss ? p.surfaceAlt : p.surface;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(r.x, r.y, r.w, r.h, 8) : ctx.rect(r.x, r.y, r.w, r.h);
      ctx.fill();

      const img = this.getPortrait(kit, isBoss ? bossColor : UNSELECTED_PORTRAIT_COLOR);
      if (img) ctx.drawImage(img, r.x + (r.w - 58) / 2, r.y + 4, 58, 58);

      ctx.fillStyle = p.text;
      ctx.font = 'bold 11px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      const shortName = kit.name.length > 6 ? kit.name.slice(0, 6) + '…' : kit.name;
      ctx.fillText(shortName, r.x + r.w / 2, r.y + r.h - 9);

      ctx.lineWidth = 1.5;
      ctx.strokeStyle = p.border;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(r.x, r.y, r.w, r.h, 8) : ctx.rect(r.x, r.y, r.w, r.h);
      ctx.stroke();
      ctx.restore();
    });

    // 랜덤 보스 셀
    {
      const ri = this.randomChampSlot();
      const r = this.gridCellRect(ri);
      const isBoss = this.bossPick === ri;

      ctx.save();
      ctx.fillStyle = isBoss ? p.surfaceAlt : p.surface;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(r.x, r.y, r.w, r.h, 8) : ctx.rect(r.x, r.y, r.w, r.h);
      ctx.fill();

      const cx = r.x + r.w / 2, cy = r.y + 34;
      ctx.fillStyle = 'rgba(147,51,234,0.18)';
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FBBF24';
      ctx.stroke();

      ctx.fillStyle = '#FBBF24';
      ctx.font = 'bold 28px SB Aggro, Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', cx, cy + 10);

      ctx.fillStyle = '#FBBF24';
      ctx.font = 'bold 11px Pretendard, sans-serif';
      ctx.fillText('랜덤', r.x + r.w / 2, r.y + r.h - 9);

      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#FBBF24';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(r.x, r.y, r.w, r.h, 8) : ctx.rect(r.x, r.y, r.w, r.h);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 보스 선택 커서 (보라/금색 맥박 테두리)
    const pulse = 0.5 + 0.5 * Math.sin(this.cursorPulse * 6);
    const cur = this.bossCursorPos;
    if (cur) {
      ctx.save();
      ctx.shadowColor = '#A855F7';
      ctx.shadowBlur = 10 + pulse * 8;
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FBBF24';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(cur.x, cur.y, cur.w, cur.h, 8) : ctx.rect(cur.x, cur.y, cur.w, cur.h);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = bossColor;
      ctx.fillRect(cur.x + cur.w / 2 - 20, cur.y + 2, 40, 14);
      ctx.fillStyle = '#FBBF24';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BOSS', cur.x + cur.w / 2, cur.y + 12);
      ctx.restore();
    }

    // 좌측 패널: 선택된 P1 / P2 팀 요약
    {
      const pw = 226, ph = 428, px = 16, py = 100;
      ctx.save();
      ctx.fillStyle = p.surface;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(px, py, pw, ph, 12) : ctx.rect(px, py, pw, ph);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.border;
      ctx.stroke();

      ctx.fillStyle = p.highlight;
      ctx.fillRect(px + 2, py + 2, pw - 4, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('아군 팀 구성', px + pw / 2, py + 21);

      [0, 1].forEach(i => {
        const isRand = this.isRandomChamp(this.pick[i]);
        const kit = isRand ? null : KITS[this.pick[i]];
        const cy = py + 115 + i * 145;
        const cx = px + pw / 2;

        ctx.fillStyle = p.surfaceAlt;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(px + 14, cy - 64, pw - 28, 126, 10) : ctx.rect(px + 14, cy - 64, pw - 28, 126);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = PLAYER_COLORS[i];
        ctx.stroke();

        if (isRand) {
          ctx.fillStyle = p.accent;
          ctx.font = 'bold 34px SB Aggro, Pretendard, sans-serif';
          ctx.fillText('?', cx, cy - 6);
        } else {
          const img = this.getPortrait(kit, PLAYER_COLORS[i]);
          if (img) ctx.drawImage(img, cx - 34, cy - 52, 68, 68);
        }

        ctx.fillStyle = PLAYER_COLORS[i];
        ctx.font = 'bold 11px Pretendard, sans-serif';
        ctx.fillText(`PLAYER ${i + 1}`, cx, cy + 32);
        ctx.fillStyle = p.text;
        ctx.font = 'bold 17px SB Aggro, Pretendard, sans-serif';
        ctx.fillText(isRand ? '랜덤' : kit.name, cx, cy + 52);
      });

      ctx.fillStyle = p.textMuted;
      ctx.font = '11px Pretendard, sans-serif';
      ctx.fillText('2인 협동 VS 1 보스', px + pw / 2, py + ph - 26);
      ctx.restore();
    }

    // 우측 패널: 현재 커서가 올라간 보스 상세 정보 + 확정 버튼
    {
      const pw = 226, ph = 428, px = W - 16 - pw, py = 100;
      const isRand = this.isRandomChamp(this.bossPick);
      const kit = isRand ? null : KITS[this.bossPick];
      const profile = kit && typeof BossMode !== 'undefined' ? BossMode.getProfile(kit) : null;
      const styleMap = { melee: '근거리', mid: '중거리', ranged: '원거리' };
      const cx = px + pw / 2;

      ctx.save();
      ctx.fillStyle = p.surface;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(px, py, pw, ph, 12) : ctx.rect(px, py, pw, ph);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#FBBF24';
      ctx.stroke();

      ctx.fillStyle = bossColor;
      ctx.fillRect(px + 2, py + 2, pw - 4, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BOSS PREVIEW', cx, py + 21);

      // 오라 + 초상화
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#A855F7';
      ctx.beginPath();
      ctx.arc(cx, py + 84, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      if (isRand) {
        ctx.fillStyle = 'rgba(147,51,234,0.22)';
        ctx.beginPath();
        ctx.arc(cx, py + 84, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#FBBF24';
        ctx.stroke();
        ctx.fillStyle = '#FBBF24';
        ctx.font = 'bold 42px SB Aggro, Pretendard, sans-serif';
        ctx.fillText('?', cx, py + 99);
      } else {
        const portrait = this.getPortrait(kit, bossColor);
        if (portrait) ctx.drawImage(portrait, cx - 42, py + 42, 84, 84);
      }

      ctx.fillStyle = p.text;
      ctx.font = 'bold 22px SB Aggro, Pretendard, sans-serif';
      ctx.fillText(isRand ? '랜덤 보스' : kit.name, cx, py + 148);

      ctx.fillStyle = p.textMuted;
      ctx.font = '11px Pretendard, sans-serif';
      const sub = isRand ? '미선택 챔피언 중 무작위 출현' : (this.wrapText(ctx, kit.info, pw - 24)[0] || '');
      ctx.fillText(sub, cx, py + 168);

      ctx.fillStyle = p.border;
      ctx.fillRect(px + 14, py + 182, pw - 28, 1);

      if (isRand) {
        ctx.fillStyle = p.text;
        ctx.font = '12px Pretendard, sans-serif';
        ctx.fillText('두 플레이어가 고르지 않은', cx, py + 234);
        ctx.fillText('챔피언 중 하나가 보스로', cx, py + 254);
        ctx.fillText('무작위 등장합니다.', cx, py + 274);
      } else if (profile) {
        let baseHp = 100;
        try {
          baseHp = kit.create({ x: 0, y: 0 }, bossColor).maxHp || 100;
        } catch (e) {}
        const scaledHp = Math.round(baseHp * profile.hpMult);
        const rows = [
          ['보스 체력', `${scaledHp} (×${profile.hpMult})`],
          ['공격력', `${Math.round(profile.dmgMult * 100)}%`],
          ['제한 시간', `${profile.timeLimit}초`],
          ['전투 성향', styleMap[profile.style] || profile.style],
        ];
        rows.forEach(([label, val], idx) => {
          const ry = py + 216 + idx * 32;
          ctx.fillStyle = p.surfaceAlt;
          ctx.fillRect(px + 14, ry - 18, pw - 28, 25);
          ctx.textAlign = 'left';
          ctx.fillStyle = p.textMuted;
          ctx.font = 'bold 11.5px Pretendard, sans-serif';
          ctx.fillText(label, px + 22, ry - 1);
          ctx.textAlign = 'right';
          ctx.fillStyle = '#FBBF24';
          ctx.font = 'bold 12px Pretendard, sans-serif';
          ctx.fillText(val, px + pw - 22, ry - 1);
        });
      }

      // 확정 버튼
      const bx = px + 16, by = py + ph - 54, bw = pw - 32, bh = 38;
      ctx.fillStyle = bossColor;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 10) : ctx.rect(bx, by, bw, bh);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FBBF24';
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px SB Aggro, Pretendard, sans-serif';
      ctx.fillText('보스 확정 → 맵 선택', cx, by + 24);
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = p.textMuted;
    ctx.font = '12px Pretendard, sans-serif';
    ctx.fillText('원하는 보스를 선택한 뒤 [F] / [Enter] 또는 보스 확정 버튼을 눌러주세요', W / 2, H - 14);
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
    // 랜덤 맵 카드
    {
      const ri = this.randomMapSlot();
      const r = this.cardRect(ri), on = ri === this.mapIndex;
      ctx.save();
      ctx.fillStyle = p.surface;
      ctx.fillRect(r.x, r.y, r.w, r.h);

      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      ctx.fillStyle = p.isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.arc(cx, cy - 12, r.w * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = p.accent;
      ctx.stroke();

      ctx.fillStyle = p.accent;
      ctx.font = `bold ${Math.round(r.w * 0.28)}px SB Aggro, Pretendard, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('?', cx, cy + r.w * 0.06);

      ctx.fillStyle = p.textMuted;
      ctx.font = `bold ${Math.max(11, Math.round(r.w * 0.055))}px Pretendard, sans-serif`;
      ctx.fillText(`총 ${MAPS.length}개 맵 중 무작위 선택`, cx, r.y + r.h - 22);

      ctx.lineWidth = on ? 8 : 3;
      ctx.strokeStyle = on ? p.accent : p.border;
      if (!on) ctx.setLineDash([8, 5]);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.setLineDash([]);

      ctx.fillStyle = on ? p.accent : p.text;
      ctx.font = 'bold 22px Pretendard, sans-serif';
      ctx.fillText('랜덤 맵', cx, r.y + r.h + 36);
      ctx.restore();
    }

    ctx.fillStyle = p.textMuted;
    ctx.font = '15px Pretendard, sans-serif';
    const counterLabel = this.isRandomMap(this.mapIndex) ? '랜덤' : `${this.mapIndex + 1} / ${MAPS.length}`;
    ctx.fillText(`${counterLabel}  ·  좌/우 끝에서 반대 끝으로 순환  ·  공격 키/클릭 시작`, W / 2, 502);
  },
};
