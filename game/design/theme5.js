// theme5.js — 차원의 관문 그래픽. 판정에는 영향 없음. 색상 #1D356D, #52366F, #86396E, #C23E73
const GATE = { dark: '#1D356D', mid: '#52366F', accent: '#86396E', bright: '#C23E73', ink: '#110f24', gold: '#ffd166' };
// 같은 색 문끼리 이어진다
const GATE_PAIR = [
  { glow: '#ff5c9a', core: '#C23E73' },
  { glow: '#ffd166', core: '#c98a1c' },
];

const GateTheme = {
  PAD: 40,
  time: 0,
  map: null,

  init(map) {
    this.map = map;
    const { w, h } = map.bounds;
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.sky = document.createElement('canvas');  // 움직이지 않는 배경은 한 번만 그림
    this.sky.width = w + this.PAD * 2;
    this.sky.height = h + this.PAD * 2;
    const c = this.sky.getContext('2d');
    c.translate(this.PAD, this.PAD);
    this.paintSky(c, w, h, rnd);
    this.shards = Array.from({ length: 11 }, (_, i) => ({
      x: (i + rnd()) * (w / 11), y: 60 + rnd() * (h - 140), s: 8 + rnd() * 18, phase: rnd() * 6.28,
    }));
    this.motes = Array.from({ length: 36 }, () => ({
      a: rnd() * 6.28, r: 40 + rnd() * 320, speed: 25 + rnd() * 35,
    }));
  },

  paintSky(c, w, h, rnd) {
    const P = this.PAD;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0d1538');
    g.addColorStop(0.45, GATE.dark);
    g.addColorStop(0.8, GATE.mid);
    g.addColorStop(1, GATE.accent);
    c.fillStyle = g;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    const glow = c.createRadialGradient(w / 2, 230, 10, w / 2, 230, 330);
    glow.addColorStop(0, 'rgba(194,62,115,0.85)');
    glow.addColorStop(0.4, 'rgba(134,57,110,0.4)');
    glow.addColorStop(1, 'rgba(134,57,110,0)');
    c.fillStyle = glow;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    c.fillStyle = '#fff';
    for (let i = 0; i < 110; i++) {
      c.globalAlpha = 0.2 + rnd() * 0.6;
      const s = rnd() < 0.9 ? 2 : 3;
      c.fillRect(rnd() * w, rnd() * h * 0.8, s, s);
    }
    c.globalAlpha = 1;
    // 멀리 떠 있는 무너진 기둥
    c.fillStyle = 'rgba(13,21,56,0.6)';
    for (const [x, y, pw, ph] of [[40, 250, 46, 190], [315, 380, 34, 200], [610, 390, 34, 200], [878, 260, 46, 180]]) {
      c.fillRect(x, y, pw, ph);
      c.fillRect(x - 10, y - 14, pw + 20, 16);
      c.beginPath();
      c.moveTo(x, y + ph); c.lineTo(x + pw / 2, y + ph + 40); c.lineTo(x + pw, y + ph);
      c.fill();
    }
  },

  update(dt) {
    this.time += dt;
    for (const m of this.motes) {
      m.r -= m.speed * dt;      // 중앙 균열로 빨려 들어간다
      m.a += 0.35 * dt;
      if (m.r < 30) m.r = 340;
    }
  },

  drawBackground(ctx, camera) {
    const { w, h } = this.map.bounds;
    ctx.drawImage(this.sky, -this.PAD + (camera.x - w / 2) * 0.12, -this.PAD + (camera.y - h / 2) * 0.12);
    ctx.save();
    ctx.translate(w / 2, 230);
    // 중앙의 거대한 고리
    [[150, 10, 1, 0.3], [112, 4, -1.6, 0.4], [76, 2, 2.4, 0.5]].forEach(([r, lw, speed, alpha]) => {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ff9cc4';
      ctx.lineWidth = lw;
      for (let i = 0; i < 3; i++) {
        const a = this.time * 0.15 * speed + i * 2.094;
        ctx.beginPath();
        ctx.arc(0, 0, r, a, a + 1.6);
        ctx.stroke();
      }
    });
    ctx.fillStyle = '#ffd6e7';
    for (const m of this.motes) {
      ctx.globalAlpha = 0.7 * Math.min(1, (340 - m.r) / 80);
      ctx.fillRect(Math.cos(m.a) * m.r, Math.sin(m.a) * m.r * 0.7, 3, 3);
    }
    ctx.restore();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = GATE.accent;
    for (const s of this.shards) {  // 떠다니는 파편
      const y = s.y + Math.sin(this.time * 0.7 + s.phase) * 9;
      ctx.beginPath();
      ctx.moveTo(s.x, y - s.s); ctx.lineTo(s.x + s.s * 0.6, y);
      ctx.lineTo(s.x, y + s.s * 1.4); ctx.lineTo(s.x - s.s * 0.6, y);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  drawPlatforms(ctx) {
    for (const pt of this.map.portals ?? []) this.drawPortal(ctx, pt);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = GATE.ink;
    for (const p of this.map.platforms) {
      if (!p.floor) {  // 아래가 뾰족한 부유 석판
        ctx.fillStyle = GATE.mid;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + 4);
        ctx.lineTo(p.x + p.w, p.y + 4);
        ctx.lineTo(p.x + p.w * 0.8, p.y + p.h + 8);
        ctx.lineTo(p.x + p.w * 0.52, p.y + p.h + 22);
        ctx.lineTo(p.x + p.w * 0.22, p.y + p.h + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = GATE.accent;
      ctx.fillRect(p.x, p.y, p.w, p.floor ? p.h : 12);
      ctx.strokeRect(p.x, p.y, p.w, p.floor ? p.h : 12);
      ctx.fillStyle = '#ff9cc4';
      ctx.fillRect(p.x + 3, p.y + 1, p.w - 6, 4);  // 착지면
      ctx.fillStyle = GATE.gold;
      for (let x = p.x + 30; x < p.x + p.w - 20; x += 50) ctx.fillRect(x, p.y + 7, 10, 3);
    }
  },

  drawPortal(ctx, p) {
    const color = GATE_PAIR[this.map.portals.indexOf(p) % 2];
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2, rx = p.w / 2 - 4, ry = p.h / 2 - 4;
    const oval = (a, b) => { ctx.beginPath(); ctx.ellipse(cx, cy, a, b, 0, 0, Math.PI * 2); };
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.1 * Math.sin(this.time * 3);
    ctx.fillStyle = color.glow;
    oval(rx + 11, ry + 11); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color.core;
    oval(rx, ry); ctx.fill();
    ctx.lineWidth = 10; ctx.strokeStyle = GATE.ink; ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = color.glow; ctx.stroke();
    ctx.fillStyle = GATE.ink;
    oval(rx * 0.3, ry * 0.3); ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {  // 소용돌이
      const k = 0.48 + i * 0.18, a = this.time * (3 - i * 0.6) + i * 2;
      ctx.globalAlpha = 0.8 - i * 0.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * k, ry * k, 0, a, a + 2.2);
      ctx.stroke();
    }
    ctx.restore();
  },
};
