// map12.js — 금지된 숲 (고목 가지를 타고 오르는 좌우 대칭 맵)
const MAP12 = {
  name: '금지된 숲',
  theme: 'forest',
  bounds: { x: 0, y: 0, w: 960, h: 540 },
  // 줄 간격 90~100px라 모든 챔피언이 오를 수 있다
  platforms: [
    { x: 390, y: 200, w: 180, h: 16 },
    { x: 130, y: 290, w: 200, h: 16 },
    { x: 630, y: 290, w: 200, h: 16 },
    { x: 370, y: 390, w: 220, h: 16 },
    { x: 0, y: 490, w: 960, h: 50, floor: true },
  ],
  spawns: [{ x: 200, y: 490 }, { x: 760, y: 490 }],
  camera: { minZoom: 1.0, maxZoom: 1.3 },
};
