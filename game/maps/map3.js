// map3.js — 대나무 숲 (수직형). 위로 올라가면 발판이 생기고, 꼭대기(summit)에서 끝난다
const MAP3 = {
  name: '대나무 숲',
  theme: 'bamboo',
  cameraType: 'vertical',
  camera: { viewW: 960, viewH: 540, followSpeed: 6, minZoom: 1.0, maxZoom: 1.0 },  // 타 맵과 같은 16:9 비율
  focusX: 480,  // 플레이어 평균 x (배경 입체 효과용)
  bounds: { x: 0, y: 0, w: 960, h: 2300 },
  floorY: 2240,
  rowGap: 110,     // 가장 낮게 뛰는 챔피언(약 147px)도 오를 수 있는 간격
  rows: 16,        // 마지막 줄 = 꼭대기 (발판 수를 조금 줄임)
  ahead: 800,      // 가장 높은 플레이어보다 이만큼 위까지 미리 생성
  platforms: [],
  nextRow: 1,
  spawns: [{ x: 240, y: 2240 }, { x: 720, y: 2240 }],

  // 전투를 시작할 때마다 바닥만 남기고 다시 쌓는다
  reset() {
    this.platforms = [{ x: 0, y: this.floorY, w: 960, h: 60, floor: true }];
    this.nextRow = 1;
    this.focusX = 480;
    this.update(this.spawns);
  },

  rowY(k) { return this.floorY - k * this.rowGap; },

  // 발판 x 위치를 조금씩 랜덤하게 바꾸되, 점프로 오를 수 있는 간격은 유지한다
  makeRow(k) {
    const y = this.rowY(k);
    const jitter = () => (Math.random() - 0.5) * 64;
    if (k === this.rows) return [{ x: 160 + jitter(), y, w: 640, h: 22, summit: true }];
    if (k % 2 === 0) return [{ x: 336 + jitter(), y, w: 288, h: 16 }];
    const base = k % 4 === 1 ? 112 : 48;
    const x = Math.max(16, Math.min(192, base + jitter()));
    return [{ x, y, w: 272, h: 16 }, { x: 960 - x - 272, y, w: 272, h: 16 }];
  },

  checkFall(players, view, damage) {
    const bottom = view.y + view.h;
    if (bottom > this.floorY) return;
    players.forEach((f, i) => {
      if (f.y - f.h <= bottom) return;
      f.hp = Math.max(0, f.hp - damage);
      const mid = view.y + view.h / 2, side = i ? 720 : 240;
      const score = p => Math.abs(p.y - mid) + Math.abs(p.x + p.w / 2 - side) * 0.2;
      const spot = this.platforms
        .filter(p => p.y > view.y + 120 && p.y < bottom - 30)
        .sort((a, b) => score(a) - score(b))[0];
      if (!spot) return;
      f.x = Math.max(spot.x + f.w / 2, Math.min(spot.x + spot.w - f.w / 2, side));
      f.y = spot.y;
      f.vx = 0; f.vy = 0; f.kx = 0;
      f.onGround = true;
      if (f.dash) f.dash = null;
    });
  },

  update(players) {
    this.focusX = players.reduce((sum, p) => sum + (p.x ?? 480), 0) / players.length;
    const highest = Math.min(...players.map(p => p.y));
    while (this.nextRow <= this.rows && this.rowY(this.nextRow) >= highest - this.ahead) {
      this.platforms.push(...this.makeRow(this.nextRow++));
    }
  },
};
