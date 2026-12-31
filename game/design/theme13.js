// theme13.js — 박쥐 동굴 그래픽. 판정에는 영향 없음. 색상 #3E3232, #503C3C, #7E6363, #A87C7C
const CAVE = { deep: '#3E3232', rock: '#503C3C', stone: '#7E6363', light: '#A87C7C' };
const BAT_START = 3;            // 처음에 매달려 있는 박쥐 수
const BAT_MIN = 2;              // 화면의 최소 박쥐 수
const BAT_MAX = 4;              // 화면의 최대 박쥐 수
const BAT_EVERY = [2.5, 5.5];   // 박쥐가 날아가거나 날아오는 간격(초)
const DRIP_EVERY = [1.4, 2.6];  // 물방울이 떨어지는 간격(초)
// 패럴랙스 깊이: 클수록 멀리 있음. 0은 발판과 같은 거리, 음수는 발판보다 앞
const CAVE_DEPTH = { far: 0.55, mid: 0.38, water: 0.22, near: 0.16, front: -0.22 };
const CAVE_SWAY = 10;           // 카메라가 멈춰 있어도 배경이 천천히 흔들리는 폭(px, 0이면 끔)
const WATER_Y = 420;            // 지하 호수 수면 높이
const WATERFALLS = [[212, 40], [752, 52]];  // 폭포: [x, 폭]

// 박쥐가 매달릴 수 있는 종유석: [끝 x, 끝 y, 밑동 반너비]
const CAVE_PERCHES = [
  [70, 150, 30], [165, 105, 24], [265, 140, 28], [370, 95, 22], [440, 170, 32],
  [545, 120, 26], [640, 90, 22], [715, 145, 28], [810, 100, 24], [895, 165, 32],
];

