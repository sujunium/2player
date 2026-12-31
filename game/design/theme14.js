// theme14.js — 특급 열차 그래픽. 판정에는 영향 없음.
// 바다(#FFC349 #525EA7 #5FACD3 #97DDE9) → 숲(#457A4C #64B37C #93D486 #DCEFC4)
// → 사막(#249D8F #E9C46A #E76F51 #FDF0D5) → 설국(#F9F8F6 #EFE9E3 #D9CFC7 #C9B59C)
// 객실 내부(#8B5E3C 기반, #0A2947 포인트, #F3E4C9, #D3D4C0)

const TRAIN_PAL = {
  sea:    { sun: '#FFC349', deep: '#525EA7', mid: '#5FACD3', light: '#97DDE9' },
  forest: { deep: '#457A4C', mid: '#64B37C', light: '#93D486', pale: '#DCEFC4' },
  desert: { teal: '#249D8F', sand: '#E9C46A', terra: '#E76F51', cream: '#FDF0D5' },
  snow:   { snow: '#F9F8F6', ivory: '#EFE9E3', stone: '#D9CFC7', taupe: '#C9B59C' },
  cabin:  { navy: '#0A2947', cream: '#F3E4C9', linen: '#D3D4C0', wood: '#8B5E3C' },
};

// 객실 파노라마 창문 영역 (이 영역은 뚫려 있어 달리는 바깥 배경이 그대로 보인다)
const TRAIN_WINDOWS = [
  { x: 110, y: 306, w: 146, h: 112 },
  { x: 274, y: 306, w: 132, h: 112 },
  { x: 554, y: 306, w: 132, h: 112 },
  { x: 704, y: 306, w: 146, h: 112 },
];

