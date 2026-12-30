// map11.js — 클럽 (sin/cos로 좌우, 상하, 기울기가 바뀌는 발판)
const MAP11 = {
  name: '클럽',
  theme: 'club',
  bounds: { x: 0, y: 0, w: 960, h: 540 },
  platforms: [{ x: 0, y: 500, w: 960, h: 40, floor: true }],  // 엔진이 판정하는 고정 바닥
  spawns: [{ x: 160, y: 500 }, { x: 800, y: 500 }],
  camera: { minZoom: 1.0, maxZoom: 1.3 },

  EGG_CHANCE: 0.05,  // 가운데 화면(GIF)이 나올 확률
  eggOn: false,
  time: 0,
  round: 0,          // 전투를 새로 시작할 때마다 증가 (음악을 처음부터)

  // cx, cy: 윗면 중심 / ax, ay: 좌우, 상하 폭 / at: 최대 기울기(라디안) / w1: 이동 속도 / w2: 회전 속도
  // 오른쪽 발판(side: -1)은 왼쪽과 거울처럼 움직인다
  movers: [
    { bx: 230, by: 400, w: 170, ax: 45, ay: 24, at: 0.18, w1: 1.1, w2: 0.9, phase: 0, side: 1 },
    { bx: 730, by: 400, w: 170, ax: 45, ay: 24, at: 0.18, w1: 1.1, w2: 0.9, phase: 0, side: -1 },
    { bx: 480, by: 312, w: 200, ax: 95, ay: 18, at: 0.14, w1: 0.7, w2: 1.3, phase: 1.6, side: 1 },
    { bx: 250, by: 222, w: 150, ax: 55, ay: 22, at: 0.2, w1: 0.9, w2: 1.1, phase: 3.1, side: 1 },
    { bx: 710, by: 222, w: 150, ax: 55, ay: 22, at: 0.2, w1: 0.9, w2: 1.1, phase: 3.1, side: -1 },
  ],

  place(m) {
    m.cx = m.bx + m.side * m.ax * Math.cos(this.time * m.w1 + m.phase);
    m.cy = m.by + m.ay * Math.sin(this.time * m.w1 + m.phase);
    m.angle = m.side * m.at * Math.sin(this.time * m.w2 + m.phase);
  },

  // x 위치에서의 윗면 높이 (발판을 벗어나면 null)
  surface(m, x, halfFoot) {
    if (Math.abs(x - m.cx) > m.w / 2 * Math.cos(m.angle) + halfFoot) return null;
    return m.cy + (x - m.cx) * Math.tan(m.angle);
  },

  reset() {
    this.time = 0;
    this.round++;
    this.eggOn = Math.random() < this.EGG_CHANCE;
    this.movers.forEach(m => this.place(m));
  },

  // 발판을 움직인 뒤 착지와 올라타기를 처리한다 (엔진의 이동 처리 다음에 호출됨)
  update(players, dt = 1 / 60) {
    const before = this.movers.map(m => ({ ...m }));
    this.time += dt;
    this.movers.forEach(m => this.place(m));
    for (const f of players || []) {
      const foot = f.w * 0.35;
      const prevY = f.clubY ?? f.y;
      let ride = null;
      if (f.vy >= 0) {
        if (f.rider !== undefined && f.rider !== null) {  // 이미 타고 있으면 같이 이동
          const m = this.movers[f.rider];
          f.x = Math.max(f.w / 2, Math.min(this.bounds.w - f.w / 2, f.x + m.cx - before[f.rider].cx));
          if (this.surface(m, f.x, foot) !== null) ride = f.rider;
        }
        if (ride === null && !f.onGround) {  // 위에서 떨어지다가 윗면을 지나면 착지
          let best = Infinity;
          this.movers.forEach((m, i) => {
            const now = this.surface(m, f.x, foot);
            if (now === null) return;
            const old = this.surface(before[i], f.x, foot) ?? now;
            if (prevY <= old + 2 && f.y >= now && now < best) { best = now; ride = i; }
          });
        }
      }
      f.rider = ride;
      if (ride !== null) {
        f.y = this.surface(this.movers[ride], f.x, foot);
        f.vy = 0;
        f.onGround = true;
      }
      f.clubY = f.y;
    }
  },
};
