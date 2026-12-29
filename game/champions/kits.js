// kits.js — 장면들이 함께 쓰는 챔피언 목록과 플레이어 색
// 5단계에서 championRegistry 모듈로 교체한다.
const KITS = ChampionKit.validateRoster(
  [Champ, Volt, Origami, Bomber, Brawler].map(kit => ChampionKit.register(kit)),
);
const PLAYER_COLORS = [PALETTE.orange, PALETTE.white];  // P1, P2