const CaveTheme = {
  PAD: 120,
  time: 0,
  map: null,

  init(map) {
    this.map = map;
    this.time = 0;
    const { w, h } = map.bounds;
    let seed = 37;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.far = this.layer(w, h, (c) => this.paintFar(c, w, h, rnd));     // 가장 먼 동굴 벽
    this.mid = this.layer(w, h, (c) => this.paintMid(c, w, h, rnd));     // 중간 돌기둥
    this.near = this.layer(w, h, (c) => this.paintNear(c, w, h, rnd));   // 가까운 종유석과 암벽
    this.roof = this.layer(w, h, (c) => this.paintRoof(c, w, rnd));      // 박쥐가 앉는 천장
    this.front = this.layer(w, h, (c) => this.paintFront(c, w, h, rnd)); // 모서리의 앞쪽 바위
    this.cam = { x: w / 2, y: h / 2 };
    // 발판 아래쪽의 들쭉날쭉한 모양
    this.jags = map.platforms.map((p) => Array.from({ length: Math.ceil(p.w / 24) + 1 },
      () => 6 + rnd() * 18));

    this.bats = [];
    const free = CAVE_PERCHES.map((_, i) => i);
    for (let i = 0; i < BAT_START; i++) {
      const perch = free.splice(Math.floor(Math.random() * free.length), 1)[0];
      this.bats.push(this.newBat(perch));
    }
    this.batWait = 1.5;
    this.lastPerch = -1;  // 방금 비워진 자리에는 바로 앉지 않음
    this.drips = [];
    this.dripWait = 1;
  },

  layer(w, h, paint) {
    const cv = document.createElement('canvas');
    cv.width = w + this.PAD * 2;
    cv.height = h + this.PAD * 2;
    const c = cv.getContext('2d');
    c.translate(this.PAD, this.PAD);
    paint(c);
    return cv;
  },

  // 뾰족한 돌기둥. dir 1이면 아래로(종유석), -1이면 위로(석순)
  spike(c, x, base, tip, half, color) {
    const len = tip - base;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x - half, base);
    c.quadraticCurveTo(x - half * 0.3, base + len * 0.35, x - 2, tip);
    c.quadraticCurveTo(x, tip + Math.sign(len) * 3, x + 2, tip);
    c.quadraticCurveTo(x + half * 0.35, base + len * 0.4, x + half, base);
    c.fill();
  },

  paintFar(c, w, h, rnd) {
    const P = this.PAD;
    const g = c.createRadialGradient(w / 2, 260, 20, w / 2, 260, 560);  // 어두운 동굴 안쪽
    g.addColorStop(0, '#5a4545');
    g.addColorStop(0.22, '#3a2c2c');
    g.addColorStop(0.55, '#241b1b');
    g.addColorStop(1, '#140f0f');
    c.fillStyle = g;
    c.fillRect(-P, -P, w + P * 2, h + P * 2);
    c.globalAlpha = 0.25;  // 멀수록 흐리게
    for (let x = -P; x < w + P; x += 50 + rnd() * 45) {
      this.spike(c, x, -P, 70 + rnd() * 150, 16 + rnd() * 24, CAVE.deep);
      this.spike(c, x + 25, h + P, h - 130 - rnd() * 120, 22 + rnd() * 30, CAVE.deep);
    }
    c.globalAlpha = 1;
  },

  // 천장과 바닥이 이어진 돌기둥. 왼쪽과 오른쪽 면의 밝기를 달리해 둥글게 보이게 함
  pillar(c, x, half, h, lightLeft) {
    const P = this.PAD;
    const g = c.createLinearGradient(x - half, 0, x + half, 0);
    g.addColorStop(0, lightLeft ? CAVE.stone : CAVE.deep);
    g.addColorStop(0.5, CAVE.rock);
    g.addColorStop(1, lightLeft ? CAVE.deep : CAVE.stone);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x - half * 1.7, -P);
    c.quadraticCurveTo(x - half * 0.2, h * 0.45, x - half * 1.9, h + P);
    c.lineTo(x + half * 1.9, h + P);
    c.quadraticCurveTo(x + half * 0.2, h * 0.45, x + half * 1.7, -P);
    c.fill();
  },

  paintMid(c, w, h, rnd) {
    const P = this.PAD;
    c.globalAlpha = 0.75;
    for (const [x, half] of [[60, 42], [285, 24], [700, 30], [915, 46]]) {
      this.pillar(c, x, half, h, x < w / 2 === false);
    }
    for (let x = -P; x < w + P; x += 70 + rnd() * 70) {
      this.spike(c, x, -P, 40 + rnd() * 90, 18 + rnd() * 20, CAVE.rock);
      if (x < 340 || x > 620) {  // 가운데는 비워 둠
        this.spike(c, x, h + P, h - 90 - rnd() * 80, 20 + rnd() * 24, CAVE.rock);
      }
    }
    c.globalAlpha = 1;
  },

  paintNear(c, w, h, rnd) {
    const P = this.PAD;
    for (const side of [0, 1]) {  // 두 겹의 양옆 암벽
      for (const [reach, color] of [[85, CAVE.rock], [35, CAVE.deep]]) {
        const edge = side ? w + P : -P, dir = side ? -1 : 1;
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(edge, -P);
        for (let y = -P; y <= h + P; y += 44) c.lineTo(edge + dir * (P + reach - 25 + rnd() * 48), y);
        c.lineTo(edge, h + P);
        c.fill();
      }
    }
    for (let x = 20; x < w; x += 90 + rnd() * 60) {
      this.spike(c, x, -P, 35 + rnd() * 55, 14 + rnd() * 16, CAVE.rock);
    }
  },

  paintFront(c, w, h, rnd) {
    const P = this.PAD;
    for (const side of [0, 1]) {  // 캐릭터를 가리지 않도록 아래 모서리에만
      const at = (x) => (side ? w - x : x);
      for (const [x, top, half] of [[-30, 340, 55], [25, 435, 38], [75, 490, 30]]) {
        this.spike(c, at(x), h + P, top + rnd() * 20, half, '#2b2222');
      }
    }
  },

  paintRoof(c, w, rnd) {
    const P = this.PAD;
    for (let x = -10; x < w + 10; x += 38) {  // 자잘한 종유석
      this.spike(c, x + rnd() * 20, 10, 40 + rnd() * 38, 10 + rnd() * 10, CAVE.rock);
    }
    for (const [x, y, half] of CAVE_PERCHES) {
      const g = c.createLinearGradient(x - half, 0, x + half, 0);  // 빛은 동굴 가운데에서
      g.addColorStop(0, x > w / 2 ? CAVE.stone : CAVE.deep);
      g.addColorStop(0.55, CAVE.deep);
      g.addColorStop(1, x > w / 2 ? CAVE.deep : CAVE.stone);
      this.spike(c, x, 10, y, half, g);
    }
    c.fillStyle = CAVE.deep;  // 울퉁불퉁한 천장
    c.beginPath();
    c.moveTo(-P, -P);
    for (let x = -P; x <= w + P; x += 40) c.lineTo(x, 16 + rnd() * 22);
    c.lineTo(w + P, -P);
    c.fill();
  },

  // 윗면, 앞면, 옆면이 있는 바위 선반. 윗면은 카메라 위치에 따라 원근이 달라짐
  drawRock(ctx, p, jag) {
    const vx = this.cam.x, vy = this.cam.y - 230;  // 소실점
    const back = (x, y) => [x + (vx - x) * 0.05, y - Math.max(6, Math.min(14, (y - vy) * 0.035))];
    const poly = (color, points) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fill();
    };
    const L = p.x, R = p.x + p.w, T = p.y, B = p.y + p.h;
    const under = [];
    if (!p.floor) {
      for (let i = jag.length - 2; i > 0; i--) under.push([L + (p.w * i) / (jag.length - 1), B + jag[i]]);
      // 뒤쪽 벽에 드리운 그림자
      ctx.globalAlpha = 0.22;
      poly('#2b2222', [[L + 14, T + 22], [R + 14, T + 22], [R + 8, B + 26],
        ...under.map(([x, y]) => [x + 14, y + 24]), [L + 20, B + 26]]);
      ctx.globalAlpha = 1;
    }
    const bottom = p.floor ? p.y + p.h + this.PAD : B;
    const left = p.floor ? L - this.PAD : L, right = p.floor ? R + this.PAD : R;
    // 앞면
    const g = ctx.createLinearGradient(0, T, 0, B + 20);
    g.addColorStop(0, CAVE.rock);
    g.addColorStop(1, '#2b2222');
    poly(g, [[left, T], [right, T], [right, bottom], ...under, [left, bottom]]);
    // 아래쪽 바위의 각진 면
    for (let i = 0; i + 1 < under.length; i += 2) {
      poly(CAVE.deep, [under[i], under[i + 1], [(under[i][0] + under[i + 1][0]) / 2, T + 7]]);
    }
    // 윗면과 옆면
    const bl = back(left, T), br = back(right, T);
    poly(CAVE.stone, [[left, T], bl, br, [right, T]]);
    if (!p.floor) {
      if (vx < L) poly(CAVE.deep, [[L, T], bl, [bl[0], bl[1] + p.h], [L, B]]);
      if (vx > R) poly(CAVE.deep, [[R, T], br, [br[0], br[1] + p.h], [R, B]]);
    }
    ctx.fillStyle = CAVE.light;  // 착지선
    ctx.fillRect(left, T - 1, right - left, 3);
  },

  rand([a, b]) { return a + Math.random() * (b - a); },

  newBat(perch) {
    return { state: 'hang', perch, x: 0, y: 0, t: 0, dur: 1, path: null,
             phase: Math.random() * 6.28, size: 0.85 + Math.random() * 0.3, face: 1 };
  },

  // 매달렸을 때 몸 중심 위치
  hangPoint(bat) {
    const [x, y] = CAVE_PERCHES[bat.perch];
    return [x, y + 13 * bat.size];
  },

  // 화면 밖 지점
  outside() {
    const { w } = this.map.bounds;
    const left = Math.random() < 0.5;
    return [left ? -90 : w + 90, 60 + Math.random() * 240];
  },

  flyAway() {
    const hanging = this.bats.filter((b) => b.state === 'hang');
    if (!hanging.length) return;
    const bat = hanging[Math.floor(Math.random() * hanging.length)];
    const from = this.hangPoint(bat), to = this.outside();
    const dir = Math.sign(to[0] - from[0]);
    // 뚝 떨어졌다가 날갯짓하며 빠져나감
    bat.path = [from, [from[0] + dir * 90, from[1] + 170], to];
    bat.state = 'leave';
    bat.t = 0;
    bat.dur = 2 + Math.abs(to[0] - from[0]) / 500;
    bat.face = dir;
    this.lastPerch = bat.perch;
    bat.perch = -1;
  },

  flyIn() {
    const used = new Set(this.bats.map((b) => b.perch));
    const free = CAVE_PERCHES.map((_, i) => i).filter((i) => !used.has(i) && i !== this.lastPerch);
    if (!free.length) return;
    const bat = this.newBat(free[Math.floor(Math.random() * free.length)]);
    const from = this.outside(), to = this.hangPoint(bat);
    const dir = Math.sign(to[0] - from[0]) || 1;
    // 자리 아래쪽으로 날아와 위로 솟구치며 매달림
    bat.path = [from, [to[0] - dir * 70, to[1] + 160], to];
    bat.state = 'arrive';
    bat.dur = 2.2 + Math.abs(to[0] - from[0]) / 500;
    bat.face = dir;
    [bat.x, bat.y] = from;
    this.bats.push(bat);
  },

  update(dt) {
    this.time += dt;

    this.batWait -= dt;
    if (this.batWait <= 0) {
      const n = this.bats.filter((b) => b.state !== 'leave').length;
      if (n <= BAT_MIN) this.flyIn();
      else if (n >= BAT_MAX) this.flyAway();
      else if (Math.random() < 0.5) this.flyIn();
      else this.flyAway();
      this.batWait = this.rand(BAT_EVERY);
    }

    for (const b of this.bats) {
      if (b.state === 'hang') continue;
      b.t = Math.min(1, b.t + dt / b.dur);
      const k = b.state === 'arrive' ? 1 - (1 - b.t) ** 2 : b.t ** 1.4;  // 도착은 감속, 출발은 가속
      const [a, m, z] = b.path, u = 1 - k;
      b.x = u * u * a[0] + 2 * u * k * m[0] + k * k * z[0];
      b.y = u * u * a[1] + 2 * u * k * m[1] + k * k * z[1];
      if (b.t >= 1) b.state = b.state === 'arrive' ? 'hang' : 'gone';
    }
    this.bats = this.bats.filter((b) => b.state !== 'gone');

    this.dripWait -= dt;
    if (this.dripWait <= 0) {
      const [x, y] = CAVE_PERCHES[Math.floor(Math.random() * CAVE_PERCHES.length)];
      // 바로 아래에 있는 발판 중 가장 높은 곳에 떨어짐 (없으면 지하 호수 수면)
      const below = this.map.platforms
        .filter((p) => x >= p.x && x <= p.x + p.w && p.y > y)
        .map((p) => p.y);
      const end = below.length ? Math.min(...below) : WATER_Y;
      this.drips.push({ x, y: y + 2, v: 90, end, splash: 0 });
      this.dripWait = this.rand(DRIP_EVERY);
    }
    for (const d of this.drips) {
      if (d.y < d.end) {
        d.v = Math.min(540, d.v + 620 * dt);
        d.y = Math.min(d.end, d.y + d.v * dt);
      } else {
        d.splash += dt;
      }
    }
    this.drips = this.drips.filter((d) => d.splash < 0.35);
  },

  // 깊이에 따른 화면상 밀림
  shift(depth) {
    const { w, h } = this.map.bounds;
    const sway = Math.sin(this.time * 0.35) * CAVE_SWAY;
    return [(this.cam.x - w / 2 + sway) * depth, (this.cam.y - h / 2) * depth];
  },

  drawLayer(ctx, canvas, depth) {
    const [dx, dy] = this.shift(depth);
    ctx.drawImage(canvas, -this.PAD + dx, -this.PAD + dy);
  },

  drawBackground(ctx, camera) {
    const { w } = this.map.bounds;
    this.cam = { x: camera.x, y: camera.y };
    this.drawLayer(ctx, this.far, CAVE_DEPTH.far);
    this.drawMist(ctx, 300, 0.10, 14);
    this.drawLayer(ctx, this.mid, CAVE_DEPTH.mid);
    this.drawFalls(ctx);
    this.drawWater(ctx, w);
    this.drawMist(ctx, WATER_Y, 0.14, -9);
    this.drawLayer(ctx, this.near, CAVE_DEPTH.near);
    ctx.drawImage(this.roof, -this.PAD, -this.PAD);  // 박쥐 위치와 맞도록 고정
  },

  // 천천히 흐르는 물안개
  drawMist(ctx, y, alpha, speed) {
    ctx.fillStyle = '#c4a0a0';
    ctx.globalAlpha = alpha / 2;
    for (let i = 0; i < 7; i++) {
      const x = ((((i * 190 + this.time * speed) % 1330) + 1330) % 1330) - 180;
      for (const s of [1, 0.65]) {
        ctx.beginPath();
        ctx.ellipse(x, y + (i % 3) * 14, 150 * s, 22 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  },

  drawFalls(ctx) {
    const [dx, dy] = this.shift(CAVE_DEPTH.water);
    const top = -this.PAD;
    const end = WATER_Y + dy + 4;
    const totalH = Math.max(1, end - top);
    for (const [fx, width] of WATERFALLS) {
      const x = fx + dx;
      const g = ctx.createLinearGradient(x - width / 2, 0, x + width / 2, 0);  // 가운데가 밝은 물기둥
      g.addColorStop(0, 'rgba(20,120,245,0.28)');
      g.addColorStop(0.5, 'rgba(110,205,255,0.85)');
      g.addColorStop(1, 'rgba(20,120,245,0.28)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(x - width / 2, top, width, totalH);

      // 일정한 간격으로 위에서 아래로만 떨어지는 물줄기 (역방향 선 버그 방지)
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - width / 2, top, width, totalH);
      ctx.clip();
      ctx.strokeStyle = '#7ad4ff';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      const count = 14;
      for (let i = 0; i < count; i++) {
        const sx = x - width / 2 + 3 + ((i + 0.5) / count) * (width - 6);
        const speed = 260 + (i % 3) * 35;
        const len = 32 + (i % 2) * 14;
        const offset = (i * 47 + this.time * speed) % (totalH + len);
        const sy1 = top + offset - len;
        const sy2 = sy1 + len;
        if (sy2 <= top || sy1 >= end) continue;
        ctx.moveTo(sx, Math.max(top, sy1));
        ctx.lineTo(sx, Math.min(end, sy2));
      }
      ctx.stroke();
      ctx.restore();

      // 수면 물보라 (부드럽게 퍼지며 사라짐)
      ctx.fillStyle = '#7ad4ff';
      for (let i = 0; i < 10; i++) {
        const k = (this.time * 1.4 + i / 10) % 1;
        const spread = ((i % 2 ? 1 : -1) * (0.15 + (i / 10) * 0.45)) * width * (1 + k * 1.2);
        const py = end - Math.sin(k * Math.PI) * (6 + (i % 3) * 4);
        ctx.globalAlpha = 0.55 * (1 - k);
        ctx.beginPath();
        ctx.arc(x + spread, py, 1.8 + k * 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  },

  // 지하 호수: 먼 배경이 물결치며 비침
  drawWater(ctx, w) {
    const P = this.PAD;
    const dy = this.shift(CAVE_DEPTH.water)[1];
    const top = WATER_Y + dy, bottom = this.map.bounds.h + P;
    ctx.fillStyle = '#0b4fa8';
    ctx.fillRect(-P, top, w + P * 2, bottom - top);

    ctx.save();
    ctx.beginPath();
    ctx.rect(-P, top, w + P * 2, bottom - top);
    ctx.clip();
    ctx.globalAlpha = 0.6;
    const sw = w + P * 2, step = 4;
    for (const [canvas, depth] of [[this.far, CAVE_DEPTH.far], [this.mid, CAVE_DEPTH.mid]]) {
      const [dx, ly] = this.shift(depth);
      for (let i = 0; i < 18; i++) {
        // 수면에서 i칸 아래에는 수면에서 위로 같은 거리의 모습이 비침
        const srcY = Math.max(0, top - (i + 1) * step * 2.4 - ly + P);
        const wave = Math.sin(this.time * 2 + i * 0.9) * (1 + i * 0.4);
        ctx.drawImage(canvas, 0, srcY, sw, step * 2.4, -P + dx + wave, top + i * step, sw, step);
      }
    }
    const g = ctx.createLinearGradient(0, top, 0, top + 70);
    g.addColorStop(0, 'rgba(75,185,255,0.6)');
    g.addColorStop(1, 'rgba(10,60,150,0.8)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(-P, top, w + P * 2, bottom - top);

    ctx.strokeStyle = '#7ad4ff';  // 반짝이는 물결
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 60; i++) {
      const row = i % 9;
      const x = (i * 137) % 1000 - 20 + Math.sin(this.time * 0.8 + i) * 12;
      const y = top + 3 + row * 6;
      const len = 8 + row * 2.5;
      ctx.globalAlpha = 0.6 * Math.max(0, Math.sin(this.time * 1.7 + i * 2.1));
      ctx.beginPath();
      ctx.moveTo(x - len, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
    for (const [fx] of WATERFALLS) {  // 폭포가 떨어진 자리의 파문
      for (let i = 0; i < 3; i++) {
        const k = (this.time * 0.7 + i / 3) % 1;
        ctx.globalAlpha = 0.8 * (1 - k);
        ctx.beginPath();
        ctx.ellipse(fx + this.shift(CAVE_DEPTH.water)[0], top + 8, 20 + k * 80, 3 + k * 14, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = '#7ad4ff';  // 수면 경계
    ctx.fillRect(-P, top, w + P * 2, 1.5);
    ctx.globalAlpha = 1;
  },

  // 발판, 박쥐, 물방울, 앞쪽 바위 모두 캐릭터보다 뒤에 그려짐
  drawPlatforms(ctx) {
    this.map.platforms.forEach((p, i) => this.drawRock(ctx, p, this.jags[i]));
    this.drawDrips(ctx);
    for (const b of this.bats) this.drawBat(ctx, b);
    this.drawLayer(ctx, this.front, CAVE_DEPTH.front);
    this.drawDarkness(ctx);
    this.drawLightBeam(ctx);
  },

  // 맵 전체를 어둡게 눌러주는 레이어 (캐릭터보다 먼저 그려 가독성 유지)
  drawDarkness(ctx) {
    const P = this.PAD;
    const { w, h } = this.map.bounds;
    const g = ctx.createRadialGradient(w / 2, h * 0.45, 90, w / 2, h * 0.5, 580);
    g.addColorStop(0, 'rgba(8, 6, 10, 0.34)');
    g.addColorStop(0.55, 'rgba(8, 6, 10, 0.62)');
    g.addColorStop(1, 'rgba(5, 4, 8, 0.78)');
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(-P, -P, w + P * 2, h + P * 2);
    ctx.restore();
  },

  // 맵 한가운데로 비추는 빛줄기
  drawLightBeam(ctx) {
    const { w, h } = this.map.bounds;
    const cx = w / 2;
    const topY = -this.PAD;
    const floorY = 492;
    const sway = Math.sin(this.time * 0.4) * 6;

    ctx.save();
    // 메인 빛기둥
    const beam = ctx.createLinearGradient(0, 0, 0, floorY);
    beam.addColorStop(0, 'rgba(220, 238, 255, 0.34)');
    beam.addColorStop(0.45, 'rgba(185, 222, 255, 0.16)');
    beam.addColorStop(1, 'rgba(150, 205, 255, 0.05)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(cx - 48, topY);
    ctx.lineTo(cx + 48, topY);
    ctx.lineTo(cx + 185 + sway, floorY);
    ctx.lineTo(cx - 185 + sway, floorY);
    ctx.closePath();
    ctx.fill();

    // 안쪽의 은은한 세로 결
    for (const [offset, tw, bw, alpha] of [[-18, 20, 62, 0.18], [16, 14, 48, 0.14]]) {
      const inner = ctx.createLinearGradient(0, 0, 0, floorY);
      inner.addColorStop(0, `rgba(235, 246, 255, ${alpha})`);
      inner.addColorStop(1, 'rgba(200, 230, 255, 0)');
      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.moveTo(cx + offset - tw / 2, topY);
      ctx.lineTo(cx + offset + tw / 2, topY);
      ctx.lineTo(cx + offset * 2.4 + sway + bw / 2, floorY);
      ctx.lineTo(cx + offset * 2.4 + sway - bw / 2, floorY);
      ctx.closePath();
      ctx.fill();
    }

    // 빛이 바닥에 닿는 자리의 은은한 원형 빛
    const pool = ctx.createRadialGradient(cx + sway, floorY, 10, cx + sway, floorY, 175);
    pool.addColorStop(0, 'rgba(200, 232, 255, 0.22)');
    pool.addColorStop(1, 'rgba(160, 210, 255, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(cx + sway, floorY - 2, 175, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    // 빛줄기 안에서 천천히 떠다니는 먼지
    ctx.fillStyle = '#e6f4ff';
    for (let i = 0; i < 14; i++) {
      const progress = (i * 0.17 + this.time * 0.04) % 1;
      const py = 40 + progress * (floorY - 60);
      const halfSpan = 35 + progress * 120;
      const px = cx + sway * progress + Math.sin(this.time * 0.9 + i * 2.3) * halfSpan * 0.7;
      const fade = Math.sin(progress * Math.PI);
      ctx.globalAlpha = fade * (0.25 + 0.35 * Math.max(0, Math.sin(this.time * 2 + i)));
      ctx.beginPath();
      ctx.arc(px, py, 1.2 + (i % 2) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  drawBat(ctx, b) {
    const hang = b.state === 'hang';
    let x = b.x, y = b.y, angle = 0;
    if (hang) {
      [x, y] = this.hangPoint(b);
      angle = Math.PI + Math.sin(this.time * 1.3 + b.phase) * 0.08;  // 거꾸로 매달려 살짝 흔들림
    } else if (b.state === 'leave') {
      angle = Math.PI * Math.max(0, 1 - b.t / 0.12);  // 몸을 뒤집으며 출발
    } else {
      angle = Math.PI * Math.max(0, (b.t - 0.85) / 0.15);  // 뒤집으며 착지
    }

    ctx.save();
    // 매달린 박쥐는 발끝(종유석 끝)을 축으로 흔들림
    if (hang) {
      const foot = 13 * b.size;
      const sway = angle - Math.PI;
      ctx.translate(x - Math.sin(sway) * foot, y - foot + Math.cos(sway) * foot);
    } else ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(b.size, b.size);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.5;
    ctx.fillStyle = CAVE.deep;
    ctx.strokeStyle = CAVE.light;

    // 날개: 매달리면 몸을 감싸고, 가끔 한 번씩 뒤척임
    const twitch = Math.sin(this.time * 0.7 + b.phase * 3) > 0.96 ? Math.abs(Math.sin(this.time * 14)) : 0;
    const flap = Math.sin(this.time * 17 + b.phase);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.beginPath();
      if (hang) {
        const open = twitch * 9;
        ctx.moveTo(2, -6);
        ctx.quadraticCurveTo(12 + open, -2, 8 + open, 9);
        ctx.quadraticCurveTo(5, 8, 2, 12);
      } else {
        const tip = -flap * 14;
        ctx.moveTo(3, -4);
        ctx.quadraticCurveTo(14, -12 + tip * 0.6, 30, tip - 4);
        ctx.quadraticCurveTo(24, tip * 0.6 + 2, 22, tip * 0.5 + 8);
        ctx.quadraticCurveTo(17, tip * 0.3 + 2, 13, tip * 0.25 + 9);
        ctx.quadraticCurveTo(9, 3, 3, 5);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.beginPath();  // 몸통
    ctx.ellipse(0, 1, 5, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();  // 머리와 귀
    ctx.moveTo(-5, -8);
    ctx.lineTo(-6, -17);
    ctx.lineTo(-1, -13);
    ctx.lineTo(1, -13);
    ctx.lineTo(6, -17);
    ctx.lineTo(5, -8);
    ctx.quadraticCurveTo(0, -3, -5, -8);
    ctx.fill();
    ctx.stroke();
    if (Math.sin(this.time * 1.9 + b.phase * 5) < 0.95) {  // 눈 깜빡임
      ctx.fillStyle = CAVE.light;
      ctx.fillRect(-3.5, -10.5, 2, 2);
      ctx.fillRect(1.5, -10.5, 2, 2);
    }
    ctx.restore();
  },

  drawDrips(ctx) {
    ctx.save();
    ctx.fillStyle = ctx.strokeStyle = '#5cc8ff';
    ctx.lineWidth = 1.5;
    for (const d of this.drips) {
      if (d.y < d.end) {
        const stretch = Math.min(2.2, 1 + d.v / 420);
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, 1.8, 3.2 * stretch, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const k = Math.min(1, d.splash / 0.35);
        ctx.globalAlpha = (1 - k) * 0.85;
        ctx.beginPath();
        ctx.ellipse(d.x, d.end, 2 + k * 14, 1 + k * 3.5, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  },
};
