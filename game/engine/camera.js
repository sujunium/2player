// camera.js
class Camera {
  constructor(cfg) {
    this.viewW = cfg.viewW;
    this.viewH = cfg.viewH;
    this.followSpeed = cfg.followSpeed ?? 6;
    this.zoomSpeed = cfg.zoomSpeed ?? 3;
    this.minZoom = cfg.minZoom ?? 0.6;
    this.maxZoom = cfg.maxZoom ?? 1.0;
    this.padX = cfg.padX ?? 200;
    this.padY = cfg.padY ?? 150;
    this.clampBottom = cfg.clampBottom ?? true;
    this.bounds = null;
    this.x = 0; this.y = 0; this.zoom = 1;
    this.shakeAmount = 0;
    this.zoomPunch = 0;
  }

  setBounds(b) { this.bounds = b; }

  shake(power) {
    this.shakeAmount = Math.max(this.shakeAmount, power);
    if (power >= 12) {
      this.zoomPunch = Math.max(this.zoomPunch, Math.min(0.08, (power - 10) * 0.0045));
    }
  }

  update(players, dt) {
    dt = Math.min(dt, 0.05);

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of players) {
      minX = Math.min(minX, p.x - p.w / 2);
      minY = Math.min(minY, p.y - p.h);
      maxX = Math.max(maxX, p.x + p.w / 2);
      maxY = Math.max(maxY, p.y);
    }

    const needW = (maxX - minX) + this.padX * 2;
    const needH = (maxY - minY) + this.padY * 2;
    let tz = Math.min(this.viewW / needW, this.viewH / needH);
    tz = Math.max(this.minZoom, Math.min(this.maxZoom, tz));

    let tx = (minX + maxX) / 2, ty = (minY + maxY) / 2;
    if (this.bounds) {
      const b = this.bounds;
      const halfW = this.viewW / (2 * tz);
      const halfH = this.viewH / (2 * tz);

      if (b.w <= halfW * 2) tx = b.x + b.w / 2;
      else tx = Math.max(b.x + halfW, Math.min(b.x + b.w - halfW, tx));

      if (b.h <= halfH * 2) ty = b.y + b.h / 2;
      else if (this.clampBottom) ty = Math.max(b.y + halfH, Math.min(b.y + b.h - halfH, ty));
      else ty = Math.max(b.y + halfH, ty);
    }

    const a = 1 - Math.exp(-this.followSpeed * dt);
    const az = 1 - Math.exp(-this.zoomSpeed * dt);
    this.x += (tx - this.x) * a;
    this.y += (ty - this.y) * a;
    this.zoom += (tz - this.zoom) * az;

    this.shakeAmount *= Math.exp(-6.5 * dt);
    if (this.shakeAmount < 0.1) this.shakeAmount = 0;
    this.zoomPunch *= Math.exp(-9 * dt);
    if (this.zoomPunch < 0.001) this.zoomPunch = 0;
  }

  apply(ctx) {
    const s = this.zoom * (1 + this.zoomPunch);
    const k = this.shakeAmount;
    const ox = k ? (Math.random() * 2 - 1) * k : 0;
    const oy = k ? (Math.random() * 2 - 1) * k : 0;
    const tilt = k >= 10 ? (Math.random() * 2 - 1) * Math.min(0.03, (k - 9) * 0.0018) : 0;
    if (tilt) {
      ctx.setTransform(1, 0, 0, 1, this.viewW / 2 + ox, this.viewH / 2 + oy);
      ctx.rotate(tilt);
      ctx.scale(s, s);
      ctx.translate(-this.x, -this.y);
    } else {
      ctx.setTransform(s, 0, 0, s,
        Math.round(this.viewW / 2 - this.x * s + ox),
        Math.round(this.viewH / 2 - this.y * s + oy));
    }
  }

  getView() {
    const halfW = this.viewW / (2 * this.zoom);
    const halfH = this.viewH / (2 * this.zoom);
    return { x: this.x - halfW, y: this.y - halfH, w: halfW * 2, h: halfH * 2 };
  }
}