// bossMode.js — 2인 협동 보스전 설정, 밸런스, 고급 보스 AI, 전용 HUD/연출
const BOSS_COLOR = '#9333EA';
const BOSS_REVIVE_TIME = 10; // 협동 모드: 한 명 사망 시 부활 대기 시간(초)

// 챔피언별 보스 밸런스 테이블 (체력 배율, 공격력 배율, 제한 시간(초), 성향)
const BOSS_PROFILES = {
  '삼손':     { hpMult: 4.8, dmgMult: 1.30, timeLimit: 80, style: 'melee',  scale: 1.24 },
  '썬더':     { hpMult: 4.5, dmgMult: 1.25, timeLimit: 65, style: 'ranged', scale: 1.22 },
  '오리가미': { hpMult: 5.5, dmgMult: 1.25, timeLimit: 60, style: 'ranged', scale: 1.20 },
  '폭탄마':   { hpMult: 5.0, dmgMult: 1.25, timeLimit: 65, style: 'ranged', scale: 1.22 },
  '인파이터': { hpMult: 4.8, dmgMult: 1.30, timeLimit: 75, style: 'melee',  scale: 1.24 },
  '팔콘':     { hpMult: 4.8, dmgMult: 1.25, timeLimit: 70, style: 'ranged', scale: 1.22 },
  '스파이더맨': { hpMult: 4.4, dmgMult: 1.30, timeLimit: 80, style: 'melee',  scale: 1.20 },
  'X':        { hpMult: 4.7, dmgMult: 1.30, timeLimit: 75, style: 'melee',  scale: 1.24 },
  '프로즌':   { hpMult: 4.6, dmgMult: 1.25, timeLimit: 80, style: 'ranged', scale: 1.22 },
  '검성':     { hpMult: 4.8, dmgMult: 1.30, timeLimit: 85, style: 'melee',  scale: 1.24 },
  '엘리맨탈': { hpMult: 4.6, dmgMult: 1.30, timeLimit: 85, style: 'mid',    scale: 1.24 },
  '협객':     { hpMult: 4.7, dmgMult: 1.30, timeLimit: 80, style: 'mid',    scale: 1.24 },
  '건슬링어': { hpMult: 4.4, dmgMult: 1.25, timeLimit: 70, style: 'ranged', scale: 1.22 },
  '아이언맨': { hpMult: 4.5, dmgMult: 1.25, timeLimit: 95, style: 'mid',    scale: 1.25 },
  '필멸자':   { hpMult: 5.0, dmgMult: 1.30, timeLimit: 95, style: 'mid',    scale: 1.25 },
  '오라':     { hpMult: 4.8, dmgMult: 1.25, timeLimit: 90, style: 'mid',    scale: 1.24 },
  '독왕':     { hpMult: 4.6, dmgMult: 1.25, timeLimit: 85, style: 'ranged', scale: 1.22 },
};

const DEFAULT_BOSS_PROFILE = { hpMult: 4.6, dmgMult: 1.30, timeLimit: 75, style: 'mid', scale: 1.22 };

