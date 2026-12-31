// crashLogger.js — 런타임 예외·크래시 감지, 로그 저장(localStorage), 화면 오버레이 표시 및 다운로드
//
// 단축키: Ctrl + Shift + L (저장된 이전 크래시 로그 열람)
const CrashLogger = {
  STORAGE_KEY: '2p_battle_crash_logs_v1',
  MAX_LOGS: 20,
  VERSION: '1.31',
  initialized: false,
  paused: false,
  frameCount: 0,
  startedAt: Date.now(),
  overlayEl: null,
  currentEntry: null,
  viewingHistory: false,
  onResume: null,

  init(options = {}) {
    if (this.initialized) return;
    this.initialized = true;
    this.startedAt = Date.now();
    if (typeof options.onResume === 'function') {
      this.onResume = options.onResume;
    }

    this.injectStyles();

    window.addEventListener('error', (event) => {
      // 리소스(이미지/폰트 등) 로드 실패와 JS 런타임 에러를 구분
      const isResourceError = event.target && event.target !== window && !event.error;
      if (isResourceError) {
        const tag = event.target.tagName || 'RESOURCE';
        const src = event.target.src || event.target.href || '';
        this.recordOnly({
          name: 'ResourceLoadError',
          message: `리소스 로드 실패: ${tag} (${src})`,
          source: 'resource',
          location: src,
          stack: '',
        });
        return;
      }

      this.capture(event.error || event.message || '알 수 없는 오류', 'window.error', {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      });
    }, true);

    window.addEventListener('unhandledrejection', (event) => {
      this.capture(event.reason || 'Unhandled Promise Rejection', 'unhandledrejection');
    });

    window.addEventListener('keydown', (event) => {
      if (event.ctrlKey && event.shiftKey && (event.code === 'KeyL' || event.key === 'L' || event.key === 'l')) {
        event.preventDefault();
        if (this.overlayEl && !this.overlayEl.hidden) {
          this.closeOverlay(false);
        } else {
          this.openHistoryOverlay();
        }
      }
    });
  },

  tickFrame() {
    this.frameCount++;
  },

  getCurrentSceneName() {
    try {
      if (typeof SceneManager === 'undefined' || !SceneManager.current) return 'none';
      const cur = SceneManager.current;
      const candidates = [
        ['HomeScene', typeof HomeScene !== 'undefined' ? HomeScene : null],
        ['PreferencesScene', typeof PreferencesScene !== 'undefined' ? PreferencesScene : null],
        ['SelectScene', typeof SelectScene !== 'undefined' ? SelectScene : null],
        ['SettingsScene', typeof SettingsScene !== 'undefined' ? SettingsScene : null],
        ['CommandMapScene', typeof CommandMapScene !== 'undefined' ? CommandMapScene : null],
        ['ResultScene', typeof ResultScene !== 'undefined' ? ResultScene : null],
        ['BattleScene', typeof BattleScene !== 'undefined' ? BattleScene : null],
      ];
      for (const [name, ref] of candidates) {
        if (ref && cur === ref) return name;
      }
      return cur.name || 'UnknownScene';
    } catch (e) {
      return 'unknown';
    }
  },

  collectSnapshot() {
    const snap = {
      version: this.VERSION,
      scene: this.getCurrentSceneName(),
      frameCount: this.frameCount,
      uptimeSec: Number(((Date.now() - this.startedAt) / 1000).toFixed(2)),
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      userAgent: navigator.userAgent,
    };

    try {
      const canvas = document.getElementById('game');
      if (canvas) snap.canvasSize = `${canvas.width}x${canvas.height}`;
    } catch (e) { /* 무시 */ }

    try {
      if (snap.scene === 'BattleScene' && typeof BattleScene !== 'undefined') {
        snap.battle = {
          mode: BattleScene.mode || 'normal',
          isBossMode: Boolean(BattleScene.isBossMode),
          map: BattleScene.map && (BattleScene.map.name || BattleScene.map.id) || 'unknown',
          pick: Array.isArray(BattleScene.pick) ? [...BattleScene.pick] : null,
          bossPick: BattleScene.bossPick ?? null,
          result: BattleScene.result || '',
        };
      }
    } catch (e) { /* 무시 */ }

    return snap;
  },

  normalizeError(err, meta = {}) {
    if (err instanceof Error) {
      return {
        name: err.name || 'Error',
        message: err.message || String(err),
        location: meta.filename ? `${meta.filename}:${meta.lineno ?? 0}:${meta.colno ?? 0}` : '',
        stack: err.stack || '',
      };
    }
    if (typeof err === 'object' && err !== null) {
      return {
        name: err.name || 'NonErrorObject',
        message: err.message || (() => {
          try { return JSON.stringify(err); } catch (e) { return String(err); }
        })(),
        location: meta.filename ? `${meta.filename}:${meta.lineno ?? 0}:${meta.colno ?? 0}` : '',
        stack: err.stack || '',
      };
    }
    return {
      name: 'Error',
      message: String(err),
      location: meta.filename ? `${meta.filename}:${meta.lineno ?? 0}:${meta.colno ?? 0}` : '',
      stack: '',
    };
  },

  buildEntry(err, source, meta = {}) {
    const now = new Date();
    const info = this.normalizeError(err, meta);
    return {
      id: `${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
      timestampIso: now.toISOString(),
      timestampLocal: now.toLocaleString('ko-KR'),
      source: source || 'unknown',
      name: info.name,
      message: info.message,
      location: info.location,
      stack: info.stack,
      snapshot: this.collectSnapshot(),
    };
  },

  recordOnly(partial) {
    const now = new Date();
    const entry = {
      id: `${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
      timestampIso: now.toISOString(),
      timestampLocal: now.toLocaleString('ko-KR'),
      source: partial.source || 'unknown',
      name: partial.name || 'Error',
      message: partial.message || '',
      location: partial.location || '',
      stack: partial.stack || '',
      snapshot: this.collectSnapshot(),
    };
    this.saveLog(entry);
    return entry;
  },

  capture(err, source = 'unknown', meta = {}) {
    // 오버레이 내부 오류나 연쇄 호출 방지
    const entry = this.buildEntry(err, source, meta);
    this.saveLog(entry);
    this.currentEntry = entry;
    this.viewingHistory = false;
    this.paused = true;

    try {
      console.error(`[CrashLogger] (${source})`, err, entry.snapshot);
    } catch (e) { /* 무시 */ }

    this.showOverlay(entry);
    return entry;
  },

  loadLogs() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  },

  saveLog(entry) {
    try {
      const logs = this.loadLogs();
      logs.unshift(entry);
      if (logs.length > this.MAX_LOGS) logs.length = this.MAX_LOGS;
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(logs));
    } catch (e) {
      // localStorage 용량 초과/차단 환경에서도 크래시 화면은 계속 표시
    }
  },

  clearLogs() {
    try {
      localStorage.removeItem(this.STORAGE_KEY);
    } catch (e) { /* 무시 */ }
    this.renderOverlayContent();
  },

  formatEntry(entry) {
    if (!entry) return '저장된 크래시 로그가 없습니다.';
    const lines = [
      '=== 2P 능력자 배틀 크래시 로그 ===',
      `시각: ${entry.timestampLocal} (${entry.timestampIso})`,
      `출처: ${entry.source}`,
      `오류: ${entry.name}: ${entry.message}`,
    ];
    if (entry.location) lines.push(`위치: ${entry.location}`);
    if (entry.snapshot) {
      const s = entry.snapshot;
      lines.push(`버전: v${s.version}`);
      lines.push(`장면: ${s.scene} | 프레임: ${s.frameCount} | 실행시간: ${s.uptimeSec}s`);
      if (s.canvasSize) lines.push(`캔버스: ${s.canvasSize} | 뷰포트: ${s.viewport}`);
      if (s.battle) {
        lines.push(`전투상태: mode=${s.battle.mode}, map=${s.battle.map}, pick=${JSON.stringify(s.battle.pick)}, bossPick=${s.battle.bossPick}, result=${s.battle.result || '-'}`);
      }
      lines.push(`브라우저: ${s.userAgent}`);
    }
    if (entry.stack) {
      lines.push('', '--- 스택 트레이스 ---', entry.stack);
    }
    return lines.join('\n');
  },

  formatAllLogs(logs) {
    if (!logs || logs.length === 0) return '저장된 크래시 로그가 없습니다.';
    return logs.map((entry, idx) => `#${idx + 1}\n${this.formatEntry(entry)}`).join('\n\n' + '='.repeat(48) + '\n\n');
  },

  makeFileName() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `crash-log-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.log`;
  },

  downloadLog(text) {
    try {
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = this.makeFileName();
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.setStatus('로그 파일을 다운로드했습니다.');
    } catch (e) {
      this.setStatus('다운로드에 실패했습니다. [로그 복사]를 이용해 주세요.');
    }
  },

  async copyLog(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        this.setStatus('로그가 클립보드에 복사되었습니다.');
        return;
      }
    } catch (e) { /* 아래 fallback 사용 */ }

    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      this.setStatus('로그가 클립보드에 복사되었습니다.');
    } catch (e) {
      this.setStatus('복사에 실패했습니다. 아래 내용을 직접 선택해 복사해 주세요.');
    }
  },

  setStatus(msg) {
    if (!this.overlayEl) return;
    const status = this.overlayEl.querySelector('.crash-status');
    if (!status) return;
    status.textContent = msg;
    clearTimeout(this._statusTimer);
    this._statusTimer = setTimeout(() => { status.textContent = ''; }, 3000);
  },

  getActiveText() {
    if (this.viewingHistory) {
      return this.formatAllLogs(this.loadLogs());
    }
    return this.formatEntry(this.currentEntry);
  },

  injectStyles() {
    if (document.getElementById('crashLoggerStyle')) return;
    const style = document.createElement('style');
    style.id = 'crashLoggerStyle';
    style.textContent = `
      #crashOverlay {
        position: fixed;
        inset: 0;
        background: rgba(5, 9, 18, 0.88);
        backdrop-filter: blur(4px);
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 16px;
        z-index: 99999;
        font-family: 'Pretendard', -apple-system, BlinkMacSystemFont, sans-serif;
        color: #F8FAFC;
      }
      #crashOverlay[hidden] {
        display: none;
      }
      .crash-modal {
        width: min(760px, 96vw);
        max-height: 90vh;
        background: #0F172A;
        border: 1px solid rgba(255, 77, 77, 0.55);
        border-radius: 14px;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.65);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .crash-header {
        padding: 16px 20px;
        background: rgba(255, 77, 77, 0.12);
        border-bottom: 1px solid rgba(148, 163, 184, 0.18);
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
      }
      .crash-title {
        font-size: 18px;
        font-weight: 800;
        color: #FF6B6B;
        margin: 0;
      }
      .crash-subtitle {
        font-size: 12px;
        color: #CBD5E1;
        margin-top: 3px;
      }
      .crash-body {
        padding: 14px 20px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-height: 0;
      }
      .crash-summary {
        font-size: 13px;
        line-height: 1.5;
        color: #FDE68A;
        background: rgba(255, 185, 0, 0.1);
        border: 1px solid rgba(255, 185, 0, 0.25);
        border-radius: 8px;
        padding: 10px 12px;
        word-break: break-word;
      }
      .crash-pre {
        margin: 0;
        padding: 12px;
        background: #020617;
        border: 1px solid rgba(148, 163, 184, 0.22);
        border-radius: 8px;
        font-family: Consolas, 'Courier New', monospace;
        font-size: 12px;
        line-height: 1.45;
        color: #E2E8F0;
        overflow: auto;
        max-height: 46vh;
        white-space: pre-wrap;
        word-break: break-word;
        user-select: text;
      }
      .crash-footer {
        padding: 12px 20px 16px;
        border-top: 1px solid rgba(148, 163, 184, 0.16);
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      .crash-btn {
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: #1E293B;
        color: #F8FAFC;
        border-radius: 8px;
        padding: 8px 13px;
        font-size: 13px;
        font-weight: 700;
        font-family: inherit;
        cursor: pointer;
        transition: background 0.15s ease, transform 0.08s ease;
      }
      .crash-btn:hover { background: #334155; }
      .crash-btn:active { transform: translateY(1px); }
      .crash-btn.primary {
        background: #FFB900;
        border-color: #FFB900;
        color: #0B1220;
      }
      .crash-btn.primary:hover { background: #FFC933; }
      .crash-btn.danger {
        color: #FCA5A5;
        border-color: rgba(248, 113, 113, 0.45);
      }
      .crash-btn.danger:hover { background: rgba(127, 29, 29, 0.45); }
      .crash-spacer { flex: 1; }
      .crash-status {
        font-size: 12px;
        color: #86EFAC;
        min-height: 16px;
      }
      .crash-hint {
        font-size: 11px;
        color: #94A3B8;
      }
    `;
    document.head.appendChild(style);
  },

  ensureOverlay() {
    if (this.overlayEl) return this.overlayEl;

    const el = document.createElement('div');
    el.id = 'crashOverlay';
    el.hidden = true;
    el.setAttribute('role', 'alertdialog');
    el.setAttribute('aria-modal', 'true');
    el.innerHTML = `
      <div class="crash-modal">
        <div class="crash-header">
          <div>
            <h2 class="crash-title">오류가 발생했습니다</h2>
            <div class="crash-subtitle">게임 중 예외가 감지되어 로그를 기록했습니다.</div>
          </div>
          <span class="crash-hint">단축키: Ctrl+Shift+L</span>
        </div>
        <div class="crash-body">
          <div class="crash-summary"></div>
          <pre class="crash-pre"></pre>
          <div class="crash-status" aria-live="polite"></div>
        </div>
        <div class="crash-footer">
          <button type="button" class="crash-btn primary" data-action="download">로그 다운로드 (.log)</button>
          <button type="button" class="crash-btn" data-action="copy">로그 복사</button>
          <button type="button" class="crash-btn" data-action="toggleHistory">이전 로그 보기</button>
          <button type="button" class="crash-btn danger" data-action="clearHistory">로그 비우기</button>
          <div class="crash-spacer"></div>
          <button type="button" class="crash-btn" data-action="reload">새로고침</button>
          <button type="button" class="crash-btn" data-action="close">계속 진행</button>
        </div>
      </div>
    `;

    el.addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'download') {
        this.downloadLog(this.getActiveText());
      } else if (action === 'copy') {
        this.copyLog(this.getActiveText());
      } else if (action === 'toggleHistory') {
        this.viewingHistory = !this.viewingHistory;
        this.renderOverlayContent();
      } else if (action === 'clearHistory') {
        this.clearLogs();
        this.setStatus('저장된 이전 로그를 모두 비웠습니다.');
      } else if (action === 'reload') {
        location.reload();
      } else if (action === 'close') {
        this.closeOverlay(true);
      }
    });

    document.body.appendChild(el);
    this.overlayEl = el;
    return el;
  },

  renderOverlayContent() {
    if (!this.overlayEl) return;
    const titleEl = this.overlayEl.querySelector('.crash-title');
    const subEl = this.overlayEl.querySelector('.crash-subtitle');
    const summaryEl = this.overlayEl.querySelector('.crash-summary');
    const preEl = this.overlayEl.querySelector('.crash-pre');
    const toggleBtn = this.overlayEl.querySelector('button[data-action="toggleHistory"]');
    const logs = this.loadLogs();

    if (this.viewingHistory) {
      titleEl.textContent = `저장된 크래시 로그 (${logs.length}건)`;
      subEl.textContent = '브라우저(localStorage)에 보관된 최근 크래시 기록입니다.';
      summaryEl.textContent = logs.length > 0
        ? `가장 최근 오류: [${logs[0].source}] ${logs[0].name}: ${logs[0].message}`
        : '저장된 크래시 로그가 없습니다.';
      preEl.textContent = this.formatAllLogs(logs);
      toggleBtn.textContent = this.currentEntry ? '방금 오류 보기' : '현재 로그 보기';
    } else {
      titleEl.textContent = '게임 오류가 발생했습니다';
      subEl.textContent = '예외를 감지하여 로그를 기록했습니다. 복사하거나 파일로 저장할 수 있습니다.';
      if (this.currentEntry) {
        summaryEl.textContent = `[${this.currentEntry.source}] ${this.currentEntry.name}: ${this.currentEntry.message}`;
        preEl.textContent = this.formatEntry(this.currentEntry);
      } else {
        summaryEl.textContent = '현재 세션에서 새로 발생한 오류가 없습니다.';
        preEl.textContent = '저장된 이전 로그가 있다면 [이전 로그 보기]를 눌러 확인하세요.';
      }
      toggleBtn.textContent = `이전 로그 보기 (${logs.length})`;
    }
  },

  showOverlay(entry) {
    if (entry) this.currentEntry = entry;
    const el = this.ensureOverlay();
    this.renderOverlayContent();
    el.hidden = false;
  },

  openHistoryOverlay() {
    this.viewingHistory = true;
    const el = this.ensureOverlay();
    this.renderOverlayContent();
    el.hidden = false;
  },

  closeOverlay(resumeGame) {
    if (this.overlayEl) this.overlayEl.hidden = true;
    if (resumeGame && this.paused) {
      this.paused = false;
      if (typeof this.onResume === 'function') {
        this.onResume();
      }
    }
  },
};
