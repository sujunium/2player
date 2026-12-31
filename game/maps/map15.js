// map15.js — 버려진 성락 (허공에 뜬 고딕 성의 잔해. 오래 밟으면 무너지고, 시간이 지나면 새로 생성된다. 가끔 번개)
const MAP15 = {
  name: '버려진 성락',
  theme: 'castle',
  bounds: { x: 0, y: 0, w: 960, h: 540 },
  // crumble: 밟고 있으면 무너져 허공으로 떨어지는 발판 (다시 올라오지 않고 일정 시간 뒤 새로 생성됨)
  platforms: [
    { x: 50,  y: 390, w: 180, h: 18, base: true },
    { x: 730, y: 390, w: 180, h: 18, base: true },
    { x: 390, y: 300, w: 180, h: 18, base: true },
    { x: 150, y: 215, w: 150, h: 16, crumble: true, baseY: 215 },
    { x: 660, y: 215, w: 150, h: 16, crumble: true, baseY: 215 },
    { x: 400, y: 130, w: 160, h: 16, crumble: true, baseY: 130 },
    { x: 270, y: 345, w: 100, h: 16, crumble: true, baseY: 345 },
    { x: 590, y: 345, w: 100, h: 16, crumble: true, baseY: 345 },
    { x: 280, y: 458, w: 130, h: 16, crumble: true, baseY: 458 },
    { x: 550, y: 458, w: 130, h: 16, crumble: true, baseY: 458 },
  ],
  spawns: [{ x: 140, y: 390 }, { x: 820, y: 390 }],
  camera: { minZoom: 1.0, maxZoom: 1.3 },

  CRUMBLE_DELAY: 0.9,   // 밟고 있다가 무너지기까지
  REGEN_DELAY: 5.0,     // 무너진 뒤 새로 생성되기까지
  REGEN_FADE: 1.0,      // 생성 연출(이 동안은 아직 밟을 수 없음)

  flash: 0,             // 번개 섬광 세기 0~1
  boltTimer: 0,         // 다음 번개까지
  boltLife: 0,          // 번개 줄기가 보이는 시간
  boltX: 480,
  boltSeed: 1,
  _flashQueue: 0,

  reset() {
    for (const p of this.platforms) {
      if (!p.crumble) continue;
      p.y = p.baseY;
      p.state = 'solid';   // solid | shaking | falling | gone | regen
      p.timer = 0;
      p.fall = 0;          // 낙하 연출 오프셋
      p.fallV = 0;
      p.standTime = 0;
    }
    this.flash = 0;
    this.boltLife = 0;
    this._flashQueue = 0;
    this.boltTimer = 5 + Math.random() * 3;
  },

  update(players, dt = 1 / 60) {
    // ---- 무너지는 발판 ----
    for (const p of this.platforms) {
      if (!p.crumble) continue;
      if (p.state === 'falling') {
        p.fallV += 1500 * dt;
        p.fall += p.fallV * dt;
        p.timer += dt;
        if (p.fall > 700) { p.state = 'gone'; p.timer = 0; }
        continue;
      }
      if (p.state === 'gone') {
        p.timer += dt;
        if (p.timer >= this.REGEN_DELAY) { p.state = 'regen'; p.timer = 0; p.fall = 0; p.fallV = 0; }
        continue;
      }
      if (p.state === 'regen') {
        p.timer += dt;  // 아직 충돌 없음 (p.y는 허공에 치워 둔 상태)
        if (p.timer >= this.REGEN_FADE) { p.state = 'solid'; p.y = p.baseY; p.standTime = 0; p.timer = 0; }
        continue;
      }
      const occupants = (players || []).filter(f =>
        f.onGround && Math.abs(f.y - p.y) < 5 &&
        f.x + f.w / 2 > p.x && f.x - f.w / 2 < p.x + p.w
      );
      if (occupants.length > 0) p.standTime += dt * occupants.length;
      else p.standTime = Math.max(0, p.standTime - dt * 0.5);
      p.state = p.standTime > 0.25 ? 'shaking' : 'solid';
      if (p.standTime >= this.CRUMBLE_DELAY) {
        occupants.forEach(f => { f.onGround = false; });
        p.state = 'falling';
        p.timer = 0; p.fall = 0; p.fallV = 0;
        p.y = 4000;  // 충돌 판정 제거 (그림은 baseY + fall 로 그림)
      }
    }
    // ---- 번개 ----
    this.boltTimer -= dt;
    if (this.boltTimer <= 0) {
      this.boltTimer = 7 + Math.random() * 6;
      this.boltX = 80 + Math.random() * 800;
      this.boltSeed = Math.floor(Math.random() * 1e6);
      this.boltLife = 0.28;
      this.flash = 1;
      this._flashQueue = 1;  // 잠시 뒤 약한 후속 섬광 한 번 더
      this._flashGap = 0.16;
    }
    if (this.boltLife > 0) this.boltLife = Math.max(0, this.boltLife - dt);
    if (this._flashQueue > 0) {
      this._flashGap -= dt;
      if (this._flashGap <= 0) { this._flashQueue = 0; this.flash = 0.75; }
    }
    this.flash = Math.max(0, this.flash - dt * 3.2);  // 약 0.3초에 걸쳐 사라짐
  },
};
