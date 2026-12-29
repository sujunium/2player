// theme2.js — 꿈나라 그래픽. Theme와 같은 메서드를 제공한다. 판정에는 영향 없음
const DREAM = { mint: '#98E4D4', blue: '#8BBDE4', purple: '#A980FA', pink: '#FF7BE1', night: '#2b1f55' };

const DreamTheme = {
  PAD: 40,
  time: 0,
  map: null,

  init(map) {
    this.map = map;
    const { w, h } = map.bounds;
    this.sky = document.createElement('canvas');  // 정적인 배경은 한 번만 그림
    this.sky.width = w + this.PAD * 2;
    this.sky.height = h + this.PAD * 2;
    const c = this.sky.getContext('2d');
    c.translate(this.PAD, this.PAD);
    this.paintSky(c, w, h);
    this.bubbles = Array.from({ length: 22 }, () => this.newBubble(Math.random() * h));
    this.stars = Array.from({ length: 36 }, () => ({
      x: Math.random() * w, y: Math.random() * h * 0.7,
      r: 2 + Math.random() * 4, phase: Math.random() * 6.28,
    }));
  },

  paintSky(c, w, h) {
    const P = this.PAD;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, DREAM.night);
    g.addColorStop(0.35, '#6a4fb8');
    g.addColorStop(0.6, DREAM.purple);
    g.addColorStop(0.8, DREAM.blue);
    g.addColorStop(1, DREAM.mint);
    c.fillStyle = g;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);

    // 오로라 띠
    c.globalAlpha = 0.16;
    c.lineWidth = 46;
    for (const [color, y] of [[DREAM.pink, 150], [DREAM.mint, 215]]) {
      c.strokeStyle = color;
      c.beginPath();
      c.moveTo(-P, y);
      c.bezierCurveTo(w * 0.3, y - 90, w * 0.65, y + 90, w + P, y - 30);
      c.stroke();
    }
    c.globalAlpha = 1;

    // 초승달
    c.fillStyle = '#fff4fd';
    c.beginPath(); c.arc(480, 82, 38, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#46347f';
    c.beginPath(); c.arc(498, 70, 34, 0, Math.PI * 2); c.fill();

    // 먼 구름
    for (const [x, y, s, color, a] of [
      [120, 390, 1.6, DREAM.pink, 0.35], [820, 370, 1.9, DREAM.pink, 0.3],
      [300, 520, 2.4, '#ffffff', 0.45], [700, 530, 2.6, '#ffffff', 0.4],
      [40, 505, 2.0, '#ffffff', 0.5], [930, 500, 2.1, '#ffffff', 0.5],
    ]) {
      c.globalAlpha = a;
      this.puff(c, x, y, s, color);
    }
    c.globalAlpha = 1;
  },

  puff(c, x, y, s, color) {
    c.fillStyle = color;
    c.beginPath();
    for (const [dx, dy, r] of [[-38, 6, 22], [-12, -8, 30], [22, -2, 26], [44, 8, 18]]) {
      c.moveTo(x + dx * s + r * s, y + dy * s);
      c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
    }
    c.fill();
  },

  newBubble(y) {
    const { w, h } = this.map.bounds;
    return {
      x: Math.random() * w, y: y ?? h + 20, r: 3 + Math.random() * 9,
      vy: 10 + Math.random() * 22, phase: Math.random() * 6.28,
      color: Math.random() < 0.5 ? DREAM.pink : DREAM.mint,
    };
  },

  update(dt) {
    this.time += dt;
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      b.y -= b.vy * dt;
      b.x += Math.sin(this.time + b.phase) * 10 * dt;
      if (b.y < -20) this.bubbles[i] = this.newBubble();
    }
  },

  drawBackground(ctx, camera) {
    const { w, h } = this.map.bounds;
    ctx.drawImage(this.sky, -this.PAD + (camera.x - w / 2) * 0.12, -this.PAD + (camera.y - h / 2) * 0.12);

    ctx.fillStyle = '#ffffff';
    for (const s of this.stars) {  // 반짝이는 네 꼭지 별
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(this.time * 1.4 + s.phase));
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - s.r);
      ctx.quadraticCurveTo(s.x, s.y, s.x + s.r, s.y);
      ctx.quadraticCurveTo(s.x, s.y, s.x, s.y + s.r);
      ctx.quadraticCurveTo(s.x, s.y, s.x - s.r, s.y);
      ctx.quadraticCurveTo(s.x, s.y, s.x, s.y - s.r);
      ctx.fill();
    }
    for (const b of this.bubbles) {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  drawPlatforms(ctx) {
    this.map.platforms.forEach((p, i) => this.drawCloud(ctx, p, i));
  },

  // 구름 발판: 윗면은 평평하게(착지 지점), 아랫면만 몽실몽실하게
  drawCloud(ctx, p, i) {
    const n = Math.round(p.w / 34);
    const step = p.w / n;
    const shape = (grow, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(p.x - grow, p.y - grow, p.w + grow * 2, p.h + grow * 2);
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const x = p.x + step * (k + 0.5);
        const r = (k % 2 ? 13 : 17) + grow;
        ctx.moveTo(x + r, p.y + p.h - 2);
        ctx.arc(x, p.y + p.h - 2, r, 0, Math.PI);
      }
      ctx.fill();
    };
    shape(3, DREAM.night);  // 외곽선
    shape(0, '#fff4fd');
    ctx.fillStyle = i % 2 ? DREAM.mint : DREAM.pink;
    ctx.fillRect(p.x, p.y, p.w, 6);

    // 발판 아래에 매달려 흔들리는 별
    const x = p.x + p.w / 2 + Math.sin(this.time * 1.3 + i) * 5, y = p.y + p.h + 40;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(p.x + p.w / 2, p.y + p.h + 12); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = DREAM.pink;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 4 : 9;
      ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + 8 + Math.sin(a) * r);
    }
    ctx.fill();
  },
};
