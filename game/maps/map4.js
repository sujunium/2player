// map4.js — 어비스 (약한 중력)
const MAP4 = {
  name: '어비스',
  theme: 'abyss',
  bounds: { x: 0, y: 0, w: 960, h: 540 },
  gravity: 1440,
  platforms: [
    { x: 103, y: 170, w: 184, h: 16 },
    { x: 562, y: 170, w: 156, h: 16 },
    { x: 318, y: 315, w: 280, h: 16 },
    { x: 93,  y: 434, w: 189, h: 16 },
    { x: 588, y: 397, w: 229, h: 16 },
  ],
  spawns: [{ x: 188, y: 434 }, { x: 702, y: 397 }],
  camera: { minZoom: 1.0, maxZoom: 1.3 },
};
