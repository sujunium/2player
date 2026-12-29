// theme3.js — 대나무 숲 그래픽. 판정에는 영향 없음
const BAMBOO = { deep: '#457A4C', mid: '#64B37C', light: '#93D486', pale: '#DCEFC4', dark: '#1f3d28' };

const BambooTheme = {
  time: 0,
  map: null,

  focus: 300,

  // 먼 층부터. move: 플레이어가 움직일 때 반대로 밀리는 비율, lift: 세로 이동 시 시차
  LAYERS: [
    { count: 22, width: 9,  color: '#457A4C', alpha: 0.28, move: 0.03, lift: 0.45 },
    { count: 13, width: 16, color: '#457A4C', alpha: 0.5,  move: 0.09, lift: 0.28 },
    { count: 7,  width: 28, color: '#2f5a37', alpha: 0.65, move: 0.18, lift: 0.12 },
  ],

  init(map) {
    this.map = map;
    this.focus = 300;
    const { w, h } = map.bounds;
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.layers = this.LAYERS.map((layer, n) => ({
      ...layer,
      stalks: Array.from({ length: layer.count }, (_, i) => ({
        x: (i + rnd() * 0.8) * ((w + 200) / layer.count) - 100,
        top: 850 + n * 60 + rnd() * 320,
        gap: 74 + rnd() * 34, phase: rnd() * 6.28,
      })),
    }));
    this.back = document.createElement('canvas');  // 하늘과 안개는 한 번만 그림
    this.back.width = w;
    this.back.height = h;
    this.paintSky(this.back.getContext('2d'), w, h);
    this.leaves = Array.from({ length: 30 }, () => ({
      x: Math.random() * w, y: Math.random() * 1000, v: 24 + Math.random() * 36,
      phase: Math.random() * 6.28, size: 6 + Math.random() * 6,
    }));
  },

  paintSky(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3f7fb5');        // 꼭대기: 하늘 (위에서 약 800px)
    g.addColorStop(500 / h, '#7fb8d9');
    g.addColorStop(850 / h, '#bfe3d8');
    g.addColorStop(1300 / h, BAMBOO.mid);  // 아래로 갈수록 깊은 숲
    g.addColorStop(1, BAMBOO.deep);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff6c9';             // 해
    c.beginPath(); c.arc(370, 130, 34, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [x, y, s] of [[100, 200, 1], [480, 270, 1.1], [240, 420, 0.8], [540, 520, 0.7]]) {
      c.beginPath();
      for (const [dx, dy, r] of [[-30, 6, 18], [-4, -6, 26], [28, 4, 20]]) {
        c.moveTo(x + (dx + r) * s, y + dy * s);
        c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
      }
      c.fill();
    }
    for (let y = 1500; y < h; y += 420) {  // 안개 띠
      const fog = c.createLinearGradient(0, y, 0, y + 160);
      fog.addColorStop(0, 'rgba(220,239,196,0)');
      fog.addColorStop(0.5, 'rgba(220,239,196,0.3)');
      fog.addColorStop(1, 'rgba(220,239,196,0)');
      c.fillStyle = fog;
      c.fillRect(0, y, w, 160);
    }
  },

  leaf(c, x, y, size, angle) {
    c.beginPath();
    c.ellipse(x, y, size, size * 0.24, angle, 0, Math.PI * 2);
    c.fill();
  },

  update(dt) {
    this.time += dt;
    this.focus += ((this.map.focusX ?? 300) - this.focus) * (1 - Math.exp(-5 * dt));
    for (const l of this.leaves) {
      l.y = (l.y + l.v * dt) % 1000;
      l.x += Math.sin(this.time * 1.3 + l.phase) * 26 * dt;
    }
  },

  // 화면에 보이는 부분만 그린다
  drawStalks(ctx, layer, view) {
    const shift = (300 - this.focus) * layer.move;
    const drop = (view.y) * layer.lift;  // 꼭대기에서는 0: 하늘이 트인다
    const bottom = view.y + view.h + 20;
    ctx.globalAlpha = layer.alpha;
    for (const s of layer.stalks) {
      const top = Math.max(s.top + drop * 0.15, view.y - 40);
      if (top > bottom) continue;
      const sway = Math.sin(this.time * 0.8 + s.phase) * layer.width * 0.12;
      const x = s.x + shift + sway;
      ctx.fillStyle = layer.color;
      ctx.fillRect(x, top, layer.width, bottom - top);
      const first = s.top + drop + Math.floor((top - s.top - drop) / s.gap) * s.gap;
      for (let y = first; y < bottom; y += s.gap) {
        if (y < top) continue;
        ctx.fillStyle = BAMBOO.pale;
        ctx.fillRect(x - 2, y, layer.width + 4, 3);  // 마디
        const k = Math.round((y - drop - s.top) / s.gap);
        if ((k + Math.floor(s.phase * 3)) % 3 === 0) {
          const dir = k % 2 ? -1 : 1, lx = x + layer.width / 2 + dir * (layer.width / 2 + 16);
          ctx.fillStyle = layer.color;
          for (const tilt of [0.2, 0.7]) this.leaf(ctx, lx, y + tilt * 18, 22, dir > 0 ? tilt : Math.PI - tilt);
        }
      }
    }
    ctx.globalAlpha = 1;
  },

  drawBackground(ctx, camera) {
    const view = camera.getView();
    ctx.drawImage(this.back, 0, 0);
    for (const layer of this.layers) this.drawStalks(ctx, layer, view);
    ctx.fillStyle = BAMBOO.pale;
    ctx.globalAlpha = 0.6;
    for (const l of this.leaves) {  // 흩날리는 잎 (화면을 따라 반복)
      const y = view.y + ((l.y - view.y * 0.5) % 1000 + 1000) % 1000 - 40;
      this.leaf(ctx, l.x, y, l.size, Math.sin(this.time * 2 + l.phase));
    }
    ctx.globalAlpha = 1;
  },

  drawPlatforms(ctx) {
    for (const p of this.map.platforms) {
      ctx.fillStyle = p.floor ? BAMBOO.dark : BAMBOO.light;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = p.summit ? '#ffe066' : BAMBOO.pale;
      ctx.fillRect(p.x, p.y, p.w, 6);  // 착지면
      if (!p.floor) {
        ctx.fillStyle = BAMBOO.deep;
        for (let x = p.x + 38; x < p.x + p.w - 10; x += 46) ctx.fillRect(x, p.y + 6, 4, p.h - 6);
      }
      ctx.lineWidth = 3;
      ctx.strokeStyle = BAMBOO.dark;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    }
  },
};
