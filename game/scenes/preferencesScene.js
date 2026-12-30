// preferencesScene.js — 홈 화면 환경설정 (다크/라이트, BGM/효과음 볼륨, 테마, 시크릿 코드)
// 인게임 외형/커맨드 맵 설정(SettingsScene)과 분리된 환경설정 화면이다.
const PreferencesScene = {
  click: null,
  dragging: null, // 'bgm' | 'sfx' | null
  codeInput: null,
  codeMsg: '',
  codeOk: false,
  msgTimer: 0,

  enter() {
    canvas.width = CONFIG.screen.baseW;
    canvas.height = CONFIG.screen.baseH;
    this.click = null;
    this.dragging = null;
    this.codeMsg = '';
    this.codeOk = false;
    this.msgTimer = 0;

    this.mountCodeInput();

    this._onDown = (e) => {
      const pt = this.toCanvasPoint(e);
      const ui = this.layout();
      if (this.inRect(pt, this.hitPad(ui.bgmSlider, 10))) {
        this.dragging = 'bgm';
        this.applySlider('bgm', pt.x, ui.bgmSlider);
      } else if (this.inRect(pt, this.hitPad(ui.sfxSlider, 10))) {
        this.dragging = 'sfx';
        this.applySlider('sfx', pt.x, ui.sfxSlider);
      } else {
        this.click = pt;
      }
    };
    this._onMove = (e) => {
      if (!this.dragging) return;
      const pt = this.toCanvasPoint(e);
      const ui = this.layout();
      this.applySlider(this.dragging, pt.x, this.dragging === 'bgm' ? ui.bgmSlider : ui.sfxSlider);
    };
    this._onUp = () => {
      if (this.dragging === 'sfx') Preferences.playUiBeep(620, 0.05);
      this.dragging = null;
    };
    this._onResize = () => this.positionCodeInput();

    canvas.addEventListener('mousedown', this._onDown);
    window.addEventListener('mousemove', this._onMove);
    window.addEventListener('mouseup', this._onUp);
    window.addEventListener('resize', this._onResize);
  },

  exit() {
    canvas.removeEventListener('mousedown', this._onDown);
    window.removeEventListener('mousemove', this._onMove);
    window.removeEventListener('mouseup', this._onUp);
    window.removeEventListener('resize', this._onResize);
    this.unmountCodeInput();
  },

  toCanvasPoint(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * canvas.width / r.width,
      y: (e.clientY - r.top) * canvas.height / r.height,
    };
  },

  inRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  },

  hitPad(r, pad) {
    return { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2 };
  },

  layout() {
    const W = CONFIG.screen.baseW;
    return {
      // 좌측 카드: 화면 모드 & 테마
      darkBtn:  { x: 56,  y: 132, w: 184, h: 46 },
      lightBtn: { x: 252, y: 132, w: 184, h: 46 },
      themeRect(i) {
        const col = i % 2, row = Math.floor(i / 2);
        return { x: 56 + col * 196, y: 238 + row * 70, w: 184, h: 58 };
      },
      // 우측 카드: BGM / SFX
      bgmToggle: { x: 524, y: 132, w: 96, h: 40 },
      bgmSlider: { x: 636, y: 146, w: 210, h: 12 },
      sfxToggle: { x: 524, y: 222, w: 96, h: 40 },
      sfxSlider: { x: 636, y: 236, w: 210, h: 12 },
      sfxTest:   { x: 524, y: 274, w: 140, h: 32 },
      // 하단 카드: 시크릿 코드
      codeBox:    { x: 180, y: 404, w: 460, h: 40 },
      codeSubmit: { x: 656, y: 404, w: 124, h: 40 },
      // 돌아가기
      backBtn: { x: W / 2 - 110, y: 478, w: 220, h: 44 },
    };
  },

  mountCodeInput() {
    this.unmountCodeInput();
    const el = document.createElement('input');
    el.type = 'text';
    el.placeholder = '시크릿 코드를 입력하세요...';
    el.autocomplete = 'off';
    el.spellcheck = false;
    el.style.position = 'fixed';
    el.style.boxSizing = 'border-box';
    el.style.padding = '0 14px';
    el.style.fontFamily = 'Pretendard, sans-serif';
    el.style.fontWeight = '700';
    el.style.fontSize = '15px';
    el.style.borderRadius = '8px';
    el.style.outline = 'none';
    el.style.zIndex = '20';
    el.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        this.submitCode();
      } else if (e.key === 'Escape') {
        el.blur();
      }
    });
    document.body.appendChild(el);
    this.codeInput = el;
    this.positionCodeInput();
  },

  positionCodeInput() {
    if (!this.codeInput) return;
    const r = canvas.getBoundingClientRect();
    const sx = r.width / canvas.width;
    const sy = r.height / canvas.height;
    const box = this.layout().codeBox;
    const p = Preferences.getPalette();
    const el = this.codeInput;
    el.style.left = `${r.left + box.x * sx}px`;
    el.style.top = `${r.top + box.y * sy}px`;
    el.style.width = `${box.w * sx}px`;
    el.style.height = `${box.h * sy}px`;
    el.style.fontSize = `${Math.max(12, Math.round(15 * sy))}px`;
    el.style.background = p.isLight ? '#FFFFFF' : '#0B1220';
    el.style.color = p.text;
    el.style.border = `2px solid ${p.primary}`;
  },

  unmountCodeInput() {
    if (this.codeInput && this.codeInput.parentNode) {
      this.codeInput.parentNode.removeChild(this.codeInput);
    }
    this.codeInput = null;
  },

  submitCode() {
    const val = this.codeInput ? this.codeInput.value : '';
    const res = Preferences.redeemCode(val);
    this.codeMsg = res.message;
    this.codeOk = res.ok;
    this.msgTimer = 3.0;
    Preferences.playUiBeep(res.ok ? 840 : 280, 0.09);
    if (res.ok && this.codeInput) this.codeInput.value = '';
  },

  applySlider(which, x, slider) {
    const ratio = Math.max(0, Math.min(1, (x - slider.x) / slider.w));
    if (which === 'bgm') Preferences.setBgmVolume(ratio);
    else Preferences.setSfxVolume(ratio);
  },

  update(dt) {
    this.positionCodeInput();
    if (this.msgTimer > 0) this.msgTimer = Math.max(0, this.msgTimer - dt);

    const click = this.click;
    this.click = null;

    if (Input.justPressed('Escape')) {
      SceneManager.change(HomeScene);
      return;
    }

    if (!click) return;
    const ui = this.layout();

    if (this.inRect(click, ui.darkBtn)) {
      Preferences.setColorMode('dark');
      Preferences.playUiBeep(460, 0.05);
    } else if (this.inRect(click, ui.lightBtn)) {
      Preferences.setColorMode('light');
      Preferences.playUiBeep(680, 0.05);
    } else if (this.inRect(click, ui.bgmToggle)) {
      Preferences.setBgmEnabled(!Preferences.data.bgmEnabled);
      Preferences.playUiBeep(540, 0.05);
    } else if (this.inRect(click, ui.sfxToggle)) {
      const next = !Preferences.data.sfxEnabled;
      Preferences.setSfxEnabled(next);
      if (next) Preferences.playUiBeep(640, 0.05);
    } else if (this.inRect(click, ui.sfxTest)) {
      Preferences.playUiBeep(740, 0.08);
    } else if (this.inRect(click, ui.codeSubmit)) {
      this.submitCode();
    } else if (this.inRect(click, ui.backBtn)) {
      Preferences.playUiBeep(480, 0.05);
      SceneManager.change(HomeScene);
    } else {
      const keys = Object.keys(UI_THEMES);
      keys.forEach((id, i) => {
        if (this.inRect(click, ui.themeRect(i))) {
          Preferences.setTheme(id);
          Preferences.playUiBeep(580 + i * 40, 0.05);
        }
      });
    }
  },

  drawSlider(ctx, slider, value, enabled, p, color) {
    ctx.save();
    ctx.fillStyle = p.surfaceAlt;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(slider.x, slider.y, slider.w, slider.h, 6) : ctx.rect(slider.x, slider.y, slider.w, slider.h);
    ctx.fill();

    ctx.fillStyle = enabled ? color : '#64748B';
    const fw = slider.w * value;
    if (fw > 1) {
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(slider.x, slider.y, fw, slider.h, 6) : ctx.rect(slider.x, slider.y, fw, slider.h);
      ctx.fill();
    }

    const kx = slider.x + fw;
    const ky = slider.y + slider.h / 2;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = enabled ? color : '#475569';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(kx, ky, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = p.text;
    ctx.font = 'bold 14px Pretendard, sans-serif';
    ctx.fillText(`${Math.round(value * 100)}%`, slider.x + slider.w + 16, ky + 5);
    ctx.restore();
  },

  render(ctx) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    const p = Preferences.getPalette();
    const ui = this.layout();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // 배경
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, W, H);

    // 상단 컬러 바
    const barW = W / 4;
    [p.primary, p.accent, p.highlight, p.deep].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(i * barW, 0, barW + 1, 8);
    });

    // 헤더
    ctx.textAlign = 'center';
    ctx.fillStyle = p.text;
    ctx.font = 'bold 34px SB Aggro, Pretendard, sans-serif';
    ctx.fillText('환경 설정', W / 2, 54);
    ctx.fillStyle = p.textMuted;
    ctx.font = '13px Pretendard, sans-serif';
    ctx.fillText('화면 모드 · 테마 · 볼륨 · 시크릿 코드 (인게임 외형 설정은 선택/전투 중 [O] 키)', W / 2, 76);

    // 좌측 패널 (화면 모드 & 테마)
    ctx.fillStyle = p.surface;
    ctx.fillRect(36, 94, 420, 276);
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 94, 420, 276);

    ctx.textAlign = 'left';
    ctx.fillStyle = p.text;
    ctx.font = 'bold 16px Pretendard, sans-serif';
    ctx.fillText('화면 모드', 56, 120);

    // 다크/라이트 버튼
    const modeBtn = (rect, active, label) => {
      ctx.fillStyle = active ? p.primary : p.surfaceAlt;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 8) : ctx.rect(rect.x, rect.y, rect.w, rect.h);
      ctx.fill();
      ctx.lineWidth = active ? 3 : 1.5;
      ctx.strokeStyle = active ? p.accent : p.border;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = active ? '#FFFFFF' : p.text;
      ctx.font = 'bold 15px Pretendard, sans-serif';
      ctx.fillText(label, rect.x + rect.w / 2, rect.y + 29);
    };
    modeBtn(ui.darkBtn, Preferences.data.colorMode === 'dark', '다크 모드');
    modeBtn(ui.lightBtn, Preferences.data.colorMode === 'light', '라이트 모드');

    // UI 테마
    ctx.textAlign = 'left';
    ctx.fillStyle = p.text;
    ctx.font = 'bold 16px Pretendard, sans-serif';
    ctx.fillText('UI 테마', 56, 222);

    Object.values(UI_THEMES).forEach((t, i) => {
      const r = ui.themeRect(i);
      const active = Preferences.data.theme === t.id;
      ctx.fillStyle = active ? p.surfaceAlt : p.bg;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(r.x, r.y, r.w, r.h, 8) : ctx.rect(r.x, r.y, r.w, r.h);
      ctx.fill();
      ctx.lineWidth = active ? 3 : 1.5;
      ctx.strokeStyle = active ? t.accent : p.border;
      ctx.stroke();

      // 색상 칩 4개
      [t.primary, t.accent, t.highlight, t.deep].forEach((c, ci) => {
        ctx.fillStyle = c;
        ctx.fillRect(r.x + 12 + ci * 22, r.y + 34, 18, 12);
      });

      ctx.textAlign = 'left';
      ctx.fillStyle = p.text;
      ctx.font = 'bold 14px Pretendard, sans-serif';
      ctx.fillText(t.name + (active ? ' ✓' : ''), r.x + 12, r.y + 24);
    });

    // 우측 패널 (사운드 볼륨)
    ctx.fillStyle = p.surface;
    ctx.fillRect(504, 94, 420, 276);
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(504, 94, 420, 276);

    const drawToggle = (rect, on, labelOn, labelOff, color) => {
      ctx.fillStyle = on ? color : p.surfaceAlt;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 8) : ctx.rect(rect.x, rect.y, rect.w, rect.h);
      ctx.fill();
      ctx.strokeStyle = on ? p.accent : p.border;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = on ? '#FFFFFF' : p.textMuted;
      ctx.font = 'bold 14px Pretendard, sans-serif';
      ctx.fillText(on ? labelOn : labelOff, rect.x + rect.w / 2, rect.y + 25);
    };

    ctx.textAlign = 'left';
    ctx.fillStyle = p.text;
    ctx.font = 'bold 16px Pretendard, sans-serif';
    ctx.fillText('배경음악 (BGM)', 524, 120);
    drawToggle(ui.bgmToggle, Preferences.data.bgmEnabled, 'ON', 'OFF', p.primary);
    this.drawSlider(ctx, ui.bgmSlider, Preferences.data.bgmVolume, Preferences.data.bgmEnabled, p, p.primary);

    ctx.textAlign = 'left';
    ctx.fillStyle = p.text;
    ctx.font = 'bold 16px Pretendard, sans-serif';
    ctx.fillText('효과음 (SFX)', 524, 210);
    drawToggle(ui.sfxToggle, Preferences.data.sfxEnabled, 'ON', 'OFF', p.highlight);
    this.drawSlider(ctx, ui.sfxSlider, Preferences.data.sfxVolume, Preferences.data.sfxEnabled, p, p.highlight);

    // 효과음 테스트 버튼
    ctx.fillStyle = p.surfaceAlt;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(ui.sfxTest.x, ui.sfxTest.y, ui.sfxTest.w, ui.sfxTest.h, 6) : ctx.rect(ui.sfxTest.x, ui.sfxTest.y, ui.sfxTest.w, ui.sfxTest.h);
    ctx.fill();
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = p.text;
    ctx.font = 'bold 13px Pretendard, sans-serif';
    ctx.fillText('효과음 테스트', ui.sfxTest.x + ui.sfxTest.w / 2, ui.sfxTest.y + 21);

    // 하단 패널 (시크릿 코드)
    ctx.fillStyle = p.surface;
    ctx.fillRect(36, 384, W - 72, 78);
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 384, W - 72, 78);

    ctx.textAlign = 'left';
    ctx.fillStyle = p.text;
    ctx.font = 'bold 15px Pretendard, sans-serif';
    ctx.fillText('시크릿 코드', 56, 429);

    // 확인 버튼
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(ui.codeSubmit.x, ui.codeSubmit.y, ui.codeSubmit.w, ui.codeSubmit.h, 8) : ctx.rect(ui.codeSubmit.x, ui.codeSubmit.y, ui.codeSubmit.w, ui.codeSubmit.h);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 16px Pretendard, sans-serif';
    ctx.fillText('확인', ui.codeSubmit.x + ui.codeSubmit.w / 2, ui.codeSubmit.y + 26);

    if (this.codeMsg && this.msgTimer > 0) {
      ctx.textAlign = 'left';
      ctx.fillStyle = this.codeOk ? '#10B981' : p.highlight;
      ctx.font = 'bold 12px Pretendard, sans-serif';
      ctx.fillText(this.codeMsg, ui.codeBox.x, 456);
    }

    // 홈으로 돌아가기 버튼
    ctx.fillStyle = p.primary;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(ui.backBtn.x, ui.backBtn.y, ui.backBtn.w, ui.backBtn.h, 10) : ctx.rect(ui.backBtn.x, ui.backBtn.y, ui.backBtn.w, ui.backBtn.h);
    ctx.fill();
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px Pretendard, sans-serif';
    ctx.fillText('저장 · 홈으로 [Esc]', ui.backBtn.x + ui.backBtn.w / 2, ui.backBtn.y + 28);
  },
};
