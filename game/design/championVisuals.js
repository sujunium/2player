// championVisuals.js — 캐릭터 외형 모드(none / parts / asset), 발밑 팀 링, 13종 파츠, 커스텀 PNG 에셋
// 판정에는 영향 없음. 기존 챔피언별 drawOver(고글, 머리띠, 도끼, 드론 등)와 겹치지 않게 보완한다.

const ChampionVisuals = {
  MODES: ['none', 'parts', 'asset'],
  MODE_LABELS: {
    none: '기본 (악세사리 없음)',
    parts: '파츠 착용',
    asset: '에셋 착용',
  },
  ASSET_DIR: 'asset/champions/',
  ASSET_FILES: {
    '삼손': { p1: 'champion1_p1.png', p2: 'champion1_p2.png' },
    '썬더': { p1: 'champion2_p1.png', p2: 'champion2_p2.png' },
    '오리가미': { p1: 'champion3_p1.png', p2: 'champion3_p2.png' },
    '스파이더맨': { p1: '2-Spider-man_asset_p1.png', p2: '3-Spider-man_asset_p2.png' },
    '검성': { p1: 'swordmaster_p1.png', p2: 'swordmaster_p2.png' },
  },
  PROFILE_FILES: {
    '삼손': 'cham1.png',
    '썬더': 'cham2.png',
    '오리가미': 'cham3.png',
    '스파이더맨': 'spiderman_asset.png',
    '검성': 'swordmaster.png',
  },
  _mode: null,
  _images: {},
  _profiles: {},

  get mode() {
    if (this._mode) return this._mode;
    try {
      const saved = localStorage.getItem('game_visual_mode');
      this._mode = this.MODES.includes(saved) ? saved : 'asset';
    } catch (e) {
      this._mode = 'asset';
    }
    return this._mode;
  },

  set mode(val) {
    if (!this.MODES.includes(val)) return;
    this._mode = val;
    try { localStorage.setItem('game_visual_mode', val); } catch (e) { /* 저장 불가 환경 무시 */ }
  },

  hasAsset(name) {
    return !!this.ASSET_FILES[name];
  },

  hasProfile(name) {
    return !!this.PROFILE_FILES[name];
  },

  getProfile(name) {
    if (this.mode !== 'asset') return null;
    const file = this.PROFILE_FILES[name];
    if (!file) return null;
    if (!this._profiles[name]) {
      const img = new Image();
      img.src = this.ASSET_DIR + file;
      this._profiles[name] = img;
    }
    const img = this._profiles[name];
    return img.complete && img.naturalWidth > 0 ? img : null;
  },

  getAsset(f) {
    if (this.mode !== 'asset' || f._skipAsset) return null;
    const name = f.kit?.name;
    const entry = this.ASSET_FILES[name];
    if (!entry) return null;
    const isP1 = typeof PLAYER_COLORS !== 'undefined' ? f.color === PLAYER_COLORS[0] : true;
    const key = `${name}_${isP1 ? 'p1' : 'p2'}`;
    if (!this._images[key]) {
      const img = new Image();
      img.src = this.ASSET_DIR + (isP1 ? entry.p1 : entry.p2);
      this._images[key] = img;
    }
    const img = this._images[key];
    return img.complete && img.naturalWidth > 0 ? img : null;
  },

  drawAsset(ctx, f, img, cy, r) {
    const dir = f.facing >= 0 ? 1 : -1;
    const size = r * 2;
    const aspect = img.naturalWidth / img.naturalHeight;
    const drawH = size;
    const drawW = drawH * aspect;

    ctx.save();
    ctx.translate(f.x, cy);
    if (dir < 0) ctx.scale(-1, 1);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  },

  now() {
    return performance.now() * 0.001;
  },

  rrect(ctx, x, y, w, h, rad) {
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, rad);
    } else {
      ctx.rect(x, y, w, h);
    }
  },

  // 발밑 P1/P2 팀 링
  drawGroundRing(ctx, f) {
    if (f.invisible) return;
    const rx = f.w * 0.56;
    const ry = 7;

    ctx.save();
    ctx.globalAlpha = f.onGround ? 0.85 : 0.45;
    ctx.strokeStyle = f.color;
    ctx.lineWidth = f.onGround ? 3 : 2;
    ctx.beginPath();
    ctx.ellipse(f.x, f.y + 1, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },

  // 원형 바디 안쪽에 그려지는 문양 및 시선(facing) 눈
  drawBodyDetail(ctx, f, cy, r) {
    const cx = f.x;
    const dir = f.facing >= 0 ? 1 : -1;
    const name = f.kit?.name ?? '';

    ctx.save();
    // 클리핑해서 원 밖으로 삐져나오지 않게 처리
    ctx.beginPath();
    ctx.arc(cx, cy, r - 5, 0, Math.PI * 2);
    ctx.clip();

    // 챔피언별 내부 문양
    if (name === '스파이더맨') {
      ctx.strokeStyle = 'rgba(17, 17, 17, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
      ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx - r * 0.7, cy - r * 0.7); ctx.lineTo(cx + r * 0.7, cy + r * 0.7);
      ctx.moveTo(cx + r * 0.7, cy - r * 0.7); ctx.lineTo(cx - r * 0.7, cy + r * 0.7);
      ctx.stroke();
    } else if (name === '건슬링어') {
      // 가슴 쪽 작은 황동 보안관 배지
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.arc(cx - dir * 6, cy + 12, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  },

  // 바디 테두리 위에 얹는 챔피언별 고유 실루엣/장비 파츠
  drawAccessory(ctx, f, cy, r) {
    const cx = f.x;
    const dir = f.facing >= 0 ? 1 : -1;
    const t = this.now();
    const sway = Math.sin(t * 7 + (f.spawn?.x ?? 0)) * 3;
    const name = f.kit?.name ?? '';

    ctx.save();
    switch (name) {
      case '삼손': {
        // 황금 머리띠 + 휘날리는 꼬리
        ctx.fillStyle = '#FFD43B';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        this.rrect(ctx, cx - r + 1, cy - 15, (r - 1) * 2, 7, 3);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx - dir * (r - 2), cy - 12);
        ctx.lineTo(cx - dir * (r + 15), cy - 10 + sway);
        ctx.lineTo(cx - dir * (r + 10), cy - 3 + sway * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case '썬더': {
        // 지직거리는 번개 뿔 두 개
        ctx.fillStyle = '#FFE066';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + side * 9, cy - r + 3);
          ctx.lineTo(cx + side * 19, cy - r - 9);
          ctx.lineTo(cx + side * 13, cy - r - 8);
          ctx.lineTo(cx + side * 16, cy - r - 17);
          ctx.lineTo(cx + side * 4, cy - r - 4);
          ctx.lineTo(cx + side * 10, cy - r - 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case '오리가미': {
        // 각진 종이 왕관(모자) + 등 쪽 작은 종이 날개
        ctx.fillStyle = '#F8F9FA';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        // 등 쪽 날개
        ctx.beginPath();
        ctx.moveTo(cx - dir * (r - 6), cy - 2);
        ctx.lineTo(cx - dir * (r + 13), cy - 11 + sway * 0.4);
        ctx.lineTo(cx - dir * (r + 7), cy + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 머리 위 종이 접힌 관
        ctx.beginPath();
        ctx.moveTo(cx - 16, cy - r + 5);
        ctx.lineTo(cx - 11, cy - r - 11);
        ctx.lineTo(cx - 3, cy - r - 2);
        ctx.lineTo(cx + 2, cy - r - 14);
        ctx.lineTo(cx + 10, cy - r - 2);
        ctx.lineTo(cx + 16, cy - r + 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case '폭탄마': {
        // 머리 위 폭탄 꼭지 + 타오르는 도화선 스파크 (기존 고글 보완)
        ctx.fillStyle = '#343A40';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.fillRect(cx - 9, cy - r - 3, 18, 8);
        ctx.strokeRect(cx - 9, cy - r - 3, 18, 8);
        ctx.strokeStyle = '#D0BFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r - 3);
        ctx.quadraticCurveTo(cx - dir * 8, cy - r - 13, cx + dir * 4, cy - r - 16);
        ctx.stroke();
        // 불꽃 스파크
        const sparkR = 4.5 + Math.sin(t * 28) * 1.6;
        ctx.fillStyle = Math.sin(t * 40) > 0 ? '#FFD43B' : '#FF922B';
        ctx.beginPath();
        ctx.arc(cx + dir * 4, cy - r - 16, sparkR, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case '팔콘': {
        // 헤드셋 안테나
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - dir * (r - 6), cy - r + 10);
        ctx.lineTo(cx - dir * (r + 2), cy - r - 10);
        ctx.stroke();
        ctx.fillStyle = '#66D9E8';
        ctx.beginPath();
        ctx.arc(cx - dir * (r + 2), cy - r - 11, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        break;
      }

      case 'X': {
        // 바이킹 뿔 두 개 (기존 도끼 이미지 보완)
        ctx.fillStyle = '#EAECF0';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2.2;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + side * 14, cy - r + 7);
          ctx.quadraticCurveTo(cx + side * 28, cy - r + 2, cx + side * 26, cy - r - 12);
          ctx.quadraticCurveTo(cx + side * 18, cy - r - 2, cx + side * 8, cy - r + 3);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case '프로즌': {
        // 반투명 얼음 결정 왕관
        ctx.fillStyle = '#A5D8FF';
        ctx.strokeStyle = '#1864AB';
        ctx.lineWidth = 2;
        const pts = [[-13, -8], [0, -17], [13, -8]];
        for (const [ox, top] of pts) {
          ctx.beginPath();
          ctx.moveTo(cx + ox - 6, cy - r + 5);
          ctx.lineTo(cx + ox, cy - r + top);
          ctx.lineTo(cx + ox + 6, cy - r + 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case '검성': {
        // 넓은 삿갓 실루엣
        ctx.fillStyle = '#3B3F46';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx - r - 11, cy - r + 9);
        ctx.lineTo(cx, cy - r - 12);
        ctx.lineTo(cx + r + 11, cy - r + 9);
        ctx.quadraticCurveTo(cx, cy - r + 14, cx - r - 11, cy - r + 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 삿갓 띠
        ctx.strokeStyle = '#EAECF0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 16, cy - r + 2);
        ctx.lineTo(cx + 16, cy - r + 2);
        ctx.stroke();
        break;
      }

      case '엘리맨탈': {
        // 현재 원소 형태(f.form)에 따라 색이 바뀌는 부유 룬 마름모
        const elemColor = (typeof ELEM11 !== 'undefined' && ELEM11[f.form]) || '#FFD43B';
        const jy = cy - r - 12 + Math.sin(t * 5) * 3;
        ctx.fillStyle = elemColor;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, jy - 8);
        ctx.lineTo(cx + 7, jy);
        ctx.lineTo(cx, jy + 8);
        ctx.lineTo(cx - 7, jy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case '협객': {
        // 어두운 두건 끝자락 + 떠다니는 목도리 꼬리
        ctx.fillStyle = '#1F2933';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        // 두건
        ctx.beginPath();
        ctx.arc(cx, cy - 2, r - 1, Math.PI * 1.08, Math.PI * 1.92);
        ctx.lineTo(cx + r - 3, cy - r + 12);
        ctx.quadraticCurveTo(cx, cy - r + 4, cx - r + 3, cy - r + 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 목도리 꼬리
        ctx.fillStyle = '#63E6BE';
        ctx.beginPath();
        ctx.moveTo(cx - dir * (r - 6), cy + 6);
        ctx.lineTo(cx - dir * (r + 14), cy + 10 + sway);
        ctx.lineTo(cx - dir * (r + 10), cy + 17 + sway * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case '건슬링어': {
        // 카우보이 모자 + 황동 모자띠
        ctx.fillStyle = '#5C3D2E';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2.5;
        // 챙
        ctx.beginPath();
        ctx.ellipse(cx, cy - r + 7, r + 9, 6.5, -dir * 0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 모자 윗부분
        ctx.beginPath();
        this.rrect(ctx, cx - 17, cy - r - 12, 34, 19, [8, 8, 2, 2]);
        ctx.fill();
        ctx.stroke();
        // 황동 띠
        ctx.fillStyle = '#FFD43B';
        ctx.fillRect(cx - 16, cy - r + 1, 32, 4);
        break;
      }

      case '독왕': {
        // 독빛 왕관 + 보석
        ctx.fillStyle = '#40C057';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 15, cy - r + 6);
        ctx.lineTo(cx - 17, cy - r - 9);
        ctx.lineTo(cx - 6, cy - r - 2);
        ctx.lineTo(cx, cy - r - 14);
        ctx.lineTo(cx + 6, cy - r - 2);
        ctx.lineTo(cx + 17, cy - r - 9);
        ctx.lineTo(cx + 15, cy - r + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#B197FC';
        ctx.beginPath();
        ctx.arc(cx, cy - r + 1, 3.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      default:
        break;
    }
    ctx.restore();
  },
};
