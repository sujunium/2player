// effects.js  (보이는 것만 담당, 판정에는 영향 없음. 테두리 없이 투명도로 표현)
const ALPHA = { shield: 0.7, shard: 0.9, shot: 0.85, ult: 0.2, slash: 0.75, passive: 0.6 };

const Effects = {
  shards: [],
  slashes: [],
  pulses: [],
  bits: [],   // 먼지, 타격 불꽃
  MAX: 100,
  shakeReq: 0,  // 화면 흔들림 요청

  clear() { this.shards = []; this.slashes = []; this.pulses = []; this.bits = []; },

  slash(f) {
    const { type, sign } = f.attack;
    const angle = type === 'up' ? -Math.PI / 2
      : type === 'diag' ? (sign > 0 ? -Math.PI / 4 : -3 * Math.PI / 4)
      : (sign > 0 ? 0 : Math.PI);
    this.slashes.push({ f, angle, life: 0.15, max: 0.15 });
  },

  spark(x, y, color, sign) {
    for (let i = 0; i < 12 && this.bits.length < this.MAX; i++) {
      const a = (Math.random() - 0.5) * 2.2 + (sign > 0 ? 0 : Math.PI);
      const v = 160 + Math.random() * 260;
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 500,
        size: 3 + Math.random() * 4, color: i % 3 ? color : '#FE7F2D', life: 0.3, max: 0.3 });
    }
  },

  dust(x, y, count) {
    for (let i = 0; i < count && this.bits.length < this.MAX; i++) {
      const side = i % 2 ? 1 : -1;
      this.bits.push({ x: x + side * 10, y: y - 3, vx: side * (30 + Math.random() * 80),
        vy: -Math.random() * 40, g: 60, size: 3 + Math.random() * 5,
        color: '#EAECF0', life: 0.35, max: 0.35 });
    }
  },

  drawShot(ctx, s) {  // 꼬리가 있는 충격파
    const x = s.x + s.w / 2, y = s.y + s.h / 2;
    ctx.fillStyle = s.owner.color;
    for (let i = 3; i >= 0; i--) {
      ctx.globalAlpha = ALPHA.shot * (1 - i * 0.27);
      ctx.beginPath();
      ctx.ellipse(x - s.sign * i * 12, y, s.w / 2, s.h / 2 * (1 - i * 0.18), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  passive(f) {
    this.pulses.push({ f, life: 0.5, max: 0.5 });
  },

  hatch(ctx, x, y, w, h) {
    const gap = 6, slope = Math.tan(Math.PI / 3);
    const period = gap * slope;
    const offset = (performance.now() / 1000 * 18) % period;
    const top = y - period, bottom = y + h + period;
    const slant = (bottom - top) / slope;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = '#adb5bd';
    ctx.fillRect(x, y, w, h);
    ctx.beginPath();
    for (let px = x - slant - gap; px < x + w + gap; px += gap) {
      ctx.moveTo(px, bottom - offset);
      ctx.lineTo(px + slant, top - offset);
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#495057';
    ctx.stroke();
    ctx.restore();
  },

  shieldRing(ctx, f) {
    if (f.shield <= 0) return;
    const x = f.x, y = f.y - f.h / 2;
    const inner = f.h / 2, outer = inner + 10;
    ctx.save();
    ctx.globalAlpha = ALPHA.shield;
    ctx.beginPath();
    ctx.arc(x, y, outer, 0, Math.PI * 2);
    ctx.arc(x, y, inner, 0, Math.PI * 2);
    ctx.clip('evenodd');
    this.hatch(ctx, x - outer, y - outer, outer * 2, outer * 2);
    ctx.restore();
  },

  watch(f) {
    if (f.prevShield > 0 && f.shield <= 0) this.breakShield(f);
    f.prevShield = f.shield;
  },

  breakShield(f) {
    const count = 14;
    for (let i = 0; i < count && this.shards.length < this.MAX; i++) {
      const a = i / count * Math.PI * 2;
      const speed = 120 + Math.random() * 140;
      this.shards.push({
        x: f.x + Math.cos(a) * 36,
        y: f.y - f.h / 2 + Math.sin(a) * 36,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 60,
        rot: a, spin: (Math.random() - 0.5) * 14,
        size: 6 + Math.random() * 6,
        life: 0.5,
      });
    }
  },

  update(dt) {
    this.shards = this.shards.filter(s => {
      s.vy += 600 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.spin * dt;
      s.life -= dt;
      return s.life > 0;
    });
    this.bits = this.bits.filter(b => {
      b.vy += b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      return (b.life -= dt) > 0;
    });
    this.slashes = this.slashes.filter(s => (s.life -= dt) > 0);
    this.pulses = this.pulses.filter(s => (s.life -= dt) > 0);
  },

  draw(ctx) {
    ctx.save();
    for (const b of this.bits) {
      ctx.globalAlpha = b.life / b.max;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size);
    }
    for (const s of this.slashes) {  // 초승달 모양 베기
      const x = s.f.x, y = s.f.y - s.f.h / 2;
      ctx.globalAlpha = ALPHA.slash * s.life / s.max;
      ctx.fillStyle = s.f.color;
      ctx.beginPath();
      ctx.arc(x, y, 72, s.angle - 0.8, s.angle + 0.8);
      ctx.arc(x, y, 40, s.angle + 0.5, s.angle - 0.5, true);
      ctx.closePath();
      ctx.fill();
    }
    for (const p of this.pulses) {  // 특성 발동
      const t = 1 - p.life / p.max;
      const x = p.f.x, y = p.f.y - p.f.h / 2;
      ctx.globalAlpha = ALPHA.passive * (1 - t);
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.arc(x, y, 30 + 30 * t, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = '#ffd43b';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('쿨타임 감소', x, y - 44 - 16 * t);
    }
    for (const s of this.shards) {
      ctx.save();
      ctx.globalAlpha = ALPHA.shard * Math.min(1, s.life / 0.25);
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.beginPath();
      ctx.moveTo(0, -s.size);
      ctx.lineTo(s.size * 0.8, s.size * 0.6);
      ctx.lineTo(-s.size * 0.6, s.size * 0.4);
      ctx.closePath();
      ctx.fillStyle = '#adb5bd';
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  },
};
