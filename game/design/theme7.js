// theme7.js — 벚꽃 들판 그래픽. 판정에는 영향 없음. 색상 #D8A2A2, #FFDCDC, #FFF9D6, #8EA66B
const SAKURA = { rose: '#D8A2A2', pink: '#FFDCDC', cream: '#FFF9D6', green: '#8EA66B',
  wood: '#6b4a45', roof: '#5d5560', ink: '#3a2a2c' };
const PETAL_ALPHA = 0.85;  // 꽃잎 투명도 (0~1)

const SakuraTheme = {
  PAD: 40,
  time: 0,
  map: null,

  init(map) {
    this.map = map;
    const { w, h } = map.bounds;
    let seed = 31;
    this.rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const layer = paint => {  // 움직이지 않는 그림은 한 번만 그려 둔다
      const cv = document.createElement('canvas');
      cv.width = w + this.PAD * 2;
      cv.height = h + this.PAD * 2;
      const c = cv.getContext('2d');
      c.translate(this.PAD, this.PAD);
      paint.call(this, c, w, h);
      return cv;
    };
    this.far = layer(this.paintFar);
    this.near = layer(this.paintNear);
    this.petals = Array.from({ length: 70 }, () => ({
      x: this.rnd() * w, y: this.rnd() * h, size: 4 + this.rnd() * 5,
      vx: -(15 + this.rnd() * 35), vy: 28 + this.rnd() * 36, phase: this.rnd() * 6.28,
    }));
  },

  circle(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  },

  poly(c, points, color) {
    c.fillStyle = color;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
  },

  // 하늘, 먼 산, 일본식 성
  paintFar(c, w, h) {
    const P = this.PAD;
    const g = c.createLinearGradient(0, 0, 0, 450);
    g.addColorStop(0, SAKURA.rose);
    g.addColorStop(0.45, SAKURA.pink);
    g.addColorStop(1, SAKURA.cream);
    c.fillStyle = g;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    this.circle(c, 200, 120, 58, 'rgba(255,249,214,0.95)');  // 해
    // 먼 산
    this.poly(c, [[-P, 420], [90, 255], [150, 230], [215, 262], [380, 420]], '#e2b8b8');
    this.poly(c, [[560, 420], [760, 210], [840, 195], [w + P, 340], [w + P, 420]], '#e2b8b8');
    this.paintCastle(c, 640, 396);
    // 성 앞 언덕
    c.fillStyle = '#b9c49a';
    c.beginPath();
    c.moveTo(-P, 420);
    c.quadraticCurveTo(200, 360, 430, 418);
    c.quadraticCurveTo(650, 372, w + P, 410);
    c.lineTo(w + P, h + P);
    c.lineTo(-P, h + P);
    c.fill();
    for (let i = 0; i < 46; i++) {  // 멀리 보이는 벚나무 숲
      const x = this.rnd() * (w + 40) - 20;
      this.circle(c, x, 418 + this.rnd() * 16, 12 + this.rnd() * 12, i % 3 ? SAKURA.rose : SAKURA.pink);
    }
  },

  // cx: 성 가운데, base: 돌담 바닥
  paintCastle(c, cx, base) {
    const stone = base - 46;
    this.poly(c, [[cx - 135, base + 20], [cx - 105, stone], [cx + 105, stone], [cx + 135, base + 20]], '#a89a9a');
    c.strokeStyle = 'rgba(93,85,96,0.45)';
    c.lineWidth = 2;
    for (let y = stone + 14; y < base + 14; y += 14) {
      c.beginPath(); c.moveTo(cx - 118, y); c.lineTo(cx + 118, y); c.stroke();
    }
    let y = stone;
    [[180, 42], [138, 38], [100, 34], [66, 30]].forEach(([bw, bh], floor) => {
      c.fillStyle = '#fffaf0';
      c.fillRect(cx - bw / 2, y - bh, bw, bh);
      c.fillStyle = SAKURA.roof;
      for (let x = cx - bw / 2 + 14; x < cx + bw / 2 - 16; x += 24) c.fillRect(x, y - bh + 12, 9, 12);
      y -= bh;
      // 끝이 살짝 들린 지붕
      const half = bw / 2 + 26;
      c.fillStyle = SAKURA.roof;
      c.beginPath();
      c.moveTo(cx - half, y - 2);
      c.quadraticCurveTo(cx - half + 20, y + 4, cx - bw / 2 + 10, y - 18);
      c.lineTo(cx + bw / 2 - 10, y - 18);
      c.quadraticCurveTo(cx + half - 20, y + 4, cx + half, y - 2);
      c.quadraticCurveTo(cx + half - 26, y + 14, cx, y + 8);
      c.quadraticCurveTo(cx - half + 26, y + 14, cx - half, y - 2);
      c.fill();
      if (floor === 1) this.poly(c, [[cx - 30, y + 6], [cx, y - 24], [cx + 30, y + 6]], SAKURA.roof);  // 삼각 박공
      y -= 10;
    });
    this.poly(c, [[cx - 30, y - 4], [cx, y - 28], [cx + 30, y - 4]], SAKURA.roof);
    for (const d of [-1, 1]) this.circle(c, cx + d * 14, y - 24, 4, '#d9a93f');  // 지붕 장식
  },

  // 양옆의 큰 벚나무와 울타리
  paintNear(c, w) {
    const tree = (x, dir) => {
      c.lineCap = 'round';
      const branch = (color, width, extra) => {
        c.strokeStyle = color;
        for (const [sx, sy, mx, my, ex, ey, bw] of [
          [0, 460, 22, 340, 6, 230, 34], [6, 300, 55, 230, 130, 190, 15], [6, 240, -10, 170, 40, 100, 14],
        ]) {
          c.lineWidth = bw * width + extra;
          c.beginPath();
          c.moveTo(x + sx * dir, sy);
          c.quadraticCurveTo(x + mx * dir, my, x + ex * dir, ey);
          c.stroke();
        }
      };
      branch(SAKURA.ink, 1, 7);
      branch(SAKURA.wood, 1, 0);
      const clumps = [[35, 95, 62], [-20, 160, 58], [95, 130, 46], [135, 185, 40], [5, 215, 40]];
      for (const [dx, dy, r] of clumps) this.circle(c, x + dx * dir, dy, r + 4, '#b97f84');
      for (const [dx, dy, r] of clumps) this.circle(c, x + dx * dir, dy, r, SAKURA.rose);
      for (const [dx, dy, r] of clumps) {
        this.circle(c, x + (dx - 8) * dir, dy - 10, r * 0.68, SAKURA.pink);
        for (let i = 0; i < 9; i++) {
          const a = this.rnd() * 6.28, d = this.rnd() * r * 0.85;
          this.circle(c, x + dx * dir + Math.cos(a) * d, dy + Math.sin(a) * d, 3 + this.rnd() * 3, '#fff3f3');
        }
      }
    };
    c.fillStyle = SAKURA.wood;  // 낮은 울타리
    c.fillRect(0, 424, w, 6);
    for (let x = 14; x < w; x += 48) c.fillRect(x, 414, 8, 38);
    tree(30, 1);
    tree(w - 30, -1);
  },

  update(dt) {
    this.time += dt;
    const { w } = this.map.bounds;
    for (const p of this.petals) {
      p.x += (p.vx + Math.sin(this.time * 2 + p.phase) * 30) * dt;
      p.y += p.vy * dt;
      if (p.y > 470 || p.x < -20) {
        p.y = -10;
        p.x = Math.random() * (w + 200);
      }
    }
  },

  drawBackground(ctx, camera) {
    const { w, h } = this.map.bounds;
    const dx = camera.x - w / 2, dy = camera.y - h / 2;
    ctx.drawImage(this.far, -this.PAD + dx * 0.12, -this.PAD + dy * 0.12);
    ctx.drawImage(this.near, -this.PAD, -this.PAD);
    ctx.globalAlpha = PETAL_ALPHA;
    for (const p of this.petals) {
      const flip = 0.35 + 0.65 * Math.abs(Math.sin(this.time * 3 + p.phase));  // 뒤집히는 느낌
      ctx.fillStyle = p.size > 6.5 ? SAKURA.rose : '#ffc9d2';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size, p.size * 0.55 * flip, Math.sin(this.time + p.phase), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  drawPlatforms(ctx) {
    for (const p of this.map.platforms) {
      ctx.fillStyle = '#b59a7c';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = SAKURA.green;
      ctx.fillRect(p.x, p.y, p.w, 22);
      ctx.fillStyle = '#a9bf85';
      ctx.fillRect(p.x, p.y, p.w, 7);
      ctx.fillStyle = SAKURA.ink;
      ctx.fillRect(p.x, p.y - 2, p.w, 4);
      for (let x = 12; x < p.w; x += 29) {  // 바닥에 쌓인 꽃잎
        ctx.fillStyle = x % 3 ? SAKURA.pink : SAKURA.rose;
        ctx.beginPath();
        ctx.ellipse(p.x + x, p.y + 8 + (x * 7) % 26, 6, 3, (x % 5) - 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  },
};
