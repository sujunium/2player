// map3.js — 대나무 숲 (수직형). 위로 올라가면 발판이 생기고, 꼭대기(summit)에서 끝난다
const MAP3 = {
  name: '대나무 숲',
  thumb: 'maps/map3.png',
  theme: 'bamboo',
  cameraType: 'vertical',
  camera: { viewW: 600, viewH: 750, followSpeed: 6, minZoom: 1.0, maxZoom: 1.0 },  // 화면 4:5, 배율 고정
  focusX: 300,  // 플레이어 평균 x (배경 입체 효과용)
  bounds: { x: 0, y: 0, w: 600, h: 2300 },
  floorY: 2240,
  // 줄 간격은 매 판 무작위. 가장 낮게 뛰는 챔피언(약 147px)도 오를 수 있게 122px를 넘기지 않는다
  gapMin: 96, gapMax: 122,
  rows: 17,        // 마지막 줄 = 꼭대기
  ahead: 1600,      // 가장 높은 플레이어보다 이만큼 위까지 미리 생성
  platforms: [],
  nextRow: 1,
  spawns: [{ x: 150, y: 2240 }, { x: 450, y: 2240 }],

  // 전투를 시작할 때마다 바닥만 남기고 다시 쌓는다
  reset() {
    this.platforms = [{ x: 0, y: this.floorY, w: 600, h: 60, floor: true }];
    this.nextRow = 1;
    this.rowYs = [this.floorY];
    for (let k = 1; k <= this.rows; k++) {
      this.rowYs[k] = this.rowYs[k - 1] - Math.round(this.gapMin + Math.random() * (this.gapMax - this.gapMin));
    }
    this.focusX = 300;
    this.update(this.spawns);
  },

  rowY(k) { return this.rowYs[k]; },

  // 홀수 줄은 좌우 한 쌍(서로 대칭), 짝수 줄은 가운데. 가로 위치는 무작위로 흔들되
  // 위아래 줄의 가로 틈이 60px를 넘지 않는 범위로 제한한다
  makeRow(k) {
    const y = this.rowY(k);
    if (k === this.rows) return [{ x: 100, y, w: 400, h: 22, summit: true }];
    const rand = (a, b) => Math.round(a + Math.random() * (b - a));
    if (k % 2 === 0) return [{ x: rand(180, 240), y, w: 180, h: 16 }];
    const x = rand(20, 90);
    return [{ x, y, w: 170, h: 16 }, { x: 600 - x - 170, y, w: 170, h: 16 }];
  },

  // 바닥이 화면에 안 보일 때 화면 아래로 완전히 벗어나면 낙하 피해 (보호막 무시)
  checkFall(players, view, damage) {
    const bottom = view.y + view.h;
    if (bottom > this.floorY) return;
    players.forEach((f, i) => {
      if (f.y - f.h <= bottom) return;
      f.hp = Math.max(0, f.hp - damage);
      // 화면 안 발판 중 가운데 높이에 가깝고, 자기 쪽에 있는 곳으로 복귀
      const mid = view.y + view.h / 2, side = i ? 450 : 150;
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
      f.invuln = Math.max(f.invuln ?? 0, 0.5);
    });
  },

  update(players) {
    this.focusX = players.reduce((sum, p) => sum + (p.x ?? 300), 0) / players.length;
    const highest = Math.min(...players.map(p => p.y));
    while (this.nextRow <= this.rows && this.rowY(this.nextRow) >= highest - this.ahead) {
      this.platforms.push(...this.makeRow(this.nextRow++));
    }
  },
};
