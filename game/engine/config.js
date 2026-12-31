// config.js
const CONFIG = {
  screen: { baseW: 960, baseH: 540 },

  cameraPresets: {
    normal: { viewW: 960, viewH: 540, followSpeed: 6, zoomSpeed: 3,
      minZoom: 0.6, maxZoom: 1.0, padX: 200, padY: 150, clampBottom: true },
    field:  { viewW: 1152, viewH: 480, followSpeed: 4, zoomSpeed: 2,
      minZoom: 0.5, maxZoom: 1.0, padX: 260, padY: 120, clampBottom: true },
    fall:   { viewW: 540, viewH: 960, followSpeed: 8, zoomSpeed: 3,
      minZoom: 0.6, maxZoom: 1.0, padX: 120, padY: 220, clampBottom: false },
  },

  shake: { ultimate: 7, hit: 4 },

  keys: {
    p1: { left: "KeyA", right: "KeyD", jump: "KeyW",
      attack: "KeyF", skillQ: "KeyQ", skillE: "KeyE", ultimate: "KeyS", emote: "Digit1" },
    p2: { left: "ArrowLeft", right: "ArrowRight", jump: "ArrowUp",
      attack: "Enter", skillQ: "Period", skillE: "Slash", ultimate: "ArrowDown", emote: "Backslash" },
  },
};