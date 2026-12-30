// theme4.js — 어비스 그래픽. 색상 #123458, #4E8D9C, #85C79A, #EDF7BD. 물고기와 물거품
const ABYSS = { deep: '#123458', mid: '#4E8D9C', light: '#85C79A', pale: '#EDF7BD' };

const AbyssTheme = {
  PAD: 40,
  time: 0,
  map: null,

  init(map) {
    this.map = map;
    const { w, h } = map.bounds;
    this.sky = document.createElement('canvas');
    this.sky.width = w + this.PAD * 2;
    this.sky.height = h + this.PAD * 2;
    const c = this.sky.getContext('2d');
    c.translate(this.PAD, this.PAD);
    this.paintSky(c, w, h);
    this.bubbles = Array.from({ length: 28 }, () => this.newBubble(Math.random() * h));
    this.fish = Array.from({ length: 12 }, () => this.newFish(Math.random() * w, Math.random() * h));
  },

  paintSky(c, w, h) {
    const P = this.PAD;
    const g = c.createLinearGradient(0, 0, h, 0); // 가로 그라데이션
    const gg = c.createLinearGradient(0, 0, 0, h);
    gg.addColorStop(0, ABYSS.deep);
    gg.addColorStop(0.4, ABYSS.mid);
    gg.addColorStop(0.75, ABYSS.light);
    gg.addColorStop(1, ABYSS.pale);
    c.fillStyle = gg;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);

    // 빛줄기
    c.globalAlpha = 0.08;
    c.fillStyle = ABYSS.pale;
    for (let i = 0; i < 6; i++) {
      const x = (i / 6) * w;
      c.beginPath();
      c.moveTo(x, -P);
      c.lineTo(x + 60, -P);
      c.lineTo(x - 40, h + P);
      c.lineTo(x - 100, h + P);
      c.closePath();
      c.fill();
    }
    c.globalAlpha = 1;
  },

  newBubble(y) {
    const { w, h } = this.map.bounds;
    return {
      x: Math.random() * w, y: y ?? h + 20, r: 2 + Math.random() * 6,
      vy: 15 + Math.random() * 25, phase: Math.random() * 6.28,
    };
  },

  newFish(x, y) {
    const { w, h } = this.map.bounds;
    return {
      x: x ?? Math.random() * w, y: y ?? Math.random() * h,
      vx: (Math.random() < 0.5 ? 1 : -1) * (20 + Math.random() * 40),
      phase: Math.random() * 6.28, size: 8 + Math.random() * 8,
      color: Math.random() < 0.5 ? ABYSS.light : ABYSS.pale,
    };
  },

  update(dt) {
    this.time += dt;
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      b.y -= b.vy * dt;
      b.x += Math.sin(this.time + b.phase) * 8 * dt;
      if (b.y < -20) this.bubbles[i] = this.newBubble();
    }
    const { w, h } = this.map.bounds;
    for (const f of this.fish) {
      f.x += f.vx * dt;
      f.y += Math.sin(this.time * 1.2 + f.phase) * 6 * dt;
      if (f.x < -40) { f.x = -40; f.vx = Math.abs(f.vx); }
      if (f.x > w + 40) { f.x = w + 40; f.vx = -Math.abs(f.vx); }
      f.y = Math.max(20, Math.min(h - 20, f.y));
    }
  },

  drawBackground(ctx, camera) {
    const { w, h } = this.map.bounds;
    ctx.drawImage(this.sky, -this.PAD + (camera.x - w / 2) * 0.12, -this.PAD + (camera.y - h / 2) * 0.12);

    // 물고기
    for (const f of this.fish) {
      ctx.save();
      ctx.translate(f.x, f.y);
      if (f.vx < 0) ctx.scale(-1, 1);
      ctx.fillStyle = f.color;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, f.size, f.size * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-f.size, 0);
      ctx.lineTo(-f.size * 1.8, -f.size * 0.6);
      ctx.lineTo(-f.size * 1.8, f.size * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // 물거품
    for (const b of this.bubbles) {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = ABYSS.pale;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },

  drawPlatforms(ctx) {
    this.map.platforms.forEach((p, i) => {
      ctx.fillStyle = ABYSS.mid;
      ctx.fillRect(p.x, p.y, p.w, p.h + 4);
      ctx.fillStyle = ABYSS.light;
      ctx.fillRect(p.x, p.y, p.w, 6);
      ctx.fillStyle = ABYSS.deep;
      ctx.fillRect(p.x, p.y + 6, p.w, 4);
      ctx.lineWidth = 2;
      ctx.strokeStyle = ABYSS.deep;
      ctx.strokeRect(p.x, p.y, p.w, p.h + 4);
    });
  },
};
