// kits.js — 장면들이 함께 쓰는 챔피언 목록과 플레이어 색
// 5단계에서 championRegistry 모듈로 교체한다.
const ALL_KITS = ChampionKit.validateRoster(
  [Champ, Volt, Origami, Bomber, Brawler, Drone, Spider, Axe, Ice, Sword, Elementalist, Hermit, Gunslinger, IronMan, KimJinwoo, Aura, PoisonKing].map(kit => ChampionKit.register(kit)),
);
const KITS = [];
function isKimJinwooUnlocked() {
  if (typeof Preferences !== 'undefined') {
    if (Preferences.data?.unlockedCodes?.includes('BRAINACCEL')) return true;
    try {
      const saved = JSON.parse(localStorage.getItem(Preferences.STORAGE_KEY) || '{}');
      return Array.isArray(saved.unlockedCodes) && saved.unlockedCodes.includes('BRAINACCEL');
    } catch (e) { /* 무시 */ }
  }
  return false;
}
function refreshKits() {
  const unlocked = isKimJinwooUnlocked();
  KITS.length = 0;
  for (const kit of ALL_KITS) {
    if (kit === KimJinwoo && !unlocked) continue;
    KITS.push(kit);
  }
  return KITS;
}
refreshKits();
const PLAYER_COLORS = [PALETTE.red, PALETTE.blue];  // P1 빨강, P2 파랑
