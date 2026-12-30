// theme6.js — 얼음 동굴 그래픽. 판정에는 영향 없음. 색상 #E4EEEA, #A9CDB8, #3E8E7E, #123B36
const ICE = { light: '#E4EEEA', mint: '#A9CDB8', teal: '#3E8E7E', dark: '#123B36', ink: '#08201d' };

const IceTheme = {
  PAD: 40,
  time: 0,
  map: null,

  init(map) {
    this.map = map;
    const { w, h } = map.bounds;
    let seed = 23;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.sky = document.createElement('canvas');
    this.sky.width = w + this.PAD * 2;
    this.sky.height = h + this.PAD * 2;
    const c = this.sky.getContext('2d');
    c.translate(this.PAD, this.PAD);
    this.paintCave(c, w, h, rnd);
    this.flakes = Array.from({ length: 40 }, () => ({
      x: rnd() * w, y: rnd() * h, r: 1 + rnd() * 2, vy: 18 + rnd() * 30, phase: rnd() * 6.28,
    }));
  },

  // 뾰족한 삼각형 (len이 음수면 위로 솟는다)
  spike(c, x, y, half, len) {
    c.beginPath();
    c.moveTo(x - half, y); c.lineTo(x, y + len); c.lineTo(x + half, y);
    c.fill();
  },

  paintCave(c, w, h, rnd) {
    const P = this.PAD;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, ICE.dark);
    g.addColorStop(0.7, ICE.teal);
    g.addColorStop(1, ICE.dark);
    c.fillStyle = g;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    const light = c.createRadialGradient(w / 2, 200, 10, w / 2, 200, 300);  // 동굴 밖에서 드는 빛
    light.addColorStop(0, 'rgba(228,238,234,0.9)');
    light.addColorStop(0.45, 'rgba(169,205,184,0.45)');
    light.addColorStop(1, 'rgba(169,205,184,0)');
    c.fillStyle = light;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    // 뒤쪽 얼음 기둥
    c.fillStyle = 'rgba(169,205,184,0.3)';
    for (let i = 0; i < 9; i++) this.spike(c, (i + rnd()) * (w / 9), h, 30 + rnd() * 35, -(110 + rnd() * 190));
    // 양옆 동굴 벽
    c.fillStyle = 'rgba(8,32,29,0.75)';
    for (const [edge, dir] of [[-P, 1], [w + P, -1]]) {
      c.beginPath();
      c.moveTo(edge, -P);
      for (let y = -P; y <= h + P; y += 62) c.lineTo(edge + dir * (P + 15 + rnd() * 55), y);
      c.lineTo(edge, h + P);
      c.fill();
    }
    // 천장과 종유석
    c.fillStyle = ICE.ink;
    c.fillRect(-P, -P, w + P * 2, P + 14);
    for (let x = 0; x < w; x += 44) this.spike(c, x + rnd() * 20, 12, 16 + rnd() * 12, 22 + rnd() * 62);
  },

  update(dt) {
    this.time += dt;
    const { w, h } = this.map.bounds;
    for (const f of this.flakes) {
      f.y += f.vy * dt;
      f.x += Math.sin(this.time + f.phase) * 8 * dt;
      if (f.y > h + 10) { f.y = -10; f.x = Math.random() * w; }
    }
  },

  drawBackground(ctx, camera) {
    const { w, h } = this.map.bounds;
    ctx.drawImage(this.sky, -this.PAD + (camera.x - w / 2) * 0.12, -this.PAD + (camera.y - h / 2) * 0.12);
    ctx.fillStyle = ICE.light;
    ctx.globalAlpha = 0.6;
    for (const f of this.flakes) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  drawPlatforms(ctx) {
    ctx.lineJoin = 'round';
    for (const p of this.map.platforms) {
      if (p.sinkable) this.drawFloe(ctx, p);
      else this.drawLedge(ctx, p);
    }
    this.drawWater(ctx);
  },

  drawLedge(ctx, p) {
    ctx.fillStyle = p.ice ? ICE.light : ICE.dark;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = p.ice ? '#fff' : ICE.light;
    ctx.fillRect(p.x, p.y, p.w, 6);  // 착지면
    if (p.ice) {  // 미끄러운 윤기
      ctx.fillStyle = ICE.mint;
      for (let x = p.x + 30; x < p.x + p.w - 30; x += 55) {
        ctx.beginPath();
        ctx.moveTo(x, p.y + p.h); ctx.lineTo(x + 12, p.y + 6); ctx.lineTo(x + 24, p.y + 6); ctx.lineTo(x + 12, p.y + p.h);
        ctx.fill();
      }
    }
    ctx.lineWidth = 4;
    ctx.strokeStyle = ICE.ink;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = ICE.mint;  // 고드름
    for (let x = p.x + 18, i = 0; x < p.x + p.w - 10; x += 34, i++) this.spike(ctx, x, p.y + p.h + 2, 7, 10 + (i * 7) % 16);
  },

  drawFloe(ctx, p) {
    if (p.broken > 0) {  // 깨진 자리의 얼음 조각. 다시 떠오르기 직전에는 깜빡인다
      if (p.broken < 1 && Math.sin(this.time * 18) < 0) return;
      ctx.fillStyle = ICE.light;
      for (let i = 0; i < 4; i++) {
        const x = p.x + p.w * (0.15 + i * 0.23);
        ctx.fillRect(x, this.map.waterY + Math.sin(this.time * 3 + i) * 3, 14, 7);
      }
      return;
    }
    const shake = p.standTime > 0.4 ? Math.sin(this.time * 50) * 2 : 0;  // 가라앉기 직전 경고
    const x = p.x + shake;
    ctx.fillStyle = ICE.mint;
    ctx.beginPath();
    ctx.moveTo(x, p.y);
    ctx.lineTo(x + p.w, p.y);
    ctx.lineTo(x + p.w - 8, p.y + 26);
    ctx.lineTo(x + p.w * 0.7, p.y + 40);
    ctx.lineTo(x + p.w * 0.4, p.y + 30);
    ctx.lineTo(x + 12, p.y + 36);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = ICE.ink;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + 2, p.y + 2, p.w - 4, 8);
    if (p.standTime > 0.4) {  // 금이 감
      ctx.lineWidth = 2;
      ctx.strokeStyle = ICE.dark;
      ctx.beginPath();
      ctx.moveTo(x + p.w * 0.5, p.y + 3);
      ctx.lineTo(x + p.w * 0.43, p.y + 14);
      ctx.lineTo(x + p.w * 0.54, p.y + 21);
      ctx.lineTo(x + p.w * 0.47, p.y + 33);
      ctx.stroke();
    }
  },

  drawWater(ctx) {
    const { w, h } = this.map.bounds, top = this.map.waterY;
    ctx.beginPath();
    ctx.moveTo(-this.PAD, h + this.PAD);
    for (let x = -this.PAD; x <= w + this.PAD; x += 24) ctx.lineTo(x, top + Math.sin(x * 0.04 + this.time * 2) * 4);
    ctx.lineTo(w + this.PAD, h + this.PAD);
    ctx.fillStyle = 'rgba(62,142,126,0.7)';
    ctx.fill();
  },
};