const BossMode = {
  getProfile(kit) {
    if (!kit) return DEFAULT_BOSS_PROFILE;
    return BOSS_PROFILES[kit.name] || DEFAULT_BOSS_PROFILE;
  },

  // bossPick이 지정되면 해당 챔피언을 보스로 선택하고, 아니면 미선택 챔피언 중 랜덤 선택한다
  pickBossKit(pickIndices, bossPick = null) {
    if (bossPick !== null && bossPick !== undefined && KITS[bossPick]) {
      return KITS[bossPick];
    }
    const excluded = new Set(pickIndices.map(idx => KITS[idx]).filter(Boolean));
    const candidates = KITS.filter(k => !excluded.has(k));
    const pool = candidates.length > 0 ? candidates : KITS;
    return pool[Math.floor(Math.random() * pool.length)];
  },

  // P1, P2 스폰 위치 계산 (같은 플랫폼 내에서 안전하게 나란히 배치)
  getCoopSpawns(map) {
    const sp1 = map.spawns[0] || { x: 200, y: 300 };
    const sp2 = map.spawns[1] || { x: 760, y: 300 };
    const platforms = map.platforms || [];

    let p2x = sp1.x + (sp2.x >= sp1.x ? 60 : -60);
    let p2y = sp1.y;
    let bestPlat = null;
    let bestY = Infinity;
    for (const pl of platforms) {
      if (sp1.x >= pl.x - 10 && sp1.x <= pl.x + pl.w + 10 && pl.y >= sp1.y - 8 && pl.y < bestY) {
        bestY = pl.y;
        bestPlat = pl;
      }
    }
    if (bestPlat) {
      const margin = 28;
      if (bestPlat.w >= 110) {
        p2x = Math.max(bestPlat.x + margin, Math.min(bestPlat.x + bestPlat.w - margin, p2x));
      } else {
        p2x = sp1.x;
      }
    } else {
      const b = map.bounds;
      p2x = Math.max(b.x + 40, Math.min(b.x + b.w - 40, p2x));
    }

    return {
      p1: { x: sp1.x, y: sp1.y },
      p2: { x: p2x, y: p2y },
      boss: { x: sp2.x, y: sp2.y },
    };
  },

  createBoss(kit, spawn) {
    const profile = this.getProfile(kit);
    const boss = kit.create(spawn, BOSS_COLOR);
    const scaledMaxHp = Math.round(boss.maxHp * profile.hpMult);
    boss.maxHp = scaledMaxHp;
    boss.hp = scaledMaxHp;
    boss.w = Math.round(boss.w * profile.scale);
    boss.h = Math.round(boss.h * profile.scale);
    boss.facing = -1;
    boss.isBoss = true;
    boss.dmgOutMult = profile.dmgMult;
    boss.bossProfile = profile;
    boss._damageStats = [0, 0];
    boss._activeAttackerIdx = -1;
    boss.bossAi = {
      targetIdx: 0,
      retargetTimer: 0,
      decisionTimer: 0.2,
      jumpCd: 0,
      dodgeCd: 0,
      chargeHold: 0,
      strafeDir: 0,
      strafeTimer: 0,
      lastHp: scaledMaxHp,
      recentDmg: 0,
      flankEscapeTimer: 0,
      flankEscapeDir: 0,
      formSwitchCd: 0,
    };
    return boss;
  },

  // 보스가 현재 노릴 생존 플레이어 선택
  pickTarget(boss, humanPlayers, dt) {
    const alive = humanPlayers.filter(p => !p._coopDead && p.hp > 0);
    if (alive.length === 0) return humanPlayers[0];
    if (alive.length === 1) return alive[0];

    const ai = boss.bossAi;
    ai.retargetTimer -= dt;

    const dist = p => Math.hypot(p.x - boss.x, p.y - boss.y);
    const score = p => {
      let s = dist(p);
      // 체력이 낮아 마무리 가능한 플레이어에게 가중치
      if (p.hp < p.maxHp * 0.35) s -= 90;
      // 공격/궁극기 시전 중인 위협 대상 우선 견제
      if (p.ultTime > 0) s -= 70;
      return s;
    };

    const s0 = score(alive[0]);
    const s1 = score(alive[1]);

    if (ai.retargetTimer <= 0 || Math.abs(s0 - s1) > 190) {
      ai.targetIdx = s0 <= s1 ? 0 : 1;
      if (ai.retargetTimer <= 0 && Math.random() < 0.22) {
        ai.targetIdx = 1 - ai.targetIdx;
      }
      ai.retargetTimer = 2.0 + Math.random() * 1.8;
    }
    return alive[ai.targetIdx] || alive[0];
  },

  // 진행 방향 앞쪽에 바닥이 있는지 확인 (낙사 방지)
  hasFloorAhead(boss, dir, map, lookAhead = 24) {
    const platforms = map.platforms || [];
    const probeX = boss.x + dir * (boss.w * 0.65 + lookAhead);
    for (const pl of platforms) {
      if (probeX >= pl.x && probeX <= pl.x + pl.w && pl.y >= boss.y - 14 && pl.y <= boss.y + 190) {
        return true;
      }
    }
    return false;
  },

  // 점프로 건널 수 있는 앞쪽 발판이 있는지 확인
  canJumpAcross(boss, dir, map) {
    const platforms = map.platforms || [];
    const minX = boss.x + dir * 70;
    const maxX = boss.x + dir * 240;
    const lo = Math.min(minX, maxX);
    const hi = Math.max(minX, maxX);
    for (const pl of platforms) {
      const overlapX = pl.x + pl.w >= lo && pl.x <= hi;
      if (overlapX && pl.y >= boss.y - 150 && pl.y <= boss.y + 120) {
        return true;
      }
    }
    return false;
  },

  // 위쪽 타겟에게 올라가기 위한 중간 발판 탐색
  findClimbPlatform(boss, target, map) {
    const platforms = map.platforms || [];
    let best = null;
    let bestScore = Infinity;
    for (const pl of platforms) {
      // 현재 발보다 28px ~ 165px 위에 있는 발판만 점프 도달 가능
      const dyUp = boss.y - pl.y;
      if (dyUp < 28 || dyUp > 165) continue;
      // 발판 내 가장 가까운 진입점
      const entryX = Math.max(pl.x + 22, Math.min(pl.x + pl.w - 22, boss.x));
      const distBoss = Math.abs(entryX - boss.x);
      const distTarget = Math.abs((pl.x + pl.w / 2) - target.x);
      const sc = distBoss * 1.15 + distTarget * 0.55;
      if (sc < bestScore) {
        bestScore = sc;
        best = { pl, entryX };
      }
    }
    return best;
  },

  // 1. 위협 감지: 투사체, 근접/궁극기 위협, 양면 협공(샌드위치), 최근 폭딜 피격
  detectThreats(boss, humanPlayers, map, ai, dt) {
    const alive = humanPlayers.filter(p => !p._coopDead && p.hp > 0);
    const bCx = boss.x;
    const bCy = boss.y - boss.h / 2;

    // 최근 받은 피해 추적 (폭딜 감지용)
    const hpLoss = Math.max(0, (ai.lastHp ?? boss.hp) - boss.hp);
    ai.lastHp = boss.hp;
    ai.recentDmg = Math.max(0, (ai.recentDmg ?? 0) * Math.exp(-1.4 * dt) + hpLoss);

    let incomingShot = null;
    let meleeThreat = null;

    for (const h of alive) {
      const dx = h.x - bCx;
      const dy = (h.y - h.h / 2) - bCy;
      const dist = Math.hypot(dx, dy);

      // 근접 공격 / 돌진 / 궁극기 위협
      if (dist < 135 && (h.attack || h.dash || h.ultTime > 0 || h.qAttack)) {
        if (!meleeThreat || dist < meleeThreat.dist) {
          meleeThreat = { dist, dir: dx >= 0 ? 1 : -1, isUlt: h.ultTime > 0 };
        }
      }

      // 날아오는 투사체 감지
      if (Array.isArray(h.shots)) {
        for (const s of h.shots) {
          const sx = (s.x ?? 0) + (s.w ?? 16) / 2;
          const sy = (s.y ?? 0) + (s.h ?? 16) / 2;
          const vx = s.vx ?? 0;
          const vy = s.vy ?? 0;
          const speed = Math.hypot(vx, vy);
          if (speed < 40) continue;

          const relX = bCx - sx;
          const relY = bCy - sy;
          // 보스 쪽으로 접근 중인지 내적으로 확인
          const approaching = relX * vx + relY * vy;
          if (approaching <= 0) continue;

          const tti = approaching / (speed * speed);
          if (tti < 0.02 || tti > 0.36) continue;

          const predX = sx + vx * tti;
          const predY = sy + vy * tti;
          const missX = Math.abs(predX - bCx);
          const missY = Math.abs(predY - bCy);

          if (missX < boss.w * 0.85 + (s.w ?? 16) * 0.5 && missY < boss.h * 0.65 + (s.h ?? 16) * 0.5) {
            if (!incomingShot || tti < incomingShot.tti) {
              incomingShot = {
                tti,
                fromDir: sx >= bCx ? 1 : -1,
                isLow: predY > boss.y - boss.h * 0.72,
              };
            }
          }
        }
      }
    }

    // 양면 협공(샌드위치) 감지
    let flanked = false;
    let escapeDir = 0;
    if (alive.length === 2) {
      const dx0 = alive[0].x - bCx;
      const dx1 = alive[1].x - bCx;
      if (dx0 * dx1 < 0 && Math.abs(dx0) < 230 && Math.abs(dx1) < 230) {
        flanked = true;
        // 맵 공간이 더 넓고 상대가 조금 더 먼 방향으로 탈출
        const b = map.bounds;
        const leftSpace = (bCx - b.x) + Math.abs(dx0 < 0 ? dx0 : dx1);
        const rightSpace = (b.x + b.w - bCx) + Math.abs(dx0 > 0 ? dx0 : dx1);
        escapeDir = rightSpace >= leftSpace ? 1 : -1;
      }
    }

    return {
      incomingShot,
      meleeThreat,
      flanked,
      escapeDir,
      heavyBurst: ai.recentDmg >= 22,
      aliveCount: alive.length,
    };
  },

  // 챔피언 고유 매커니즘 전용 AI (썬더, 팔콘, 건슬링어)
  CHAMPION_AIS: {
    // champion2: 썬더 — 평타(+1)/Q(+2)로 에너지 5 축적 -> 강화 평타(16dmg, 자동조준) & 과부하(E, +40%) 연계
    '썬더': {
      decide(boss, target, threats, input, ai, enraged, ctx) {
        const { absX, absY, dist, dirToTarget, reaction, sameLine } = ctx;
        const energy = boss.energy ?? 0;
        const hasOverload = (boss.overload ?? 0) > 0;
        const fullEnergy = energy >= 5;

        // 1) Q 충전 중: 표적 방향을 바라보고, 수평선이 맞으면 최대 단계(1.0초)까지 충전 후 발사
        if (boss.charging) {
          boss.facing = dirToTarget;
          const stageIdx = boss.kit.stage ? boss.kit.stage(boss.charge ?? 0) : 0;
          const aligned = absY < 75;
          const emergency = threats.meleeThreat || threats.incomingShot || threats.flanked;
          // 위험하거나 표적이 수직으로 크게 벗어나면 1단계 이상일 때 조기 발사
          if (stageIdx >= 2) {
            return; // skillQHeld=false -> 최대 단계 발사!
          }
          if (!aligned && stageIdx >= 1) {
            return;
          }
          if (emergency && stageIdx >= 1 && absX < 280) {
            return;
          }
          if (ai.chargeHold > 0 || (aligned && (boss.charge ?? 0) < 1.05)) {
            input.skillQHeld = true;
            return;
          }
          return;
        }

        if (ai.decisionTimer > 0) return;
        boss.facing = dirToTarget;

        // 2) 궁극기(S): 전방 일직선 낙뢰 (0.4초 경고 후 발동)
        if (boss.cd.ult <= 0 && absX < 460 && absY < 85 && (enraged || absX > 70)) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.2;
          return;
        }

        // 3) 풀에너지(5/5) 강화 평타: 자동 조준이므로 확정 폭딜! 가능하면 E(과부하)를 먼저 켜서 1.4배 증폭
        if (fullEnergy && dist < 640) {
          if (boss.cd.e <= 0 && !hasOverload) {
            input.skillE = true;
            ai.decisionTimer = 0.06;
            return;
          }
          if (boss.cd.attack <= 0) {
            input.attack = true;
            ai.decisionTimer = reaction * 0.85;
            return;
          }
        }

        // 4) E(과부하): 평타가 아니라 강화 평타(energy >= 4) 또는 수평 정렬된 충전 Q에만 사용
        if (boss.cd.e <= 0 && !hasOverload && dist < 580) {
          const readyForQCombo = boss.cd.q <= 0.25 && sameLine && absY < 65;
          const readyForFullAtk = energy >= 4 && boss.cd.attack <= 0.3;
          if (readyForQCombo || readyForFullAtk) {
            input.skillE = true;
            ai.decisionTimer = 0.06;
            return;
          }
        }

        // 5) 충전 Q: 직선 수평 발사체이므로 같은 높이일 때만 사용 (명중 시 에너지 +2)
        if (boss.cd.q <= 0 && dist < 600 && absY < 65) {
          input.skillQ = true;
          input.skillQHeld = true;
          ai.chargeHold = hasOverload ? 1.05 : (enraged ? 0.95 : 0.75 + Math.random() * 0.3);
          ai.decisionTimer = reaction + 0.1;
          return;
        }

        // 6) 평타(자동 조준): 에너지를 꾸준히 모으기 위해 쿨타임마다 적중 시도
        if (boss.cd.attack <= 0 && dist < 640) {
          input.attack = true;
          ai.decisionTimer = reaction * 0.85;
        }
      },
    },

    // champion6: 팔콘 — 평타(2연발, 발당 +7 배터리)로 먼저 배터리 축적 -> Q(비용 10) / S 레이저(초당 10 소모) 운용
    // 중요: 배터리가 낮을 때 E(드론 돌진)를 남발하면 드론이 3초 기절해 공격·충전이 막히므로 위기/마무리용으로만 제한!
    '팔콘': {
      decide(boss, target, threats, input, ai, enraged, ctx) {
        const { absX, absY, dist, dirToTarget, reaction } = ctx;
        const bat = boss.battery ?? 0;
        const laserOn = !!(boss.laser && boss.laser.active);

        // 1) 드론 기절 또는 돌진 중에는 스킬 입력을 낭비하지 않음
        if ((boss.droneStun ?? 0) > 0 || boss.droneDash) return;

        if (ai.decisionTimer > 0) return;
        boss.facing = dirToTarget;

        // 2) 레이저(S) 활성 중: 배터리를 계속 유지하기 위해 평타·Q를 병행해 적을 압박
        if (laserOn) {
          if (boss.cd.attack <= 0 && dist < 560 && absY < 80) {
            input.attack = true;
            ai.decisionTimer = reaction * 0.85;
            return;
          }
          if (boss.cd.q <= 0 && bat >= 22 && dist < 480) {
            input.skillQ = true;
            ai.decisionTimer = reaction + 0.1;
            return;
          }
          return;
        }

        // 3) 궁극기(S 레이저): 배터리를 충분히 모았을 때(55 이상, 광폭화 시 40 이상) 발동해 오래 추적
        if (boss.cd.ult <= 0 && bat >= (enraged ? 40 : 55) && dist < 460) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.16;
          return;
        }

        // 4) E(드론 돌진): 근접 위협 회피(기절 2초) 또는 마무리용으로만 사용! (저배터리 남발 금지)
        const needPeel = (dist < 145 || threats.meleeThreat || threats.flanked) && bat >= 0;
        const canFinish = target.hp <= 12 && dist < 360;
        if (boss.cd.e <= 0 && (needPeel || canFinish)) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.15;
          return;
        }

        // 5) 배터리 충전 최우선: 평타는 직선 2연발이므로 수평선이 맞으면 쿨마다 발사 (+14 배터리)
        if (boss.cd.attack <= 0 && dist < 560 && absY < 75) {
          input.attack = true;
          ai.decisionTimer = reaction * 0.8;
          return;
        }

        // 6) Q(기관총, 배터리 10 소모): 드론이 적을 자동 조준하므로 배터리가 20 이상일 때만 사용 (고갈 방지)
        if (boss.cd.q <= 0 && bat >= 20 && dist < 500) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.1;
          return;
        }

        // 수평이 약간 안 맞더라도 근~중거리면 견제용 평타 시도
        if (boss.cd.attack <= 0 && dist < 540 && absY < 110) {
          input.attack = true;
          ai.decisionTimer = reaction;
        }
      },
    },

    // champion13: 건슬링어 — 탄창 6발, 0발일 때 공격 키로 장전 시작
    '건슬링어': {
      decide(boss, target, threats, input, ai, enraged, ctx) {
        const { absY, dist, dirToTarget, reaction, sameLine } = ctx;
        const ammo = boss.ammo ?? 0;
        const maxAmmo = 6;

        // 1) 진행 중인 연사(리드 스톰) / 데드아이 조준 / 백스텝 중에는 방해하지 않음
        if (boss.leadStorm || boss.deadEye || boss.backstep) return;

        // 2) 장전 중: 긴급 근접 위협일 때만 Q(백스텝 +3발)로 회피, 그 외엔 끝까지 장전
        if (boss.reload) {
          if ((threats.meleeThreat || threats.flanked) && boss.cd.q <= 0) {
            boss.facing = dirToTarget;
            input.skillQ = true;
            return;
          }
          // 긴급 위협이 없고 이미 3발 이상 장전되었으며 적이 아주 가까우면(dist < 130) 장전 중단 후 사격 가능
          if (ammo >= 3 && dist < 130 && !boss.reload.completing) {
            boss.facing = dirToTarget;
            input.attack = true;
            return;
          }
          return;
        }

        // 3) 탄약이 0발이면 즉시 대응: Q(백스텝 +3발)가 가능하면 우선 사용, 아니면 attack으로 재장전 시작
        if (ammo <= 0) {
          boss.facing = dirToTarget;
          if (boss.cd.q <= 0 && (dist < 320 || threats.meleeThreat || threats.flanked || !enraged)) {
            input.skillQ = true;
            ai.decisionTimer = reaction + 0.08;
            return;
          }
          input.attack = true;
          return;
        }

        if (ai.decisionTimer > 0) return;
        boss.facing = dirToTarget;

        // 4) 궁극기(S 데드아이): 탄약 불필요, 중장거리에서 2초 조준 후 고속 관통탄
        if (boss.cd.ult <= 0 && dist > 160 && dist < 600) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.2;
          return;
        }

        // 5) Q(백스텝 리로드): 위협 회피 + 탄약 +3 보충
        if (boss.cd.q <= 0 && (dist < 150 || threats.flanked || (ammo <= 2 && ammo < maxAmmo))) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.12;
          return;
        }

        // 6) E(리드 스톰): 남은 탄을 전부 연사하므로 탄이 충분하고(4발 이상, 광폭화 시 3발 이상) 수평선이 맞을 때 발사!
        if (boss.cd.e <= 0 && ammo >= (enraged ? 3 : 4) && dist < 460 && sameLine && absY < 65) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.15;
          return;
        }

        // 8) 일반 사격
        if (boss.cd.attack <= 0 && ammo > 0 && dist < 580 && absY < 85) {
          input.attack = true;
          ai.decisionTimer = reaction * 0.85;
        }
      },
    },
  },

  // 2. 챔피언별 맞춤 스킬/공격 패턴 결정
  decideChampionAction(boss, target, threats, input, ai, enraged) {
    const name = boss.kit.name;
    const profile = boss.bossProfile || DEFAULT_BOSS_PROFILE;
    const dx = target.x - boss.x;
    const dy = (target.y - target.h / 2) - (boss.y - boss.h / 2);
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const dist = Math.hypot(dx, dy);
    const dirToTarget = dx >= 0 ? 1 : -1;
    const reaction = enraged ? 0.12 : 0.20;
    const sameLine = absY < 85;
    const soloPressure = threats.aliveCount === 1; // 1명 다운 시 더 공격적

    // 근접 상단 공격이 있는 챔피언은 상대가 위쪽이면 input.up 활성화
    if (dy < -42 && absX < 120) input.up = true;

    // 1) 진행 중인 특수 상태 우선 처리 (판단 쿨타임 무시)
    // 전용 매커니즘 AI가 등록된 챔피언은 해당 AI에게 위임한다
    const specialAI = this.CHAMPION_AIS[name];
    if (specialAI) {
      specialAI.decide(boss, target, threats, input, ai, enraged, {
        dx, dy, absX, absY, dist, dirToTarget, reaction, sameLine, soloPressure,
      });
      return;
    }

    // 아이언맨 잡기(grab) 슬램 재사용
    if (name === '아이언맨' && boss.grab && (boss.grab.phase === 'carry' || boss.grab.phase === 'ascend') && boss.grab.recastDelay <= 0) {
      if (boss.y < target.spawn.y - 60 || boss.grab.phase === 'carry') {
        input.skillE = true;
        return;
      }
    }

    // 반응형 위기 방어 스킬 (판단 쿨타임보다 빠르게 반응)
    if (threats.heavyBurst || threats.flanked || (threats.meleeThreat && threats.meleeThreat.isUlt)) {
      if (name === '삼손' && boss.cd.e <= 0 && !(boss.dmgReduceTime > 0)) {
        input.skillE = true;
        ai.decisionTimer = 0.12;
        return;
      }
      if (name === '검성' && boss.cd.e <= 0 && threats.meleeThreat) {
        boss.facing = threats.meleeThreat.dir;
        input.skillE = true;
        ai.decisionTimer = 0.15;
        return;
      }
      if (name === '오라' && boss.cd.e <= 0 && dist < 240) {
        boss.facing = dirToTarget;
        input.skillE = true;
        ai.decisionTimer = 0.14;
        return;
      }
      if (name === '오리가미' && boss.cd.e <= 0 && (threats.flanked || threats.meleeThreat)) {
        boss.facing = dirToTarget;
        input.skillE = true;
        ai.decisionTimer = 0.15;
        return;
      }
      if (name === '스파이더맨' && boss.cd.ult <= 0 && threats.flanked) {
        input.ultimate = true;
        ai.decisionTimer = 0.2;
        return;
      }
      if (name === '엘리맨탈' && boss.cd.ult <= 0 && boss.form !== 'stone' && ai.formSwitchCd <= 0 && (threats.heavyBurst || threats.flanked)) {
        input.ultimate = true;
        ai.formSwitchCd = 1.6;
        ai.decisionTimer = 0.16;
        return;
      }
    }

    if (ai.decisionTimer > 0) return;
    boss.facing = dirToTarget;

    // 2) 챔피언별 맞춤 공격 / 스킬 판단
    switch (name) {
      case '삼손': {
        if (boss.cd.ult <= 0 && boss.ultTime <= 0 && dist < 240) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.q <= 0 && !boss.dash && absX > 85 && absX < 340 && sameLine) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.12;
        } else if (boss.cd.e <= 0 && dist < 150 && (enraged || threats.meleeThreat)) {
          input.skillE = true;
          ai.decisionTimer = reaction;
        } else if (boss.cd.attack <= 0 && !boss.dash && dist < 105) {
          input.attack = true;
          ai.decisionTimer = reaction * 0.85;
        }
        return;
      }

      case '오리가미': {
        if (boss.cd.ult <= 0 && dist < 520) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.15;
        } else if (boss.cd.e <= 0 && (dist < 130 || threats.flanked)) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.q <= 0 && dist < 520) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.08;
        } else if (boss.cd.attack <= 0 && dist < 480) {
          input.attack = true;
          ai.decisionTimer = reaction * 0.9;
        }
        return;
      }

      case '폭탄마': {
        if (boss.cd.ult <= 0 && dist < 440) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.18;
        } else if (boss.cd.e <= 0 && (dist < 180 || threats.flanked)) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.q <= 0 && dist < 480) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.attack <= 0 && dist < 500) {
          input.attack = true;
          ai.decisionTimer = reaction;
        }
        return;
      }

      case '인파이터': {
        if (boss.cd.ult <= 0 && dist < 170) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.15;
        } else if (boss.cd.e <= 0 && !boss.dash && absX > 90 && absX < 340 && sameLine) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.q <= 0 && !boss.qAttack && dist < 120) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.08;
        } else if (boss.cd.attack <= 0 && !boss.attack && dist < 95) {
          input.attack = true;
          ai.decisionTimer = reaction * 0.8;
        }
        return;
      }

      case '스파이더맨': {
        if (boss.cd.ult <= 0 && !boss.webBlossom && (dist < 170 || threats.flanked)) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.18;
        } else if (boss.cd.q <= 0 && dist > 110 && dist < 420) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.e <= 0 && !boss.eSlingshot && (dist > 180 || threats.flanked)) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.12;
        } else if (boss.cd.attack <= 0 && !boss.attack && dist < 110) {
          input.attack = true;
          ai.decisionTimer = reaction * 0.85;
        }
        return;
      }

      case 'X': {
        const held = !boss.axe || boss.axe.state === 'held';
        if (boss.cd.ult <= 0 && !(boss.spin > 0) && (dist < 175 || threats.flanked)) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.18;
        } else if (boss.cd.q <= 0 && held && dist > 120 && dist < 460 && sameLine) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.12;
        } else if (boss.cd.e <= 0 && (!held || dist < 140)) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.12;
        } else if (boss.cd.attack <= 0 && !boss.attack && dist < 110) {
          input.attack = true;
          ai.decisionTimer = reaction * 0.85;
        }
        return;
      }

      case '프로즌': {
        if (boss.cd.ult <= 0 && dist < 380) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.18;
        } else if (boss.cd.e <= 0 && (dist < 220 || threats.flanked)) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.12;
        } else if (boss.cd.q <= 0 && dist < 480) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.attack <= 0 && dist < 500) {
          input.attack = true;
          ai.decisionTimer = reaction;
        }
        return;
      }

      case '검성': {
        const marks = target.swordMark || 0;
        if (boss.cd.ult <= 0 && !boss.ult && marks >= (enraged ? 1 : 2)) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.18;
        } else if (boss.cd.q <= 0 && !boss.dash && absX > 75 && absX < 320 && sameLine) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.e <= 0 && (threats.meleeThreat || threats.incomingShot || threats.flanked)) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.12;
        } else if (boss.cd.attack <= 0 && !boss.attack && dist < 110) {
          input.attack = true;
          ai.decisionTimer = reaction * 0.8;
        }
        return;
      }

      case '엘리맨탈': {
        const needSwitch = ai.formSwitchCd <= 0 && boss.cd.ult <= 0 && (
          (boss.form === 'stone' && !threats.heavyBurst && dist > 200) ||
          (boss.form !== 'wind' && dist > 380 && Math.random() < 0.35) ||
          (Math.random() < 0.12)
        );
        if (needSwitch) {
          input.ultimate = true;
          ai.formSwitchCd = 2.4;
          ai.decisionTimer = reaction + 0.12;
        } else if (boss.cd.e <= 0 && dist < 340) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.q <= 0 && dist < 400) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.attack <= 0 && dist < (boss.form === 'stone' ? 120 : 340)) {
          input.attack = true;
          ai.decisionTimer = reaction;
        }
        return;
      }

      case '협객': {
        if (boss.cd.ult <= 0 && absX < 460 && absY < 95) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.18;
        } else if (boss.cd.e <= 0 && (absX < 260 || threats.flanked)) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.q <= 0 && dist < 460 && sameLine) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.attack <= 0 && !boss.attack && dist < 115) {
          input.attack = true;
          ai.decisionTimer = reaction * 0.85;
        }
        return;
      }

      case '아이언맨': {
        if (boss.cd.ult <= 0 && dist < 520) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.18;
        } else if (boss.cd.e <= 0 && !boss.grab && dist < 280) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.12;
        } else if (boss.cd.q <= 0 && !boss.qCharge && !boss.missileQueue && dist < 520) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.12;
        } else if (boss.cd.attack <= 0 && dist < 460) {
          input.attack = true;
          ai.decisionTimer = reaction;
        }
        return;
      }

      case '필멸자': {
        if (boss.cd.ult <= 0 && dist < 480) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.18;
        } else if (boss.cd.e <= 0 && dist < 420) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.12;
        } else if (boss.cd.q <= 0 && dist < 440) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.attack <= 0 && dist < 300) {
          input.attack = true;
          ai.decisionTimer = reaction;
        }
        return;
      }

      case '오라': {
        if (boss.cd.ult <= 0 && dist < 420) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.16;
        } else if (boss.cd.e <= 0 && dist < 260) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.q <= 0 && dist < 380) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.attack <= 0 && dist < 240) {
          input.attack = true;
          ai.decisionTimer = reaction;
        }
        return;
      }

      case '독왕': {
        if (boss.cd.ult <= 0 && dist < 380) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.18;
        } else if (boss.cd.e <= 0 && !boss.eBurst && (dist < 175 || threats.flanked)) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.12;
        } else if (boss.cd.q <= 0 && dist < 460) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.1;
        } else if (boss.cd.attack <= 0 && dist < 440) {
          input.attack = true;
          ai.decisionTimer = reaction;
        }
        return;
      }

      default: {
        const ultRange = profile.style === 'melee' ? 220 : 480;
        const aggro = (enraged || soloPressure) ? 0.72 : 0.5;
        if (boss.cd.ult <= 0 && dist < ultRange && Math.random() < aggro) {
          input.ultimate = true;
          ai.decisionTimer = reaction + 0.18;
        } else if (boss.cd.e <= 0 && dist < 420 && Math.random() < aggro) {
          input.skillE = true;
          ai.decisionTimer = reaction + 0.12;
        } else if (boss.cd.q <= 0 && dist < (profile.style === 'melee' ? 260 : 520)) {
          input.skillQ = true;
          ai.decisionTimer = reaction + 0.12;
        } else if (boss.cd.attack <= 0) {
          const atkRange = profile.style === 'melee' ? 115 : profile.style === 'mid' ? 260 : 540;
          if (dist < atkRange) {
            input.attack = true;
            input.attackHeld = true;
            ai.decisionTimer = reaction;
          }
        }
      }
    }
  },

    // 보스 AI 메인 사고 루프
  recordDamage(boss, amount) {
    if (!boss || !boss.isBoss || amount <= 0) return;
    if (!boss._damageStats) boss._damageStats = [0, 0];
    const idx = boss._activeAttackerIdx;
    if (idx === 0 || idx === 1) {
      boss._damageStats[idx] += amount;
    }
  },

  getContribution(boss) {
    const stats = boss?._damageStats || [0, 0];
    const p1 = Math.max(0, stats[0] || 0);
    const p2 = Math.max(0, stats[1] || 0);
    const total = p1 + p2;
    if (total <= 0) return { p1Dmg: 0, p2Dmg: 0, p1Pct: 50, p2Pct: 50, total: 0 };
    const p1Pct = Math.round((p1 / total) * 100);
    return { p1Dmg: p1, p2Dmg: p2, p1Pct, p2Pct: 100 - p1Pct, total };
  },

  think(boss, target, humanPlayers, map, dt, timeRemaining) {
    const input = {
      left: false, right: false, up: false, jump: false,
      attack: false, attackHeld: false,
      skillQ: false, skillQHeld: false, skillE: false, ultimate: false,
    };
    if (!target || boss.hp <= 0) return input;

    const humans = Array.isArray(humanPlayers) ? humanPlayers : [target];
    const ai = boss.bossAi;
    const profile = boss.bossProfile || DEFAULT_BOSS_PROFILE;
    const enraged = boss.hp < boss.maxHp * 0.35 || timeRemaining < 20;

    ai.jumpCd = Math.max(0, ai.jumpCd - dt);
    ai.dodgeCd = Math.max(0, (ai.dodgeCd ?? 0) - dt);
    ai.decisionTimer = Math.max(0, ai.decisionTimer - dt);
    ai.strafeTimer = Math.max(0, ai.strafeTimer - dt);
    ai.flankEscapeTimer = Math.max(0, (ai.flankEscapeTimer ?? 0) - dt);
    ai.formSwitchCd = Math.max(0, (ai.formSwitchCd ?? 0) - dt);
    if (ai.chargeHold > 0) ai.chargeHold = Math.max(0, ai.chargeHold - dt);

    const threats = this.detectThreats(boss, humans, map, ai, dt);

    const dx = target.x - boss.x;
    const dy = target.y - boss.y;
    const absX = Math.abs(dx);
    const dirToTarget = dx >= 0 ? 1 : -1;

    // 1. 이동 및 회피 / 협공 탈출 / 발판 길찾기 / 특급 열차 터널 대피
    let moveDir = 0;

    // (0) 특급 열차(map14) 터널 경고/진입/내부 시 지붕에서 객실로 긴급 대피
    const isTrainDanger = map.theme === 'train' &&
      (map.phase === 'warning' || map.phase === 'enter' || map.phase === 'inside');
    const onTrainRoof = isTrainDanger && boss.y <= (map.ROOF_Y ?? 268) + 20;

    if (onTrainRoof) {
      // 지붕 중앙 해치(480) 또는 양끝 통로(48, 912) 중 가장 가까운 곳으로 이동해 낙하
      const openings = [48, 480, 912];
      let nearestX = openings[0];
      let bestDist = Infinity;
      for (const ox of openings) {
        const d = Math.abs(ox - boss.x);
        if (d < bestDist) {
          bestDist = d;
          nearestX = ox;
        }
      }
      moveDir = nearestX >= boss.x ? 1 : -1;
      if (moveDir < 0) input.left = true;
      else if (moveDir > 0) input.right = true;
      // 대피 중에도 지붕에서 떨어지며 기본 공격/스킬은 가능하게 둠
      this.decideChampionAction(boss, target, threats, input, ai, enraged);
      return input;
    }

    // (A) 양면 협공(샌드위치) 탈출 기동
    if (threats.flanked && ai.flankEscapeTimer <= 0) {
      ai.flankEscapeTimer = 0.55;
      ai.flankEscapeDir = threats.escapeDir;
      if (boss.onGround && ai.jumpCd <= 0) {
        input.jump = true;
        ai.jumpCd = 0.65;
      }
    }

    if (ai.flankEscapeTimer > 0) {
      moveDir = ai.flankEscapeDir;
    }
    // (B) 날아오는 투사체 회피 (낮은 탄은 점프, 높은 탄/긴급 시 반대 방향 회피)
    else if (threats.incomingShot && ai.dodgeCd <= 0) {
      const sh = threats.incomingShot;
      if (sh.isLow && boss.onGround && ai.jumpCd <= 0) {
        input.jump = true;
        ai.jumpCd = 0.55;
        ai.dodgeCd = enraged ? 0.45 : 0.7;
        moveDir = profile.style === 'melee' ? dirToTarget : -sh.fromDir;
      } else {
        moveDir = -sh.fromDir;
        ai.dodgeCd = enraged ? 0.35 : 0.55;
      }
    }
    // (C) 상대 궁극기 위협 회피 (삼손 폭발 등)
    else if (threats.meleeThreat && threats.meleeThreat.isUlt) {
      moveDir = -threats.meleeThreat.dir;
      if (boss.onGround && ai.jumpCd <= 0) {
        input.jump = true;
        ai.jumpCd = 0.6;
      }
    }
    // (D) 다층/수직 맵 스마트 발판 길찾기 (상대가 위쪽에 있을 때)
    else if (dy < -70) {
      const climb = this.findClimbPlatform(boss, target, map);
      if (climb) {
        const diffX = climb.entryX - boss.x;
        if (Math.abs(diffX) > 22) {
          moveDir = diffX >= 0 ? 1 : -1;
        } else {
          moveDir = dirToTarget;
        }
        if (boss.onGround && ai.jumpCd <= 0 && Math.abs(diffX) < 110) {
          input.jump = true;
          ai.jumpCd = enraged ? 0.48 : 0.65;
        }
      } else {
        moveDir = dirToTarget;
        if (boss.onGround && ai.jumpCd <= 0 && absX < 280) {
          input.jump = true;
          ai.jumpCd = enraged ? 0.5 : 0.7;
        }
      }
    }
    // (E) 일반 교전 거리 유지 (전용 AI 특수 상태 + 삼손 궁극기 추적 반영)
    else {
      const gunReloading = boss.kit.name === '건슬링어' && !!boss.reload;
      const falconStunned = boss.kit.name === '팔콘' && (boss.droneStun ?? 0) > 0;
      const chaseHard = (boss.kit.name === '삼손' && boss.ultTime > 0) || threats.aliveCount === 1;
      const idealMin = gunReloading || falconStunned
        ? 290
        : chaseHard ? 25 : (profile.style === 'ranged' ? 185 : profile.style === 'mid' ? 95 : 40);
      const idealMax = gunReloading || falconStunned
        ? 460
        : chaseHard ? 75 : (profile.style === 'ranged' ? 330 : profile.style === 'mid' ? 210 : 90);

      if (absX > idealMax) {
        moveDir = dirToTarget;
      } else if (absX < idealMin && (profile.style === 'ranged' || gunReloading || falconStunned)) {
        moveDir = -dirToTarget;
      } else {
        if (ai.strafeTimer <= 0) {
          ai.strafeTimer = 0.45 + Math.random() * 0.65;
          ai.strafeDir = Math.random() < 0.55 ? dirToTarget : (Math.random() < 0.5 ? -dirToTarget : 0);
        }
        moveDir = ai.strafeDir;
      }
    }

    // 아이언맨 비행 중 고도 유지/추적
    if (boss.kit.name === '아이언맨' && boss.flightTime > 0 && dy < -20) {
      input.up = true;
    }

    // 절벽 앞 낙사 방지 & 틈새 점프 도약
    if (moveDir !== 0 && boss.onGround && !this.hasFloorAhead(boss, moveDir, map)) {
      if (dy > 85 && dirToTarget === moveDir) {
        // 상대가 아래 발판에 있으면 내려가기 허용 (맵 바닥 아래 공허가 아닌 경우만)
        const hasLowerPlat = (map.platforms || []).some(pl =>
          boss.x + moveDir * 55 >= pl.x && boss.x + moveDir * 55 <= pl.x + pl.w && pl.y > boss.y
        );
        if (!hasLowerPlat) moveDir = 0;
      } else if (dirToTarget === moveDir && ai.jumpCd <= 0 && this.canJumpAcross(boss, moveDir, map)) {
        input.jump = true;
        ai.jumpCd = 0.75;
      } else {
        moveDir = 0;
      }
    }

    // 맵 양쪽 구석 회피
    const b = map.bounds;
    if (moveDir < 0 && boss.x < b.x + 75 && dirToTarget > 0) moveDir = 1;
    if (moveDir > 0 && boss.x > b.x + b.w - 75 && dirToTarget < 0) moveDir = -1;

    // 특급 열차 터널 위험 시 객실 안에서 지붕으로 점프하지 않도록 차단
    if (isTrainDanger && boss.y > (map.ROOF_Y ?? 268) + 20 && boss.y < (map.MID_Y ?? 376) + 30) {
      input.jump = false;
    }

    if (moveDir < 0) input.left = true;
    else if (moveDir > 0) input.right = true;

    // 2. 챔피언별 맞춤 스킬/공격 결정
    this.decideChampionAction(boss, target, threats, input, ai, enraged);

    return input;
  },

  // 보스 캐릭터 전용 오라/왕관 시각 효과 (월드 좌표)
  drawBossDecor(ctx, f) {
    if (!f.isBoss || f.hidden) return;
    const r = f.h / 2;
    const cy = f.y - r;
    const t = performance.now() * 0.004;
    const enraged = f.hp < f.maxHp * 0.35;
    const auraColor = enraged ? '#EF4444' : '#A855F7';

    ctx.save();
    ctx.globalAlpha = 0.25 + 0.12 * Math.sin(t * 2);
    ctx.fillStyle = auraColor;
    ctx.beginPath();
    ctx.arc(f.x, cy, r + 10 + Math.sin(t * 2.5) * 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = enraged ? '#FBBF24' : '#E9D5FF';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = -t * 18;
    ctx.beginPath();
    ctx.arc(f.x, cy, r + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 머리 위 작은 왕관
    const crownY = f.y - f.h - 14 + Math.sin(t * 1.8) * 2.5;
    ctx.fillStyle = enraged ? '#FF4D4D' : '#FFD43B';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(f.x - 13, crownY + 4);
    ctx.lineTo(f.x - 16, crownY - 8);
    ctx.lineTo(f.x - 6, crownY - 2);
    ctx.lineTo(f.x, crownY - 11);
    ctx.lineTo(f.x + 6, crownY - 2);
    ctx.lineTo(f.x + 16, crownY - 8);
    ctx.lineTo(f.x + 13, crownY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  },

  // 보스전 상단 중앙 보스 체력바 + 제한 시간 타이머 HUD
  drawBossHud(ctx, boss, timeRemaining, timeLimit) {
    const W = ctx.canvas.width;
    const barW = Math.min(360, Math.max(240, W - 520));
    const barH = 22;
    const x = (W - barW) / 2;
    const y = 20;

    const shield = boss.shieldBar > 0.05 ? boss.shieldBar * 2 : 0;
    const total = Math.max(boss.maxHp, boss.hp + shield);
    const ratio = v => Math.max(0, Math.min(1, v / total));
    const enraged = boss.hp < boss.maxHp * 0.35;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px Pretendard, sans-serif';
    ctx.fillStyle = enraged ? '#FCA5A5' : '#E9D5FF';
    const enragedTag = enraged ? ' · 광폭화!' : '';
    ctx.fillText(`BOSS · ${boss.kit.name}${enragedTag} (공격력 ${Math.round((boss.dmgOutMult ?? 1) * 100)}%)`, W / 2, y - 5);

    ctx.fillStyle = enraged ? '#FBBF24' : '#E9D5FF';
    ctx.fillRect(x - 3, y - 3, barW + 6, barH + 6);
    ctx.fillStyle = '#1E1B4B';
    ctx.fillRect(x, y, barW, barH);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, barW * ratio(boss.white ?? boss.hp), barH);

    ctx.fillStyle = enraged ? '#DC2626' : '#9333EA';
    ctx.fillRect(x, y, barW * ratio(boss.red ?? boss.hp), barH);

    if (shield > 0) {
      const rx = x + barW * ratio(boss.red ?? boss.hp);
      const sw = barW * ratio(shield);
      Effects.hatch(ctx, rx, y, sw, barH);
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px Pretendard, sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    const hpText = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
    ctx.strokeText(hpText, W / 2, y + 16);
    ctx.fillText(hpText, W / 2, y + 16);

    const tVal = Math.max(0, timeRemaining);
    const urgent = tVal <= 15;
    const mins = Math.floor(tVal / 60);
    const secs = Math.floor(tVal % 60);
    const tenths = Math.floor((tVal % 1) * 10);
    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;

    const pillW = 136, pillH = 30;
    const px = (W - pillW) / 2;
    const py = y + barH + 10;
    const pulse = urgent ? 1 + 0.06 * Math.sin(performance.now() * 0.02) : 1;

    ctx.save();
    ctx.translate(W / 2, py + pillH / 2);
    ctx.scale(pulse, pulse);
    ctx.translate(-W / 2, -(py + pillH / 2));

    ctx.fillStyle = urgent ? 'rgba(220, 38, 38, 0.92)' : 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(px, py, pillW, pillH, 15) : ctx.rect(px, py, pillW, pillH);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = urgent ? '#FDE047' : 'rgba(255,255,255,0.4)';
    ctx.stroke();

    ctx.fillStyle = urgent ? '#FEF08A' : '#FFFFFF';
    ctx.font = 'bold 16px SB Aggro, Pretendard, sans-serif';
    ctx.fillText(`⏱ ${timeStr}`, W / 2, py + 21);
    ctx.restore();

    // P1 / P2 보스 딜 기여도 미니 바
    const contrib = this.getContribution(boss);
    const cbW = Math.min(260, barW);
    const cbH = 8;
    const cbx = (W - cbW) / 2;
    const cby = py + pillH + 10;
    const p1Ratio = contrib.total > 0 ? contrib.p1Dmg / contrib.total : 0.5;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(cbx - 1, cby - 1, cbW + 2, cbH + 2);
    ctx.fillStyle = PLAYER_COLORS[0];
    ctx.fillRect(cbx, cby, cbW * p1Ratio, cbH);
    ctx.fillStyle = PLAYER_COLORS[1];
    ctx.fillRect(cbx + cbW * p1Ratio, cby, cbW * (1 - p1Ratio), cbH);

    ctx.font = 'bold 10.5px Pretendard, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FCA5A5';
    ctx.fillText(`P1 ${contrib.p1Pct}%`, cbx, cby + cbH + 12);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#93C5FD';
    ctx.fillText(`P2 ${contrib.p2Pct}%`, cbx + cbW, cby + cbH + 12);

    ctx.restore();
  },
};
