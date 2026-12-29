// coords.js  (캐릭터의 x, y는 발바닥 중앙)
const Coords = {
  box(f) {
    return { x: f.x - f.w / 2, y: f.y - f.h, w: f.w, h: f.h };
  },
  attackBox(f, a) {
    const x = f.facing === 1 ? f.x + a.ox : f.x - a.ox - a.w;
    return { x, y: f.y - a.oy - a.h, w: a.w, h: a.h };
  },
  overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
           a.y < b.y + b.h && a.y + a.h > b.y;
  },
  worldToScreen(cam, x, y) {
    return {
      x: (x - cam.x) * cam.zoom + cam.viewW / 2,
      y: (y - cam.y) * cam.zoom + cam.viewH / 2,
    };
  },
};