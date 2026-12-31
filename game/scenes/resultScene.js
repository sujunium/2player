// resultScene.js — 전투 종료 엔딩 화면 (승자 표시, 다시 하기, 캐릭터/맵 선택, 홈으로)
const ResultScene = {
  OPTIONS: [
    { id: 'rematch', label: '다시 하기' },
    { id: 'select', label: '캐릭터 / 맵 선택' },
    { id: 'home', label: '홈으로' },
  ],
  cursor: 0,
  click: null,
  portraits: [],

  enter(params = {}) {
    canvas.width = CONFIG.screen.baseW;
    canvas.height = CONFIG.screen.baseH;
    this.result = params.result ?? '무승부';
    this.mode = params.mode || 'normal';
    this.isBossMode = this.mode === 'boss';
    this.pick = params.pick ? [...params.pick] : [0, 1];
    this.map = params.map ?? MAPS[0];
    this.players = params.players ?? [];
    this.bossKit = params.bossKit ?? null;
    this.bossPick = params.bossPick ?? null;
    this.boss = params.boss ?? null;
    this.clearTime = params.clearTime ?? 0;
    this.timeLimit = params.timeLimit ?? 0;
    this.cursor = 0;
    this.click = null;

    this.portraits = [0, 1].map(i => {
      const kit = KITS[this.pick[i]];
      return SelectScene.getPortrait ? SelectScene.getPortrait(kit, PLAYER_COLORS[i]) : null;
    });
    this.bossPortrait = this.isBossMode && this.bossKit && SelectScene.getPortrait
      ? SelectScene.getPortrait(this.bossKit, typeof BOSS_COLOR !== 'undefined' ? BOSS_COLOR : '#9333EA')
      : null;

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
      const hit = this.OPTIONS.findIndex((_, i) => this.inRect(pt, this.buttonRect(i)));
      if (hit >= 0) this.cursor = hit;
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
    const bw = 220, bh = 54, gap = 22;
    const startX = (W - (bw * 3 + gap * 2)) / 2;
    return { x: startX + i * (bw + gap), y: 422, w: bw, h: bh };
  },

  activate(id) {
    Preferences.playUiBeep(620, 0.06);
    if (id === 'rematch') {
      SceneManager.change(BattleScene, { mode: this.mode, pick: [...this.pick], map: this.map, bossPick: this.bossPick });
    } else if (id === 'select') {
      SceneManager.change(SelectScene, { mode: this.mode, pick: [...this.pick], map: this.map, bossPick: this.bossPick });
    } else if (id === 'home') {
      SceneManager.change(HomeScene);
    }
  },

  update() {
    const click = this.click;
    this.click = null;

    if (Input.justPressed('ArrowLeft') || Input.justPressed('KeyA')) {
      this.cursor = (this.cursor + this.OPTIONS.length - 1) % this.OPTIONS.length;
      Preferences.playUiBeep(520, 0.04);
    }
    if (Input.justPressed('ArrowRight') || Input.justPressed('KeyD')) {
      this.cursor = (this.cursor + 1) % this.OPTIONS.length;
      Preferences.playUiBeep(520, 0.04);
    }
    if (Input.justPressed('Enter') || Input.justPressed('Space') || Input.justPressed('KeyF')) {
      this.activate(this.OPTIONS[this.cursor].id);
      return;
    }
    if (Input.justPressed('Escape')) {
      this.activate('home');
      return;
    }

    if (click) {
      const hit = this.OPTIONS.findIndex((_, i) => this.inRect(click, this.buttonRect(i)));
      if (hit >= 0) this.activate(this.OPTIONS[hit].id);
    }
  },

  render(ctx) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    const p = Preferences.getPalette();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // 배경
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, W, H);

    // 상단 대각선 액센트
    ctx.fillStyle = p.highlight;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 130); ctx.lineTo(0, 102);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = p.accent;
    ctx.fillRect(0, 102, W, 6);

    // 승패 타이틀
    ctx.textAlign = 'center';
    ctx.fillStyle = p.accent;
    ctx.font = 'bold 14px Pretendard, sans-serif';
    ctx.fillText(
      this.isBossMode
        ? `CO-OP BOSS RAID · 경과 ${this.clearTime.toFixed(1)}초 / 제한 ${this.timeLimit}초`
        : 'MATCH RESULT',
      W / 2, 36
    );

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 54px SB Aggro, Pretendard, sans-serif';
    ctx.fillText(this.result, W / 2, 92);

    if (this.isBossMode) {
      const isClear = this.result === '보스 토벌 성공!';
      const contrib = typeof BossMode !== 'undefined' && this.boss
        ? BossMode.getContribution(this.boss)
        : { p1Dmg: 0, p2Dmg: 0, p1Pct: 50, p2Pct: 50, total: 0 };
      const mvpIdx = contrib.total > 0 ? (contrib.p1Dmg >= contrib.p2Dmg ? 0 : 1) : -1;
      const cards = [
        { label: 'PLAYER 1', color: PLAYER_COLORS[0], kit: KITS[this.pick[0]], pl: this.players[0], img: this.portraits[0], win: isClear, dmg: Math.round(contrib.p1Dmg), pct: contrib.p1Pct, mvp: mvpIdx === 0 },
        { label: 'PLAYER 2', color: PLAYER_COLORS[1], kit: KITS[this.pick[1]], pl: this.players[1], img: this.portraits[1], win: isClear, dmg: Math.round(contrib.p2Dmg), pct: contrib.p2Pct, mvp: mvpIdx === 1 },
        { label: 'BOSS', color: typeof BOSS_COLOR !== 'undefined' ? BOSS_COLOR : '#9333EA', kit: this.bossKit, pl: this.boss, img: this.bossPortrait, win: !isClear, dmg: null, pct: null, mvp: false },
      ];
      const cw = 250, ch = 242, gap = 24;
      const startX = (W - (cw * 3 + gap * 2)) / 2;
      cards.forEach((c, idx) => {
        const cx = startX + idx * (cw + gap);
        const cy = 152;
        const hp = c.pl ? Math.ceil(c.pl.hp) : 0;
        const maxHp = c.pl ? c.pl.maxHp : 100;

        ctx.fillStyle = p.surface;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(cx, cy, cw, ch, 14) : ctx.rect(cx, cy, cw, ch);
        ctx.fill();
        ctx.lineWidth = c.win ? 4 : 2;
        ctx.strokeStyle = c.win ? p.accent : p.border;
        ctx.stroke();

        if (c.win || c.mvp) {
          const badgeText = idx === 2 ? 'BOSS WIN' : (c.mvp ? 'MVP!' : 'CLEAR!');
          ctx.fillStyle = c.mvp ? '#FFB900' : p.accent;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(cx + cw / 2 - 48, cy - 15, 96, 28, 14) : ctx.rect(cx + cw / 2 - 48, cy - 15, 96, 28);
          ctx.fill();
          ctx.fillStyle = '#111111';
          ctx.font = 'bold 13px SB Aggro, Pretendard, sans-serif';
          ctx.fillText(badgeText, cx + cw / 2, cy + 4);
        }

        if (c.img) ctx.drawImage(c.img, cx + cw / 2 - 46, cy + 16, 92, 92);

        ctx.fillStyle = c.color;
        ctx.font = 'bold 13px Pretendard, sans-serif';
        ctx.fillText(c.label, cx + cw / 2, cy + 132);

        ctx.fillStyle = p.text;
        ctx.font = 'bold 22px SB Aggro, Pretendard, sans-serif';
        ctx.fillText(c.kit ? c.kit.name : '?', cx + cw / 2, cy + 160);

        const bx = cx + 22, by = cy + 174, bw = cw - 44, bh = 14;
        ctx.fillStyle = p.surfaceAlt;
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = idx === 2 ? '#9333EA' : (c.win ? '#10B981' : '#EF4444');
        ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, hp / Math.max(1, maxHp))), bh);
        ctx.strokeStyle = p.border;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, by, bw, bh);

        ctx.fillStyle = p.textMuted;
        ctx.font = 'bold 11px Pretendard, sans-serif';
        ctx.fillText(`남은 체력 ${hp} / ${maxHp}`, cx + cw / 2, cy + 204);

        if (c.pct !== null) {
          ctx.fillStyle = c.mvp ? '#FFB900' : p.text;
          ctx.font = 'bold 13px Pretendard, sans-serif';
          ctx.fillText(`기여도 ${c.pct}% (${c.dmg} DMG)`, cx + cw / 2, cy + 226);
        } else {
          ctx.fillStyle = p.textMuted;
          ctx.font = 'bold 12px Pretendard, sans-serif';
          ctx.fillText(`총 받은 피해 ${Math.round(contrib.total)}`, cx + cw / 2, cy + 226);
        }
      });
    } else {
    // 두 플레이어 결과 카드
    const winnerIdx = this.result === 'P1 승리' ? 0 : this.result === 'P2 승리' ? 1 : -1;
    [0, 1].forEach(i => {
      const cw = 320, ch = 228;
      const cx = i === 0 ? 120 : W - 120 - cw;
      const cy = 158;
      const isWin = winnerIdx === i;
      const kit = KITS[this.pick[i]];
      const pl = this.players[i];
      const hp = pl ? Math.ceil(pl.hp) : 0;
      const maxHp = pl ? pl.maxHp : 100;

      ctx.fillStyle = p.surface;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(cx, cy, cw, ch, 14) : ctx.rect(cx, cy, cw, ch);
      ctx.fill();
      ctx.lineWidth = isWin ? 5 : 2;
      ctx.strokeStyle = isWin ? p.accent : p.border;
      ctx.stroke();

      if (isWin) {
        ctx.fillStyle = p.accent;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(cx + cw / 2 - 58, cy - 16, 116, 30, 15) : ctx.rect(cx + cw / 2 - 58, cy - 16, 116, 30);
        ctx.fill();
        ctx.fillStyle = '#111111';
        ctx.font = 'bold 14px SB Aggro, Pretendard, sans-serif';
        ctx.fillText('WINNER', cx + cw / 2, cy + 4);
      }

      // 초상화 스냅샷
      const img = this.portraits[i];
      if (img) {
        ctx.drawImage(img, cx + cw / 2 - 52, cy + 20, 104, 104);
      }

      ctx.fillStyle = PLAYER_COLORS[i];
      ctx.font = 'bold 14px Pretendard, sans-serif';
      ctx.fillText(`PLAYER ${i + 1}`, cx + cw / 2, cy + 144);

      ctx.fillStyle = p.text;
      ctx.font = 'bold 24px SB Aggro, Pretendard, sans-serif';
      ctx.fillText(kit.name, cx + cw / 2, cy + 174);

      // 체력 바
      const bx = cx + 32, by = cy + 188, bw = cw - 64, bh = 16;
      ctx.fillStyle = p.surfaceAlt;
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = isWin ? '#10B981' : '#EF4444';
      ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, hp / Math.max(1, maxHp))), bh);
      ctx.strokeStyle = p.border;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = p.textMuted;
      ctx.font = 'bold 12px Pretendard, sans-serif';
      ctx.fillText(`남은 체력 ${hp} / ${maxHp}`, cx + cw / 2, cy + 219);
    });

    // VS 마크
    ctx.fillStyle = p.accent;
    ctx.font = 'bold 34px SB Aggro, Pretendard, sans-serif';
    ctx.fillText('VS', W / 2, 282);
    }

    // 하단 3개 버튼
    const colors = [p.primary, p.highlight, p.deep];
    this.OPTIONS.forEach((opt, i) => {
      const r = this.buttonRect(i);
      const active = i === this.cursor;
      ctx.fillStyle = active ? colors[i] : p.surface;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(r.x, r.y, r.w, r.h, 12) : ctx.rect(r.x, r.y, r.w, r.h);
      ctx.fill();
      ctx.lineWidth = active ? 4 : 2;
      ctx.strokeStyle = active ? p.accent : p.border;
      ctx.stroke();

      ctx.fillStyle = active ? '#FFFFFF' : p.text;
      ctx.font = 'bold 18px SB Aggro, Pretendard, sans-serif';
      ctx.fillText(opt.label, r.x + r.w / 2, r.y + 34);
    });

    ctx.fillStyle = p.textMuted;
    ctx.font = '12px Pretendard, sans-serif';
    ctx.fillText('A/D 또는 ←/→ 선택 · Enter/F 확인 · Esc 홈으로', W / 2, H - 18);
  },
};
