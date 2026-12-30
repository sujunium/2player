// theme10.js — 톱니 공장 그래픽. 판정에는 영향 없음. 색상 #1F3123, #BE6C11, #CFAC7F, #F0DFC1
const GEAR = { dark: '#1F3123', rust: '#BE6C11', tan: '#CFAC7F', cream: '#F0DFC1', ink: '#10190f' };
const SMOKE_ALPHA = 0.3;  // 연기 투명도 (0~1)

const GearTheme = {
  PAD: 40,
  time: 0,
  map: null,

  // 뒤 배경의 맞물린 기어: [x, y, 반지름, 도는 속도 비율(음수는 반대 방향), 색]
  BACK: [
    [285, 190, 92, -1.5, '#4a4a2a'], [675, 190, 92, -1.5, '#4a4a2a'],
    [200, 95, 56, 2.4, '#5c4a24'], [760, 95, 56, 2.4, '#5c4a24'],
    [300, 420, 70, -2, '#384a2c'], [660, 420, 70, -2, '#384a2c'],
    [95, 280, 118, 1.1, '#2f4330'], [865, 280, 118, 1.1, '#2f4330'],
    [480, 60, 62, -2.2, '#5c4a24'],
  ],
  // 연기가 나오는 곳: [x, y]
  VENTS: [[62, 150], [898, 150], [250, 505], [705, 505], [480, 505]],

  init(map) {
    this.map = map;
    const { w, h } = map.bounds;
    let seed = 57;
    this.rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.wall = document.createElement('canvas');
    this.wall.width = w + this.PAD * 2;
    this.wall.height = h + this.PAD * 2;
    const c = this.wall.getContext('2d');
    c.translate(this.PAD, this.PAD);
    this.paintWall(c, w, h);
    this.shapes = new Map();
    this.puffs = [];
    this.spawn = 0;
    this.vent = 0;
  },

  // 녹 얼룩: 크기가 다른 점을 뭉쳐 찍는다
  rustSpot(c, x, y, r) {
    for (let i = 0; i < 16; i++) {
      c.globalAlpha = 0.25 + this.rnd() * 0.45;
      c.fillStyle = i % 3 ? GEAR.rust : '#7a3d0a';
      c.beginPath();
      c.arc(x + (this.rnd() - 0.5) * r * 1.8, y + (this.rnd() - 0.5) * r * 1.2, r * (0.08 + this.rnd() * 0.28), 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  },

  paintWall(c, w, h) {
    const P = this.PAD;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, GEAR.dark);
    g.addColorStop(0.65, '#3d4a2c');
    g.addColorStop(1, '#6e5126');
    c.fillStyle = g;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    // 철판 이음매와 리벳
    c.strokeStyle = 'rgba(16,25,15,0.5)';
    c.lineWidth = 3;
    for (let x = 0; x <= w; x += 160) { c.beginPath(); c.moveTo(x, -P); c.lineTo(x, h + P); c.stroke(); }
    for (let y = 40; y <= h; y += 150) { c.beginPath(); c.moveTo(-P, y); c.lineTo(w + P, y); c.stroke(); }
    c.fillStyle = 'rgba(207,172,127,0.35)';
    for (let x = 0; x <= w; x += 160) {
      for (let y = 10; y < h; y += 50) { c.beginPath(); c.arc(x + 9, y, 3, 0, Math.PI * 2); c.fill(); }
    }
    for (let i = 0; i < 26; i++) {  // 녹과 흘러내린 자국
      const x = this.rnd() * w, y = this.rnd() * h * 0.85;
      this.rustSpot(c, x, y, 7 + this.rnd() * 9);
      c.globalAlpha = 0.25;
      c.fillStyle = GEAR.rust;
      c.fillRect(x, y, 3 + this.rnd() * 4, 24 + this.rnd() * 60);
      c.globalAlpha = 1;
    }
    // 양옆 굴뚝 배관
    for (const [x, y] of [[62, 150], [898, 150]]) {
      for (const [dx, dy, pw, ph] of [[-22, 0, 44, h], [-30, 0, 60, 18], [-30, 150, 60, 18], [-30, 300, 60, 18]]) {
        c.fillStyle = '#76603c';
        c.fillRect(x + dx, y + dy, pw, ph);
        c.strokeStyle = GEAR.ink;
        c.lineWidth = 4;
        c.strokeRect(x + dx, y + dy, pw, ph);
      }
      for (let i = 0; i < 4; i++) this.rustSpot(c, x + (this.rnd() - 0.5) * 30, y + 40 + i * 90, 14);
    }
  },

  // 톱니 모양은 반지름별로 한 번만 만든다
  shape(r) {
    if (this.shapes.has(r)) return this.shapes.get(r);
    const body = new Path2D(), teeth = Math.round(r / 6), depth = 12;
    for (let i = 0; i < teeth; i++) {
      const step = Math.PI * 2 / teeth;
      [[0, r - depth], [0.2, r], [0.5, r], [0.7, r - depth]].forEach(([k, rr], j) => {
        const a = (i + k) * step;
        if (i === 0 && j === 0) body.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else body.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      });
    }
    body.closePath();
    // 녹: 가장자리 근처에 몇 군데 뭉친 잔 얼룩
    const rust = [];
    for (let n = 0; n < 4; n++) {
      const a = this.rnd() * 6.28, d = r * (0.55 + this.rnd() * 0.2);
      for (let k = 0; k < 14; k++) {
        rust.push([Math.cos(a) * d + (this.rnd() - 0.5) * r * 0.3, Math.sin(a) * d + (this.rnd() - 0.5) * r * 0.22,
          1 + this.rnd() * this.rnd() * r * 0.07]);
      }
    }
    const shape = { body, rust };
    this.shapes.set(r, shape);
    return shape;
  },

  gear(ctx, x, y, r, angle, color) {
    const { body, rust } = this.shape(r);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.fill(body);
    ctx.lineWidth = 5;
    ctx.strokeStyle = GEAR.ink;
    ctx.stroke(body);
    ctx.fillStyle = 'rgba(16,25,15,0.55)';  // 살 사이의 구멍
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.66, i * 1.2566 + 0.18, i * 1.2566 + 1.07);
      ctx.arc(0, 0, r * 0.3, i * 1.2566 + 1.07, i * 1.2566 + 0.18, true);
      ctx.fill();
    }
    ctx.fillStyle = GEAR.rust;
    ctx.globalAlpha = 0.6;
    for (const [rx, ry, rr] of rust) { ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = GEAR.tan;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  },

  update(dt) {
    this.time += dt;
    this.spawn -= dt;
    if (this.spawn <= 0) {
      this.spawn = 0.16;
      const [x, y] = this.VENTS[this.vent++ % this.VENTS.length];
      this.puffs.push({ x, y, age: 0, life: 2.2 + Math.random(), drift: (Math.random() - 0.5) * 26 });
    }
    for (const p of this.puffs) {
      p.age += dt;
      p.x += p.drift * dt;
      p.y -= 44 * dt;
    }
    this.puffs = this.puffs.filter(p => p.age < p.life);
  },

  drawBackground(ctx, camera) {
    const { w, h } = this.map.bounds, hub = this.map.hub;
    const turn = this.time * 0.18;
    ctx.drawImage(this.wall, -this.PAD + (camera.x - w / 2) * 0.12, -this.PAD + (camera.y - h / 2) * 0.12);
    for (const [x, y, r, speed, color] of this.BACK) this.gear(ctx, x, y, r, turn * speed, color);
    // 중앙 기어와 발판을 잇는 팔
    for (const p of this.map.platforms) {
      if (p.orbit === undefined) continue;
      for (const [width, color] of [[16, GEAR.ink], [9, '#8a6c40']]) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(hub.x, hub.y);
        ctx.lineTo(p.x + p.w / 2, p.y + 10);
        ctx.stroke();
      }
    }
    this.gear(ctx, hub.x, hub.y, 116, this.map.angle, '#8f6a34');
    this.gear(ctx, hub.x, hub.y, 52, -this.map.angle * 3, GEAR.tan);
  },

  drawSmoke(ctx) {
    ctx.fillStyle = GEAR.cream;
    for (const p of this.puffs) {
      const k = p.age / p.life;
      ctx.globalAlpha = SMOKE_ALPHA * Math.min(1, k * 5) * (1 - k);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9 + k * 26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  drawPlatforms(ctx) {
    this.drawSmoke(ctx);  // 캐릭터보다 뒤에 그려 시야를 가리지 않는다
    ctx.lineJoin = 'miter';
    for (const p of this.map.platforms) {
      ctx.fillStyle = '#8a6c40';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = GEAR.cream;
      ctx.fillRect(p.x, p.y, p.w, 5);  // 착지면
      ctx.fillStyle = GEAR.rust;
      for (let x = 18, i = 0; x < p.w - 20; x += 47, i++) ctx.fillRect(p.x + x, p.y + 5, 10 + (i * 7) % 14, 5 + (i * 3) % 6);
      ctx.fillStyle = GEAR.ink;
      for (let x = 9; x < p.w; x += 30) { ctx.beginPath(); ctx.arc(p.x + x, p.y + 11, 2.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.lineWidth = 4;
      ctx.strokeStyle = GEAR.ink;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    }
  },
};
