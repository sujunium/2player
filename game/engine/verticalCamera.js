// verticalCamera.js — 가로는 맵 중앙에 고정하고 세로만 따라가는 카메라
// Camera의 그리기/흔들림은 그대로 쓰고 추적 방식만 바꾼다. 월드 좌표는 건드리지 않는다.
class VerticalCamera extends Camera {
  update(players, dt) {
    dt = Math.min(dt, 0.05);
    const b = this.bounds;
    const top = Math.min(...players.map(p => p.y - p.h));
    const bottom = Math.max(...players.map(p => p.y));

    // 높이 차이가 크면 축소 (minZoom까지)
    let tz = this.viewH / (bottom - top + this.padY * 2);
    tz = Math.max(this.minZoom, Math.min(this.maxZoom, tz));
    this.zoom += (tz - this.zoom) * (1 - Math.exp(-this.zoomSpeed * dt));

    // 두 플레이어의 중간 높이. 맵의 맨 위/아래를 넘지 않는다
    const half = this.viewH / (2 * this.zoom);
    const clamp = y => Math.max(b.y + half, Math.min(b.y + b.h - half, y));
    this.y += (clamp((top + bottom) / 2) - this.y) * (1 - Math.exp(-this.followSpeed * dt));
    this.y = clamp(this.y);
    this.x = b.x + b.w / 2;

    this.shakeAmount *= Math.exp(-8 * dt);
    if (this.shakeAmount < 0.1) this.shakeAmount = 0;
  }
}
