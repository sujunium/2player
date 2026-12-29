// selectScene.js — 챔피언 선택 장면
//
// 1P/2P가 좌우 키로 고르고 공격 키로 확정한다. 둘 다 확정하면 맵 선택 단계로 넘어간다.
// 맵 선택은 두 플레이어가 챔피언을 고른 뒤에만 가능하다.
// 화면 뒤의 전투 무대는 기존 선택 화면과 같은 모습을 유지하기 위한 정지 화면이다.
const SelectScene = {
  enter(params = {}) {
    this.phase = 'chars';
    this.mapIndex = params.map ? Math.max(0, MAPS.indexOf(params.map)) : 0;
    this.pick = params.pick ? [...params.pick] : [0, 1];
    this.ready = [false, false];
    this.mapHover = -1;
    this.mapRects = [];
    this.map = MAPS[this.mapIndex] ?? MAPS[0];
    ArenaView.use(this.map);

    this.camera = ArenaView.createCamera(this.map);

    this.preview = this.map.spawns.map((sp, i) => KITS[this.pick[i]].create(sp, PLAYER_COLORS[i]));
    KITS.forEach(k => k.reset());
    Effects.clear();
    Effects.shakeReq = 0;

    for (let i = 0; i < 120; i++) this.camera.update(this.preview, 1 / 60);

    if (!SelectScene.mapImages) {
      SelectScene.mapImages = MAPS.map((m, i) => {
        const img = new Image();
        img.src = `maps/map${i + 1}.png`;
        return img;
      });
    }
    this.mapImages = SelectScene.mapImages;

    this._onMouseMove = (e) => this.handleMouseMove(e);
    this._onClick = (e) => this.handleClick(e);
    if (typeof canvas !== 'undefined' && canvas) {
      canvas.addEventListener('mousemove', this._onMouseMove);
      canvas.addEventListener('click', this._onClick);
    }
  },

  exit() {
    if (typeof canvas !== 'undefined' && canvas) {
      canvas.removeEventListener('mousemove', this._onMouseMove);
      canvas.removeEventListener('click', this._onClick);
    }
  },

  handleMouseMove(e) {
    if (this.phase !== 'map' || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const my = (e.clientY - rect.top) * (canvas.height / rect.height);
    this.mapHover = -1;
    for (let i = 0; i < this.mapRects.length; i++) {
      const r = this.mapRects[i];
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
        this.mapHover = i;
        break;
      }
    }
  },

  handleClick(e) {
    if (this.phase !== 'map' || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const my = (e.clientY - rect.top) * (canvas.height / rect.height);
    for (let i = 0; i < this.mapRects.length; i++) {
      const r = this.mapRects[i];
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
        this.mapIndex = i;
        this.map = MAPS[this.mapIndex];
        SceneManager.change(BattleScene, { pick: [...this.pick], map: this.map });
        return;
      }
    }
  },

  setMap(map) {
    const ready = this.ready;
    this.enter({ pick: this.pick, map });
    this.ready = ready;
    this.phase = 'chars';
  },

  update(dt) {
    Effects.update(dt);
    World.theme.update(dt);
    KITS.forEach(k => k.updateFx(dt));

    if (this.phase === 'chars') {
      // 점프 키로 맵 변경하지 않는다. 맵은 챔피언 선택 후 고른다.
      ['p1', 'p2'].forEach((who, i) => {
        const k = CONFIG.keys[who];
        if (!this.ready[i]) {
          if (Input.justPressed(k.left)) this.pick[i] = (this.pick[i] + KITS.length - 1) % KITS.length;
          if (Input.justPressed(k.right)) this.pick[i] = (this.pick[i] + 1) % KITS.length;
        }
        if (Input.justPressed(k.attack)) this.ready[i] = !this.ready[i];
      });

      // 챔피언을 바꾸면 뒤 무대의 미리보기도 따라간다
      this.preview = this.map.spawns.map((sp, i) => KITS[this.pick[i]].create(sp, PLAYER_COLORS[i]));

      if (this.ready[0] && this.ready[1]) {
        this.phase = 'map';
      }
      return;
    }

    // 맵 선택 단계: 좌/우 키로 가로 이동
    if (Input.justPressed(CONFIG.keys.p1.left) || Input.justPressed(CONFIG.keys.p2.left)) {
      this.mapIndex = (this.mapIndex + MAPS.length - 1) % MAPS.length;
    }
    if (Input.justPressed(CONFIG.keys.p1.right) || Input.justPressed(CONFIG.keys.p2.right)) {
      this.mapIndex = (this.mapIndex + 1) % MAPS.length;
    }
    this.map = MAPS[this.mapIndex];

    if (Input.justPressed(CONFIG.keys.p1.attack) || Input.justPressed(CONFIG.keys.p2.attack)) {
      SceneManager.change(BattleScene, { pick: [...this.pick], map: this.map });
    }
  },

  frame(dt) {
    this.camera.update(this.preview, dt);
  },

  render(ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ArenaView.draw(ctx, this.camera, this.preview, KITS);
    this.drawOverlay(ctx);
  },

  drawOverlay(ctx) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.white;
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText(this.phase === 'map' ? '맵 선택' : '챔피언 선택', W / 2, 110);

    if (this.phase === 'map') {
      this.drawMapPicker(ctx, W, H);
      return;
    }

    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`맵: ${this.map.name}`, W / 2, H > W ? 940 : 528);
    [0, 1].forEach(i => {
      const x = (H > W) ? W / 2 : W * (i ? 0.73 : 0.27), kit = KITS[this.pick[i]];
      ctx.save();
      if (H > W && i) ctx.translate(0, 390);
      ctx.fillStyle = PALETTE.navy;
      ctx.fillRect(x - 175, 135, 350, 370);
      ctx.fillStyle = PLAYER_COLORS[i];
      ctx.font = 'bold 32px sans-serif';
      ctx.fillText(`◀ ${kit.name} ▶`, x, 185);
      ctx.font = '16px sans-serif';
      ctx.fillText(kit.info, x, 218);
      ctx.font = '14px sans-serif';
      const keys = CONFIG.keys[i ? 'p2' : 'p1'];
      const keyHelp = `${Input.label(keys.left)}/${Input.label(keys.right)} 선택 · ${Input.label(keys.attack)} 확정`;
      ctx.fillText(keyHelp, x, 246);
      const playHelp = `이동 ${Input.label(keys.left)}/${Input.label(keys.right)} · 점프 ${Input.label(keys.jump)} · 공격 ${Input.label(keys.attack)} · Q ${Input.label(keys.skillQ)} · E ${Input.label(keys.skillE)} · S ${Input.label(keys.ultimate)}`;
      ctx.fillText(playHelp, x, 265);
      const lines = kit.details();
      lines.forEach((line, n) => ctx.fillText(line, x, 300 + n * 30));
      ctx.font = 'bold 22px sans-serif';
      if (this.ready[i]) ctx.fillText('준비 완료', x, 478);
      ctx.restore();
    });
  },

  drawMapPicker(ctx, W, H) {
    ctx.font = '16px sans-serif';
    ctx.fillStyle = PALETTE.white;
    ctx.textAlign = 'center';
    ctx.fillText('좌/우 키 또는 마우스로 고르고, 공격 키나 클릭으로 확정', W / 2, 150);

    const n = MAPS.length;
    const pw = Math.min(220, Math.floor((W - 60) / n) - 16);
    const ph = Math.round(pw * 0.6);
    const gap = 16;
    const total = n * pw + (n - 1) * gap;
    const startX = Math.round((W - total) / 2);
    const y = Math.round(H * 0.32);
    this.mapRects = [];

    for (let i = 0; i < n; i++) {
      const x = startX + i * (pw + gap);
      this.mapRects.push({ x, y, w: pw, h: ph });
      const selected = (i === this.mapIndex);
      const hovered = (i === this.mapHover);

      ctx.fillStyle = selected ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.35)';
      ctx.fillRect(x - 4, y - 4, pw + 8, ph + 8);
      ctx.strokeStyle = selected ? PALETTE.orange : (hovered ? PALETTE.white : 'rgba(255,255,255,0.4)');
      ctx.lineWidth = selected ? 4 : 2;
      ctx.strokeRect(x - 4, y - 4, pw + 8, ph + 8);

      const img = this.mapImages && this.mapImages[i];
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, x, y, pw, ph);
      } else {
        ctx.fillStyle = PALETTE.navy;
        ctx.fillRect(x, y, pw, ph);
        ctx.fillStyle = PALETTE.white;
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(MAPS[i].name, x + pw / 2, y + ph / 2);
      }

      ctx.fillStyle = PALETTE.white;
      ctx.font = selected ? 'bold 16px sans-serif' : '14px sans-serif';
      ctx.fillText(MAPS[i].name, x + pw / 2, y + ph + 28);
    }

    // 선택된 맵 이름 강조
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = PALETTE.orange;
    ctx.fillText(`선택: ${MAPS[this.mapIndex].name}`, W / 2, y + ph + 70);
  },
};
