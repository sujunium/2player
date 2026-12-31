// effects.js  (보이는 것만 담당, 판정에는 영향 없음. 테두리 없이 투명도로 표현)
const ALPHA = { shield: 0.7, shard: 0.9, shot: 0.85, ult: 0.2, slash: 0.75, passive: 0.6 };

const Effects = {
  shards: [],
  slashes: [],
  pulses: [],
  bits: [],   // 먼지, 타격 불꽃
  rings: [],  // 충격파 링
  flashes: [], // 타격 십자 섬광
  glows: [],  // 가산 혼합(lighter) 빛 번짐
  shockwaves: [], // 강한 충격파 + 왜곡 링
  _glowCache: {},
  MAX: 140,
  shakeReq: 0,  // 화면 흔들림 요청
  hitstop: 0,   // 타격 경직(초)
  hitstopCd: 0, // 연속 경직 방지 쿨타임

  clear() {
    this.shards = [];
    this.slashes = [];
    this.pulses = [];
    this.bits = [];
    this.rings = [];
    this.flashes = [];
    this.glows = [];
    this.shockwaves = [];
    this.hitstop = 0;
    this.hitstopCd = 0;
  },

  // shadowBlur 대신 미리 만들어 캐싱하는 원형 글로우 이미지
  getGlow(color = '#FFFFFF') {
    if (this._glowCache[color]) return this._glowCache[color];
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, color);
    r.addColorStop(0.35, color);
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.85;
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    this._glowCache[color] = c;
    return c;
  },

  ring(x, y, color = '#FFFFFF', maxR = 64, life = 0.24, width = 5) {
    if (this.rings.length > 24) this.rings.shift();
    this.rings.push({ x, y, color, maxR, width, life, max: life });
  },

  // 큰 충격용 다중 충격파 + 왜곡 링
  shockwave(x, y, opts = {}) {
    if (this.shockwaves.length > 8) this.shockwaves.shift();
    const life = opts.life ?? 0.5;
    this.shockwaves.push({
      x, y,
      maxR: opts.maxR ?? 360,
      width: opts.width ?? 18,
      color: opts.color ?? '#FFFFFF',
      life, max: life,
    });
  },

  crossFlash(x, y, color = '#FFFFFF', size = 54, life = 0.14) {
    if (this.flashes.length > 20) this.flashes.shift();
    this.flashes.push({ x, y, color, size, angle: (Math.random() - 0.5) * 0.6, life, max: life });
  },

  glowBurst(x, y, color = '#FFFFFF', radius = 64, life = 0.2, alpha = 0.85) {
    if (this.glows.length > 24) this.glows.shift();
    this.glows.push({ x, y, color, radius, alpha, life, max: life });
  },

  requestHitstop(dur) {
    if (this.hitstopCd > 0) return;
    this.hitstop = Math.max(this.hitstop, dur);
    this.hitstopCd = 0.14;
  },

  // 모든 챔피언의 피해/보호막 흡수를 한 곳에서 받아 타격 연출을 발동
  onHit(target, hpLoss, absorbed, opts = {}) {
    const total = hpLoss + absorbed;
    if (total < 0.5) return;

    const crit = !!opts.crit;
    const shieldOnly = hpLoss < 0.05 && absorbed > 0.05;
    const x = target.x;
    const y = target.y - target.h / 2;
    const heavy = crit || total >= 10;
    const solid = total >= 6;
    const color = shieldOnly ? '#74C0FC' : (crit ? '#FFD43B' : (target.color || '#FF6B6B'));

    // 타격 플래시 & 스쿼시/스트레치
    target.hitFlash = Math.max(target.hitFlash ?? 0, heavy ? 0.11 : 0.08);
    target.hitSquash = Math.max(target.hitSquash ?? 0, heavy ? 1.0 : 0.65);

    // 충격파 링 + 가산 글로우
    const r = shieldOnly ? 48 : (heavy ? 88 : (solid ? 64 : 44));
    this.ring(x, y, shieldOnly ? '#A5D8FF' : '#FFFFFF', r, heavy ? 0.28 : 0.2, heavy ? 6 : 4);
    if (heavy || crit) {
      this.ring(x, y, color, r * 0.72, 0.22, 3);
    }
    this.glowBurst(x, y, color, heavy ? 86 : 56, heavy ? 0.24 : 0.16, heavy ? 0.9 : 0.65);

    if (solid || crit || shieldOnly) {
      this.crossFlash(x, y, '#FFFFFF', heavy ? 68 : 42, heavy ? 0.16 : 0.12);
    }

    // 강한 타격일수록 불꽃 추가
    const extra = heavy ? 10 : (solid ? 5 : 0);
    for (let i = 0; i < extra && this.bits.length < this.MAX; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (heavy ? 220 : 140) + Math.random() * 240;
      this.bits.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 460,
        size: (heavy ? 4 : 3) + Math.random() * 4,
        color: i % 2 ? '#FFFFFF' : color,
        life: 0.26 + Math.random() * 0.1, max: 0.36,
        diamond: true,
      });
    }

    // 화면 흔들림 & 히트스톱
    if (heavy) {
      this.shakeReq = Math.max(this.shakeReq, crit ? 7 : 5.5);
      this.requestHitstop(crit ? 0.055 : 0.042);
    } else if (solid) {
      this.shakeReq = Math.max(this.shakeReq, 3.2);
      this.requestHitstop(0.026);
    }
  },

  slash(f) {
    const { type, sign } = f.attack;
    const angle = type === 'up' ? -Math.PI / 2
      : type === 'diag' ? (sign > 0 ? -Math.PI / 4 : -3 * Math.PI / 4)
      : (sign > 0 ? 0 : Math.PI);
    this.slashes.push({ f, angle, life: 0.16, max: 0.16 });
  },

  spark(x, y, color, sign) {
    this.glowBurst(x, y, color, 58, 0.18, 0.75);
    this.ring(x, y, color, 52, 0.2, 3);
    for (let i = 0; i < 12 && this.bits.length < this.MAX; i++) {
      const a = (Math.random() - 0.5) * 2.2 + (sign > 0 ? 0 : Math.PI);
      const v = 160 + Math.random() * 280;
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 500,
        size: 3 + Math.random() * 4, color: i % 3 ? color : '#FFFFFF',
        life: 0.3, max: 0.3, diamond: i % 2 === 0 });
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

  // 처치 연출: 흰색으로 부풀었다가 뻥! 하고 터지는 효과
  deathPop(f) {
    const x = f.x;
    const y = f.y - f.h / 2;
    const color = f.color || '#FFFFFF';

    this.shakeReq = Math.max(this.shakeReq, 14);
    this.glowBurst(x, y, '#FFFFFF', 170, 0.38, 1.0);
    this.glowBurst(x, y, color, 130, 0.45, 0.85);
    this.crossFlash(x, y, '#FFFFFF', 140, 0.28);
    this.shockwave(x, y, { color: '#FFFFFF', maxR: 280, width: 22, life: 0.52 });
    this.ring(x, y, '#FFFFFF', 150, 0.36, 9);
    this.ring(x, y, color, 195, 0.44, 6);

    // 뻥! 하고 사방으로 튀는 흰색/팀색 파편과 불꽃
    for (let i = 0; i < 36 && this.bits.length < this.MAX; i++) {
      const a = (i / 36) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const v = 180 + Math.random() * 440;
      const isWhite = i % 3 !== 0;
      this.bits.push({
        x: x + Math.cos(a) * (Math.random() * 14),
        y: y + Math.sin(a) * (Math.random() * 14),
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 60,
        g: 420,
        size: 6 + Math.random() * 9,
        color: isWhite ? '#FFFFFF' : color,
        life: 0.48 + Math.random() * 0.35,
        max: 0.83,
        diamond: i % 2 === 0,
      });
    }
    for (let i = 0; i < 16 && this.shards.length < this.MAX; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 140 + Math.random() * 280;
      this.shards.push({
        x: x + Math.cos(a) * 18,
        y: y + Math.sin(a) * 18,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 120,
        rot: a, spin: (Math.random() - 0.5) * 18,
        size: 8 + Math.random() * 9,
        life: 0.65 + Math.random() * 0.25,
      });
    }
  },

  update(dt) {
    this.hitstopCd = Math.max(0, this.hitstopCd - dt);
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
    this.rings = this.rings.filter(r => (r.life -= dt) > 0);
    this.shockwaves = this.shockwaves.filter(sw => (sw.life -= dt) > 0);
    this.flashes = this.flashes.filter(fl => (fl.life -= dt) > 0);
    this.glows = this.glows.filter(gl => (gl.life -= dt) > 0);
  },

  draw(ctx) {
    ctx.save();
    // 1. 가산 혼합(lighter) 글로우 버스트
    if (this.glows.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const gl of this.glows) {
        const t = 1 - gl.life / gl.max;
        const r = gl.radius * (0.65 + 0.55 * t);
        ctx.globalAlpha = gl.alpha * (1 - t) * (1 - t);
        ctx.drawImage(this.getGlow(gl.color), gl.x - r, gl.y - r, r * 2, r * 2);
      }
      ctx.restore();
    }

    // 2. 일반 파티클 (먼지, 불꽃)
    for (const b of this.bits) {
      const a = b.life / b.max;
      ctx.globalAlpha = a;
      ctx.fillStyle = b.color;
      if (b.diamond) {
        const s = b.size * (0.5 + 0.5 * a);
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.beginPath();
        ctx.moveTo(s * 1.6, 0);
        ctx.lineTo(0, s * 0.55);
        ctx.lineTo(-s * 1.2, 0);
        ctx.lineTo(0, -s * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size);
      }
    }

    // 3. 초승달 모양 베기 + 가산 하이라이트
    for (const s of this.slashes) {
      const k = s.life / s.max;
      const x = s.f.x, y = s.f.y - s.f.h / 2;
      ctx.globalAlpha = ALPHA.slash * k;
      ctx.fillStyle = s.f.color;
      ctx.beginPath();
      ctx.arc(x, y, 74, s.angle - 0.85, s.angle + 0.85);
      ctx.arc(x, y, 38, s.angle + 0.5, s.angle - 0.5, true);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.65 * k;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x, y, 72, s.angle - 0.65, s.angle + 0.65);
      ctx.arc(x, y, 56, s.angle + 0.45, s.angle - 0.45, true);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 4. 충격파 링
    for (const r of this.rings) {
      const t = 1 - r.life / r.max;
      const ease = 1 - (1 - t) * (1 - t) * (1 - t);
      const rad = 10 + (r.maxR - 10) * ease;
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1, r.width * (1 - t * 0.75));
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4-1. 강한 충격파 + 왜곡 링 (이중 색수차 느낌 + 열기/압력파)
    if (this.shockwaves.length) {
      for (const sw of this.shockwaves) {
        const t = 1 - sw.life / sw.max;
        const ease = 1 - Math.pow(1 - t, 3);
        const rad = 18 + (sw.maxR - 18) * ease;
        const fade = (1 - t) * (1 - t);
        const w = Math.max(1.5, sw.width * (1 - t * 0.72));

        // 반투명 압력 왜곡 띠
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fade * 0.32;
        ctx.strokeStyle = '#74C0FC';
        ctx.lineWidth = w * 1.1;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, Math.max(1, rad - w * 0.45), 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = fade * 0.32;
        ctx.strokeStyle = '#FF6B6B';
        ctx.lineWidth = w * 0.9;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, rad + w * 0.45, 0, Math.PI * 2);
        ctx.stroke();

        // 메인 밝은 충격파 링
        ctx.globalAlpha = fade * 0.85;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = w * 0.55;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 뒤따르는 2차 여파 링
        if (t > 0.1) {
          const t2 = (t - 0.1) / 0.9;
          const rad2 = 12 + (sw.maxR * 0.72 - 12) * (1 - Math.pow(1 - t2, 2));
          ctx.globalAlpha = (1 - t2) * 0.4;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(1, w * 0.35 * (1 - t2));
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, rad2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // 5. 타격 십자 섬광 (lighter)
    if (this.flashes.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const fl of this.flashes) {
        const k = fl.life / fl.max;
        const len = fl.size * (1.25 - 0.35 * k);
        const w = 5 * k;
        ctx.save();
        ctx.translate(fl.x, fl.y);
        ctx.rotate(fl.angle);
        ctx.globalAlpha = k;
        ctx.fillStyle = fl.color;
        for (let i = 0; i < 2; i++) {
          ctx.beginPath();
          ctx.moveTo(len, 0);
          ctx.lineTo(0, w);
          ctx.lineTo(-len, 0);
          ctx.lineTo(0, -w);
          ctx.closePath();
          ctx.fill();
          ctx.rotate(Math.PI / 2);
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // 6. 특성 발동
    for (const p of this.pulses) {
      const t = 1 - p.life / p.max;
      const x = p.f.x, y = p.f.y - p.f.h / 2;
      ctx.globalAlpha = ALPHA.passive * (1 - t);
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.arc(x, y, 30 + 30 * t, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = '#ffd43b';
      ctx.font = 'bold 14px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('쿨타임 감소', x, y - 44 - 16 * t);
    }

    // 7. 보호막 파편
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
