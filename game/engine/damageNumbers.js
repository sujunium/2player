// damageNumbers.js — 피격 시 떠오르는 피해량 표시 (DOM + CSS 애니메이션)
const DamageNumbers = {
  // opts: { crit: true } — 치명타(노란색). 치명타를 쓸 수 있는 챔피언만 호출한다
  //       { blocked: true } — 보호막 등으로 막혀 들어가지 않은 피해(주황색)
  spawn(target, amount, opts = {}) {
    if (typeof document === 'undefined' || typeof canvas === 'undefined') return;
    const layer = this.ensureLayer();
    const camera = this.getCamera();
    if (!camera) return;

    const rect = canvas.getBoundingClientRect();
    const cx = (target.x - camera.x) * camera.zoom + camera.viewW / 2;
    const cy = (target.y - target.h / 2 - camera.y) * camera.zoom + camera.viewH / 2;
    const sx = cx * (rect.width / canvas.width);
    const sy = cy * (rect.height / canvas.height);

    const crit = !!opts.crit;
    const blocked = !crit && !!opts.blocked;
    const el = document.createElement('div');
    el.className = 'damage-number' + (crit ? ' crit' : blocked ? ' blocked' : '');
    const num = Math.max(1, Math.round(amount));
    el.textContent = crit ? num + '!' : String(num);
    // 생성 시점부터 좌우로 조금씩 흩어지게 한다
    const dx = (Math.random() * 40 - 20).toFixed(1) + 'px';
    const ox = (Math.random() * 30 - 15).toFixed(1) + 'px';
    el.style.left = `calc(${sx}px + ${ox})`;
    el.style.top = sy + 'px';
    el.style.setProperty('--dx', dx);
    layer.appendChild(el);

    const remove = () => { if (el.parentNode) el.parentNode.removeChild(el); };
    el.addEventListener('animationend', remove, { once: true });
    setTimeout(remove, 1200);
  },

  ensureLayer() {
    let layer = document.getElementById('damageLayer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'damageLayer';
      layer.style.position = 'fixed';
      layer.style.pointerEvents = 'none';
      layer.style.zIndex = '9999';
      layer.style.overflow = 'visible';
      document.body.appendChild(layer);
    }
    const rect = canvas.getBoundingClientRect();
    layer.style.left = rect.left + 'px';
    layer.style.top = rect.top + 'px';
    layer.style.width = rect.width + 'px';
    layer.style.height = rect.height + 'px';
    return layer;
  },

  getCamera() {
    try {
      if (typeof SceneManager !== 'undefined' && SceneManager.current && SceneManager.current.camera) {
        return SceneManager.current.camera;
      }
    } catch (e) {}
    if (typeof BattleScene !== 'undefined' && BattleScene.camera) return BattleScene.camera;
    return null;
  },
};
