// homeScene.js — 게임 시작 홈 화면
// 브랜드 컬러(#007DCC, #FFB900, #D10056, #B2054C)와 Preferences 테마를 사용한다.
const HomeScene = {
  OPTIONS: [
    { id: 'normal', title: '일반 게임', sub: '2인 로컬 대전 · 캐릭터 / 맵 선택' },
    { id: 'boss', title: '보스전 (협동)', sub: '2인 협동 보스 레이드 · 시간 내 토벌!' },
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
    const bw = 380, bh = 64, gap = 12;
    const startY = 208;
    return { x: (W - bw) / 2, y: startY + i * (bh + gap), w: bw, h: bh };
  },

  modalCloseRect() {
    const W = CONFIG.screen.baseW, H = CONFIG.screen.baseH;
    return { x: W / 2 - 90, y: H / 2 + 44, w: 180, h: 46 };
  },

  activate(id) {
    Preferences.playUiBeep(640, 0.06);
    if (id === 'normal') {
      SceneManager.change(SelectScene, { mode: 'normal' });
    } else if (id === 'boss') {
      SceneManager.change(SelectScene, { mode: 'boss' });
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

  getTopChampions(limit = 5) {
    if (typeof Stats === 'undefined' || !Stats.getAll) return { totalMatches: 0, list: [] };
    const all = Stats.getAll();
    const champions = all.champions || {};
    const names = typeof KITS !== 'undefined'
      ? KITS.map(k => k?.name).filter(Boolean)
      : Object.keys(champions);

    const list = names
      .map(name => {
        const c = champions[name];
        if (!c || c.picks <= 0) return null;
        const pickRate = Number(c.pickRate) || 0;
        const winRate = Number(c.winRate) || 0;
        const score = winRate * 0.6 + pickRate * 0.4;
        return { name, picks: c.picks, wins: c.wins, pickRate, winRate, score };
      })
      .filter(Boolean)
      .sort((a, b) => (b.score - a.score) || (b.picks - a.picks) || (b.wins - a.wins) || a.name.localeCompare(b.name, 'ko'))
      .slice(0, limit);

    return { totalMatches: all.totalMatches || 0, list };
  },

  getHoneyPicks(limit = 2, excludeNames = []) {
    if (typeof Stats === 'undefined') return [];
    if (typeof Stats.getHoneyPicks === 'function') {
      return Stats.getHoneyPicks(limit, excludeNames);
    }
    return [];
  },

  drawTopChampionsPanel(ctx, p) {
    const px = 22, py = 174, pw = 248, ph = 354;
    const { totalMatches, list } = this.getTopChampions(5);
    const topNames = list.map(item => item.name);
    const honeyList = this.getHoneyPicks(2, topNames);
    const drawRounded = (x, y, w, h, r) => {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
      else ctx.rect(x, y, w, h);
    };

    ctx.save();
    // 패널 배경
    ctx.fillStyle = p.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.88)';
    drawRounded(px, py, pw, ph, 14);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = p.isLight ? 'rgba(15,23,42,0.18)' : 'rgba(255,255,255,0.24)';
    ctx.stroke();

    // 상단 헤더 바
    ctx.fillStyle = p.primary;
    drawRounded(px + 2, py + 2, pw - 4, 32, 12);
    ctx.fill();
    // 헤더 하단 직각 마감
    ctx.fillRect(px + 2, py + 18, pw - 4, 16);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13.5px SB Aggro, Pretendard, sans-serif';
    ctx.fillText('유력 챔피언 TOP 5', px + 14, py + 23);

    ctx.textAlign = 'right';
    ctx.fillStyle = p.accent;
    ctx.font = 'bold 11px Pretendard, sans-serif';
    ctx.fillText(`총 ${totalMatches}전`, px + pw - 14, py + 22);

    if (list.length === 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = p.text;
      ctx.font = 'bold 13px Pretendard, sans-serif';
      ctx.fillText('아직 기록된 전적이 없습니다', px + pw / 2, py + 128);
      ctx.fillStyle = p.textMuted;
      ctx.font = '11.5px Pretendard, sans-serif';
      ctx.fillText('대전을 완료하면 최근 픽률·승률', px + pw / 2, py + 150);
      ctx.fillText('상위 5위가 여기에 표시됩니다.', px + pw / 2, py + 168);
    } else {
      const startY = py + 40;
      const rowH = 35;
      const gap = 4;
      const rankColors = ['#FFB900', '#94A3B8', '#D97706', p.primary, p.highlight];

      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const ry = startY + i * (rowH + gap);

        // 행 카드
        ctx.fillStyle = p.isLight ? 'rgba(226,232,240,0.65)' : 'rgba(30,44,71,0.72)';
        drawRounded(px + 10, ry, pw - 20, rowH, 7);
        ctx.fill();

        if (i === 0) {
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = p.accent;
          ctx.stroke();
        }

        // 순위 배지
        const bx = px + 17, by = ry + 7.5, bs = 20;
        ctx.fillStyle = rankColors[i] || p.primary;
        drawRounded(bx, by, bs, bs, 5);
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = i === 0 ? '#111111' : '#FFFFFF';
        ctx.font = 'bold 11.5px Pretendard, sans-serif';
        ctx.fillText(String(i + 1), bx + bs / 2, by + 14);

        // 챔피언 이름
        ctx.textAlign = 'left';
        ctx.fillStyle = p.text;
        ctx.font = 'bold 12px Pretendard, sans-serif';
        ctx.fillText(item.name, px + 44, ry + 14);

        // 픽 수
        ctx.textAlign = 'right';
        ctx.fillStyle = p.textMuted;
        ctx.font = '10px Pretendard, sans-serif';
        ctx.fillText(`${item.picks}판`, px + pw - 16, ry + 14);

        // 픽률 / 승률
        ctx.textAlign = 'left';
        ctx.fillStyle = p.isLight ? '#0369A1' : '#7DD3FC';
        ctx.font = 'bold 10.5px Pretendard, sans-serif';
        ctx.fillText(`픽률 ${item.pickRate.toFixed(1)}%`, px + 44, ry + 29);

        ctx.textAlign = 'right';
        ctx.fillStyle = item.winRate >= 50
          ? (p.isLight ? '#BE123C' : '#FB7185')
          : p.textMuted;
        ctx.font = 'bold 10.5px Pretendard, sans-serif';
        ctx.fillText(`승률 ${item.winRate.toFixed(1)}%`, px + pw - 16, ry + 29);
      }
    }

    // 오늘의 꿀픽 섹션 (TOP 5에 없는 승률 급상승 챔피언)
    const hy = py + 237;
    ctx.strokeStyle = p.isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 12, hy);
    ctx.lineTo(px + pw - 12, hy);
    ctx.stroke();

    // 섹션 헤더
    ctx.fillStyle = '#FFB900';
    drawRounded(px + 12, hy + 7, 4, 12, 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = p.isLight ? '#B45309' : '#FFD43B';
    ctx.font = 'bold 12px SB Aggro, Pretendard, sans-serif';
    ctx.fillText('오늘의 꿀픽', px + 21, hy + 17);

    ctx.textAlign = 'right';
    ctx.fillStyle = p.isLight ? '#D97706' : '#FDE68A';
    ctx.font = 'bold 10px Pretendard, sans-serif';
    ctx.fillText('승률 급상승', px + pw - 14, hy + 16);

    const hStartY = hy + 23;
    const hRowH = 36;
    const hGap = 4;

    if (honeyList.length === 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = p.textMuted;
      ctx.font = '10.5px Pretendard, sans-serif';
      ctx.fillText(
        list.length === 0 ? '대전 후 급상승 챔피언이 추천됩니다' : '순위 외 기록된 챔피언이 없습니다',
        px + pw / 2,
        hStartY + 36,
      );
    } else {
      for (let i = 0; i < honeyList.length; i++) {
        const item = honeyList[i];
        const ry = hStartY + i * (hRowH + hGap);
        const isSurge = item.hasTrend && item.delta > 0;

        ctx.fillStyle = p.isLight ? 'rgba(255,185,0,0.16)' : 'rgba(255,185,0,0.13)';
        drawRounded(px + 10, ry, pw - 20, hRowH, 7);
        ctx.fill();
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = isSurge
          ? 'rgba(255,185,0,0.85)'
          : (p.isLight ? 'rgba(217,119,6,0.45)' : 'rgba(255,185,0,0.4)');
        ctx.stroke();

        // 꿀픽 배지
        const bx = px + 17, by = ry + 8, bs = 20;
        ctx.fillStyle = isSurge ? '#FFB900' : (p.isLight ? '#F59E0B' : '#D97706');
        drawRounded(bx, by, bs, bs, 5);
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#111111';
        ctx.font = 'bold 11px Pretendard, sans-serif';
        ctx.fillText('▲', bx + bs / 2, by + 14);

        // 챔피언 이름
        ctx.textAlign = 'left';
        ctx.fillStyle = p.text;
        ctx.font = 'bold 12px Pretendard, sans-serif';
        ctx.fillText(item.name, px + 44, ry + 15);

        // 우측 상단: 급상승 폭 또는 판수
        ctx.textAlign = 'right';
        if (isSurge) {
          ctx.fillStyle = p.isLight ? '#BE123C' : '#FB7185';
          ctx.font = 'bold 10.5px Pretendard, sans-serif';
          ctx.fillText(`+${item.delta.toFixed(1)}%p ↑`, px + pw - 16, ry + 15);
        } else {
          ctx.fillStyle = p.textMuted;
          ctx.font = '10px Pretendard, sans-serif';
          ctx.fillText(`${item.picks}판`, px + pw - 16, ry + 15);
        }

        // 하단 승률 정보
        ctx.textAlign = 'left';
        ctx.fillStyle = p.isLight ? '#B45309' : '#FDE68A';
        ctx.font = 'bold 10.5px Pretendard, sans-serif';
        ctx.fillText(
          isSurge ? `최근 ${item.recentWinRate.toFixed(1)}%` : `승률 ${item.winRate.toFixed(1)}%`,
          px + 44,
          ry + 30,
        );

        ctx.textAlign = 'right';
        ctx.fillStyle = p.textMuted;
        ctx.font = '10px Pretendard, sans-serif';
        ctx.fillText(
          isSurge ? `전체 ${item.winRate.toFixed(1)}%` : `픽률 ${item.pickRate.toFixed(1)}%`,
          px + pw - 16,
          ry + 30,
        );
      }
    }

    // 하단 기준 문구
    ctx.textAlign = 'center';
    ctx.fillStyle = p.textMuted;
    ctx.font = '9.5px Pretendard, sans-serif';
    ctx.fillText('기준: 승률 60% + 픽률 40% · 꿀픽은 TOP 5 제외', px + pw / 2, py + ph - 7);

    ctx.restore();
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

    // 4개 메뉴 버튼
    const btnColors = [p.primary, '#9333EA', p.highlight, p.deep];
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
      ctx.fillRect(r.x + 12, r.y + 13, 6, r.h - 26);

      ctx.textAlign = 'left';
      ctx.fillStyle = active ? '#FFFFFF' : p.text;
      ctx.font = 'bold 24px SB Aggro, Pretendard, sans-serif';
      ctx.fillText(opt.title, r.x + 34, r.y + 33);

      ctx.fillStyle = active ? 'rgba(255,255,255,0.9)' : p.textMuted;
      ctx.font = '12.5px Pretendard, sans-serif';
      ctx.fillText(opt.sub, r.x + 34, r.y + 52);

      if (active) {
        ctx.textAlign = 'right';
        ctx.fillStyle = p.accent;
        ctx.font = 'bold 20px Pretendard, sans-serif';
        ctx.fillText('▶', r.x + r.w - 20, r.y + 40);
      }
      ctx.restore();
    });

    // 하단 안내 문구
    ctx.textAlign = 'center';
    ctx.fillStyle = p.isLight ? '#334155' : 'rgba(255,255,255,0.82)';
    ctx.font = '13px Pretendard, sans-serif';
    ctx.fillText('W/S 또는 ↑/↓ 이동 · Enter/F 선택 · 마우스 클릭 지원', W / 2, H - 22);

    // 왼쪽 칸: 최근 유력한 챔피언 TOP 5 (픽률 · 승률)
    this.drawTopChampionsPanel(ctx, p);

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
