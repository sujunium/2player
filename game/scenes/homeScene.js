// homeScene.js — 게임 시작 홈 화면
// 브랜드 컬러(#007DCC, #FFB900, #D10056, #B2054C)와 Preferences 테마를 사용한다.
const HomeScene = {
  OPTIONS: [
    { id: 'normal', title: '일반 게임', sub: '2인 로컬 대전 · 캐릭터 / 맵 선택' },
    { id: 'story', title: '스토리 모드', sub: '싱글 캠페인 · 준비 중' },
    { id: 'settings', title: '설정', sub: '다크/라이트 · 볼륨 · 테마 · 시크릿 코드' },
  ],
  cursor: 0,
  storyModal: false,
  hover: -1,
  click: null,
  time: 0,

  enter() {
    canvas.width = CONFIG.screen.baseW;
    canvas.height = CONFIG.screen.baseH;
    this.cursor = 0;
    this.storyModal = false;
    this.hover = -1;
    this.click = null;
    this.time = 0;

    this._onClick = (e) => {
      const r = canvas.getBoundingClientRect();
      this.click = {
        x: (e.clientX - r.left) * canvas.width / r.width,
        y: (e.clientY - r.top) * canvas.height / r.height,
      };
    };
    this._onMove = (e) => {
      const r = canvas.getBoundingClientRect();
      const pt = {
        x: (e.clientX - r.left) * canvas.width / r.width,
        y: (e.clientY - r.top) * canvas.height / r.height,
      };
      this.hover = this.OPTIONS.findIndex((_, i) => this.inRect(pt, this.buttonRect(i)));
      if (this.hover >= 0 && !this.storyModal) this.cursor = this.hover;
    };
    canvas.addEventListener('click', this._onClick);
    canvas.addEventListener('mousemove', this._onMove);
  },

  exit() {
    canvas.removeEventListener('click', this._onClick);
    canvas.removeEventListener('mousemove', this._onMove);
  },

  inRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  },

  buttonRect(i) {
    const W = CONFIG.screen.baseW;
    const bw = 380, bh = 74, gap = 18;
    const startY = 232;
    return { x: (W - bw) / 2, y: startY + i * (bh + gap), w: bw, h: bh };
  },

  modalCloseRect() {
    const W = CONFIG.screen.baseW, H = CONFIG.screen.baseH;
    return { x: W / 2 - 90, y: H / 2 + 44, w: 180, h: 46 };
  },

  activate(id) {
    Preferences.playUiBeep(640, 0.06);
    if (id === 'normal') {
      SceneManager.change(SelectScene);
    } else if (id === 'story') {
      this.storyModal = true;
    } else if (id === 'settings') {
      SceneManager.change(PreferencesScene);
    }
  },

  update(dt) {
    this.time += dt;
    const click = this.click;
    this.click = null;

    if (this.storyModal) {
      if (Input.justPressed('Escape') || Input.justPressed('Enter') ||
          Input.justPressed('Space') || Input.justPressed('KeyF')) {
        this.storyModal = false;
        Preferences.playUiBeep(420, 0.05);
        return;
      }
      if (click) {
        this.storyModal = false;
        Preferences.playUiBeep(420, 0.05);
      }
      return;
    }

    if (Input.justPressed('ArrowUp') || Input.justPressed('KeyW')) {
      this.cursor = (this.cursor + this.OPTIONS.length - 1) % this.OPTIONS.length;
      Preferences.playUiBeep(520, 0.04);
    }
    if (Input.justPressed('ArrowDown') || Input.justPressed('KeyS')) {
      this.cursor = (this.cursor + 1) % this.OPTIONS.length;
      Preferences.playUiBeep(520, 0.04);
    }
    if (Input.justPressed('Enter') || Input.justPressed('Space') || Input.justPressed('KeyF')) {
      this.activate(this.OPTIONS[this.cursor].id);
      return;
    }

    if (click) {
      const hit = this.OPTIONS.findIndex((_, i) => this.inRect(click, this.buttonRect(i)));
      if (hit >= 0) {
        this.cursor = hit;
        this.activate(this.OPTIONS[hit].id);
      }
    }
  },

  render(ctx) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    const p = Preferences.getPalette();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // 기본 배경 (브랜드 딥/라이트 조화)
    ctx.fillStyle = p.isLight ? '#F8FAFC' : p.deep;
    ctx.fillRect(0, 0, W, H);

    // 대각선 컬러 블록 (#007DCC, #D10056, #B2054C, #FFB900)
    const drift = Math.sin(this.time * 0.7) * 14;
    ctx.save();
    // 좌상단 블루 블록
    ctx.fillStyle = p.primary;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W * 0.44 + drift, 0);
    ctx.lineTo(W * 0.20 + drift, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // 우하단 하이라이트 마젠타 블록
    ctx.fillStyle = p.highlight;
    ctx.beginPath();
    ctx.moveTo(W * 0.72 - drift, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, H);
    ctx.lineTo(W * 0.56 - drift, H);
    ctx.closePath();
    ctx.fill();

    // 중앙 얇은 옐로우 악센트 스트라이프
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.moveTo(W * 0.44 + drift, 0);
    ctx.lineTo(W * 0.465 + drift, 0);
    ctx.lineTo(W * 0.225 + drift, H);
    ctx.lineTo(W * 0.20 + drift, H);
    ctx.closePath();
    ctx.fill();

    // 은은한 하단 반투명 밴드
    ctx.fillStyle = p.isLight ? 'rgba(255,255,255,0.62)' : 'rgba(11,18,32,0.42)';
    ctx.fillRect(0, 0, W, H);

    // 좌측/우측 장식 도형
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.arc(98, 92 + Math.sin(this.time * 1.4) * 6, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.primary;
    ctx.beginPath();
    ctx.arc(W - 86, H - 84 + Math.cos(this.time * 1.2) * 8, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 상단 타이틀 배지
    ctx.textAlign = 'center';
    const badgeW = 190, badgeH = 28;
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(W / 2 - badgeW / 2, 58, badgeW, badgeH, 14) : ctx.rect(W / 2 - badgeW / 2, 58, badgeW, badgeH);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 13px Pretendard, sans-serif';
    ctx.fillText('LOCAL 2P BATTLE ARENA', W / 2, 77);

    // 메인 타이틀
    ctx.font = 'bold 58px SB Aggro, Pretendard, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = p.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.65)';
    ctx.strokeText('2P 능력자 배틀', W / 2, 148);
    ctx.fillStyle = p.isLight ? '#0F172A' : '#FFFFFF';
    ctx.fillText('2P 능력자 배틀', W / 2, 148);

    ctx.font = 'bold 15px Pretendard, sans-serif';
    ctx.fillStyle = p.isLight ? '#334155' : '#FFE066';
    ctx.fillText(`총 ${KITS.length}명의 챔피언 · ${MAPS.length}개의 전장`, W / 2, 184);

    // 3개 메뉴 버튼
    const btnColors = [p.primary, p.highlight, p.deep];
    this.OPTIONS.forEach((opt, i) => {
      const r = this.buttonRect(i);
      const active = i === this.cursor;
      const fill = active ? btnColors[i] : (p.isLight ? 'rgba(255,255,255,0.94)' : 'rgba(15,23,42,0.88)');

      ctx.save();
      if (active) {
        ctx.translate(W / 2, r.y + r.h / 2);
        ctx.scale(1.03, 1.03);
        ctx.translate(-W / 2, -(r.y + r.h / 2));
      }
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(r.x, r.y, r.w, r.h, 14) : ctx.rect(r.x, r.y, r.w, r.h);
      ctx.fill();

      ctx.lineWidth = active ? 4 : 2;
      ctx.strokeStyle = active ? p.accent : (p.isLight ? 'rgba(15,23,42,0.22)' : 'rgba(255,255,255,0.3)');
      ctx.stroke();

      // 좌측 액센트 바
      ctx.fillStyle = active ? p.accent : btnColors[i];
      ctx.fillRect(r.x + 12, r.y + 16, 6, r.h - 32);

      ctx.textAlign = 'left';
      ctx.fillStyle = active ? '#FFFFFF' : p.text;
      ctx.font = 'bold 26px SB Aggro, Pretendard, sans-serif';
      ctx.fillText(opt.title, r.x + 34, r.y + 38);

      ctx.fillStyle = active ? 'rgba(255,255,255,0.9)' : p.textMuted;
      ctx.font = '13px Pretendard, sans-serif';
      ctx.fillText(opt.sub, r.x + 34, r.y + 58);

      if (active) {
        ctx.textAlign = 'right';
        ctx.fillStyle = p.accent;
        ctx.font = 'bold 22px Pretendard, sans-serif';
        ctx.fillText('▶', r.x + r.w - 20, r.y + 45);
      }
      ctx.restore();
    });

    // 하단 안내 문구
    ctx.textAlign = 'center';
    ctx.fillStyle = p.isLight ? '#334155' : 'rgba(255,255,255,0.82)';
    ctx.font = '13px Pretendard, sans-serif';
    ctx.fillText('W/S 또는 ↑/↓ 이동 · Enter/F 선택 · 마우스 클릭 지원', W / 2, H - 22);

    // 스토리 모드 알림 모달
    if (this.storyModal) {
      ctx.fillStyle = 'rgba(0,0,0,0.68)';
      ctx.fillRect(0, 0, W, H);

      const mw = 460, mh = 220;
      const mx = (W - mw) / 2, my = (H - mh) / 2;
      ctx.fillStyle = p.surface;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(mx, my, mw, mh, 18) : ctx.rect(mx, my, mw, mh);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = p.accent;
      ctx.stroke();

      // 상단 컬러 헤더
      ctx.fillStyle = p.highlight;
      ctx.fillRect(mx + 2, my + 2, mw - 4, 48);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 22px SB Aggro, Pretendard, sans-serif';
      ctx.fillText('스토리 모드 안내', W / 2, my + 34);

      ctx.fillStyle = p.text;
      ctx.font = 'bold 24px Pretendard, sans-serif';
      ctx.fillText('없데이트를 기다려주세요!', W / 2, my + 114);

      ctx.fillStyle = p.textMuted;
      ctx.font = '14px Pretendard, sans-serif';
      ctx.fillText('아직 스토리 모드는 준비 중입니다.', W / 2, my + 142);

      const btn = this.modalCloseRect();
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 10) : ctx.rect(btn.x, btn.y, btn.w, btn.h);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 17px Pretendard, sans-serif';
      ctx.fillText('확인', btn.x + btn.w / 2, btn.y + 29);
    }
  },
};
