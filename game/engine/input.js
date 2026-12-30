// input.js
const Input = {
  down: new Set(),
  pressed: new Set(),

  init() {
    const gameKeys = new Set();
    for (const who of ['p1', 'p2']) {
      for (const code of Object.values(CONFIG.keys[who])) gameKeys.add(code);
    }
    window.addEventListener('keydown', e => {
      if (gameKeys.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code);
      this.pressed.add(e.code);
    });
    window.addEventListener('keyup', e => this.down.delete(e.code));
    window.addEventListener('blur', () => {
      this.down.clear();
      this.pressed.clear();
    });
  },

  isDown(code) { return this.down.has(code); },
  justPressed(code) { return this.pressed.has(code); },
  endTick() { this.pressed.clear(); },

  label(code) {
    const named = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
      Enter: 'Enter', ShiftRight: 'R Shift', Slash: '/', Space: 'Space' };
    return named[code] ?? (code.startsWith('Key') ? code.slice(3) : code);
  },

  read(who) {
    const k = CONFIG.keys[who];
    return {
      left: this.isDown(k.left),
      right: this.isDown(k.right),
      up: this.isDown(k.jump),        // 점프 키를 누르고 있으면 위 방향
      jump: this.justPressed(k.jump),
      attack: this.justPressed(k.attack),
      skillQ: this.justPressed(k.skillQ),
      skillQHeld: this.isDown(k.skillQ),  // 충전용
      attackHeld: this.isDown(k.attack),
      skillE: this.justPressed(k.skillE),
      ultimate: this.justPressed(k.ultimate),
      ultimateHeld: this.isDown(k.ultimate),
    };
  },
};
