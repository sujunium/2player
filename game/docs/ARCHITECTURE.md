# 구조 규칙 (ARCHITECTURE)

이 문서는 Claude와 Freebuff가 함께 따르는 구조 기준이다.
코드를 추가하거나 옮길 때 이 규칙을 먼저 확인한다.

## 1. 원칙

1. 의존 방향은 한쪽으로 고정한다. 상위 모듈만 하위 모듈을 부른다.
2. 한 파일에는 한 가지 책임만 둔다.
3. 상태의 주인을 하나로 정한다. 상태는 장면(Scene)과 플레이어 데이터가 소유한다.
4. 필요할 때만 확장한다. 쓰지 않는 기능을 미리 만들지 않는다.

## 2. 폴더 구조와 책임

```
index.html              스크립트 로드 순서
main.js                 시작점: 캔버스 준비, 고정 틱 루프, 첫 장면 지정
engine/
  config.js             설정: 화면, 카메라 프리셋, 키 배치
  coords.js             충돌 상자 계산, 겹침 검사 (순수 함수)
  camera.js             카메라 추적, 줌, 화면 흔들림
  input.js              키 → 행동 변환
  championKit.js        챔피언 공용 플레이어 필드와 공통 함수 기본값
  verticalCamera.js     가로 고정, 세로 추적 카메라
  world.js              지금 맵과 테마 (챔피언은 World.map을 읽음)
  sceneManager.js       장면 전환과 장면 공통 호출 순서
scenes/
  selectScene.js        챔피언 선택 장면. 확정한 pick을 BattleScene에 넘김
  battleScene.js        전투 장면. 현재 결과 표시도 여기 있음(3단계에서 분리)
champions/
  champion1.js          챔피언 1: 수치(CHAMP1) + 동작(Champ)
  champion2.js          볼테르: 수치(CHAMP2) + 동작(Volt)
  champion3.js          종이접기 고수: 수치(CHAMP3) + 동작(Origami)
  champion4.js          폭탄 투척수: 수치(CHAMP4) + 동작(Bomber)
  champion5.js          격투가: 수치(CHAMP5) + 동작(Brawler)
  kits.js               챔피언 목록(KITS)과 플레이어 색(PLAYER_COLORS). 5단계에서 교체
design/
  theme3.js             대나무 숲 그림
  theme2.js             꿈나라 맵 그림 (theme.js와 같은 메서드)
  theme.js              맵 배경/발판 그림. 판정에 영향 없음
  effects.js            공용 연출. 판정에 영향 없음
  arenaView.js          무대 그리기(배경+발판+캐릭터+투사체+이펙트). 선택/전투가 함께 씀
maps/
  maps.js               선택 가능한 맵 목록(MAPS)
  map3.js               대나무 숲 (수직형, 발판 생성 reset/update)
  map2.js               꿈나라 맵 데이터
  map1.js               맵 데이터: 크기, 발판, 시작 위치, 카메라 범위
audio/                  (비어 있음)
docs/
  ARCHITECTURE.md       이 문서
```

## 3. 의존 규칙

```
main → scenes, engine, 설정
scenes → engine, champions, design, maps
champions → engine (coords), design (effects)
design → engine/config
engine → 서로만 (scenes, champions, design을 모름)
```

금지 사항:
- `engine/`이 장면, 챔피언, 연출을 부르지 않는다.
- `design/`이 전투 상태를 바꾸지 않는다. (단, `Effects.shakeReq` 요청은 예외로 유지)
- 챔피언 파일이 다른 챔피언 파일을 부르지 않는다.
- 챔피언 객체(Champ, Volt)에 소유권이 있는 상태를 저장하지 않는다. 상태는 플레이어 데이터(`f`)나 장면에 둔다.
  (현재 `shots`, `fx`가 챔피언 객체에 있음 → 5단계에서 플레이어 데이터로 옮길 예정)

## 4. 스크립트 로드 규칙

- 모듈은 ES 모듈이 아니라 전역 `const` + `<script>` 태그 방식이다. `index.html`을 직접 열어 실행한다.
- `index.html`의 script 순서가 곧 의존성 선언이다. 새 파일은 의존 대상 뒤, 사용하는 파일 앞에 넣는다.
- 전역 이름은 파일마다 하나의 대표 이름을 쓴다 (`Camera`, `Input`, `Theme`, `Effects`, `SceneManager`, `BattleScene` 등).
- 테스트 프레임워크와 빌드 도구는 없다.

## 5. 게임 루프와 Scene 규칙

`main.js`의 `frame(now)`:
1. 프레임 dt를 최대 0.1초로 제한하고 누적기에 더한다.
2. 누적기가 1/60초 이상이면 `SceneManager.update(1/60)`을 반복한다.
3. `SceneManager.frame(dt)`를 한 번 부른다.
4. `SceneManager.render(ctx)`로 그린다.

