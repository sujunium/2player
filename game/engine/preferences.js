// preferences.js — 환경설정 (다크/라이트 모드, UI 테마, BGM/SFX 볼륨, 시크릿 코드)
const UI_THEMES = {
  brand: {
    id: 'brand',
    name: '브랜드 기본',
    primary: '#007DCC',
    accent: '#FFB900',
    highlight: '#D10056',
    deep: '#B2054C',
  },
  ocean: {
    id: 'ocean',
    name: '딥 오션',
    primary: '#007DCC',
    accent: '#38BDF8',
    highlight: '#0284C7',
    deep: '#0369A1',
  },
  sunset: {
    id: 'sunset',
    name: '골든 선셋',
    primary: '#D97706',
    accent: '#FFB900',
    highlight: '#EA580C',
    deep: '#B2054C',
  },
  neon: {
    id: 'neon',
    name: '네온 아케이드',
    primary: '#9333EA',
    accent: '#FFB900',
    highlight: '#D10056',
    deep: '#7E22CE',
  },
};

// 추후 시크릿 코드를 여기에 추가하면 자동으로 동작합니다.
// 예: 'TESTCODE': { label: '테스트 보상', action() { ... } }
const SECRET_CODES = {
  BRAINACCEL: {
    label: '필멸자 해금',
    action() {
      if (typeof refreshKits === 'function') refreshKits();
    },
  },
};

