// map10.js — 톱니 공장 (중앙 기어를 따라 도는 발판)
const MAP10 = {
  name: '톱니 공장',
  theme: 'gear',
  bounds: { x: 0, y: 0, w: 960, h: 540 },
  // 중앙 기어: 발판이 도는 타원의 중심과 반지름, 한 바퀴 시간(초)
  hub: { x: 480, y: 300, rx: 270, ry: 130, period: 22 },
  angle: 0,
  platforms: [
    { x: 405, y: 300, w: 150, h: 16, axle: true },   // 기어 축 위의 고정 발판
    { x: 0, y: 0, w: 140, h: 16, orbit: 0 },
    { x: 0, y: 0, w: 140, h: 16, orbit: 1 },
    { x: 0, y: 0, w: 140, h: 16, orbit: 2 },
    { x: 0, y: 0, w: 140, h: 16, orbit: 3 },
    { x: 0, y: 510, w: 960, h: 30, floor: true },
  ],
  spawns: [{ x: 160, y: 510 }, { x: 800, y: 510 }],
  camera: { minZoom: 1.0, maxZoom: 1.3 },

  place(p) {
    const a = this.angle + p.orbit * Math.PI / 2;
    p.x = this.hub.x + Math.cos(a) * this.hub.rx - p.w / 2;
    p.y = this.hub.y + Math.sin(a) * this.hub.ry;
  },

  reset() {
    this.angle = 0;
    for (const p of this.platforms) if (p.orbit !== undefined) this.place(p);
  },

  // 발판을 돌리고, 위에 서 있는 캐릭터를 함께 옮긴다
  update(players, dt = 1 / 60) {
    this.angle += dt * Math.PI * 2 / this.hub.period;
    const carried = new Set();
    for (const p of this.platforms) {
      if (p.orbit === undefined) continue;
      const riders = (players || []).filter(f => !carried.has(f) && f.onGround && Math.abs(f.y - p.y) < 1 &&
        f.x + f.w / 2 > p.x && f.x - f.w / 2 < p.x + p.w);
      const oldX = p.x;
      this.place(p);
      for (const f of riders) {
        carried.add(f);
        f.x = Math.max(f.w / 2, Math.min(this.bounds.w - f.w / 2, f.x + p.x - oldX));
        f.y = p.y;
      }
    }
  },
};
