// map7.js — 벚꽃 들판 (넓은 들판 바닥 + 낮은 발판)
const MAP7 = {
  name: '벚꽃 들판',
  theme: 'sakura',
  thumb: 'maps/map7.png',
  bounds: { x: 0, y: 0, w: 960, h: 540 },
  platforms: [
    { x: 400, y: 180, w: 160, h: 16 },
    { x: 180, y: 300, w: 180, h: 16 },
    { x: 600, y: 300, w: 180, h: 16 },
    { x: 0, y: 428, w: 960, h: 112, floor: true },
  ],
  spawns: [{ x: 180, y: 428 }, { x: 780, y: 428 }],
  camera: { minZoom: 1.0, maxZoom: 1.3 },
};
