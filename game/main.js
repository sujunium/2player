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

function hideLoadingOverlay() {
  const overlay = document.getElementById('loadingOverlay');
  if (!overlay) return;
  overlay.classList.add('hidden');
  setTimeout(() => { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 300);
}

// 폰트(Pretendard 본문 + SB Aggro 제목)를 최대 1.2초까지만 대기한 뒤 게임을 시작한다.
// 느린 네트워크에서도 로딩이 무한정 멈추지 않고, 폰트가 준비되면 즉시 교체된다.
async function boot() {
  if (typeof document !== 'undefined' && document.fonts) {
    try {
      const fontLoad = Promise.all(['16px Pretendard', 'bold 12px Pretendard', 'bold 14px Pretendard', 'bold 16px Pretendard',
        'bold 36px SB Aggro', 'bold 32px SB Aggro', 'bold 48px SB Aggro']
        .map(f => document.fonts.load(f, '가나다'))).then(() => document.fonts.ready);
      const timeout = new Promise(resolve => setTimeout(resolve, 1200));
      await Promise.race([fontLoad, timeout]);
    } catch (e) { /* 폰트를 못 받아도 기본 글꼴로 진행 */ }
  }
  setupCanvas();
  Preferences.init();
  Stats.init();
  Input.init();
  SceneManager.change(HomeScene);
  hideLoadingOverlay();

  last = performance.now();
  requestAnimationFrame(frame);
}

let last = 0;
let acc = 0;
boot();
