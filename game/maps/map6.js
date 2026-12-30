// map6.js — 얼음 동굴 (올라서면 가라앉다 깨지는 유빙, 중앙은 얼음판)
const MAP6 = {
  name: '얼음 동굴',
  theme: 'ice',
  thumb: 'maps/map6.png',
  bounds: { x: 0, y: 0, w: 960, h: 540 },
  waterY: 496,  // 유빙이 이보다 깊이 잠기면 깨진다
  platforms: [
    { x: 400, y: 110, w: 160, h: 16 },
    { x: 170, y: 200, w: 180, h: 16 },
    { x: 610, y: 200, w: 180, h: 16 },
    { x: 340, y: 300, w: 280, h: 16, ice: true },
    { x: 40, y: 340, w: 170, h: 16 },
    { x: 750, y: 340, w: 170, h: 16 },
    { x: 90, y: 430, w: 150, h: 16, sinkable: true, baseY: 430 },
    { x: 300, y: 430, w: 140, h: 16, sinkable: true, baseY: 430 },
    { x: 520, y: 430, w: 140, h: 16, sinkable: true, baseY: 430 },
    { x: 720, y: 430, w: 150, h: 16, sinkable: true, baseY: 430 },
  ],
  spawns: [{ x: 125, y: 340 }, { x: 835, y: 340 }],
  camera: { minZoom: 1.0, maxZoom: 1.3 },

  reset() {
    for (const p of this.platforms) {
      if (!p.sinkable) continue;
      p.y = p.baseY;
      p.standTime = 0;
      p.riseTimer = 0;
      p.broken = 0;
    }
  },

  update(players, dt = 1 / 60) {
    const SINK_DELAY = 0.8;   // 밟고 이만큼 지나면 가라앉기 시작
    const SINK_SPEED = 75;
    const RISE_DELAY = 0.6;
    const RISE_SPEED = 45;
    const BROKEN_TIME = 3;    // 깨진 유빙이 다시 떠오르기까지
    for (const p of this.platforms) {
      if (!p.sinkable) continue;
      if (p.broken > 0) {
        p.broken -= dt;
        if (p.broken <= 0) { p.broken = 0; p.y = p.baseY; p.standTime = 0; }
        continue;
      }
      const occupants = (players || []).filter(f =>
        f.onGround && Math.abs(f.y - p.y) < 5 &&
        f.x + f.w / 2 > p.x && f.x - f.w / 2 < p.x + p.w
      );
      const prevY = p.y;
      if (occupants.length > 0) {
        p.standTime += dt;
        p.riseTimer = 0;
        // 둘이 함께 올라서면 두 배 빨리 가라앉는다
        if (p.standTime > SINK_DELAY) p.y += SINK_SPEED * occupants.length * dt;
      } else {
        p.standTime = 0;
        if (p.y > p.baseY) {
          p.riseTimer += dt;
          if (p.riseTimer > RISE_DELAY) p.y = Math.max(p.baseY, p.y - RISE_SPEED * dt);
        }
      }
      if (p.y >= this.waterY) {  // 깨짐: 발판을 치워 두면 위에 있던 캐릭터는 떨어져 낙하 피해를 받는다
        occupants.forEach(f => { f.onGround = false; });
        p.broken = BROKEN_TIME;
        p.y = 2000;
        continue;
      }
      occupants.forEach(f => { f.y += p.y - prevY; });
    }
  },
};