Scene이 제공하는 메서드:

| 메서드 | 필수 | 호출 시점 | 역할 |
|---|---|---|---|
| `enter(params)` | 필수 | 장면 시작 | 상태 초기화, 장면 소유 객체 생성 |
| `update(dt)` | 필수 | 고정 틱 | 전투/입력 로직 |
| `frame(dt)` | 선택 | 화면 갱신마다 1회 | 카메라 보간처럼 프레임 단위 처리 |
| `render(ctx)` | 필수 | 화면 갱신마다 1회 | 그리기. 상태를 바꾸지 않는다 |
| `exit()` | 선택 | 장면 종료 | 정리 |

규칙:
- `Input.endTick()`은 `SceneManager.update`만 부른다. Scene은 부르지 않는다.
- 새 장면은 `SceneManager.change(장면, params)`로 시작한다.
- 장면을 바꾸면 이전 장면의 상태가 남는다. 공용 객체(카메라, `Effects`, `Theme`)는 새 장면의 `enter`에서 초기화한다.

## 6. 현재 위치 (단계 현황)

- [x] 1단계: Scene Manager와 Battle Scene 골격. 기존 게임을 동작 그대로 감쌈
- [x] 2단계: Champion Select 별도 장면 분리. 확정한 pick을 BattleScene에 전달
- [ ] 3단계: Result 별도 장면 분리 (재대결 / 메뉴)
- [ ] 4단계: Main Menu 장면 추가
- [ ] 5단계: `fighter.js`, `combat.js`, `championRegistry.js` 도입. 챔피언 간 의존 제거
- [ ] 6단계: (필요할 때) 공용 투사체, Audio, 상태이상

2단계 기준으로 아직 정리되지 않은 것 (의도적으로 보류):
- 결과 표시가 `scenes/battleScene.js` 안에 있음 (2초 뒤 SelectScene으로 자동 전환)
- `KITS = [Champ, Volt]`가 `champions/kits.js`에 직접 적혀 있음
- 챔피언 2가 `Champ.damage`, `Champ.knockback`을 호출함
- 장면 전환 시 카메라 위치가 초기화되지 않음
- `Coords.attackBox`, `Coords.worldToScreen`, `CONFIG.screen`, `CONFIG.shake`는 사용처 없음

## 7. 챔피언 수치와 동작

- 수치는 파일 위쪽의 `CHAMP1`~`CHAMP5` 객체에서만 고친다.
- 동작은 같은 파일 아래쪽의 `Champ`, `Volt` 객체에 둔다.
- 챔피언이 제공하는 메서드:
  `name, info, details(), reset(), create(spawn, color), speed(f, enemy), cast(f, input, enemy), tick(f, enemy, dt), updateAttack(f, enemy, dt), updateShots(players, dt), updateFx(dt, players), drawUnder(ctx, f), drawOver(ctx, f), drawShots(ctx, players), drawFx(ctx, players), status(f), slowOn(f, target), onQHit(f)`
- `ChampionKit.createPlayer()`가 공통 상태(`kit`, 위치/속도, HP, 쿨타임, 보호막, 궁극기 시간, 공격, 투사체, 이펙트)를 만든다. 각 챔피언 전용 상태는 추가 필드로 둔다.
- `ChampionKit.register()`가 누락된 선택 메서드 기본값을 채우고 필수 메서드의 존재와 함수 타입을 검사한다.
- `players`를 받는 메서드(`updateShots`, `updateFx`, `drawShots`, `drawFx`)는 여러 챔피언이 섞인 전투에서도 불린다. 자기 소유가 아닌 플레이어는 `if (f.kit !== this) continue;`로 건너뛴다.
- 변경 가능한 플레이어 상태(`cd`, `shots`, `fx`, `spawn` 등)는 모두 각 플레이어 데이터(`f`)가 소유한다. 같은 챔피언을 양쪽이 골라도 배열과 객체를 공유하지 않는다.
- 선택 화면의 스킬 설명은 `details()`가 해당 챔피언 수치 객체를 읽어 만든다.
- 공통 상태 `f.stun`: 전투 장면이 `f.stun > 0`이면 그 플레이어의 이동과 `cast`만 막는다. 특성·중력·넉백은 계속 동작한다. 기절 부여는 챔피언이 `enemy.stun = 초`로 한다.

## 8. 마나 시스템

- 도입하지 않는다. 전투는 체력과 스킬 쿨타임으로만 동작한다.
- 별도 요청이 없는 한 마나 관련 필드나 UI를 추가하지 않는다.
