// sceneManager.js — 장면 전환과 장면 공통 호출 순서를 담당한다.
//
// Scene 규칙:
//   enter(params)  장면 시작. 상태 초기화
//   update(dt)     고정 틱 로직
//   frame(dt)      (선택) 화면 갱신마다 1회. 카메라 보간처럼 프레임 단위 처리용
//   render(ctx)    그리기
//   exit()         (선택) 장면 종료 정리
//
// Scene은 Input.endTick()을 직접 부르지 않는다. 매니저가 틱마다 한 번 부른다.
const SceneManager = {
  current: null,
  transition: {
    active: false,
    phase: 'idle', // 'idle' | 'down' | 'hold' | 'up'
    elapsed: 0,
    downDuration: 0.30,
    holdDuration: 0.06,
    upDuration: 0.30,
    coverage: 0, // 0: 위쪽 숨김, 1: 화면 전체 덮음
    targetScene: null,
    targetParams: undefined,
    resumeScene: null,
    onSwitch: null,
    colors: null,
  },

  getTransitionColors() {
    if (typeof Preferences !== 'undefined' && Preferences.getPalette) {
      const p = Preferences.getPalette();
      return {
        fill: p.isLight ? '#FFFFFF' : '#000000',
      };
    }
    return {
      fill: '#000000',
    };
  },

  easeInOutCubic(t) {
    return t < 0.5
      ? 4 * t * t * t
      : 1 - Math.pow(-2 * t + 2, 3) / 2;
  },

  startTransition({ targetScene = null, targetParams = undefined, resumeScene = null, onSwitch = null }) {
    const tr = this.transition;
    tr.targetScene = targetScene;
    tr.targetParams = targetParams;
    tr.resumeScene = resumeScene;
    tr.onSwitch = onSwitch;

    // 이미 내려오는 중이면 목적지만 교체해 끊김 없이 이어간다.
    if (tr.active && tr.phase === 'down') return;

    tr.colors = this.getTransitionColors();
    tr.active = true;
    tr.phase = 'down';
    // 올라가는 중에 다시 전환되면 현재 덮임 정도에서 부드럽게 다시 내려온다.
    tr.elapsed = tr.coverage > 0 ? tr.downDuration * Math.min(0.95, tr.coverage) : 0;
  },

  applyPendingSwitch() {
    const tr = this.transition;
    const targetScene = tr.targetScene;
    const targetParams = tr.targetParams;
    const resumeScene = tr.resumeScene;
    const onSwitch = tr.onSwitch;

    tr.targetScene = null;
    tr.targetParams = undefined;
    tr.resumeScene = null;
    tr.onSwitch = null;

    if (this.current && this.current.exit) this.current.exit();
    if (onSwitch) onSwitch();

    if (resumeScene) {
      this.current = resumeScene;
      return;
    }

    this.current = targetScene;
    if (targetScene && targetScene.enter) targetScene.enter(targetParams);
  },

  change(scene, params, options) {
    if (!this.current || (options && options.instant)) {
      if (this.current && this.current.exit) this.current.exit();
      this.current = scene;
      if (scene && scene.enter) scene.enter(params);
      return;
    }
    this.startTransition({
      targetScene: scene,
      targetParams: params,
      onSwitch: options && options.onSwitch ? options.onSwitch : null,
    });
  },

  resume(scene, onSwitch) {
    if (!scene) return;
    this.startTransition({
      resumeScene: scene,
      onSwitch: onSwitch || null,
    });
  },

  // 고정 틱마다 1회
  update(dt) {
    if (!this.current) return;
    if (this.transition.active) {
      Input.endTick();
      return;
    }
    this.current.update(dt);
    Input.endTick();
  },

  // 화면 갱신마다 1회
  frame(dt) {
    const tr = this.transition;
    if (tr.active) {
      tr.elapsed += dt;
      if (tr.phase === 'down') {
        const t = Math.min(1, tr.elapsed / tr.downDuration);
        tr.coverage = this.easeInOutCubic(t);
        if (t >= 1) {
          tr.coverage = 1;
          this.applyPendingSwitch();
          tr.phase = 'hold';
          tr.elapsed = 0;
        }
      } else if (tr.phase === 'hold') {
        tr.coverage = 1;
        if (tr.elapsed >= tr.holdDuration) {
          tr.phase = 'up';
          tr.elapsed = 0;
        }
      } else if (tr.phase === 'up') {
        const t = Math.min(1, tr.elapsed / tr.upDuration);
        tr.coverage = 1 - this.easeInOutCubic(t);
        if (t >= 1) {
          tr.coverage = 0;
          tr.phase = 'idle';
          tr.active = false;
        }
      }
      return;
    }
    if (this.current && this.current.frame) this.current.frame(dt);
  },

  renderTransition(ctx) {
    const tr = this.transition;
    if (!tr.active && tr.coverage <= 0) return;
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    const c = tr.colors || this.getTransitionColors();
    const y = -H * (1 - tr.coverage);

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;

    // 화면 전체를 덮는 테마 색 사각형 (다크: 검정, 라이트: 흰색)
    ctx.fillStyle = c.fill;
    ctx.fillRect(0, y, W, H);

    ctx.restore();
  },

  render(ctx) {
    if (this.current) this.current.render(ctx);
    this.renderTransition(ctx);
  },
};
