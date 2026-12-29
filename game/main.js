// main.js — 게임 시작점. 캔버스 준비, 고정 틱 루프, 첫 장면 지정만 담당한다.
const FIXED_DT = 1 / 60;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function setupCanvas() {
  const preset = { ...CONFIG.cameraPresets.normal, ...MAP1.camera };
  canvas.width = preset.viewW;
  canvas.height = preset.viewH;
}

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  acc += dt;
  while (acc >= FIXED_DT) {
    SceneManager.update(FIXED_DT);
    acc -= FIXED_DT;
  }
  SceneManager.frame(dt);
  SceneManager.render(ctx);
  requestAnimationFrame(frame);
}

setupCanvas();
Input.init();
SceneManager.change(SelectScene);

let last = performance.now();
let acc = 0;
requestAnimationFrame(frame);
