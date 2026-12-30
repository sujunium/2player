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

// 폰트(Pretendard 본문 + SB Aggro 제목)를 먼저 받아 둔 뒤 게임을 시작한다. 오프라인이어도 로컬 폰트 파일을 쓴다
async function boot() {
  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await Promise.all(['16px Pretendard', 'bold 12px Pretendard', 'bold 14px Pretendard', 'bold 16px Pretendard',
        'bold 36px SB Aggro', 'bold 32px SB Aggro', 'bold 48px SB Aggro']
        .map(f => document.fonts.load(f, '가나다')));
      await document.fonts.ready;
    } catch (e) { /* 폰트를 못 받아도 기본 글꼴로 진행 */ }
  }
  setupCanvas();
  Preferences.init();
  Input.init();
  SceneManager.change(HomeScene);

  last = performance.now();
  requestAnimationFrame(frame);
}

let last = 0;
let acc = 0;
boot();
