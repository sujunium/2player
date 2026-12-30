// kits.js — 장면들이 함께 쓰는 챔피언 목록과 플레이어 색
// 5단계에서 championRegistry 모듈로 교체한다.
const KITS = ChampionKit.validateRoster(
  [Champ, Volt, Origami, Bomber, Brawler, Drone, Spider, Axe, Ice, Sword, Elementalist, Hermit, Gunslinger, IronMan, KimJinwoo].map(kit => ChampionKit.register(kit)),
);
const PLAYER_COLORS = [PALETTE.red, PALETTE.blue];  // P1 빨강, P2 파랑