const TrainTheme = {
  PAD: 90,
  time: 0,
  scroll: 0,
  map: null,
  cam: { x: 480, y: 270 },

  init(map) {
    this.map = map;
    this.time = 0;
    this.scroll = 0;
    const { w, h } = map.bounds;
    this.cam = { x: w / 2, y: h / 2 };

    let seed = 421;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    this.gulls = Array.from({ length: 6 }, () => ({
      x: rnd() * 1200, y: 42 + rnd() * 110, s: 0.7 + rnd() * 0.5, ph: rnd() * 6.28,
    }));
    this.leaves = Array.from({ length: 34 }, () => ({
      x: rnd() * 1200, y: rnd() * 440, r: 2.5 + rnd() * 3.5, sp: 260 + rnd() * 240, ph: rnd() * 6.28,
    }));
    this.sand = Array.from({ length: 38 }, () => ({
      x: rnd() * 1200, y: 20 + rnd() * 460, len: 24 + rnd() * 58, sp: 460 + rnd() * 360,
    }));
    this.snow = Array.from({ length: 72 }, () => ({
      x: rnd() * 1200, y: rnd() * 500, r: 1.5 + rnd() * 2.8, sp: 220 + rnd() * 240, ph: rnd() * 6.28,
    }));
    this.windLines = Array.from({ length: 14 }, () => ({
      x: rnd() * 1200, y: 24 + rnd() * 225, len: 45 + rnd() * 95, sp: 780 + rnd() * 420,
    }));
    this.previewBiomeIdx = 0;
  },

  inBattle() {
    return typeof SceneManager !== 'undefined' && typeof BattleScene !== 'undefined' && SceneManager.current === BattleScene;
  },

  update(dt) {
    this.time += dt;
    this.scroll += dt * 420; // 기본 열차 주행 속도 (배경 우→좌 스크롤)
    // 선택 화면(프리뷰)에서는 터널 암전 없이 바다→숲→사막→설국 풍경이 여유롭게 순환
    if (!this.inBattle() && this.map) {
      this.previewBiomeIdx = Math.floor(this.time / 5.5) % 4;
    }
  },

  activeBiome() {
    if (!this.map) return 'sea';
    if (!this.inBattle()) return this.map.BIOMES[this.previewBiomeIdx] || 'sea';
    return this.map.currentBiome();
  },

  // ------------------ 배경 4종 (바다 / 숲 / 사막 / 설국) ------------------

  drawBiome(ctx, biome, w, h) {
    if (biome === 'sea') this.drawSea(ctx, w, h);
    else if (biome === 'forest') this.drawForest(ctx, w, h);
    else if (biome === 'desert') this.drawDesert(ctx, w, h);
    else this.drawSnow(ctx, w, h);
  },

  drawSea(ctx, w, h) {
    const P = this.PAD, C = TRAIN_PAL.sea;
    // 하늘 그라데이션 (#525EA7 → #5FACD3 → #97DDE9)
    const sky = ctx.createLinearGradient(0, -P, 0, 340);
    sky.addColorStop(0, C.deep);
    sky.addColorStop(0.52, C.mid);
    sky.addColorStop(1, C.light);
    ctx.fillStyle = sky;
    ctx.fillRect(-P, -P, w + P * 2, h + P * 2);

    // 황금빛 태양 (#FFC349)
    const sunX = 720, sunY = 112;
    const halo = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 175);
    halo.addColorStop(0, 'rgba(255, 195, 73, 0.95)');
    halo.addColorStop(0.28, 'rgba(255, 195, 73, 0.42)');
    halo.addColorStop(1, 'rgba(255, 195, 73, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-P, -P, w + P * 2, 380);
    ctx.fillStyle = C.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();

    // 느리게 흐르는 뭉게구름
    const cloudSpan = 1400;
    const cloudShift = (this.scroll * 0.08) % cloudSpan;
    ctx.fillStyle = 'rgba(247, 252, 255, 0.72)';
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 240 - cloudShift) % cloudSpan + cloudSpan) % cloudSpan - 200;
      const cy = 62 + (i % 3) * 34;
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.arc(cx + 22, cy - 8, 28, 0, Math.PI * 2);
      ctx.arc(cx + 48, cy, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    // 먼 수평선과 섬 실루엣 (#525EA7)
    const horizonY = 300;
    const islSpan = 1600;
    const islShift = (this.scroll * 0.14) % islSpan;
    ctx.fillStyle = C.deep;
    for (let i = 0; i < 4; i++) {
      const ix = ((i * 420 - islShift) % islSpan + islSpan) % islSpan - 260;
      ctx.beginPath();
      ctx.moveTo(ix - 95, horizonY + 4);
      ctx.quadraticCurveTo(ix - 30, horizonY - 46 - (i % 2) * 20, ix + 25, horizonY - 22);
      ctx.quadraticCurveTo(ix + 65, horizonY - 34, ix + 115, horizonY + 4);
      ctx.closePath();
      ctx.fill();
      if (i % 2 === 0) {
        // 작은 등대
        ctx.fillRect(ix + 16, horizonY - 44, 7, 24);
        ctx.fillStyle = C.sun;
        ctx.beginPath();
        ctx.arc(ix + 19.5, horizonY - 46, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C.deep;
      }
    }

    // 바다 본체 (#525EA7 → #5FACD3 → #97DDE9)
    const seaGrad = ctx.createLinearGradient(0, horizonY, 0, h + P);
    seaGrad.addColorStop(0, C.deep);
    seaGrad.addColorStop(0.45, C.mid);
    seaGrad.addColorStop(1, C.light);
    ctx.fillStyle = seaGrad;
    ctx.fillRect(-P, horizonY, w + P * 2, h + P - horizonY);

    // 수면 위 태양 윤슬 (#FFC349)
    ctx.fillStyle = C.sun;
    for (let i = 0; i < 16; i++) {
      const wy = horizonY + 6 + i * 11;
      const spread = 24 + i * 9;
      const wave = Math.sin(this.time * 4 + i * 1.4) * 14;
      ctx.globalAlpha = Math.max(0.15, 0.78 - i * 0.04);
      ctx.fillRect(sunX - spread / 2 + wave, wy, spread, 3);
    }
    ctx.globalAlpha = 1;

    // 3겹 파도 물결 (우→좌 빠르게 흐름)
    const layers = [
      { y: 332, amp: 5, freq: 0.025, speed: 0.45, color: C.mid, alpha: 0.85 },
      { y: 382, amp: 7, freq: 0.022, speed: 0.78, color: C.light, alpha: 0.65 },
      { y: 438, amp: 9, freq: 0.018, speed: 1.15, color: C.deep, alpha: 0.35 },
    ];
    for (const L of layers) {
      ctx.save();
      ctx.globalAlpha = L.alpha;
      ctx.fillStyle = L.color;
      ctx.beginPath();
      ctx.moveTo(-P, h + P);
      for (let x = -P; x <= w + P; x += 24) {
        const y = L.y + Math.sin((x + this.scroll * L.speed) * L.freq) * L.amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w + P, h + P);
      ctx.closePath();
      ctx.fill();
      // 포말 선
      ctx.strokeStyle = '#E8FAFD';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      for (let x = -P; x <= w + P; x += 24) {
        const y = L.y + Math.sin((x + this.scroll * L.speed) * L.freq) * L.amp;
        if (x === -P) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 갈매기
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    for (const g of this.gulls) {
      const gx = ((g.x - this.scroll * 0.25) % 1240 + 1240) % 1240 - 140;
      const gy = g.y + Math.sin(this.time * 2.5 + g.ph) * 6;
      const flap = Math.sin(this.time * 7 + g.ph) * 5 * g.s;
      ctx.beginPath();
      ctx.moveTo(gx - 10 * g.s, gy + flap);
      ctx.quadraticCurveTo(gx - 4 * g.s, gy - 5 * g.s, gx, gy);
      ctx.quadraticCurveTo(gx + 4 * g.s, gy - 5 * g.s, gx + 10 * g.s, gy + flap);
      ctx.stroke();
    }
  },

  drawForest(ctx, w, h) {
    const P = this.PAD, C = TRAIN_PAL.forest;
    // 햇살 비치는 숲 하늘 (#DCEFC4 → #93D486)
    const sky = ctx.createLinearGradient(0, -P, 0, h);
    sky.addColorStop(0, C.pale);
    sky.addColorStop(0.55, C.light);
    sky.addColorStop(1, C.mid);
    ctx.fillStyle = sky;
    ctx.fillRect(-P, -P, w + P * 2, h + P * 2);

    // 대각선 햇살
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const rx = ((i * 310 - this.scroll * 0.12) % 1240 + 1240) % 1240 - 120;
      const g = ctx.createLinearGradient(rx, -P, rx + 120, h);
      g.addColorStop(0, 'rgba(220, 239, 196, 0.42)');
      g.addColorStop(1, 'rgba(220, 239, 196, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(rx, -P);
      ctx.lineTo(rx + 68, -P);
      ctx.lineTo(rx + 188, h + P);
      ctx.lineTo(rx + 90, h + P);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 먼 숲 언덕 (#93D486)
    this.drawRollingHill(ctx, w, h, 240, 34, 0.006, 0.14, C.light);
    // 중간 산림 언덕 (#64B37C)
    this.drawRollingHill(ctx, w, h, 295, 28, 0.009, 0.3, C.mid);

    // 중간 침엽수림 (#64B37C)
    this.drawPineRow(ctx, w, h, 355, 118, 62, 0.52, '#549D6A');
    // 가까운 깊은 숲 (#457A4C)
    this.drawPineRow(ctx, w, h, 430, 175, 86, 1.05, C.deep);

    // 숲속 바닥 덤불
    ctx.fillStyle = C.deep;
    ctx.fillRect(-P, 425, w + P * 2, h + P - 425);

    // 바람에 흩날리는 나뭇잎 / 빛 입자
    for (const lf of this.leaves) {
      const lx = ((lf.x - this.time * lf.sp) % 1240 + 1240) % 1240 - 120;
      const ly = lf.y + Math.sin(this.time * 4 + lf.ph) * 14;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(this.time * 3 + lf.ph);
      ctx.fillStyle = lf.r > 4.2 ? C.pale : C.light;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, lf.r * 1.4, lf.r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  },

  drawRollingHill(ctx, w, h, baseY, amp, freq, speed, color) {
    const P = this.PAD;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-P, h + P);
    for (let x = -P; x <= w + P; x += 28) {
      const s = x + this.scroll * speed;
      const y = baseY + Math.sin(s * freq) * amp + Math.cos(s * freq * 2.1) * (amp * 0.35);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w + P, h + P);
    ctx.closePath();
    ctx.fill();
  },

  drawPineRow(ctx, w, h, baseY, treeH, step, speed, color, snowCap = false) {
    const P = this.PAD;
    const shift = (this.scroll * speed) % step;
    const startIdx = Math.floor((this.scroll * speed) / step);
    ctx.fillStyle = color;
    for (let i = -2; i * step - shift < w + P + step; i++) {
      const idx = startIdx + i;
      const tx = i * step - shift;
      const varH = treeH * (0.76 + ((Math.abs(idx * 73) % 10) / 22));
      const halfW = step * 0.56;
      const topY = baseY - varH;

      // 3단 삼각 침엽수
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(tx, topY);
      ctx.lineTo(tx + halfW * 0.62, topY + varH * 0.36);
      ctx.lineTo(tx + halfW * 0.32, topY + varH * 0.36);
      ctx.lineTo(tx + halfW * 0.85, topY + varH * 0.68);
      ctx.lineTo(tx + halfW * 0.48, topY + varH * 0.68);
      ctx.lineTo(tx + halfW, baseY + 12);
      ctx.lineTo(tx - halfW, baseY + 12);
      ctx.lineTo(tx - halfW * 0.48, topY + varH * 0.68);
      ctx.lineTo(tx - halfW * 0.85, topY + varH * 0.68);
      ctx.lineTo(tx - halfW * 0.32, topY + varH * 0.36);
      ctx.lineTo(tx - halfW * 0.62, topY + varH * 0.36);
      ctx.closePath();
      ctx.fill();

      if (snowCap) {
        ctx.fillStyle = TRAIN_PAL.snow.snow;
        ctx.beginPath();
        ctx.moveTo(tx, topY);
        ctx.lineTo(tx + halfW * 0.44, topY + varH * 0.25);
        ctx.lineTo(tx, topY + varH * 0.19);
        ctx.lineTo(tx - halfW * 0.44, topY + varH * 0.25);
        ctx.closePath();
        ctx.fill();
      }
    }
  },

  drawDesert(ctx, w, h) {
    const P = this.PAD, C = TRAIN_PAL.desert;
    // 청록(#249D8F) → 크림(#FDF0D5) → 황금(#E9C46A) 사막 하늘
    const sky = ctx.createLinearGradient(0, -P, 0, 340);
    sky.addColorStop(0, C.teal);
    sky.addColorStop(0.45, '#72BDB2');
    sky.addColorStop(0.78, C.cream);
    sky.addColorStop(1, C.sand);
    ctx.fillStyle = sky;
    ctx.fillRect(-P, -P, w + P * 2, h + P * 2);

    // 작열하는 크림색 태양 (#FDF0D5)
    const sunX = 240, sunY = 104;
    const halo = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 165);
    halo.addColorStop(0, 'rgba(253, 240, 213, 0.95)');
    halo.addColorStop(0.35, 'rgba(233, 196, 106, 0.4)');
    halo.addColorStop(1, 'rgba(233, 196, 106, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-P, -P, w + P * 2, 360);
    ctx.fillStyle = C.cream;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 36, 0, Math.PI * 2);
    ctx.fill();

    // 먼 테라코타 협곡 메사 & 피라미드 실루엣 (#E76F51)
    const mesaSpan = 1600;
    const mesaShift = (this.scroll * 0.14) % mesaSpan;
    ctx.fillStyle = C.terra;
    for (let i = 0; i < 4; i++) {
      const mx = ((i * 420 - mesaShift) % mesaSpan + mesaSpan) % mesaSpan - 240;
      const my = 285;
      ctx.beginPath();
      if (i % 2 === 0) {
        // 평평한 붉은 암석 메사
        ctx.moveTo(mx - 120, my + 40);
        ctx.lineTo(mx - 76, my - 58);
        ctx.lineTo(mx + 46, my - 58);
        ctx.lineTo(mx + 68, my - 26);
        ctx.lineTo(mx + 125, my + 40);
      } else {
        // 사막 피라미드 실루엣
        ctx.moveTo(mx - 95, my + 40);
        ctx.lineTo(mx, my - 64);
        ctx.lineTo(mx + 95, my + 40);
      }
      ctx.closePath();
      ctx.fill();
    }

    // 겹겹이 펼쳐진 모래 언덕 (#E9C46A / #E76F51)
    this.drawRollingHill(ctx, w, h, 310, 32, 0.0055, 0.34, C.sand);
    // 오아시스 연못 (#249D8F) — 중간 사구 사이에 반짝임
    const oasisSpan = 1500;
    const oasisX = ((780 - this.scroll * 0.52) % oasisSpan + oasisSpan) % oasisSpan - 200;
    ctx.fillStyle = C.teal;
    ctx.beginPath();
    ctx.ellipse(oasisX, 372, 115, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.cream;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(oasisX - 55, 368, 70, 3);
    ctx.globalAlpha = 1;

    // 가까운 붉은 사구 (#E76F51) + 선인장
    this.drawRollingHill(ctx, w, h, 405, 22, 0.0085, 0.85, C.terra);

    const cacStep = 340;
    const cacShift = (this.scroll * 0.95) % cacStep;
    ctx.fillStyle = C.teal;
    for (let x = -cacShift - 80; x < w + P + 80; x += cacStep) {
      const cy = 415;
      ctx.fillRect(x - 5, cy - 48, 10, 52);
      ctx.fillRect(x - 18, cy - 32, 13, 7);
      ctx.fillRect(x - 18, cy - 44, 7, 16);
      ctx.fillRect(x + 5, cy - 26, 13, 7);
      ctx.fillRect(x + 11, cy - 38, 7, 16);
    }

    // 빠르게 날리는 모래바람 (#FDF0D5)
    ctx.strokeStyle = C.cream;
    ctx.lineWidth = 1.6;
    for (const s of this.sand) {
      const sx = ((s.x - this.time * s.sp) % 1260 + 1260) % 1260 - 140;
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.moveTo(sx, s.y);
      ctx.lineTo(sx + s.len, s.y + 3);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },

  drawSnow(ctx, w, h) {
    const P = this.PAD, C = TRAIN_PAL.snow;
    // 고요한 설국 하늘 (#D9CFC7 → #EFE9E3 → #F9F8F6)
    const sky = ctx.createLinearGradient(0, -P, 0, 340);
    sky.addColorStop(0, C.stone);
    sky.addColorStop(0.55, C.ivory);
    sky.addColorStop(1, C.snow);
    ctx.fillStyle = sky;
    ctx.fillRect(-P, -P, w + P * 2, h + P * 2);

    // 옅은 겨울 태양 광채
    const glow = ctx.createRadialGradient(480, 96, 10, 480, 96, 200);
    glow.addColorStop(0, 'rgba(249, 248, 246, 0.95)');
    glow.addColorStop(1, 'rgba(249, 248, 246, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-P, -P, w + P * 2, 340);

    // 먼 설산 봉우리 (#C9B59C 그림자면 + #F9F8F6 설원면)
    const mStep = 280;
    const mShift = (this.scroll * 0.12) % mStep;
    const mStart = Math.floor((this.scroll * 0.12) / mStep);
    for (let i = -2; i * mStep - mShift < w + P + mStep; i++) {
      const idx = mStart + i;
      const mx = i * mStep - mShift;
      const peakH = 145 + (Math.abs(idx * 53) % 70);
      const base = 330;
      const half = 175;
      // 왼쪽 밝은 눈 사면
      ctx.fillStyle = C.snow;
      ctx.beginPath();
      ctx.moveTo(mx, base - peakH);
      ctx.lineTo(mx - half, base);
      ctx.lineTo(mx + 18, base);
      ctx.closePath();
      ctx.fill();
      // 오른쪽 그늘 암벽면 (#C9B59C)
      ctx.fillStyle = C.taupe;
      ctx.beginPath();
      ctx.moveTo(mx, base - peakH);
      ctx.lineTo(mx + half, base);
      ctx.lineTo(mx + 12, base);
      ctx.closePath();
      ctx.fill();
    }

    // 중간 설원 구릉 (#EFE9E3 / #D9CFC7)
    this.drawRollingHill(ctx, w, h, 326, 24, 0.006, 0.34, C.ivory);
    this.drawRollingHill(ctx, w, h, 380, 20, 0.009, 0.62, C.stone);

    // 눈 쌓인 침엽수림 (#C9B59C + #F9F8F6 눈 덮개)
    this.drawPineRow(ctx, w, h, 435, 138, 78, 0.96, C.taupe, true);

    // 하얀 눈밭 바닥
    ctx.fillStyle = C.snow;
    ctx.fillRect(-P, 428, w + P * 2, h + P - 428);

    // 바람에 흩날리는 눈보라 (#F9F8F6)
    ctx.fillStyle = C.snow;
    for (const fl of this.snow) {
      const fx = ((fl.x - this.time * fl.sp) % 1260 + 1260) % 1260 - 140;
      const fy = ((fl.y + this.time * 65 + Math.sin(this.time * 3 + fl.ph) * 14) % 540 + 540) % 540;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(fx, fy, fl.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  // 터널 내부 암벽 배경 (어둡고 빠르게 스치는 바위 벽면)
  drawTunnelBackground(ctx, w, h) {
    const P = this.PAD;
    ctx.fillStyle = '#07090f';
    ctx.fillRect(-P, -P, w + P * 2, h + P * 2);
    const ribStep = 140;
    const shift = (this.scroll * 2.1) % ribStep;
    ctx.fillStyle = '#111520';
    for (let x = -shift - ribStep; x < w + P + ribStep; x += ribStep) {
      ctx.fillRect(x, -P, 26, h + P * 2);
    }
  },

  // 경고 중 오른쪽 지평선에서 다가오는 산과 터널 입구 실루엣
  drawApproachingTunnel(ctx, w, h) {
    const m = this.map;
    if (!m || m.phase !== 'warning') return;
    const progress = Math.min(1, m.phaseTime / Math.max(0.01, m.phaseDur));
    // 끝 무렵에 빠르게 다가오는 원근감
    const ease = progress * progress;
    const edgeX = w + 110 - ease * 190;
    ctx.save();
    ctx.fillStyle = '#181c24';
    ctx.beginPath();
    ctx.moveTo(edgeX + 40, -this.PAD);
    ctx.lineTo(w + this.PAD, -this.PAD);
    ctx.lineTo(w + this.PAD, h + this.PAD);
    ctx.lineTo(edgeX - 10, h + this.PAD);
    ctx.lineTo(edgeX, m.ROOF_Y - 12);
    ctx.closePath();
    ctx.fill();
    // 터널 아치 테두리
    ctx.fillStyle = '#2d3340';
    ctx.fillRect(edgeX - 12, -this.PAD, 24, m.ROOF_Y + this.PAD - 4);
    ctx.fillStyle = '#07090f';
    ctx.fillRect(edgeX + 12, m.ROOF_Y - 4, w + this.PAD - edgeX, h + this.PAD);
    ctx.restore();
  },

  drawBackground(ctx, camera) {
    const { w, h } = this.map.bounds;
    const P = this.PAD;
    this.cam = { x: camera.x, y: camera.y };
    const m = this.map;
    const inBattle = this.inBattle();
    const biome = this.activeBiome();

    if (!inBattle || m.phase === 'cruise' || m.phase === 'warning') {
      this.drawBiome(ctx, biome, w, h);
      if (inBattle && m.phase === 'warning') {
        this.drawApproachingTunnel(ctx, w, h);
      }
    } else if (m.phase === 'enter') {
      // 왼쪽은 기존 배경, 오른쪽(tunnelFrontX 이후)은 터널 내부
      const split = m.tunnelFrontX;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-P, -P, Math.max(0, split + P), h + P * 2);
      ctx.clip();
      this.drawBiome(ctx, biome, w, h);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.rect(split, -P, w + P - split + P, h + P * 2);
      ctx.clip();
      this.drawTunnelBackground(ctx, w, h);
      ctx.restore();
    } else if (m.phase === 'inside') {
      this.drawTunnelBackground(ctx, w, h);
    } else if (m.phase === 'exit') {
      // 왼쪽(tunnelBackX 이전)은 터널 내부, 오른쪽은 새로 열린 다음 배경!
      const split = m.tunnelBackX;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-P, -P, Math.max(0, split + P), h + P * 2);
      ctx.clip();
      this.drawTunnelBackground(ctx, w, h);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.rect(split, -P, w + P - split + P, h + P * 2);
      ctx.clip();
      this.drawBiome(ctx, biome, w, h);
      ctx.restore();
    }

    // 기차 위 실외를 스치는 고속 바람줄기 (터널 안 제외)
    if (!inBattle || m.phase === 'cruise' || m.phase === 'warning') {
      ctx.save();
      ctx.strokeStyle = biome === 'snow' ? '#FFFFFF' : 'rgba(255,255,255,0.42)';
      ctx.lineWidth = 1.6;
      for (const wl of this.windLines) {
        const wx = ((wl.x - this.time * wl.sp) % 1260 + 1260) % 1260 - 150;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.moveTo(wx, wl.y);
        ctx.lineTo(wx + wl.len, wl.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  },

  // ------------------ 기차 객실 내부 & 지붕 실외 구조 ------------------

  drawPlatforms(ctx) {
    const C = TRAIN_PAL.cabin;
    const { w, h } = this.map.bounds;
    const roofY = this.map.ROOF_Y;   // 268
    const floorY = this.map.FLOOR_Y; // 484
    const rattle = Math.sin(this.time * 16) * 0.65;

    // 1. 객실 벽면 (창문 4곳을 비워 두고 그려 바깥 풍경이 창문 너머로 보이게 함)
    const carL = 80, carR = 880, carT = roofY + 14, carB = floorY;

    // 창문 위쪽 벽(프리즈)과 아래쪽 나무 판넬(웨인스코팅)
    const winTop = TRAIN_WINDOWS[0].y;
    const winBot = TRAIN_WINDOWS[0].y + TRAIN_WINDOWS[0].h;

    // 상단 크림 벽띠 (#F3E4C9) + 네이비 장식선 (#0A2947)
    ctx.fillStyle = C.wood;
    ctx.fillRect(carL, carT, carR - carL, winTop - carT);
    ctx.fillStyle = C.cream;
    ctx.fillRect(carL + 8, carT + 5, carR - carL - 16, 13);
    ctx.fillStyle = C.navy;
    ctx.fillRect(carL, carT + 18, carR - carL, 4);

    // 하단 나무 판넬 (#8B5E3C 기반)
    ctx.fillStyle = C.wood;
    ctx.fillRect(carL, winBot, carR - carL, carB - winBot);
    // 목재 세로 몰딩 디테일
    ctx.fillStyle = '#734C2F';
    for (let x = carL + 16; x < carR - 12; x += 48) {
      ctx.fillRect(x, winBot + 10, 34, carB - winBot - 18);
    }
    ctx.fillStyle = C.linen;
    ctx.fillRect(carL, winBot, carR - carL, 4);

    // 창문 사이의 기둥 (#8B5E3C) + 중앙 해치 통로 벽면
    const pillars = [
      [carL, TRAIN_WINDOWS[0].x],
      [TRAIN_WINDOWS[0].x + TRAIN_WINDOWS[0].w, TRAIN_WINDOWS[1].x],
      [TRAIN_WINDOWS[1].x + TRAIN_WINDOWS[1].w, TRAIN_WINDOWS[2].x],
      [TRAIN_WINDOWS[2].x + TRAIN_WINDOWS[2].w, TRAIN_WINDOWS[3].x],
      [TRAIN_WINDOWS[3].x + TRAIN_WINDOWS[3].w, carR],
    ];
    for (const [x1, x2] of pillars) {
      ctx.fillStyle = C.wood;
      ctx.fillRect(x1, winTop, x2 - x1, winBot - winTop);
    }

    // 중앙 통로(406~554): 크림 벽지(#F3E4C9) + 네이비 아치(#0A2947) + 사다리
    ctx.fillStyle = C.cream;
    ctx.fillRect(422, carT + 22, 116, carB - carT - 22);
    ctx.strokeStyle = C.navy;
    ctx.lineWidth = 4;
    ctx.strokeRect(424, carT + 24, 112, carB - carT - 24);
    // 중앙 해치로 이어지는 클래식 황동 사다리 (#D3D4C0)
    ctx.strokeStyle = C.linen;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(460, roofY + 14); ctx.lineTo(460, floorY);
    ctx.moveTo(500, roofY + 14); ctx.lineTo(500, floorY);
    for (let y = roofY + 34; y < floorY - 8; y += 26) {
      ctx.moveTo(460, y); ctx.lineTo(500, y);
    }
    ctx.stroke();

    // 2. 파노라마 창문 프레임, 유리 반사, 네이비 벨벳 커튼 (#0A2947 포인트)
    for (const win of TRAIN_WINDOWS) {
      // 은은한 유리 광택
      ctx.save();
      ctx.fillStyle = 'rgba(243, 228, 201, 0.12)';
      ctx.beginPath();
      ctx.moveTo(win.x + 14, win.y);
      ctx.lineTo(win.x + 42, win.y);
      ctx.lineTo(win.x + 18, win.y + win.h);
      ctx.lineTo(win.x, win.y + win.h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 좌우 네이비 커튼 (#0A2947) + 크림 끈(#F3E4C9)
      for (const side of [-1, 1]) {
        const cx = side < 0 ? win.x : win.x + win.w;
        const dir = -side;
        ctx.fillStyle = C.navy;
        ctx.beginPath();
        ctx.moveTo(cx, win.y);
        ctx.lineTo(cx + dir * 24, win.y);
        ctx.quadraticCurveTo(cx + dir * 18, win.y + win.h * 0.52, cx + dir * 10, win.y + win.h * 0.62);
        ctx.quadraticCurveTo(cx + dir * 20, win.y + win.h * 0.82, cx + dir * 16, win.y + win.h);
        ctx.lineTo(cx, win.y + win.h);
        ctx.closePath();
        ctx.fill();
        // 커튼 묶음 끈
        ctx.fillStyle = C.cream;
        ctx.fillRect(side < 0 ? cx : cx - 13, win.y + win.h * 0.6, 13, 4);
      }

      // 창틀 (#8B5E3C + #D3D4C0 안쪽 몰딩)
      ctx.strokeStyle = '#5E3D25';
      ctx.lineWidth = 5;
      ctx.strokeRect(win.x, win.y, win.w, win.h);
      ctx.strokeStyle = C.linen;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(win.x + 3, win.y + 3, win.w - 6, win.h - 6);
    }

    // 3. 객실 내부 네이비 벨벳 좌석(#0A2947) & 원목 테이블(#8B5E3C) — 배경 장식
    const seatPairs = [148, 306, 586, 744];
    for (const sx of seatPairs) {
      // 좌석 등받이 (양쪽 마주보기)
      for (const ox of [-28, 38]) {
        ctx.fillStyle = C.navy;
        ctx.fillRect(sx + ox, 434, 24, 48);
        ctx.fillStyle = C.cream; // 헤드레스트 천
        ctx.fillRect(sx + ox + 4, 436, 16, 11);
        ctx.fillStyle = '#5E3D25';
        ctx.fillRect(sx + ox - 2, 462, 28, 6);
      }
      // 작은 카페 테이블 (#8B5E3C + #F3E4C9 테이블보)
      ctx.fillStyle = '#5E3D25';
      ctx.fillRect(sx + 13, 456, 8, 28);
      ctx.fillStyle = C.cream;
      ctx.fillRect(sx - 4, 452, 42, 6);
      ctx.fillStyle = C.wood;
      ctx.fillRect(sx - 6, 456, 46, 4);
    }

    // 4. 객실 벽등 (따뜻한 #F3E4C9 불빛 — 터널 진입 시 깜빡임)
    const lampAlpha = this.lampIntensity();
    for (const lx of [265, 414, 546, 695]) {
      if (lampAlpha > 0.05) {
        const glow = ctx.createRadialGradient(lx, 344, 2, lx, 344, 52);
        glow.addColorStop(0, `rgba(243, 228, 201, ${0.55 * lampAlpha})`);
        glow.addColorStop(1, 'rgba(243, 228, 201, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx, 344, 52, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = C.linen;
      ctx.fillRect(lx - 2, 336, 4, 12);
      ctx.fillStyle = lampAlpha > 0.2 ? C.cream : '#5c584e';
      ctx.beginPath();
      ctx.arc(lx, 344, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. 양끝 연결 통로(베스티뷸 0~80, 880~960): 외벽 난간 & 지붕 사다리
    for (const side of [0, 1]) {
      const vx = side === 0 ? 0 : 880;
      const ladderX = side === 0 ? 52 : 890;
      // 철제 난간 (#0A2947 / #D3D4C0)
      ctx.strokeStyle = C.navy;
      ctx.lineWidth = 4;
      ctx.strokeRect(vx + 6, 444, 68, 40);
      ctx.strokeStyle = C.linen;
      ctx.lineWidth = 2;
      for (let rx = vx + 18; rx < vx + 70; rx += 14) {
        ctx.beginPath();
        ctx.moveTo(rx, 444); ctx.lineTo(rx, 484);
        ctx.stroke();
      }
      // 외벽 사다리 (지붕으로 오르는 길)
      ctx.strokeStyle = C.linen;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(ladderX, roofY + 8); ctx.lineTo(ladderX, floorY);
      ctx.moveTo(ladderX + 18, roofY + 8); ctx.lineTo(ladderX + 18, floorY);
      for (let ly = roofY + 26; ly < floorY - 8; ly += 24) {
        ctx.moveTo(ladderX, ly); ctx.lineTo(ladderX + 18, ly);
      }
      ctx.stroke();
    }

    // 6. 실제 발판 렌더링 (판정 박스와 정확히 일치)
    for (const p of this.map.platforms) {
      if (p.roof) {
        this.drawRoofPlatform(ctx, p);
      } else if (p.rack) {
        this.drawRackPlatform(ctx, p);
      } else if (p.vestibule) {
        this.drawVestibuleStep(ctx, p);
      } else if (p.floor) {
        this.drawFloorAndWheels(ctx, p, rattle);
      }
    }

    // 지붕 위 장식(통풍구 & 열린 해치 덮개)
    ctx.fillStyle = C.navy;
    ctx.fillRect(150, roofY - 12, 48, 12);
    ctx.fillRect(762, roofY - 12, 48, 12);
    ctx.fillStyle = C.linen;
    ctx.fillRect(154, roofY - 9, 40, 3);
    ctx.fillRect(766, roofY - 9, 40, 3);
    // 열린 중앙 해치 문짝 (경첩으로 열려 있음)
    ctx.save();
    ctx.translate(420, roofY);
    ctx.rotate(-0.42);
    ctx.fillStyle = C.wood;
    ctx.fillRect(-34, -7, 34, 7);
    ctx.fillStyle = C.linen;
    ctx.fillRect(-34, -7, 34, 2);
    ctx.restore();

    // 7. 터널 경고 중 대피 통로 안내 화살표 (중앙 해치 & 양끝 통로)
    if (this.inBattle() && this.map.phase === 'warning') {
      const blink = 0.55 + 0.45 * Math.sin(this.time * 14);
      const bob = Math.sin(this.time * 10) * 6;
      for (const gx of [48, 480, 912]) {
        ctx.save();
        ctx.globalAlpha = blink;
        ctx.fillStyle = '#FFC349';
        ctx.strokeStyle = '#0A2947';
        ctx.lineWidth = 2.5;
        const gy = roofY - 16 + bob;
        ctx.beginPath();
        ctx.moveTo(gx, gy + 20);
        ctx.lineTo(gx - 15, gy + 2);
        ctx.lineTo(gx - 6, gy + 2);
        ctx.lineTo(gx - 6, gy - 12);
        ctx.lineTo(gx + 6, gy - 12);
        ctx.lineTo(gx + 6, gy + 2);
        ctx.lineTo(gx + 15, gy + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  },

  lampIntensity() {
    if (!this.inBattle() || !this.map) return 1;
    const m = this.map;
    if (m.phase === 'inside') return 0;
    if (m.phase === 'enter') {
      // 터널 진입 직전 전등이 두 번 깜빡이다 꺼짐
      return Math.sin(this.time * 55) > 0.1 ? (1 - m.darkness) : 0.1;
    }
    if (m.phase === 'exit') return 1 - m.darkness;
    return 1;
  },

  drawRoofPlatform(ctx, p) {
    const C = TRAIN_PAL.cabin;
    ctx.save();
    // 지붕 본체 (#0A2947 포인트 네이비 강철)
    ctx.fillStyle = C.navy;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    // 아랫면 목재 천장 (#8B5E3C)
    ctx.fillStyle = C.wood;
    ctx.fillRect(p.x, p.y + p.h - 5, p.w, 5);
    // 착지 윗선 (#F3E4C9 + #D3D4C0 리벳 띠)
    ctx.fillStyle = C.cream;
    ctx.fillRect(p.x, p.y, p.w, 3.5);
    ctx.fillStyle = C.linen;
    for (let rx = p.x + 14; rx < p.x + p.w - 10; rx += 28) {
      ctx.fillRect(rx, p.y + 7, 4, 3);
    }
    ctx.strokeStyle = '#051526';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    ctx.restore();
  },

  drawRackPlatform(ctx, p) {
    const C = TRAIN_PAL.cabin;
    ctx.save();
    // 선반 위에 얹힌 장식용 빈티지 트렁크 (실루엣만 살짝)
    ctx.fillStyle = C.navy;
    ctx.fillRect(p.x + 18, p.y - 16, 36, 16);
    ctx.fillStyle = C.linen;
    ctx.fillRect(p.x + 24, p.y - 16, 4, 16);
    ctx.fillRect(p.x + 44, p.y - 16, 4, 16);
    ctx.fillStyle = '#6E472B';
    ctx.fillRect(p.x + p.w - 52, p.y - 12, 30, 12);

    // 목재 수하물 선반 (#8B5E3C) + 황동 가드(#D3D4C0)
    ctx.fillStyle = C.wood;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = C.cream;
    ctx.fillRect(p.x, p.y, p.w, 3);
    ctx.fillStyle = C.linen;
    ctx.fillRect(p.x, p.y + p.h - 3, p.w, 3);
    ctx.strokeStyle = '#4B2F1B';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    ctx.restore();
  },

  drawVestibuleStep(ctx, p) {
    const C = TRAIN_PAL.cabin;
    ctx.save();
    ctx.fillStyle = C.navy;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = C.linen;
    ctx.fillRect(p.x, p.y, p.w, 3.5);
    ctx.strokeStyle = '#051526';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    ctx.restore();
  },

  drawFloorAndWheels(ctx, p, rattle) {
    const C = TRAIN_PAL.cabin;
    const { w } = this.map.bounds;
    // 원목 객실 바닥 (#8B5E3C) + 네이비 카펫 러너(#0A2947)
    ctx.fillStyle = C.wood;
    ctx.fillRect(p.x, p.y, p.w, 16);
    ctx.fillStyle = C.navy;
    ctx.fillRect(80, p.y + 2, 800, 5);
    ctx.fillStyle = C.cream;
    ctx.fillRect(p.x, p.y, p.w, 2.5);

    // 열차 하부 차체 프레임 (#0A2947)
    ctx.fillStyle = C.navy;
    ctx.fillRect(p.x, p.y + 16, p.w, 16);
    ctx.fillStyle = C.linen;
    for (let x = 20; x < w; x += 48) {
      ctx.fillRect(x, p.y + 21, 14, 4);
    }

    // 철로 침목 (우→좌 초고속 스크롤) + 강철 레일
    ctx.fillStyle = '#1d1714';
    ctx.fillRect(-this.PAD, p.y + 32, w + this.PAD * 2, 24 + this.PAD);
    const tieStep = 44;
    const tieShift = (this.scroll * 2.2) % tieStep;
    ctx.fillStyle = '#5E3D25';
    for (let x = -tieShift - tieStep; x < w + this.PAD + tieStep; x += tieStep) {
      ctx.fillRect(x, p.y + 44, 22, 9);
    }
    ctx.fillStyle = C.linen;
    ctx.fillRect(-this.PAD, p.y + 41, w + this.PAD * 2, 4);

    // 회전하는 열차 바퀴 4개
    const wheelAngle = this.scroll * 0.055;
    for (const wx of [150, 235, 725, 810]) {
      const wy = p.y + 34 + rattle * 0.5;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.fillStyle = '#182230';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = C.linen;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.rotate(wheelAngle);
      ctx.strokeStyle = C.cream;
      ctx.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.moveTo(-10, 0); ctx.lineTo(10, 0);
        ctx.stroke();
        ctx.rotate(Math.PI / 4);
      }
      ctx.restore();
    }
  },

  // ------------------ 플레이어 위 · 스킬 이펙트 아래 레이어 (터널 암전 & 아치 벽) ------------------
  // ArenaView.draw에서 캐릭터(drawFighter/drawOver)를 그린 직후,
  // 스킬 투사체(drawShots)·스킬 이펙트(drawFx)·Effects.draw 직전에 호출된다!
  // → 터널 암전 시 플레이어는 완벽히 가려지고, 스킬 이펙트는 어둠 위에서 선명하게 빛난다.
  drawAfterPlayers(ctx, camera) {
    if (!this.inBattle() || !this.map) return;
    const m = this.map;
    const { w, h } = m.bounds;
    const P = this.PAD;
    const roofY = m.ROOF_Y;

    // 1. 터널 진입: 오른쪽에서 왼쪽으로 어둠과 터널 상단 아치가 함께 휩쓸고 지나감
    if (m.phase === 'enter') {
      const fx = m.tunnelFrontX;
      // 터널 안쪽 영역(fx 오른쪽)을 즉시 캄캄하게 덮음 (왼쪽은 밝아 날아가는 연출이 또렷함)
      const grad = ctx.createLinearGradient(fx - 36, 0, fx + 24, 0);
      grad.addColorStop(0, 'rgba(2, 4, 10, 0)');
      grad.addColorStop(1, 'rgba(2, 4, 10, 0.996)');
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(fx - 36, -P, 60, h + P * 2);
      ctx.fillStyle = 'rgba(2, 4, 10, 0.996)';
      ctx.fillRect(fx + 24, -P, w + P - (fx + 24) + P, h + P * 2);
      ctx.restore();
      this.drawTunnelUpperArch(ctx, fx, w + P, -P, roofY - 2, true);
      return;
    }

    // 2. 터널 완전 내부: 전체 암전 (플레이어 완전 은폐, 스킬 이펙트만 이 위에 선명하게 표시)
    if (m.phase === 'inside') {
      ctx.save();
      ctx.fillStyle = 'rgba(2, 4, 10, 0.996)';
      ctx.fillRect(-P, -P, w + P * 2, h + P * 2);
      // 캐릭터 위치는 전혀 보이지 않게 유지하면서 바닥·지붕 경계만 극미하게 표시
      ctx.globalAlpha = 0.085;
      ctx.fillStyle = TRAIN_PAL.cabin.cream;
      ctx.fillRect(0, m.FLOOR_Y, w, 2);
      ctx.fillRect(80, roofY, 340, 2);
      ctx.fillRect(540, roofY, 340, 2);
      ctx.restore();
      return;
    }

    // 3. 터널 탈출: 오른쪽부터 새 풍경의 빛이 쏟아져 들어오고 어둠이 왼쪽으로 물러남
    if (m.phase === 'exit') {
      const bx = m.tunnelBackX;
      ctx.save();
      ctx.fillStyle = 'rgba(2, 4, 10, 0.996)';
      ctx.fillRect(-P, -P, Math.max(0, bx - 24 + P), h + P * 2);
      const grad = ctx.createLinearGradient(bx - 24, 0, bx + 42, 0);
      grad.addColorStop(0, 'rgba(2, 4, 10, 0.996)');
      grad.addColorStop(1, 'rgba(2, 4, 10, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(bx - 24, -P, 66, h + P * 2);
      ctx.restore();
      this.drawTunnelUpperArch(ctx, -P, bx, -P, roofY - 2, false);
    }
  },

  drawTunnelUpperArch(ctx, x1, x2, y1, y2, leadingLeft) {
    if (x2 <= x1) return;
    ctx.save();
    // 육중한 암반 + 콘크리트 터널 천장
    ctx.fillStyle = '#141821';
    ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    // 터널 입구 석조 아치 테두리
    const edgeX = leadingLeft ? x1 : x2 - 28;
    ctx.fillStyle = '#394050';
    ctx.fillRect(edgeX, y1, 28, y2 - y1);
    ctx.fillStyle = '#FFC349';
    // 위험 줄무늬 (터널 윗부분 경계)
    ctx.fillRect(edgeX, y2 - 12, 28, 12);
    ctx.fillStyle = '#11141c';
    for (let sx = edgeX + 2; sx < edgeX + 26; sx += 10) {
      ctx.fillRect(sx, y2 - 12, 5, 12);
    }
    ctx.restore();
  },

  // ------------------ 최상단 오버레이 (경고 표시, 탈출 섬광, 배경 배너) ------------------
  drawOverlay(ctx, camera) {
    if (!this.inBattle() || !this.map) return;
    const m = this.map;
    const { w, h } = m.bounds;
    const P = this.PAD;

    // 1. 터널 진입 직전 경고 표시 (지붕 위험 구역 + 상단 경고 배너)
    if (m.phase === 'warning') {
      const remain = m.warningRemaining();
      const urgent = remain <= 1.2;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * (urgent ? 18 : 10));

      ctx.save();
      // 기차 위 실외 위험 구역 붉은 틴트
      ctx.fillStyle = `rgba(231, 65, 51, ${0.12 + 0.14 * pulse})`;
      ctx.fillRect(-P, -P, w + P * 2, m.ROOF_Y + P);

      // 위험 구역 하단 경계 빗금 띠 (지붕 바로 위)
      const stripeY = m.ROOF_Y - 8;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, stripeY, w, 8);
      ctx.clip();
      ctx.fillStyle = '#FFC349';
      ctx.fillRect(0, stripeY, w, 8);
      ctx.fillStyle = '#11141c';
      const stOff = (this.time * 90) % 24;
      for (let x = -24; x < w + 24; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x - stOff, stripeY + 8);
        ctx.lineTo(x - stOff + 10, stripeY);
        ctx.lineTo(x - stOff + 20, stripeY);
        ctx.lineTo(x - stOff + 10, stripeY + 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 상단 경고 표지판
      const bw = 356, bh = 54;
      const bx = w / 2 - bw / 2, by = 64;
      ctx.fillStyle = 'rgba(10, 18, 30, 0.9)';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 10) : ctx.rect(bx, by, bw, bh);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = urgent ? '#FF4D4F' : '#FFC349';
      ctx.stroke();

      // 왼쪽 경고 삼각형
      const tx = bx + 32, ty = by + 27;
      ctx.fillStyle = urgent ? '#FF4D4F' : '#FFC349';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 16);
      ctx.lineTo(tx + 17, ty + 14);
      ctx.lineTo(tx - 17, ty + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0A121E';
      ctx.font = '900 18px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', tx, ty + 11);

      // 경고 문구 & 카운트다운
      ctx.textAlign = 'left';
      ctx.fillStyle = urgent ? '#FF6B6B' : '#FFC349';
      ctx.font = 'bold 17px SB Aggro, Pretendard, sans-serif';
      ctx.fillText('터널 진입 경고!', bx + 60, by + 24);
      ctx.fillStyle = '#F3E4C9';
      ctx.font = 'bold 12px Pretendard, sans-serif';
      ctx.fillText('기차 위 실외 위험 · 객실 안으로 대피하세요', bx + 60, by + 43);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 22px SB Aggro, Pretendard, sans-serif';
      ctx.fillText(`${remain.toFixed(1)}s`, bx + bw - 14, by + 35);

      // 오른쪽에서 밀려오는 화살표 <<<
      const chevX = w - 64 - ((this.time * 120) % 40);
      ctx.font = 'bold 26px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = urgent ? `rgba(255,77,79,${0.55 + 0.45 * pulse})` : `rgba(255,195,73,${0.55 + 0.45 * pulse})`;
      ctx.fillText('<<<', chevX, 160);
      ctx.restore();
    }

    // 2. 터널 탈출 시 환한 햇빛 섬광
    if (m.exitFlash > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 249, 234, ${m.exitFlash.toFixed(3)})`;
      ctx.fillRect(-P, -P, w + P * 2, h + P * 2);
      ctx.restore();
    }

    // 3. 새 지역 진입 시 세련된 바이옴 안내 배지
    if (m.bannerTimer > 0 && m.phase !== 'inside' && m.phase !== 'warning') {
      const bKey = m.BIOMES[m.bannerBiome] || 'sea';
      const label = m.BIOME_LABELS[bKey] || '';
      const dotColor = bKey === 'sea' ? TRAIN_PAL.sea.sun
        : bKey === 'forest' ? TRAIN_PAL.forest.light
        : bKey === 'desert' ? TRAIN_PAL.desert.terra
        : TRAIN_PAL.snow.snow;
      const alpha = Math.min(1, m.bannerTimer / 0.5, (2.6 - m.bannerTimer) / 0.35 + 0.25);

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      const pw = 178, ph = 30;
      const px = w / 2 - pw / 2, py = 18;
      ctx.fillStyle = 'rgba(10, 41, 71, 0.84)';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(px, py, pw, ph, 15) : ctx.rect(px, py, pw, ph);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = TRAIN_PAL.cabin.cream;
      ctx.stroke();

      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(px + 20, py + 15, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = TRAIN_PAL.cabin.cream;
      ctx.font = 'bold 13px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`통과 구간 · ${label}`, px + pw / 2 + 6, py + 20);
      ctx.restore();
    }
  },

  // 맵 선택 카드용 미리보기 썸네일 자동 생성
  makeThumb(map) {
    try {
      const cv = document.createElement('canvas');
      cv.width = 320;
      cv.height = 180;
      const c = cv.getContext('2d');
      const prevMap = this.map;
      this.init(map);
      c.save();
      c.scale(320 / map.bounds.w, 180 / map.bounds.h);
      this.drawSea(c, map.bounds.w, map.bounds.h);
      this.drawPlatforms(c);
      c.restore();
      this.map = prevMap;
      return cv.toDataURL('image/png');
    } catch (e) {
      return null;
    }
  },
};

// 로드 시 맵 선택 화면 썸네일을 한 번 생성해 연결한다
if (typeof MAP14 !== 'undefined' && typeof document !== 'undefined') {
  const thumb = TrainTheme.makeThumb(MAP14);
  if (thumb) MAP14.thumb = thumb;
}
