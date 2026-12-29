// arenaView.js — 전투 무대(배경, 발판, 캐릭터, 투사체, 이펙트) 그리기
// 선택 화면과 전투 화면이 같은 무대 그림을 함께 쓴다. 그리기만 하며 판정에는 영향 없음.
const THEMES = { rooftop: Theme, dream: DreamTheme, bamboo: BambooTheme };

const ArenaView = {
  // 맵에 맞는 카메라를 만든다
  createCamera(map) {
    const preset = { ...CONFIG.cameraPresets.normal, ...map.camera };
    ctx.canvas.width = preset.viewW;   // 맵마다 화면 비율이 다르다
    ctx.canvas.height = preset.viewH;
    const camera = new (map.cameraType === 'vertical' ? VerticalCamera : Camera)(preset);
    camera.setBounds(map.bounds);
    return camera;
  },

  // 맵을 정하고 그 맵의 테마를 준비한다
  use(map) {
    World.map = map;
    map.reset?.();
    World.theme = THEMES[map.theme];
    if (World.theme.map !== map) World.theme.init(map);
  },

  draw(ctx, camera, players, kits) {
    ctx.save();
    camera.apply(ctx);
    World.theme.drawBackground(ctx, camera);
    World.theme.drawPlatforms(ctx);
    for (const f of players) f.kit.drawUnder(ctx, f);
    for (const f of players) {
      this.drawFighter(ctx, f);
      f.kit.drawOver(ctx, f);
    }
    kits.forEach(k => k.drawShots(ctx, players));
    kits.forEach(k => k.drawFx(ctx, players));
    Effects.draw(ctx);
    ctx.restore();
  },

  drawFighter(ctx, f) {
    const r = f.h / 2;
    ctx.beginPath();
    ctx.arc(f.x, f.y - r, r - 3, 0, Math.PI * 2);
    ctx.fillStyle = f.color;
    ctx.fill();
    ctx.lineWidth = 6;  // 테두리 두께
    ctx.strokeStyle = '#111';
    ctx.stroke();
    Effects.shieldRing(ctx, f);
  },
};
