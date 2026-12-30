// theme8.js — 공허의 지옥 그래픽. 판정에는 영향 없음. 색상 #000000, #830000, #BC0202, #FF0000
const HELL = { black: '#000000', dark: '#830000', mid: '#BC0202', red: '#FF0000' };
const BOLT_GAP = [2.5, 5];   // 번개 간격(초)
const FLASH_ALPHA = 0.22;    // 번개 칠 때 화면이 밝아지는 정도 (0이면 끔)

const HellTheme = {
  PAD: 40,
  time: 0,
  map: null,

  init(map) {
    this.map = map;
    const { w, h } = map.bounds;
    this.sky = document.createElement('canvas');  // 움직이지 않는 배경은 한 번만 그림
    this.sky.width = w + this.PAD * 2;
    this.sky.height = h + this.PAD * 2;
    const c = this.sky.getContext('2d');
    c.translate(this.PAD, this.PAD);
    this.paintSky(c, w, h);
    this.embers = Array.from({ length: 45 }, () => ({
      x: Math.random() * w, y: Math.random() * h, v: 30 + Math.random() * 60,
      size: 2 + Math.random() * 3, phase: Math.random() * 6.28,
    }));
    this.bolts = [];
    this.boltAge = 1;
    this.wait = 1.5;
  },

  paintSky(c, w, h) {
    const P = this.PAD;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, HELL.black);
    g.addColorStop(0.55, '#140000');
    g.addColorStop(1, HELL.dark);
    c.fillStyle = g;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    // 공허의 소용돌이
    const glow = c.createRadialGradient(w / 2, 200, 10, w / 2, 200, 260);
    glow.addColorStop(0, HELL.black);
    glow.addColorStop(0.3, 'rgba(0,0,0,0.9)');
    glow.addColorStop(0.45, 'rgba(188,2,2,0.55)');
    glow.addColorStop(1, 'rgba(131,0,0,0)');
    c.fillStyle = glow;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    // 먹구름
    c.fillStyle = 'rgba(131,0,0,0.35)';
    for (let i = 0; i < 26; i++) {
      c.beginPath();
      c.ellipse(i * 40 - 20, 8 + (i * 37) % 30, 70, 24 + (i * 13) % 18, 0, 0, Math.PI * 2);
      c.fill();
    }
    // 멀리 솟은 바위 첨탑
    c.fillStyle = 'rgba(0,0,0,0.75)';
    for (const [x, half, top] of [[30, 60, 250], [130, 40, 350], [360, 45, 420], [590, 55, 400], [840, 42, 340], [935, 65, 230]]) {
      c.beginPath();
      c.moveTo(x - half, h + P);
      c.lineTo(x - half * 0.3, top + 60);
      c.lineTo(x, top);
      c.lineTo(x + half * 0.45, top + 90);
      c.lineTo(x + half, h + P);
      c.fill();
    }
  },

  // 위에서 아래로 꺾이는 번개 (가지 하나 포함)
  makeBolt() {
    const main = [[80 + Math.random() * 800, -20]];
    const end = 230 + Math.random() * 190;
    while (main[main.length - 1][1] < end) {
      const [x, y] = main[main.length - 1];
      main.push([x + (Math.random() - 0.5) * 80, y + 25 + Math.random() * 35]);
    }
    const branch = [main[Math.floor(main.length / 2)]];
    const dir = Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < 4; i++) {
      const [x, y] = branch[i];
      branch.push([x + dir * (15 + Math.random() * 30), y + 15 + Math.random() * 30]);
    }
    return [main, branch];
  },

  update(dt) {
    this.time += dt;
    this.boltAge += dt;
    this.wait -= dt;
    if (this.wait <= 0) {
      this.bolts = this.makeBolt();
      this.boltAge = 0;
      this.wait = BOLT_GAP[0] + Math.random() * (BOLT_GAP[1] - BOLT_GAP[0]);
    }
    const { w, h } = this.map.bounds;
    for (const e of this.embers) {
      e.y -= e.v * dt;
      e.x += Math.sin(this.time * 2 + e.phase) * 14 * dt;
      if (e.y < -10) { e.y = h + 10; e.x = Math.random() * w; }
    }
  },

  drawBackground(ctx, camera) {
    const { w, h } = this.map.bounds;
    ctx.drawImage(this.sky, -this.PAD + (camera.x - w / 2) * 0.12, -this.PAD + (camera.y - h / 2) * 0.12);
    this.drawLightning(ctx, w, h);
    for (const e of this.embers) {  // 떠오르는 불씨
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(this.time * 4 + e.phase);
      ctx.fillStyle = HELL.red;
      ctx.fillRect(e.x, e.y, e.size, e.size);
    }
    ctx.globalAlpha = 1;
  },

  drawLightning(ctx, w, h) {
    const fade = 1 - this.boltAge / 0.45;  // 0.45초 동안 서서히 사라짐
    if (fade <= 0) return;
    ctx.save();
    ctx.globalAlpha = FLASH_ALPHA * fade;
    ctx.fillStyle = HELL.mid;
    ctx.fillRect(-this.PAD, -this.PAD, w + this.PAD * 2, h + this.PAD * 2);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const [width, color, alpha] of [[16, HELL.mid, 0.35], [6, HELL.red, 1], [2, '#ffd0d0', 1]]) {
      ctx.globalAlpha = alpha * fade;
      ctx.strokeStyle = color;
      this.bolts.forEach((points, n) => {
        ctx.lineWidth = n ? width * 0.6 : width;
        ctx.beginPath();
        points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      });
    }
    ctx.restore();
  },

  drawPlatforms(ctx) {
    this.drawFire(ctx);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = HELL.black;
    for (const p of this.map.platforms) {
      ctx.fillStyle = '#260505';  // 아래가 뾰족한 검은 바위
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 4);
      ctx.lineTo(p.x + p.w, p.y + 4);
      ctx.lineTo(p.x + p.w * 0.82, p.y + p.h + 10);
      ctx.lineTo(p.x + p.w * 0.6, p.y + p.h + 28);
      ctx.lineTo(p.x + p.w * 0.45, p.y + p.h + 12);
      ctx.lineTo(p.x + p.w * 0.2, p.y + p.h + 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = HELL.dark;
      ctx.stroke();
      ctx.fillStyle = HELL.mid;
      ctx.fillRect(p.x, p.y, p.w, 12);
      ctx.strokeStyle = HELL.black;
      ctx.strokeRect(p.x, p.y, p.w, 12);
      ctx.fillStyle = HELL.red;
      ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, 4);  // 착지면
    }
  },

  // 화면 아래의 불길: 뒤(어두움)에서 앞(밝음)으로 세 겹
  drawFire(ctx) {
    const { w, h } = this.map.bounds, P = this.PAD;
    [[HELL.dark, 95, 52, 2.2], [HELL.mid, 68, 44, 3.1], [HELL.red, 40, 34, 4.3]].forEach(([color, height, step, speed], n) => {
      const base = h - height * 0.35;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-P, h + P);
      ctx.lineTo(-P, base);
      for (let x = -P, i = 0; x < w + P; x += step, i++) {
        const flick = 0.65 + 0.35 * Math.sin(this.time * speed + i * 1.9 + n);
        const sway = Math.sin(this.time * speed * 0.7 + i) * 10;
        ctx.quadraticCurveTo(x + step * 0.4, base - height * flick * 0.35, x + step * 0.5 + sway, base - height * flick);
        ctx.quadraticCurveTo(x + step * 0.6, base - height * flick * 0.35, x + step, base);
      }
      ctx.lineTo(w + P + step, h + P);
      ctx.fill();
    });
  },
};