const Preferences = {
  STORAGE_KEY: 'game_prefs_v1',
  BGM_TRACKS: {
    menu: 'asset/music/' + encodeURIComponent('슈퍼 스매쉬 브로스 얼티밋 ost - 메인 테마 - game theme (320k).mp3'),
    battle: 'asset/music/music.mp3', // 인게임 브금을 따로 추가/교체할 때 이 경로만 변경
  },
  bgm: null,
  _bgmTracks: {},
  _bgmPositions: { menu: 0, battle: 0 },
  _bgmKey: 'menu',
  _sfxCache: {},
  _bgmUnlocked: false,
  defaultKeys: null,

  data: {
    colorMode: 'dark',   // 'dark' | 'light'
    theme: 'brand',      // 'brand' | 'ocean' | 'sunset' | 'neon'
    bgmEnabled: true,
    bgmVolume: 0.45,
    sfxEnabled: true,
    sfxVolume: 0.75,
    unlockedCodes: [],
    keys: null,
  },

  init() {
    this.defaultKeys = {
      p1: { ...CONFIG.keys.p1 },
      p2: { ...CONFIG.keys.p2 },
    };
    this.data.keys = {
      p1: { ...CONFIG.keys.p1 },
      p2: { ...CONFIG.keys.p2 },
    };
    this.load();
    this.applyKeys();
    this.applyBodyTheme();
    this.initBgm();
  },

  applyKeys() {
    if (!this.data.keys) return;
    for (const who of ['p1', 'p2']) {
      if (!this.data.keys[who] || !CONFIG.keys[who]) continue;
      for (const action of Object.keys(this.defaultKeys[who])) {
        const code = this.data.keys[who][action];
        if (typeof code === 'string' && code) CONFIG.keys[who][action] = code;
      }
    }
    if (typeof Input !== 'undefined' && Input.refreshGameKeys) Input.refreshGameKeys();
  },

  setKey(who, action, code) {
    if (!this.data.keys?.[who] || !(action in this.defaultKeys[who])) return;
    if (typeof code !== 'string' || !code) return;
    this.data.keys[who][action] = code;
    CONFIG.keys[who][action] = code;
    if (typeof Input !== 'undefined' && Input.refreshGameKeys) Input.refreshGameKeys();
    this.save();
  },

  resetKeys() {
    this.data.keys = {
      p1: { ...this.defaultKeys.p1 },
      p2: { ...this.defaultKeys.p2 },
    };
    this.applyKeys();
    this.save();
  },

  load() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.colorMode === 'dark' || saved.colorMode === 'light') this.data.colorMode = saved.colorMode;
      if (UI_THEMES[saved.theme]) this.data.theme = saved.theme;
      if (typeof saved.bgmEnabled === 'boolean') this.data.bgmEnabled = saved.bgmEnabled;
      if (typeof saved.bgmVolume === 'number') this.data.bgmVolume = Math.max(0, Math.min(1, saved.bgmVolume));
      if (typeof saved.sfxEnabled === 'boolean') this.data.sfxEnabled = saved.sfxEnabled;
      if (typeof saved.sfxVolume === 'number') this.data.sfxVolume = Math.max(0, Math.min(1, saved.sfxVolume));
      if (Array.isArray(saved.unlockedCodes)) this.data.unlockedCodes = saved.unlockedCodes;
      if (saved.keys && typeof saved.keys === 'object') {
        for (const who of ['p1', 'p2']) {
          if (!saved.keys[who] || typeof saved.keys[who] !== 'object') continue;
          for (const action of Object.keys(this.defaultKeys[who])) {
            const code = saved.keys[who][action];
            if (typeof code === 'string' && code) this.data.keys[who][action] = code;
          }
        }
      }
    } catch (e) { /* 저장소 접근 불가 무시 */ }
  },

  save() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.data));
    } catch (e) { /* 저장소 접근 불가 무시 */ }
  },

  getTheme() {
    return UI_THEMES[this.data.theme] || UI_THEMES.brand;
  },

  getPalette() {
    const t = this.getTheme();
    const isLight = this.data.colorMode === 'light';
    return {
      isLight,
      primary: t.primary,
      accent: t.accent,
      highlight: t.highlight,
      deep: t.deep,
      bg: isLight ? '#F1F5F9' : '#0B1220',
      surface: isLight ? '#FFFFFF' : '#141E33',
      surfaceAlt: isLight ? '#E2E8F0' : '#1E2C47',
      text: isLight ? '#0F172A' : '#F8FAFC',
      textMuted: isLight ? '#475569' : '#CBD5E1',
      border: isLight ? 'rgba(15, 23, 42, 0.2)' : 'rgba(248, 250, 252, 0.22)',
      overlay: isLight ? 'rgba(241, 245, 249, 0.84)' : 'rgba(11, 18, 32, 0.84)',
    };
  },

  applyBodyTheme() {
    if (typeof document === 'undefined' || !document.body) return;
    const p = this.getPalette();
    document.body.style.background = p.isLight ? '#CBD5E1' : '#000000';
  },

  setColorMode(mode) {
    if (mode !== 'dark' && mode !== 'light') return;
    this.data.colorMode = mode;
    this.applyBodyTheme();
    this.save();
  },

  setTheme(id) {
    if (!UI_THEMES[id]) return;
    this.data.theme = id;
    this.save();
  },

  createBgmAudio(src) {
    const a = new Audio(src);
    a.preload = 'metadata';
    a.loop = true;
    a.volume = this.data.bgmEnabled ? this.data.bgmVolume : 0;
    return a;
  },

  initBgm() {
    try {
      this._bgmTracks = {
        menu: this.createBgmAudio(this.BGM_TRACKS.menu),
        battle: this.createBgmAudio(this.BGM_TRACKS.battle),
      };
      this._bgmPositions = { menu: 0, battle: 0 };
      this._bgmKey = 'menu';
      this.bgm = this._bgmTracks.menu;
      const unlock = () => {
        if (this._bgmUnlocked) return;
        this._bgmUnlocked = true;
        this.syncBgm();
      };
      window.addEventListener('pointerdown', unlock, { once: true });
      window.addEventListener('keydown', unlock, { once: true });
      this.syncBgm();
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  },

  switchBgm(key, opts = {}) {
    if (!this._bgmTracks || !this._bgmTracks[key]) return;
    const prevKey = this._bgmKey;
    const prev = this._bgmTracks[prevKey];
    if (prevKey === key) {
      if (opts.restart && prev) {
        try { prev.currentTime = 0; } catch (e) {}
        this._bgmPositions[key] = 0;
      }
      this.syncBgm();
      return;
    }
    if (prev) {
      // 이전 브금의 현재 재생 위치를 저장하고 일시정지한다 (복귀 시 끊긴 위치부터 이어서 재생)
      if (!isNaN(prev.currentTime)) this._bgmPositions[prevKey] = prev.currentTime;
      try { prev.pause(); } catch (e) {}
    }
    this._bgmKey = key;
    const next = this._bgmTracks[key];
    this.bgm = next;
    if (opts.restart) {
      this._bgmPositions[key] = 0;
      try { next.currentTime = 0; } catch (e) {}
    } else {
      const savedPos = this._bgmPositions[key] || 0;
      try {
        if (Math.abs((next.currentTime || 0) - savedPos) > 0.05) next.currentTime = savedPos;
      } catch (e) {}
    }
    this.syncBgm();
  },

  syncBgm() {
    if (!this.bgm) return;
    this.bgm.volume = this.data.bgmEnabled ? this.data.bgmVolume : 0;
    if (this.data.bgmEnabled && this.data.bgmVolume > 0) {
      const p = this.bgm.play();
      if (p && p.catch) p.catch(() => {});
    } else {
      try { this.bgm.pause(); } catch (e) {}
    }
  },

  setBgmEnabled(flag) {
    this.data.bgmEnabled = !!flag;
    this.syncBgm();
    this.save();
  },

  setBgmVolume(v) {
    this.data.bgmVolume = Math.max(0, Math.min(1, v));
    this.syncBgm();
    this.save();
  },

  setSfxEnabled(flag) {
    this.data.sfxEnabled = !!flag;
    this.save();
  },

  setSfxVolume(v) {
    this.data.sfxVolume = Math.max(0, Math.min(1, v));
    this.save();
  },

  playSfx(file) {
    if (!this.data.sfxEnabled || this.data.sfxVolume <= 0) return;
    try {
      const src = 'asset/music/' + encodeURIComponent(file);
      let a = this._sfxCache[file];
      if (!a) {
        a = new Audio(src);
        this._sfxCache[file] = a;
      }
      a.volume = this.data.sfxVolume;
      a.currentTime = 0;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  },

  playUiBeep(freq = 560, dur = 0.06) {
    if (!this.data.sfxEnabled || this.data.sfxVolume <= 0) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this._audioCtx) this._audioCtx = new AudioCtx();
      const ac = this._audioCtx;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.value = 0.08 * this.data.sfxVolume;
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch (e) { /* 무시 */ }
  },

  redeemCode(raw) {
    const code = (raw || '').trim();
    if (!code) return { ok: false, message: '코드를 입력해 주세요.' };
    const key = code.toUpperCase();
    const entry = SECRET_CODES[key] || SECRET_CODES[code];
    if (!entry) return { ok: false, message: '등록되지 않은 시크릿 코드입니다.' };
    if (this.data.unlockedCodes.includes(key)) {
      return { ok: true, message: `이미 사용된 코드입니다: ${entry.label}` };
    }
    this.data.unlockedCodes.push(key);
    this.save();
    entry.action?.();
    return { ok: true, message: `시크릿 코드 적용 완료! (${entry.label})` };
  },
};
