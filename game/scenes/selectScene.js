// selectScene.js — 챔피언 선택 장면
//
// 1P/2P가 좌우 키로 고르고 공격 키로 확정한다. 둘 다 확정하면 BattleScene으로 넘어간다.
// 화면 뒤의 전투 무대는 기존 선택 화면과 같은 모습을 유지하기 위한 정지 화면이다.
// (선택 중에 고른 챔피언을 바꿔도 뒤의 무대는 enter 시점 그대로 둔다)
const SelectScene = {
  enter(params = {}) {
    this.map = params.map ?? MAP1;
    this.pick = params.pick ? [...params.pick] : [0, 1];
    this.ready = [false, false];
    ArenaView.use(this.map);

    this.camera = ArenaView.createCamera(this.map);

    this.preview = this.map.spawns.map((sp, i) => KITS[this.pick[i]].create(sp, PLAYER_COLORS[i]));
    KITS.forEach(k => k.reset());
    Effects.clear();
    Effects.shakeReq = 0;

    for (let i = 0; i < 120; i++) this.camera.update(this.preview, 1 / 60);
  },

  setMap(map) {
    const ready = this.ready;
    this.enter({ pick: this.pick, map });
    this.ready = ready;
  },

  update(dt) {
    Effects.update(dt);
    World.theme.update(dt);
    KITS.forEach(k => k.updateFx(dt));

    // 점프 키로 맵 변경 (준비 완료 전에만)
    const change = ['p1', 'p2'].some((who, i) => !this.ready[i] && Input.justPressed(CONFIG.keys[who].jump));
    if (change) this.setMap(MAPS[(MAPS.indexOf(this.map) + 1) % MAPS.length]);

    ['p1', 'p2'].forEach((who, i) => {
      const k = CONFIG.keys[who];
      if (!this.ready[i]) {
        if (Input.justPressed(k.left)) this.pick[i] = (this.pick[i] + KITS.length - 1) % KITS.length;
        if (Input.justPressed(k.right)) this.pick[i] = (this.pick[i] + 1) % KITS.length;
      }
      if (Input.justPressed(k.attack)) this.ready[i] = !this.ready[i];
    });

    if (this.ready[0] && this.ready[1]) {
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
    ctx.fillText('챔피언 선택', W / 2, 110);
    const tall = H > W;  // 세로 화면이면 두 선택 칸을 위아래로 놓는다
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`맵: ${this.map.name}  (W 또는 ↑ 로 변경)`, W / 2, tall ? 940 : 528);
    [0, 1].forEach(i => {
      const x = tall ? W / 2 : W * (i ? 0.73 : 0.27), kit = KITS[this.pick[i]];
      ctx.save();
      if (tall && i) ctx.translate(0, 390);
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
      ctx.fillText(playHelp, x, 265);      ctx.fillText(playHelp, x, 265);
      const lines = kit.details();
      lines.forEach((line, n) => ctx.fillText(line, x, 300 + n * 30));
      ctx.font = 'bold 22px sans-serif';
      if (this.ready[i]) ctx.fillText('준비 완료', x, 478);
      ctx.restore();
    });
  },
};
