// arenaView.js — 전투 무대(배경, 발판, 캐릭터, 투사체, 이펙트) 그리기
// 선택 화면과 전투 화면이 같은 무대 그림을 함께 쓴다. 그리기만 하며 판정에는 영향 없음.
const THEMES = { rooftop: Theme, dream: DreamTheme, bamboo: BambooTheme, abyss: AbyssTheme, gate: GateTheme, ice: IceTheme, sakura: SakuraTheme, hell: HellTheme, neon: NeonTheme, gear: GearTheme, club: ClubTheme };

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
    for (const f of players) if (!f.hidden) f.kit.drawUnder(ctx, f);
    for (const f of players) {
      if (f.hidden) continue;  // 순간이동/은신 중에는 캐릭터를 그리지 않는다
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
    const cy = f.y - r;
    const sq = f.hitSquash ?? 0;
    const hasVis = typeof ChampionVisuals !== 'undefined';
    const mode = hasVis ? ChampionVisuals.mode : 'none';
    const assetImg = mode === 'asset' ? ChampionVisuals.getAsset(f) : null;

    // 파츠/에셋 모드에서만 발밑 팀 링 표시 (기본 모드는 완전 원형 유지)
    if (hasVis && mode !== 'none') ChampionVisuals.drawGroundRing(ctx, f);

    ctx.save();
    ctx.globalAlpha = f.invisible ? 0.1 : 1;
    if (sq > 0.01) {
      ctx.translate(f.x, cy);
      ctx.scale(1 + sq * 0.16, 1 - sq * 0.14);
      ctx.translate(-f.x, -cy);
    }

    if (assetImg) {
      // 에셋 착용 모드: 제작한 PNG 이미지로 본체 렌더링
      ChampionVisuals.drawAsset(ctx, f, assetImg, cy, r);
    } else {
      ctx.beginPath();
      ctx.arc(f.x, cy, r - 3, 0, Math.PI * 2);
      ctx.fillStyle = f.color;
      ctx.fill();
      if (hasVis && mode === 'parts') ChampionVisuals.drawBodyDetail(ctx, f, cy, r);
      ctx.lineWidth = 6;  // 테두리 두께
      ctx.strokeStyle = '#111';
      ctx.stroke();
      if (hasVis && mode === 'parts') ChampionVisuals.drawAccessory(ctx, f, cy, r);
    }

    if (f.hitFlash > 0) {
      ctx.beginPath();
      ctx.arc(f.x, cy, r - 3, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = (f.invisible ? 0.1 : 1) * Math.min(0.92, f.hitFlash / 0.09);
      ctx.fill();
    }
    Effects.shieldRing(ctx, f);
    ctx.restore();
  },
};
