// theme15.js — 버려진 성락 그래픽 (허공의 고딕 성). 판정에는 영향 없음.
// 팔레트: #131B2B #2F4A63 #5B91A3 #CFEAE0
const CASTLE_PAL = { night: '#131B2B', slate: '#2F4A63', steel: '#5B91A3', pale: '#CFEAE0', ink: '#0a0f1a' };

const CastleTheme = {
  PAD: 40,
  time: 0,
  map: null,

  init(map) {
    this.map = map;
    const { w, h } = map.bounds;
    let seed = 77;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.rnd = rnd;
    this.sky = document.createElement('canvas');
    this.sky.width = w + this.PAD * 2;
    this.sky.height = h + this.PAD * 2;
    const c = this.sky.getContext('2d');
    c.translate(this.PAD, this.PAD);
    this.paintSky(c, w, h, rnd);
    this.debris = Array.from({ length: 14 }, () => ({
      x: rnd() * w, y: rnd() * h, s: 3 + rnd() * 7, vy: -(4 + rnd() * 10), ph: rnd() * 6.28,
    }));
    this.mist = Array.from({ length: 7 }, (_, i) => ({
      x: rnd() * w, y: h - 120 + rnd() * 140, r: 140 + rnd() * 120, v: 6 + rnd() * 10, a: 0.05 + rnd() * 0.05,
    }));
  },

  // ---------- 고딕 구조물 헬퍼 ----------
  // 뾰족 아치(랜싯) 경로: 바닥 중심 (x, y), 폭 w, 높이 h
  lancet(c, x, y, w, h) {
    c.beginPath();
    c.moveTo(x - w / 2, y);
    c.lineTo(x - w / 2, y - h * 0.55);
    c.quadraticCurveTo(x - w / 2, y - h * 0.85, x, y - h);
    c.quadraticCurveTo(x + w / 2, y - h * 0.85, x + w / 2, y - h * 0.55);
    c.lineTo(x + w / 2, y);
    c.closePath();
  },

  // 첨탑 달린 탑
  tower(c, x, baseY, w, h, spire, glow) {
    c.beginPath();
    c.rect(x - w / 2, baseY - h, w, h);
    c.fill();
    // 뾰족 지붕
    c.beginPath();
    c.moveTo(x - w / 2 - 4, baseY - h);
    c.lineTo(x, baseY - h - spire);
    c.lineTo(x + w / 2 + 4, baseY - h);
    c.closePath();
    c.fill();
    // 모서리 작은 첨탑
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(x + sx * (w / 2) - 4, baseY - h);
      c.lineTo(x + sx * (w / 2), baseY - h - spire * 0.35);
      c.lineTo(x + sx * (w / 2) + 4, baseY - h);
      c.fill();
    }
    if (glow) {
      const prev = c.fillStyle;
      c.fillStyle = glow;
      const n = Math.max(1, Math.floor(h / 70));
      for (let i = 0; i < n; i++) {
        this.lancet(c, x, baseY - 24 - i * 62, Math.min(14, w * 0.3), 34);
        c.fill();
      }
      c.fillStyle = prev;
    }
  },

  paintSky(c, w, h, rnd) {
    const P = this.PAD, C = CASTLE_PAL;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, C.night);
    g.addColorStop(0.65, '#1c2b40');
    g.addColorStop(1, C.slate);
    c.fillStyle = g;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    // 별
    for (let i = 0; i < 70; i++) {
      c.fillStyle = `rgba(207,234,224,${0.15 + rnd() * 0.5})`;
      const s = rnd() < 0.15 ? 2 : 1;
      c.fillRect(rnd() * w, rnd() * h * 0.6, s, s);
    }
    // 창백한 달
    const mx = w * 0.5, my = 150;
    const halo = c.createRadialGradient(mx, my, 10, mx, my, 280);
    halo.addColorStop(0, 'rgba(207,234,224,0.55)');
    halo.addColorStop(0.3, 'rgba(91,145,163,0.28)');
    halo.addColorStop(1, 'rgba(91,145,163,0)');
    c.fillStyle = halo;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    c.fillStyle = C.pale;
    c.beginPath(); c.arc(mx, my, 52, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(91,145,163,0.35)';
    c.beginPath(); c.arc(mx - 14, my - 8, 12, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(mx + 18, my + 16, 8, 0, Math.PI * 2); c.fill();

    // 먼 성 실루엣 (가장 연함)
    c.fillStyle = 'rgba(47,74,99,0.55)';
    const far = [[90, 330, 50, 150, 90], [190, 340, 40, 110, 70], [770, 335, 44, 140, 85], [870, 345, 50, 160, 95]];
    for (const [x, by, tw, th, sp] of far) this.tower(c, x, by + 200, tw, th + 200, sp, null);
    // 성 본관 (중앙 뒤)
    c.fillStyle = 'rgba(19,27,43,0.92)';
    const baseY = h + 10;
    c.fillRect(250, 300, 460, baseY - 300);
    // 흉벽
    for (let x = 250; x < 710; x += 26) c.fillRect(x, 288, 14, 14);
    // 본관 탑들
    this.tower(c, 250, baseY, 56, 330, 120, 'rgba(91,145,163,0.75)');
    this.tower(c, 710, baseY, 56, 340, 130, 'rgba(91,145,163,0.75)');
    this.tower(c, 360, baseY, 40, 270, 80, 'rgba(91,145,163,0.6)');
    this.tower(c, 600, baseY, 40, 280, 85, 'rgba(91,145,163,0.6)');
    // 중앙 박공 + 대형 첨탑
    this.tower(c, 480, baseY, 90, 300, 190, null);
    // 장미창
    c.save();
    c.translate(480, 345);
    c.fillStyle = 'rgba(91,145,163,0.55)';
    c.beginPath(); c.arc(0, 0, 36, 0, Math.PI * 2); c.fill();
    c.strokeStyle = C.night; c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, 36, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(0, 0, 11, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      c.beginPath(); c.moveTo(Math.cos(a) * 11, Math.sin(a) * 11); c.lineTo(Math.cos(a) * 36, Math.sin(a) * 36); c.stroke();
    }
    c.restore();
    // 본관 랜싯 창문 (일부는 부서진 듯 불이 꺼짐)
    for (let i = 0; i < 7; i++) {
      const x = 300 + i * 60;
      if (Math.abs(x - 480) < 50) continue;
      c.fillStyle = rnd() < 0.55 ? 'rgba(91,145,163,0.7)' : 'rgba(47,74,99,0.8)';
      this.lancet(c, x, 470, 18, 62); c.fill();
      this.lancet(c, x, 400, 18, 52); c.fill();
    }
    // 허공으로 이어지는 하단 부서진 단면 (아래로 갈수록 안개에 잠김)
    const fade = c.createLinearGradient(0, h - 160, 0, h);
    fade.addColorStop(0, 'rgba(19,27,43,0)');
    fade.addColorStop(1, 'rgba(19,27,43,0.9)');
    c.fillStyle = fade;
    c.fillRect(-P, h - 160, w + P * 2, 160 + P);
    // 비행 부벽(플라잉 버트레스) 아치
    c.strokeStyle = 'rgba(19,27,43,0.95)';
    c.lineWidth = 10;
    for (const [x1, x2] of [[250, 140], [710, 820]]) {
      c.beginPath(); c.moveTo(x1, 420); c.quadraticCurveTo((x1 + x2) / 2, 330, x2, 440); c.stroke();
    }
  },

  update(dt) {
    this.time += dt;
    if (!this.map) return;
    const { w, h } = this.map.bounds;
    for (const d of this.debris) {
      d.y += d.vy * dt;
      d.x += Math.sin(this.time * 0.6 + d.ph) * 6 * dt;
      if (d.y < -10) { d.y = h + 10; d.x = Math.random() * w; }
    }
    for (const m of this.mist) {
      m.x += m.v * dt;
      if (m.x - m.r > w) m.x = -m.r;
    }
  },

  inBattle() {
    return typeof SceneManager !== 'undefined' && typeof BattleScene !== 'undefined' && SceneManager.current === BattleScene;
  },

  drawBackground(ctx, camera) {
    const { w, h } = this.map.bounds;
    ctx.drawImage(this.sky, -this.PAD + (camera.x - w / 2) * 0.08, -this.PAD + (camera.y - h / 2) * 0.08);
    // 안개
    for (const m of this.mist) {
      const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
      g.addColorStop(0, `rgba(91,145,163,${m.a})`);
      g.addColorStop(1, 'rgba(91,145,163,0)');
      ctx.fillStyle = g;
      ctx.fillRect(m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
    }
    // 떠다니는 돌 조각
    ctx.fillStyle = 'rgba(207,234,224,0.35)';
    for (const d of this.debris) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(this.time * 0.3 + d.ph);
      ctx.fillRect(-d.s / 2, -d.s / 2, d.s, d.s * 0.7);
      ctx.restore();
    }
    // 번개 줄기 (배경 쪽)
    const m = this.map;
    if (m.boltLife > 0) this.drawBolt(ctx, m);
  },

  drawBolt(ctx, m) {
    let s = m.boltSeed;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const a = Math.min(1, m.boltLife / 0.12);
    const pts = [];
    let x = m.boltX, y = -20;
    pts.push([x, y]);
    while (y < 360) {
      y += 30 + r() * 30;
      x += (r() - 0.5) * 70;
      pts.push([x, y]);
    }
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.globalAlpha = a;
    for (const [lw, col] of [[10, 'rgba(91,145,163,0.5)'], [4, CASTLE_PAL.pale], [1.8, '#fff']]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath();
      pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
      ctx.stroke();
    }
    // 가지
    ctx.lineWidth = 2; ctx.strokeStyle = CASTLE_PAL.pale;
    for (let i = 2; i < pts.length - 1; i += 2) {
      ctx.beginPath();
      ctx.moveTo(pts[i][0], pts[i][1]);
      ctx.lineTo(pts[i][0] + (r() - 0.5) * 110, pts[i][1] + 40 + r() * 40);
      ctx.stroke();
    }
    ctx.restore();
  },

  // ---------- 발판 ----------
  drawPlatforms(ctx) {
    ctx.lineJoin = 'miter';
    for (const p of this.map.platforms) {
      if (p.crumble) this.drawCrumble(ctx, p);
      else this.drawStone(ctx, p, p.y, 1, 0, 0);
    }
  },

  // 고딕 석조 발판: 윗면 + 뾰족 아치 아랫단 + 모서리 첨탑
  drawStone(ctx, p, y, alpha, shake, cracks) {
    const C = CASTLE_PAL;
    const x = p.x + shake, w = p.w, h = p.h;
    ctx.save();
    ctx.globalAlpha = alpha;
    // 몸통
    ctx.fillStyle = C.slate;
    ctx.fillRect(x, y, w, h);
    // 아랫단 뾰족 아치 장식 띠
    const n = Math.max(2, Math.round(w / 34));
    const aw = w / n;
    ctx.fillStyle = C.night;
    for (let i = 0; i < n; i++) {
      this.lancet(ctx, x + aw * (i + 0.5), y + h, aw * 0.72, h * 0.8 + 6);
      ctx.fill();
    }
    // 아래로 매달린 부서진 석재(고드름처럼)
    ctx.fillStyle = C.slate;
    for (let i = 0; i < n; i++) {
      const bx = x + aw * (i + 0.5), len = 8 + ((i * 37 + Math.round(p.x)) % 22);
      ctx.beginPath();
      ctx.moveTo(bx - 4, y + h); ctx.lineTo(bx, y + h + len); ctx.lineTo(bx + 4, y + h);
      ctx.fill();
    }
    // 윗면 하이라이트
    ctx.fillStyle = C.steel;
    ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = C.pale;
    ctx.fillRect(x, y, w, 2);
    // 석재 줄눈
    ctx.strokeStyle = 'rgba(19,27,43,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let bx = x + 26; bx < x + w - 10; bx += 52) { ctx.moveTo(bx, y + 5); ctx.lineTo(bx, y + h - 5); }
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = C.ink;
    ctx.strokeRect(x, y, w, h);
    // 양끝 작은 첨탑(핀너클)
    ctx.fillStyle = C.steel;
    for (const px of [x + 4, x + w - 4]) {
      ctx.beginPath();
      ctx.moveTo(px - 4, y); ctx.lineTo(px, y - 13); ctx.lineTo(px + 4, y);
      ctx.closePath(); ctx.fill();
      ctx.stroke();
    }
    // 금
    if (cracks > 0) {
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const cx = x + w * (0.25 + i * 0.25);
        ctx.moveTo(cx, y + 1); ctx.lineTo(cx - 5, y + h * 0.45); ctx.lineTo(cx + 4, y + h * 0.7); ctx.lineTo(cx - 2, y + h);
      }
      ctx.stroke();
    }
    ctx.restore();
  },

  drawCrumble(ctx, p) {
    const m = this.map;
    switch (p.state) {
      case 'falling': {
        const k = Math.min(1, p.timer / 0.9);
        ctx.save();
        ctx.translate(p.x + p.w / 2, p.baseY + p.fall);
        ctx.rotate((p.x < 480 ? -1 : 1) * k * 0.5);
        ctx.translate(-(p.x + p.w / 2), -p.baseY);
        this.drawStone(ctx, p, p.baseY, 1 - k * 0.6, 0, 1);
        ctx.restore();
        return;
      }
      case 'gone': {
        // 허공에 남은 희미한 윤곽 (곧 다시 생성됨)
        if (p.timer > m.REGEN_DELAY - 1.6) {
          const t = (p.timer - (m.REGEN_DELAY - 1.6)) / 1.6;
          ctx.save();
          ctx.globalAlpha = 0.12 + 0.18 * t * (0.6 + 0.4 * Math.sin(this.time * 10));
          ctx.strokeStyle = CASTLE_PAL.steel;
          ctx.setLineDash([6, 6]);
          ctx.lineWidth = 2;
          ctx.strokeRect(p.x, p.baseY, p.w, p.h);
          ctx.restore();
        }
        return;
      }
      case 'regen': {
        const t = Math.min(1, p.timer / m.REGEN_FADE);
        // 돌이 모여드는 느낌: 아래에서 올라오며 선명해진다
        this.drawStone(ctx, p, p.baseY + (1 - t) * 18, t * 0.85, 0, 0);
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.8;
        ctx.fillStyle = CASTLE_PAL.pale;
        for (let i = 0; i < 6; i++) {
          const px = p.x + ((i * 53 + this.time * 40) % p.w);
          ctx.fillRect(px, p.baseY - 4 - ((this.time * 60 + i * 17) % 28), 2, 2);
        }
        ctx.restore();
        return;
      }
      default: {
        const shaking = p.state === 'shaking';
        const shake = shaking ? Math.sin(this.time * 60) * (1 + p.standTime * 2) : 0;
        this.drawStone(ctx, p, p.baseY, 1, shake, shaking ? 1 : 0);
        if (shaking) {  // 부스러기
          ctx.fillStyle = CASTLE_PAL.pale;
          for (let i = 0; i < 3; i++) {
            const px = p.x + ((i * 71 + this.time * 90) % p.w);
            ctx.fillRect(px, p.baseY + p.h + ((this.time * 120 + i * 23) % 24), 2, 3);
          }
        }
      }
    }
  },

  // ---------- 번개 섬광 (전체 화면 하얗게) ----------
  drawOverlay(ctx) {
    if (!this.map) return;
    const f = this.map.flash;
    if (!(f > 0.01)) return;
    ctx.save();
    ctx.fillStyle = `rgba(255,255,255,${Math.min(1, f * 1.15).toFixed(3)})`;
    ctx.fillRect(-2000, -2000, 5000, 5000);
    ctx.restore();
  },

  // 맵 선택 카드용 썸네일
  makeThumb(map) {
    try {
      const cv = document.createElement('canvas');
      cv.width = 320; cv.height = 180;
      const c = cv.getContext('2d');
      const prevMap = this.map;
      this.init(map);
      map.reset?.();
      c.save();
      c.scale(320 / map.bounds.w, 180 / map.bounds.h);
      c.drawImage(this.sky, -this.PAD, -this.PAD);
      this.drawPlatforms(c);
      c.restore();
      this.map = prevMap;
      return cv.toDataURL('image/png');
    } catch (e) {
      return null;
    }
  },
};

if (typeof MAP15 !== 'undefined' && typeof document !== 'undefined') {
  const thumb = CastleTheme.makeThumb(MAP15);
  if (thumb) MAP15.thumb = thumb;
}
