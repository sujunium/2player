// map9.js — 네온 도시. 전투를 시작할 때마다 색 조합이 무작위로 바뀐다
const MAP9 = {
  name: '네온 도시',
  theme: 'neon',
  bounds: { x: 0, y: 0, w: 960, h: 540 },
  platforms: [
    { x: 400, y: 220, w: 160, h: 16 },
    { x: 120, y: 310, w: 200, h: 16 },
    { x: 640, y: 310, w: 200, h: 16 },
    { x: 360, y: 400, w: 240, h: 16 },
    { x: 0, y: 500, w: 960, h: 40, floor: true },
  ],
  spawns: [{ x: 220, y: 500 }, { x: 740, y: 500 }],
  camera: { minZoom: 1.0, maxZoom: 1.3 },

  MONO_CHANCE: 0.03,  // 무채색이 나올 확률
  // sky: 하늘, main/sub: 네온 두 색, light: 창문과 강조
  palettes: [
    { sky: '#000000', main: '#9929EA', sub: '#FF5FCF', light: '#FAEB92' },
    { sky: '#000000', main: '#F72798', sub: '#F57D1F', light: '#EBF400' },
    { sky: '#000000', main: '#0F6292', sub: '#16FF00', light: '#FFED00' },
    { sky: '#000B58', main: '#003161', sub: '#006A67', light: '#FFF4B7' },
  ],
  monoPalette: { sky: '#000000', main: '#555555', sub: '#AAAAAA', light: '#F0F0F0' },
  palette: null,

  // 전투 시작 시 호출된다. 97%는 4가지 중 하나(각 24.25%), 3%는 무채색
  reset() {
    this.palette = Math.random() < this.MONO_CHANCE
      ? this.monoPalette
      : this.palettes[Math.floor(Math.random() * this.palettes.length)];
  },
};
