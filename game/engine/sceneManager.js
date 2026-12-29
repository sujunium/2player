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

  change(scene, params) {
    if (this.current && this.current.exit) this.current.exit();
    this.current = scene;
    if (scene.enter) scene.enter(params);
  },

  // 고정 틱마다 1회
  update(dt) {
    if (!this.current) return;
    this.current.update(dt);
    Input.endTick();
  },

  // 화면 갱신마다 1회
  frame(dt) {
    if (this.current && this.current.frame) this.current.frame(dt);
  },

  render(ctx) {
    if (this.current) this.current.render(ctx);
  },
};
