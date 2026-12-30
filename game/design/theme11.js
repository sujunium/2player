// theme11.js — 클럽 그래픽, 음악, 이스터에그 화면. 색상 #443199, #792CA2, #C13383, #E05454
const CLUB = { blue: '#443199', purple: '#792CA2', pink: '#C13383', coral: '#E05454', ink: '#0d0820' };
// 경로는 index.html이 있는 폴더 기준
const CLUB_GIF = 'asset/oia-uia.gif';
const CLUB_MUSIC = 'asset/music/music.mp3';
const CLUB_VOLUME = 0.5;   // 음악 크기 (0~1)
const LASER_ALPHA = 0.3;   // 레이저 투명도 (0~1)
const SCREEN = { x: 300, y: 80, w: 360, h: 240 };  // 이스터에그 화면 (월드 좌표)

const ClubTheme = {
  time: 0,
  map: null,
  music: null,
  gif: null,
  playedRound: 0,

  init(map) {
    this.map = map;
    if (this.music) return;
    this.music = new Audio(CLUB_MUSIC);
    this.music.loop = true;
    this.music.volume = CLUB_VOLUME;
    this.gif = document.createElement('img');  // 캔버스는 GIF의 첫 장면만 그리므로 화면 뒤에 따로 둔다
    this.gif.src = CLUB_GIF;
    this.gif.style.cssText = 'position:fixed;display:none;z-index:-1;object-fit:contain;background:#000;pointer-events:none;';
    document.body.appendChild(this.gif);
    setInterval(() => { if (!this.inBattle()) this.stop(); }, 100);  // 전투를 벗어나면 정리
  },

  inBattle() {
    return SceneManager.current === BattleScene && World.theme === this;
  },

  stop() {
    if (!this.music.paused) this.music.pause();
    this.hideScreen();
  },

  hideScreen() {
    this.gif.style.display = 'none';
    ctx.canvas.style.background = '';
  },

  update(dt) {
    this.time += dt;
    if (!this.inBattle()) return;
    if (this.playedRound !== this.map.round) {
      this.playedRound = this.map.round;
      this.music.currentTime = 0;
    }
    if (this.music.paused) this.music.play().catch(() => {});  // 파일이 없으면 소리 없이 진행
  },

  // 리듬에 맞춰 0~1로 출렁이는 값
  beat(speed = 8) { return Math.pow(Math.abs(Math.sin(this.time * speed / 2)), 3); },

  drawBackground(ctx) {
    const { w, h } = this.map.bounds;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, CLUB.ink);
    g.addColorStop(0.55, '#231650');
    g.addColorStop(1, CLUB.purple);
    ctx.fillStyle = g;
    ctx.fillRect(-60, -60, w + 120, h + 120);

    const colors = [CLUB.blue, CLUB.purple, CLUB.pink, CLUB.coral];
    for (let x = 0, i = 0; x < w; x += 32, i++) {  // 뒤쪽 이퀄라이저
      const bar = 30 + 90 * Math.abs(Math.sin(this.time * (2 + i % 4) + i * 0.8)) * (0.6 + 0.4 * this.beat());
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = colors[i % 4];
      ctx.fillRect(x + 3, 500 - bar, 26, bar);
    }
    ctx.globalAlpha = 1;
    this.drawSpeaker(ctx, 24, 330);
    this.drawSpeaker(ctx, w - 114, 330);
    this.drawLasers(ctx, w, h);
    this.drawBall(ctx, w / 2, 42);

    if (this.map.eggOn && this.inBattle()) this.drawScreen(ctx);
  },

  drawSpeaker(ctx, x, y) {
    ctx.fillStyle = CLUB.ink;
    ctx.fillRect(x, y, 90, 170);
    ctx.lineWidth = 5;
    ctx.strokeStyle = CLUB.blue;
    ctx.strokeRect(x, y, 90, 170);
    for (const [cy, r] of [[y + 45, 24], [y + 120, 34]]) {
      ctx.beginPath();
      ctx.arc(x + 45, cy, r + this.beat() * 4, 0, Math.PI * 2);
      ctx.fillStyle = CLUB.purple;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 45, cy, r * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = CLUB.pink;
      ctx.fill();
    }
  },

  // 위, 아래, 좌우에서 흔들리며 쏘는 레이저
  drawLasers(ctx, w, h) {
    const sources = [
      [0, 0, 0.8], [w / 4, -20, 1.55], [w * 3 / 4, -20, 1.6], [w, 0, 2.35],
      [-20, h / 2, 0], [w + 20, h / 2, Math.PI], [0, h, -0.8], [w, h, -2.35],
    ];
    const colors = [CLUB.coral, CLUB.pink, '#8f6bff', '#ff7ad9'];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    sources.forEach(([x, y, base], i) => {
      const a = base + Math.sin(this.time * (0.9 + i * 0.13) + i * 1.7) * 0.55;
      const ex = x + Math.cos(a) * 1100, ey = y + Math.sin(a) * 1100;
      for (const [width, alpha] of [[18, 0.3], [3, 1]]) {
        ctx.globalAlpha = LASER_ALPHA * alpha * (0.7 + 0.3 * this.beat());
        ctx.strokeStyle = colors[i % 4];
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
    });
    ctx.restore();
  },

  drawBall(ctx, x, y) {
    ctx.strokeStyle = CLUB.ink;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, -60); ctx.lineTo(x, y - 24); ctx.stroke();
    ctx.fillStyle = '#c9c4ee';
    ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 12; i++) {
      const a = i * 0.9 + this.time, r = 6 + (i % 3) * 7;
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(this.time * 4 + i));
      ctx.fillRect(x + Math.cos(a) * r - 3, y + Math.sin(i * 2.4) * 16 - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
  },

  // 화면 자리를 투명하게 뚫고 그 뒤에 GIF를 맞춰 놓는다. 발판과 캐릭터는 그 위에 그려진다
  drawScreen(ctx) {
    const { x, y, w, h } = SCREEN;
    ctx.lineWidth = 14;
    ctx.strokeStyle = CLUB.ink;
    ctx.strokeRect(x - 7, y - 7, w + 14, h + 14);
    ctx.lineWidth = 4;
    ctx.strokeStyle = CLUB.coral;
    ctx.strokeRect(x - 7, y - 7, w + 14, h + 14);
    if (!this.gif.naturalWidth) {
      ctx.fillStyle = '#000';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#fff';
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${CLUB_GIF} 파일을 찾을 수 없음`, x + w / 2, y + h / 2);
      return;
    }
    const m = ctx.getTransform();
    const rect = ctx.canvas.getBoundingClientRect();
    const k = rect.width / ctx.canvas.width;
    ctx.canvas.style.background = 'transparent';
    ctx.clearRect(x, y, w, h);
    Object.assign(this.gif.style, {
      display: 'block',
      left: `${rect.left + (m.a * x + m.e) * k}px`,
      top: `${rect.top + (m.d * y + m.f) * k}px`,
      width: `${w * m.a * k}px`,
      height: `${h * m.d * k}px`,
    });
  },

  drawPlatforms(ctx) {
    ctx.lineJoin = 'round';
    const floor = this.map.platforms[0];
    for (let x = 0, i = 0; x < floor.w; x += 60, i++) {  // 빛나는 댄스 플로어
      const colors = [CLUB.blue, CLUB.purple, CLUB.pink, CLUB.coral];
      ctx.fillStyle = colors[(i + Math.floor(this.time * 3)) % 4];
      ctx.fillRect(x, floor.y, 60, floor.h);
      ctx.lineWidth = 4;
      ctx.strokeStyle = CLUB.ink;
      ctx.strokeRect(x, floor.y, 60, floor.h);
    }
    for (const m of this.map.movers) {
      ctx.save();
      ctx.translate(m.cx, m.cy);
      ctx.rotate(m.angle);
      ctx.fillStyle = CLUB.blue;
      ctx.fillRect(-m.w / 2, 0, m.w, 18);
      ctx.fillStyle = CLUB.coral;
      ctx.fillRect(-m.w / 2, 0, m.w, 6);  // 착지면
      ctx.fillStyle = '#fff';
      for (let x = -m.w / 2 + 14, i = 0; x < m.w / 2 - 8; x += 24, i++) {
        ctx.globalAlpha = (i + Math.floor(this.time * 6)) % 3 ? 0.25 : 1;
        ctx.fillRect(x, 9, 8, 5);
      }
      ctx.globalAlpha = 1;
      ctx.lineWidth = 4;
      ctx.strokeStyle = CLUB.ink;
      ctx.strokeRect(-m.w / 2, 0, m.w, 18);
      ctx.restore();
    }
  },
};
