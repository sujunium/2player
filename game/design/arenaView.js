// arenaView.js — 전투 무대(배경, 발판, 캐릭터, 투사체, 이펙트) 그리기
// 선택 화면과 전투 화면이 같은 무대 그림을 함께 쓴다. 그리기만 하며 판정에는 영향 없음.
const THEMES = { rooftop: Theme, dream: DreamTheme, bamboo: BambooTheme, abyss: AbyssTheme, gate: GateTheme, ice: IceTheme, sakura: SakuraTheme, hell: HellTheme, neon: NeonTheme, gear: GearTheme, club: ClubTheme, forest: ForestTheme, cave: CaveTheme, train: TrainTheme, castle: CastleTheme };

// 일반 캐릭터 감정표현 이모지 (오라 캐릭터 및 aura_p1/p2 제외)
const Emotes = {
  duration: 1.6,
  cd: 0.35,
  size: 72,
  pools: {
    p1: ['p1_freaked.png', 'p1_out.png', 'p1_sleepy.png', 'p1_thinking.png'],
    p2: ['p2_freaked.png', 'p2_out.png', 'p2_sleepy.png', 'p2_thinking.png'],
  },
  _cache: {},
  getImage(file) {
    if (!this._cache[file]) {
      const img = new Image();
      img.src = 'asset/emoji/' + encodeURI(file);
      this._cache[file] = img;
    }
    return this._cache[file];
  },
  isAura(f) {
    return !f || (typeof Aura !== 'undefined' && f.kit === Aura) || f.kit?.name === '오라';
  },
  trigger(f, who) {
    if (this.isAura(f)) return;
    if ((f._emoteCd ?? 0) > 0) return;
    const list = this.pools[who];
    if (!list || list.length === 0) return;
    const file = list[Math.floor(Math.random() * list.length)];
    f._emoteImg = this.getImage(file);
    f._emoteTimer = this.duration;
    f._emoteCd = this.cd;
  },
  update(players, dt) {
    if (!players) return;
    for (const f of players) {
      if (this.isAura(f)) continue;
      if ((f._emoteTimer ?? 0) > 0) f._emoteTimer = Math.max(0, f._emoteTimer - dt);
      if ((f._emoteCd ?? 0) > 0) f._emoteCd = Math.max(0, f._emoteCd - dt);
    }
  },
  draw(ctx, f) {
    if (this.isAura(f)) return;
    const t = f._emoteTimer ?? 0;
    const img = f._emoteImg;
    if (t <= 0 || !img || !img.complete || img.naturalWidth <= 0) return;
    const elapsed = this.duration - t;
    const pop = elapsed < 0.14 ? 0.65 + (elapsed / 0.14) * 0.43 : (elapsed < 0.24 ? 1.08 - ((elapsed - 0.14) / 0.10) * 0.08 : 1);
    const alpha = t < 0.3 ? Math.max(0, t / 0.3) : 1;
    const size = this.size * pop;
    const x = f.x;
    const y = f.y - f.h - size * 0.52;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
    ctx.restore();
  },
};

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
    if (World.theme && World.theme !== THEMES[map.theme]) World.theme.stop?.();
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
      if (f.isBoss && typeof BossMode !== 'undefined') BossMode.drawBossDecor(ctx, f);
      this.drawFighter(ctx, f);
      f.kit.drawOver(ctx, f);
      Emotes.draw(ctx, f);
    }
    World.theme.drawAfterPlayers?.(ctx, camera, players);
    const hasBoss = players.some(p => p.isBoss);
    if (hasBoss) {
      for (const f of players) {
        const pair = f._enemy ? [f, f._enemy] : [f];
        f.kit.drawShots(ctx, pair);
        f.kit.drawFx(ctx, pair);
      }
    } else {
      kits.forEach(k => k.drawShots(ctx, players));
      kits.forEach(k => k.drawFx(ctx, players));
    }
    Effects.draw(ctx);
    World.theme.drawOverlay?.(ctx, camera, players);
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
    const sx = (f.scaleX ?? 1) * (1 + sq * 0.16);
    const sy = (f.scaleY ?? 1) * (1 - sq * 0.14);
    const dyingP = (f._dying && !f._deathPopped) ? Math.min(1, (f._deathTimer ?? 0) / 0.45) : 0;
    const swell = dyingP > 0 ? 1 + Math.pow(dyingP, 1.8) * 0.32 : 1;
    if (dyingP > 0) {
      const shake = 1.5 + dyingP * 5;
      ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
    }
    if (Math.abs(sx * swell - 1) > 0.005 || Math.abs(sy * swell - 1) > 0.005) {
      // 발밑(f.x, f.y)을 기준으로 늘어나고 납작해지도록 고정
      ctx.translate(f.x, f.y);
      ctx.scale(sx * swell, sy * swell);
      ctx.translate(-f.x, -f.y);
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
      ctx.beginPath();
      ctx.arc(f.x, cy, r - 3, 0, Math.PI * 2);
      ctx.lineWidth = 6;  // 테두리 두께
      ctx.strokeStyle = '#111';
      ctx.stroke();
      if (hasVis && mode === 'parts') ChampionVisuals.drawAccessory(ctx, f, cy, r);
    }

    if (f.introFlailing) {
      const t = f.introFlailTime ?? 0;
      const handR = Math.max(8, r * 0.34);
      for (const side of [-1, 1]) {
        const wave = Math.sin(t * 20 + (side > 0 ? Math.PI : 0));
        const hx = f.x + side * (r + handR * 0.65 + Math.cos(t * 16 + side) * 4);
        const hy = cy - 10 + wave * 18;
        ctx.beginPath();
        ctx.arc(hx, hy, handR, 0, Math.PI * 2);
        ctx.fillStyle = f.color;
        ctx.fill();
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = '#111';
        ctx.stroke();
      }
    }

    if (dyingP > 0) {
      ctx.beginPath();
      ctx.arc(f.x, cy, r - 1, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = Math.min(1, 0.55 + dyingP * 0.45);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = Math.min(1, dyingP * 1.4);
      ctx.stroke();
    } else if (f.hitFlash > 0) {
      ctx.beginPath();
      ctx.arc(f.x, cy, r - 3, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = (f.invisible ? 0.1 : 1) * Math.min(0.92, f.hitFlash / 0.09);
      ctx.fill();
    }
    Effects.shieldRing(ctx, f);
    if (f.invuln > 0 && !f._dying) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.02);
      ctx.save();
      ctx.beginPath();
      ctx.arc(f.x, cy, r + 4 + pulse * 2, 0, Math.PI * 2);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.45 + 0.5 * pulse})`;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  },

  trackCooldowns(f) {
    if (!f._cdMax) f._cdMax = { q: 0, e: 0, ult: 0 };
    for (const slot of ['q', 'e', 'ult']) {
      const cur = Math.max(0, f.cd[slot] ?? 0);
      if (cur <= 0) f._cdMax[slot] = 0;
      else if (cur > f._cdMax[slot]) f._cdMax[slot] = cur;
    }
  },

  drawSkillBoxes(ctx, f, who, x, y, opts = {}) {
    this.trackCooldowns(f);
    const size = opts.size ?? 34;
    const gap = opts.gap ?? 10;
    const zeroCd = !!opts.zeroCooldown;
    const readyColor = who === 'p2' ? '#2563EB' : '#E03131';
    const slots = [
      { cdKey: 'q', keyAction: 'skillQ' },
      { cdKey: 'e', keyAction: 'skillE' },
      { cdKey: 'ult', keyAction: 'ultimate' },
    ];

    ctx.save();
    slots.forEach((slot, i) => {
      const bx = x + i * (size + gap);
      const by = y;
      const cur = zeroCd ? 0 : Math.max(0, f.cd[slot.cdKey] ?? 0);
      const max = f._cdMax[slot.cdKey] || 0;
      const ready = cur <= 0;
      const active = !zeroCd && f.kit?.skillActive?.(f, slot.cdKey);

      // 바탕
      if (active && active.left > 0 && active.max > 0) {
        // 스킬 지속 중: 초록색 바탕이 위에서 아래로 서서히 줄어듦
        const ratio = Math.max(0, Math.min(1, active.left / active.max));
        const fillH = size * ratio;
        if (fillH > 0) {
          ctx.fillStyle = 'rgba(34, 197, 94, 0.9)';
          ctx.fillRect(bx, by + size - fillH, size, fillH);
        }
      } else if (ready) {
        ctx.fillStyle = readyColor;
        ctx.fillRect(bx, by, size, size);
      } else {
        // 쿨타임 중: 바탕 투명 + 아래서부터 서서히 올라오는 회색 게이지
        const ratio = max > 0 ? Math.max(0, Math.min(1, 1 - cur / max)) : 0;
        const fillH = size * ratio;
        if (fillH > 0) {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
          ctx.fillRect(bx, by + size - fillH, size, fillH);
        }
      }

      // 검은 테두리
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#000000';
      ctx.strokeRect(bx, by, size, size);

      // 설정된 키 라벨
      const keyCode = CONFIG.keys[who]?.[slot.keyAction];
      const rawLabel = Input.label(keyCode);
      const fontSize = rawLabel.length >= 4 ? 9 : rawLabel.length >= 3 ? 11 : rawLabel.length === 2 ? 12 : 15;
      ctx.font = `bold ${fontSize}px Pretendard, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.strokeText(rawLabel, bx + size / 2, by + size / 2 + 1);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(rawLabel, bx + size / 2, by + size / 2 + 1);
    });
    ctx.restore();
  },
};
