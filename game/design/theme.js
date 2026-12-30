// theme.js  — 맵 그래픽 (달밤의 옥상 공사장). 판정에는 영향 없음
const PALETTE = { black: '#000000', navy: '#233D4D', orange: '#FE7F2D', white: '#EAECF0',
  red: '#E03131', blue: '#3B82F6' };  // P1 빨강, P2 파랑

const Theme = {
  PAD: 40,   // 화면 흔들림/시차용 배경 여유
  time: 0,
  embers: [],

  // 정적인 것은 시작할 때 한 번만 그려 둠 (fps 보호)
  init(map) {
    this.map = map;
    const { w, h } = map.bounds;
    this.sky = this.layer(w, h, c => this.paintSky(c, w, h));
    this.city = this.layer(w, h, c => this.paintCity(c, w, h));
    this.glow = this.makeGlow('254,127,45');
    this.moonGlow = this.makeGlow('234,236,240');
    this.embers = Array.from({ length: 45 }, () => this.newEmber(Math.random() * h));
  },

  layer(w, h, paint) {
    const c = document.createElement('canvas');
    c.width = w + this.PAD * 2;
    c.height = h + this.PAD * 2;
    const g = c.getContext('2d');
    g.translate(this.PAD, this.PAD);
    paint(g);
    return c;
  },

  makeGlow(rgb) {  // shadowBlur 대신 쓰는 빛 번짐 이미지
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, `rgba(${rgb},0.8)`);
    r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    return c;
  },

  random(seed) {  // 매번 같은 배경이 나오는 난수
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  },

  paintSky(c, w, h) {
    const P = this.PAD;
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, PALETTE.black);
    grad.addColorStop(0.55, '#0b151c');
    grad.addColorStop(1, PALETTE.navy);
    c.fillStyle = grad;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);

    const rnd = this.random(7);
    c.fillStyle = PALETTE.white;
    for (let i = 0; i < 90; i++) {
      c.globalAlpha = 0.2 + rnd() * 0.6;
      const s = rnd() < 0.1 ? 3 : 1.5;
      c.fillRect(rnd() * w, rnd() * h * 0.6, s, s);
    }
    c.globalAlpha = 1;
    c.beginPath();  // 달
    c.arc(480, 92, 40, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#cfd3da';
    for (const [x, y, r] of [[467, 81, 9], [492, 103, 6], [486, 71, 4]]) {
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
  },

  paintCity(c, w, h) {
    const rnd = this.random(31);
    // 먼 건물 -> 가까운 건물
    for (const [color, base, lit] of [['#132530', 300, 0.10], [PALETTE.navy, 390, 0.16]]) {
      for (let x = -this.PAD; x < w + this.PAD;) {
        const bw = 50 + rnd() * 70, top = base + rnd() * 100;
        c.fillStyle = color;
        c.fillRect(x, top, bw, h + this.PAD - top);
        if (rnd() < 0.4) c.fillRect(x + bw / 2 - 2, top - 24, 4, 24);  // 안테나
        for (let wy = top + 12; wy < h; wy += 20) {
          for (let wx = x + 10; wx < x + bw - 12; wx += 18) {
            if (rnd() < lit) {
              c.fillStyle = PALETTE.orange;
              c.globalAlpha = 0.55;
              c.fillRect(wx, wy, 7, 9);
              c.globalAlpha = 1;
            }
          }
        }
        x += bw + 4;
      }
    }
    this.paintCrane(c, 60, 560, 300, 1);
    this.paintCrane(c, 900, 560, 340, -1);
  },

  paintCrane(c, x, bottom, height, dir) {
    const top = bottom - height;
    c.strokeStyle = '#1a2e3a';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(x - 10, bottom); c.lineTo(x - 10, top);
    c.moveTo(x + 10, bottom); c.lineTo(x + 10, top);
    for (let y = bottom; y > top + 20; y -= 24) {
      c.moveTo(x - 10, y); c.lineTo(x + 10, y - 24);
    }
    c.moveTo(x - dir * 45, top); c.lineTo(x + dir * 170, top);
    c.moveTo(x, top - 40); c.lineTo(x + dir * 170, top);
    c.moveTo(x, top - 40); c.lineTo(x - dir * 45, top);
    c.moveTo(x, top - 40); c.lineTo(x, top);
    c.moveTo(x + dir * 140, top); c.lineTo(x + dir * 140, top + 70);
    c.stroke();
    c.fillStyle = PALETTE.orange;
    c.fillRect(x + dir * 140 - 7, top + 70, 14, 8);
  },

  newEmber(y) {
    const { w, h } = this.map.bounds;
    return {
      x: Math.random() * w, y: y ?? h + 10,
      vy: 14 + Math.random() * 26, size: 1.5 + Math.random() * 2.5,
      phase: Math.random() * 6.28,
    };
  },

  update(dt) {
    this.time += dt;
    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      e.y -= e.vy * dt;
      e.x += Math.sin(this.time * 1.5 + e.phase) * 12 * dt;
      if (e.y < -10) this.embers[i] = this.newEmber();
    }
  },

  drawBackground(ctx, camera) {
    const { w, h } = this.map.bounds;
    const dx = camera.x - w / 2, dy = camera.y - h / 2;
    // 먼 층일수록 카메라를 많이 따라가 깊이감이 생김
    ctx.drawImage(this.sky, -this.PAD + dx * 0.15, -this.PAD + dy * 0.15);
    ctx.globalAlpha = 0.25;
    ctx.drawImage(this.moonGlow, 480 - 100 + dx * 0.15, 92 - 100 + dy * 0.15, 200, 200);
    ctx.globalAlpha = 1;
    ctx.drawImage(this.city, -this.PAD + dx * 0.06, -this.PAD + dy * 0.06);

    // 아래쪽 낙하 구역의 주황빛
    const pulse = 0.35 + Math.sin(this.time * 2) * 0.08;
    ctx.globalAlpha = pulse;
    for (let x = -100; x < w; x += 160) ctx.drawImage(this.glow, x, h - 60, 300, 150);
    ctx.globalAlpha = 1;

    ctx.fillStyle = PALETTE.orange;
    for (const e of this.embers) {
      ctx.globalAlpha = Math.min(0.8, e.y / h);
      ctx.fillRect(e.x, e.y, e.size, e.size);
    }
    ctx.globalAlpha = 1;
  },

  drawPlatforms(ctx) {
    this.map.platforms.forEach((p, i) => {
      this.drawLantern(ctx, p.x + 26, p.y + p.h, 26, i);
      this.drawLantern(ctx, p.x + p.w - 26, p.y + p.h, 40, i + 2);
      this.drawBeam(ctx, p);
    });
  },

  drawBeam(ctx, p) {  // 철골 발판 (윗면이 착지 지점)
    ctx.fillStyle = PALETTE.navy;
    ctx.fillRect(p.x, p.y, p.w, p.h + 4);
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(p.x, p.y, p.w, 6);
    ctx.fillStyle = PALETTE.orange;
    ctx.fillRect(p.x, p.y + 6, p.w, 4);
    for (let x = p.x + 12; x < p.x + p.w - 6; x += 24) {
      ctx.fillRect(x, p.y + 13, 4, 4);  // 리벳
    }
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.black;
    ctx.strokeRect(p.x, p.y, p.w, p.h + 4);
  },

  drawLantern(ctx, x, y, len, seed) {  // 흔들리는 작업등
    const sway = Math.sin(this.time * 1.6 + seed) * 4;
    const lx = x + sway, ly = y + len;
    ctx.strokeStyle = '#4a6578';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.globalAlpha = 0.5 + Math.sin(this.time * 7 + seed * 3) * 0.08;
    ctx.drawImage(this.glow, lx - 28, ly - 22, 56, 56);
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.orange;
    ctx.fillRect(lx - 6, ly, 12, 14);
    ctx.fillStyle = PALETTE.black;
    ctx.fillRect(lx - 8, ly - 2, 16, 4);
    ctx.fillRect(lx - 8, ly + 13, 16, 3);
  },
};
