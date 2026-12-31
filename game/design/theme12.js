// theme12.js — 금지된 숲 그래픽. 판정에는 영향 없음. 색상 #0A0C09, #1B1F1A, #2D3F0E, #8CB31D
const WOOD = { black: '#0A0C09', dark: '#1B1F1A', moss: '#2D3F0E', glow: '#8CB31D' };
const RAIN_ALPHA = 0.28;       // 빗줄기 투명도 (0~1)
const DARK_ALPHA = 0.72;       // 어두워졌을 때의 진하기 (0이면 끔)
const DARK_EVERY = [8, 14];    // 어두워지는 간격(초)
const DARK_TIME = 4;           // 어두운 시간(초, 서서히 들어오고 나감)

const ForestTheme = {
  PAD: 40,
  time: 0,
  map: null,

  init(map) {
    this.map = map;
    const { w, h } = map.bounds;
    let seed = 91;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.sky = document.createElement('canvas');  // 움직이지 않는 배경은 한 번만 그림
    this.sky.width = w + this.PAD * 2;
    this.sky.height = h + this.PAD * 2;
    const c = this.sky.getContext('2d');
    c.translate(this.PAD, this.PAD);
    this.paint(c, w, h, rnd);
    this.rain = Array.from({ length: 110 }, () => ({
      x: Math.random() * (w + 80), y: Math.random() * h, v: 260 + Math.random() * 160,
    }));
    this.flies = Array.from({ length: 16 }, () => ({
      x: rnd() * w, y: 180 + rnd() * 290, phase: rnd() * 6.28,
    }));
    this.dark = 0;       // 지금 어두운 정도 (0~1)
    this.darkLeft = 0;
    this.wait = DARK_EVERY[0];
  },

  // 구불구불한 나무 한 그루
  trunk(c, x, base, width, color, rnd) {
    c.fillStyle = color;
    const lean = (rnd() - 0.5) * 70;
    c.beginPath();
    c.moveTo(x - width, base);
    c.quadraticCurveTo(x - width * 0.3, base * 0.55, x + lean - width * 0.35, -40);
    c.lineTo(x + lean + width * 0.35, -40);
    c.quadraticCurveTo(x + width * 0.5, base * 0.55, x + width, base);
    c.fill();
    c.strokeStyle = color;
    c.lineCap = 'round';
    for (let i = 0; i < 4; i++) {  // 앙상한 가지
      const y = 40 + rnd() * 250, dir = rnd() < 0.5 ? -1 : 1;
      c.lineWidth = width * 0.25;
      c.beginPath();
      c.moveTo(x + lean * (1 - y / base), y + 40);
      c.quadraticCurveTo(x + dir * 40, y + 30, x + dir * (60 + rnd() * 50), y - 15 - rnd() * 30);
      c.stroke();
    }
  },

  paint(c, w, h, rnd) {
    const P = this.PAD;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, WOOD.dark);
    g.addColorStop(0.6, WOOD.moss);
    g.addColorStop(1, WOOD.black);
    c.fillStyle = g;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    const moon = c.createRadialGradient(w / 2, 110, 8, w / 2, 110, 230);  // 안개 낀 달빛
    moon.addColorStop(0, 'rgba(140,179,29,0.75)');
    moon.addColorStop(0.18, 'rgba(140,179,29,0.35)');
    moon.addColorStop(1, 'rgba(140,179,29,0)');
    c.fillStyle = moon;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    for (let i = 0; i < 14; i++) this.trunk(c, i * 75 + rnd() * 40, h, 10 + rnd() * 10, 'rgba(27,31,26,0.55)', rnd);
    for (const x of [130, 310, 690, 850]) this.trunk(c, x, h, 26 + rnd() * 10, WOOD.dark, rnd);
    this.trunk(c, 10, h, 62, WOOD.black, rnd);
    this.trunk(c, w - 10, h, 62, WOOD.black, rnd);
    c.fillStyle = WOOD.black;  // 위를 덮은 나뭇잎
    for (let x = -20; x < w + 20; x += 34) {
      c.beginPath();
      c.arc(x, rnd() * 18 - 6, 26 + rnd() * 26, 0, Math.PI * 2);
      c.fill();
    }
    for (let x = 40; x < w; x += 90 + rnd() * 60) {  // 늘어진 덩굴
      const len = 50 + rnd() * 90;
      c.strokeStyle = WOOD.moss;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, 10);
      c.quadraticCurveTo(x + 18, len * 0.6, x + 4, len);
      c.stroke();
    }
  },

  update(dt) {
    this.time += dt;
    const { w, h } = this.map.bounds;
    for (const d of this.rain) {
      d.y += d.v * dt;
      d.x -= d.v * 0.12 * dt;
      if (d.y > h) { d.y = -20; d.x = Math.random() * (w + 80); }
    }
    if (this.darkLeft > 0) {
      this.darkLeft -= dt;
      // 1초에 걸쳐 어두워지고 1초에 걸쳐 밝아진다
      this.dark = Math.max(0, Math.min(1, DARK_TIME - this.darkLeft, this.darkLeft));
      if (this.darkLeft <= 0) this.wait = DARK_EVERY[0] + Math.random() * (DARK_EVERY[1] - DARK_EVERY[0]);
    } else {
      this.dark = 0;
      this.wait -= dt;
      if (this.wait <= 0) this.darkLeft = DARK_TIME;
    }
  },

  drawBackground(ctx, camera) {
    const { w, h } = this.map.bounds;
    ctx.drawImage(this.sky, -this.PAD + (camera.x - w / 2) * 0.12, -this.PAD + (camera.y - h / 2) * 0.12);
  },

  drawPlatforms(ctx) {
    ctx.lineJoin = 'round';
    for (const p of this.map.platforms) {
      ctx.fillStyle = WOOD.dark;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.lineWidth = 4;
      ctx.strokeStyle = WOOD.black;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = WOOD.glow;
      ctx.fillRect(p.x, p.y, p.w, 5);  // 착지면: 이끼
      ctx.fillStyle = WOOD.moss;
      for (let x = 8, i = 0; x < p.w - 12; x += 22, i++) {  // 흘러내린 이끼
        ctx.fillRect(p.x + x, p.y + 5, 10, 4 + (i * 7) % 11);
      }
    }
    // 어둠: 배경과 발판만 덮고, 캐릭터와 공격은 이 위에 그려져 계속 보인다
    const { w, h } = this.map.bounds;
    if (this.dark > 0) {
      ctx.globalAlpha = DARK_ALPHA * this.dark;
      ctx.fillStyle = WOOD.black;
      ctx.fillRect(-this.PAD, -this.PAD, w + this.PAD * 2, h + this.PAD * 2);
      ctx.globalAlpha = 1;
      this.drawEyes(ctx);
      ctx.globalAlpha = this.dark * 0.6;  // 어둠 속에서도 발판 윗선은 희미하게
      ctx.fillStyle = WOOD.glow;
      for (const p of this.map.platforms) ctx.fillRect(p.x, p.y, p.w, 3);
    }
    this.drawFlies(ctx);
    this.drawRain(ctx);
  },

  // 어두울 때만 나타나는 눈
  drawEyes(ctx) {
    ctx.fillStyle = WOOD.glow;
    [[75, 230], [255, 440], [480, 110], [700, 415], [890, 190]].forEach(([x, y], i) => {
      if (Math.sin(this.time * 2.3 + i * 2) > 0.9) return;  // 깜빡임
      ctx.globalAlpha = this.dark;
      for (const dx of [-9, 9]) {
        ctx.beginPath();
        ctx.ellipse(x + dx, y, 5, 3, dx < 0 ? 0.3 : -0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  },

  drawFlies(ctx) {
    ctx.fillStyle = WOOD.glow;
    for (const f of this.flies) {
      const x = f.x + Math.sin(this.time * 0.6 + f.phase) * 30;
      const y = f.y + Math.cos(this.time * 0.9 + f.phase) * 16;
      const a = 0.3 + 0.5 * Math.abs(Math.sin(this.time * 1.5 + f.phase));
      ctx.globalAlpha = a * 0.25;
      ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  drawRain(ctx) {
    ctx.globalAlpha = RAIN_ALPHA;
    ctx.strokeStyle = '#cfe0b0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of this.rain) { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 2, d.y + 15); }
    ctx.stroke();
    ctx.globalAlpha = 1;
  },
};
