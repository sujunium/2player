// theme9.js — 네온 도시 그래픽. 판정에는 영향 없음. 색은 map.palette를 따른다
const NeonTheme = {
  PAD: 40,
  time: 0,
  map: null,
  painted: null,  // 지금 배경에 칠해진 색 조합

  init(map) {
    this.map = map;
    this.painted = null;
    const { w, h } = map.bounds;
    this.sky = document.createElement('canvas');
    this.sky.width = w + this.PAD * 2;
    this.sky.height = h + this.PAD * 2;
    this.rain = Array.from({ length: 60 }, () => ({
      x: Math.random() * (w + 100), y: Math.random() * h, v: 320 + Math.random() * 220,
    }));
    this.cars = [
      { x: 100, y: 95, v: 90 }, { x: 700, y: 150, v: -130 }, { x: 420, y: 60, v: 60 },
    ];
  },

  // 색 조합이 바뀌었을 때만 배경을 다시 그린다
  paint() {
    const col = this.map.palette, { w, h } = this.map.bounds, P = this.PAD;
    const c = this.sky.getContext('2d');
    let seed = 41;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    c.setTransform(1, 0, 0, 1, P, P);
    c.globalAlpha = 1;
    c.fillStyle = col.sky;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    const g = c.createLinearGradient(0, 80, 0, h);  // 도시 불빛이 번진 하늘
    g.addColorStop(0, col.sky + '00');
    g.addColorStop(1, col.main + 'aa');
    c.fillStyle = g;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    c.fillStyle = col.light;  // 달
    c.beginPath(); c.arc(760, 105, 46, 0, Math.PI * 2); c.fill();

    // 뒤쪽(흐림)과 앞쪽(진함) 두 겹의 빌딩
    for (const layer of [{ top: 170, range: 130, wide: 80, alpha: 0.35 }, { top: 290, range: 120, wide: 110, alpha: 0.6 }]) {
      for (let x = -P; x < w + P;) {
        const bw = layer.wide * (0.6 + rnd() * 0.7), y = layer.top + rnd() * layer.range;
        c.globalAlpha = 1;
        c.fillStyle = '#07070f';
        c.fillRect(x, y, bw, h + P - y);
        c.globalAlpha = layer.alpha;
        c.fillStyle = col.main;
        c.fillRect(x, y, bw, 4);          // 옥상 테두리
        c.fillRect(x, y, 3, h + P - y);
        for (let wy = y + 14; wy < h; wy += 20) {
          for (let wx = x + 10; wx < x + bw - 12; wx += 18) {
            const r = rnd();
            if (r > 0.3) continue;
            c.fillStyle = r < 0.2 ? col.light : col.sub;
            c.fillRect(wx, wy, 7, 9);
          }
        }
        x += bw + 6;
      }
    }
    c.globalAlpha = 1;
    this.painted = col;
  },

  update(dt) {
    this.time += dt;
    const { w, h } = this.map.bounds;
    for (const d of this.rain) {
      d.y += d.v * dt;
      d.x -= d.v * 0.18 * dt;
      if (d.y > h) { d.y = -20; d.x = Math.random() * (w + 100); }
    }
    for (const car of this.cars) {
      car.x = ((car.x + car.v * dt + 100) % (w + 200) + w + 200) % (w + 200) - 100;
    }
  },

  // 네온관: 넓고 흐린 빛 + 색 선 + 흰 심
  neon(ctx, color, path, alpha = 1) {
    for (const [width, style, a] of [[12, color, 0.25], [5, color, 1], [1.5, '#fff', 0.8]]) {
      ctx.globalAlpha = a * alpha;
      ctx.lineWidth = width;
      ctx.strokeStyle = style;
      ctx.beginPath();
      path();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },

  // 간판: [x, y, 너비, 높이, 모양]
  SIGNS: [[50, 120, 70, 130, 'bars'], [235, 185, 110, 50, 'arrow'], [600, 200, 66, 66, 'ring'], [860, 140, 60, 150, 'bars']],

  drawSigns(ctx) {
    const col = this.map.palette;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    this.SIGNS.forEach(([x, y, w, h, kind], i) => {
      // 가끔 지직거리며 어두워짐
      const alpha = Math.sin(this.time * 1.7 + i * 2.3) > 0.96 && Math.sin(this.time * 30) > 0 ? 0.3 : 1;
      const color = i % 2 ? col.sub : col.main;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(x, y, w, h);
      this.neon(ctx, color, () => ctx.rect(x, y, w, h), alpha);
      this.neon(ctx, col.light, () => {
        if (kind === 'ring') {
          ctx.arc(x + w / 2, y + h / 2, w * 0.28, 0, Math.PI * 2);
        } else if (kind === 'arrow') {
          for (let k = 0; k < 3; k++) {
            const ax = x + 22 + k * 28;
            ctx.moveTo(ax, y + 12); ctx.lineTo(ax + 14, y + h / 2); ctx.lineTo(ax, y + h - 12);
          }
        } else {
          for (let k = 1; k < 5; k++) {
            const by = y + (h / 5) * k;
            ctx.moveTo(x + 16, by); ctx.lineTo(x + w - 16 - (k % 2) * 14, by);
          }
        }
      }, alpha);
    });
  },

  drawBackground(ctx, camera) {
    if (this.painted !== this.map.palette) this.paint();
    const { w, h } = this.map.bounds, col = this.map.palette;
    ctx.drawImage(this.sky, -this.PAD + (camera.x - w / 2) * 0.12, -this.PAD + (camera.y - h / 2) * 0.12);
    for (const car of this.cars) {  // 날아다니는 차의 불빛 꼬리
      const tail = car.v > 0 ? -46 : 46;
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = col.sub;
      ctx.fillRect(Math.min(car.x, car.x + tail), car.y, 46, 2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = col.light;
      ctx.fillRect(car.x - 4, car.y - 2, 9, 6);
    }
    this.drawSigns(ctx);
    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = col.light;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of this.rain) { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 3, d.y + 16); }
    ctx.stroke();
    ctx.globalAlpha = 1;
  },

  drawPlatforms(ctx) {
    const col = this.map.palette;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    for (const p of this.map.platforms) {
      ctx.fillStyle = '#10101c';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#000';
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      this.neon(ctx, col.sub, () => { ctx.moveTo(p.x, p.y + 2); ctx.lineTo(p.x + p.w, p.y + 2); });  // 착지면
      ctx.fillStyle = col.light;
      for (let x = p.x + 14; x < p.x + p.w - 14; x += 34) ctx.fillRect(x, p.y + 8, 14, 3);
    }
  },
};
