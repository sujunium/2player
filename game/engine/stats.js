// stats.js — 챔피언별 픽률 및 승률 localStorage 기록 모듈
const Stats = {
  STORAGE_KEY: 'game_stats_v1',
  MIN_MATCH_DURATION: 20, // 이 시간(초) 이하로 끝난 경기는 통계에서 제외
  RECENT_HISTORY_LIMIT: 20, // 챔피언별 최근 전적 보관 수
  SURGE_WINDOW: 5, // 최근 승률 급상승 계산 구간

  data: {
    totalMatches: 0,
    totalPicks: 0,
    draws: 0,
    champions: {},
  },

  _round2(n) {
    return Math.round(n * 100) / 100;
  },

  _defaultEntry() {
    return {
      picks: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      pickRate: 0,
      winRate: 0,
      recent: [],
    };
  },

  init() {
    this.load();
    this.ensureRoster();
    this.recalculateRates();
    this.save();
  },

  ensureChampion(name) {
    if (!name) return null;
    if (!this.data.champions[name] || typeof this.data.champions[name] !== 'object') {
      this.data.champions[name] = this._defaultEntry();
    }
    const c = this.data.champions[name];
    c.picks = typeof c.picks === 'number' ? c.picks : 0;
    c.wins = typeof c.wins === 'number' ? c.wins : 0;
    c.losses = typeof c.losses === 'number' ? c.losses : 0;
    c.draws = typeof c.draws === 'number' ? c.draws : 0;
    c.pickRate = typeof c.pickRate === 'number' ? c.pickRate : 0;
    c.winRate = typeof c.winRate === 'number' ? c.winRate : 0;
    c.recent = Array.isArray(c.recent) ? c.recent : [];
    return c;
  },

  ensureRoster() {
    const roster = typeof ALL_KITS !== 'undefined' ? ALL_KITS : (typeof KITS !== 'undefined' ? KITS : []);
    for (const kit of roster) {
      if (kit && kit.name) this.ensureChampion(kit.name);
    }
  },

  recalculateRates() {
    const totalPicks = this.data.totalPicks;
    for (const name of Object.keys(this.data.champions)) {
      const c = this.data.champions[name];
      c.pickRate = totalPicks > 0 ? this._round2((c.picks / totalPicks) * 100) : 0;
      c.winRate = c.picks > 0 ? this._round2((c.wins / c.picks) * 100) : 0;
    }
  },

  load() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && typeof saved === 'object') {
        this.data.totalMatches = typeof saved.totalMatches === 'number' ? saved.totalMatches : 0;
        this.data.totalPicks = typeof saved.totalPicks === 'number' ? saved.totalPicks : 0;
        this.data.draws = typeof saved.draws === 'number' ? saved.draws : 0;
        this.data.champions = (saved.champions && typeof saved.champions === 'object') ? saved.champions : {};
      }
    } catch (e) { /* 저장소 접근 불가 무시 */ }
  },

  save() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.data));
    } catch (e) { /* 저장소 접근 불가 무시 */ }
  },

  // 전투 결과를 기록한다. pick: [p1Index, p2Index], result: 'P1 승리' | 'P2 승리' | '무승부', durationSec: 실제 전투 시간(초)
  recordMatch(pick, result, durationSec) {
    if (!Array.isArray(pick) || pick.length < 2) return;
    if (typeof durationSec === 'number' && durationSec <= this.MIN_MATCH_DURATION) return false;
    const p1Name = KITS[pick[0]]?.name;
    const p2Name = KITS[pick[1]]?.name;
    if (!p1Name || !p2Name) return false;

    const c1 = this.ensureChampion(p1Name);
    const c2 = this.ensureChampion(p2Name);

    this.data.totalMatches += 1;
    this.data.totalPicks += 2;
    c1.picks += 1;
    c2.picks += 1;

    if (result === 'P1 승리') {
      c1.wins += 1;
      c2.losses += 1;
      c1.recent.push('W');
      c2.recent.push('L');
    } else if (result === 'P2 승리') {
      c2.wins += 1;
      c1.losses += 1;
      c2.recent.push('W');
      c1.recent.push('L');
    } else {
      this.data.draws += 1;
      c1.draws += 1;
      c2.draws += 1;
      c1.recent.push('D');
      c2.recent.push('D');
    }

    if (c1.recent.length > this.RECENT_HISTORY_LIMIT) {
      c1.recent = c1.recent.slice(-this.RECENT_HISTORY_LIMIT);
    }
    if (c2.recent.length > this.RECENT_HISTORY_LIMIT) {
      c2.recent = c2.recent.slice(-this.RECENT_HISTORY_LIMIT);
    }

    this.recalculateRates();
    this.save();
    return true;
  },

  // 최근 승률이 급격하게 오른 챔피언을 반환한다. excludeNames에 포함된 챔피언은 제외한다.
  getHoneyPicks(limit = 2, excludeNames = []) {
    const excluded = new Set(excludeNames);
    const champions = this.data.champions || {};
    const names = typeof KITS !== 'undefined'
      ? KITS.map(k => k?.name).filter(Boolean)
      : Object.keys(champions);

    const candidates = [];
    for (const name of names) {
      if (excluded.has(name)) continue;
      const c = champions[name];
      if (!c || c.picks <= 0) continue;

      const recent = Array.isArray(c.recent) ? c.recent : [];
      const winRate = Number(c.winRate) || 0;
      const pickRate = Number(c.pickRate) || 0;
      let recentWinRate = winRate;
      let prevWinRate = winRate;
      let delta = 0;
      let hasTrend = false;

      if (recent.length >= 2) {
        const winSize = Math.min(this.SURGE_WINDOW, recent.length);
        if (c.picks > winSize) {
          const recentSlice = recent.slice(-winSize);
          const recentWins = recentSlice.filter(r => r === 'W').length;
          recentWinRate = this._round2((recentWins / recentSlice.length) * 100);
          const prevPicks = c.picks - recentSlice.length;
          const prevWins = Math.max(0, c.wins - recentWins);
          prevWinRate = prevPicks > 0 ? this._round2((prevWins / prevPicks) * 100) : 0;
          delta = this._round2(recentWinRate - prevWinRate);
          hasTrend = true;
        } else {
          const mid = Math.floor(recent.length / 2);
          const prevSlice = recent.slice(0, mid);
          const currSlice = recent.slice(mid);
          if (prevSlice.length > 0 && currSlice.length > 0) {
            prevWinRate = this._round2((prevSlice.filter(r => r === 'W').length / prevSlice.length) * 100);
            recentWinRate = this._round2((currSlice.filter(r => r === 'W').length / currSlice.length) * 100);
            delta = this._round2(recentWinRate - prevWinRate);
            hasTrend = true;
          }
        }
      }

      candidates.push({
        name,
        picks: c.picks,
        wins: c.wins,
        pickRate,
        winRate,
        recentWinRate,
        prevWinRate,
        delta,
        hasTrend,
      });
    }

    const bySurge = (a, b) =>
      (b.delta - a.delta) ||
      (b.recentWinRate - a.recentWinRate) ||
      (b.winRate - a.winRate) ||
      (b.picks - a.picks) ||
      a.name.localeCompare(b.name, 'ko');

    const surging = candidates.filter(c => c.hasTrend && c.delta > 0).sort(bySurge);
    if (surging.length >= limit) return surging.slice(0, limit);

    const rest = candidates.filter(c => !(c.hasTrend && c.delta > 0)).sort(bySurge);
    return surging.concat(rest).slice(0, limit);
  },

  getChampionStats(name) {
    const c = this.data.champions[name];
    if (!c) return this._defaultEntry();
    return { ...c };
  },

  getAll() {
    return this.data;
  },

  reset() {
    this.data = {
      totalMatches: 0,
      totalPicks: 0,
      draws: 0,
      champions: {},
    };
    this.ensureRoster();
    this.recalculateRates();
    this.save();
  },
};
