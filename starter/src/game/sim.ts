import { EscalationBeat, EscalationDirector, createKeyedRng, getDailySeedUTC } from '../runtime/viralLoop';
import { FALLBACK_BONUS_RELIC, RelicDef, RelicId, rollRelicDraft } from './relics';
import { BOARD_H, BOARD_W, CANNON_X, CANNON_Y, PegKind, TABLES, TableConfig } from './tables';

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.1;
export const MAX_SUBSTEPS = 4;
export const COYOTE_TIME = 0.1;
export const JUMP_BUFFER_TIME = 0.12;
export const KILL_PLANE_Y = BOARD_H + 56;

export const ORB_RADIUS = 11;
export const LAUNCH_SPEED = 560;
export const GRAVITY = 510;
export const MAX_ORB_SPEED = 780;
export const MAX_ACTIVE_ORBS = 4;
export const MAX_SHOT_DURATION_SEC = 16;

export const BOARD_LEFT = 42;
export const BOARD_RIGHT = BOARD_W - 42;
export const BOARD_TOP = 34;
export const CRUCIBLE_Y = BOARD_H - 32;

export type GamePhase = 'title' | 'playing' | 'draft' | 'paused' | 'won' | 'lost';

export interface Peg {
  id: number;
  x: number;
  y: number;
  radius: number;
  kind: PegKind;
  hp: number;
  maxHp: number;
  hitThisShot: boolean;
  alive: boolean;
  flash: number;
  spin: number;
  splitUsedThisShot: boolean;
}

export const ORB_TRAIL_CAP = 14;

export interface Orb {
  id: number;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  isMini: boolean;
  pierceLeft: number;
  stuckTicks: number;
  trailX: Float32Array;
  trailY: Float32Array;
  trailCount: number;
  trailHead: number;
}

export interface ShardParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
}

export interface ScorePop {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface MovingGate {
  enabled: boolean;
  x: number;
  y: number;
  halfW: number;
  halfH: number;
  phase: number;
}

export interface SimCallbacks {
  onFire: () => void;
  onPegHit: (comboStep: number, isCore: boolean) => void;
  onBumper: () => void;
  onBomb: () => void;
  onSplit: () => void;
  onNudge: () => void;
  onCrucibleCatch: () => void;
  onTableClear: () => void;
  onFail: () => void;
  onShake: (trauma: number) => void;
  onPhaseChange: () => void;
}

export interface SimState {
  phase: GamePhase;
  tableIndex: number;
  table: TableConfig;
  seed: string;
  fixedTicks: number;
  elapsedSec: number;
  escalationLevel: number;
  overchargeActive: boolean;
  feverPressureActive: boolean;

  // Aiming & cannon state
  aimAngle: number; // radians, PI/2 is straight down
  cannonRecoil: number;
  orbsLeft: number;
  orbs: Orb[];
  shotActive: boolean;
  shotElapsed: number;
  nudgeUsedThisShot: boolean;
  quicksilverUsedThisShot: boolean;
  fireBufferTimer: number;
  crucibleGraceTimer: number;
  hitstopTimer: number;
  feverSlowMoTimer: number;
  feverFocusX: number;
  feverFocusY: number;

  // Scoring & combo
  score: number;
  shotHits: number;
  shotPoints: number;
  comboMult: number;
  peakCombo: number;
  totalClears: number;
  coresTotal: number;
  coresLeft: number;

  // Moving crucible & Table IV brass gate
  crucibleX: number;
  crucibleDir: 1 | -1;
  crucibleWidth: number;
  crucibleFlash: number;
  gate: MovingGate;

  // Relics
  ownedRelics: RelicId[];
  draftOptions: RelicDef[];

  // Board & VFX pools
  nextId: number;
  pegs: Peg[];
  shards: ShardParticle[];
  rings: ShockwaveRing[];
  arcs: LightningArc[];
  pops: ScorePop[];
  bannerText: string;
  bannerTimer: number;
}

const ESCALATION_BEATS = [
  { atSec: 8, id: 'beat_gold_peg', label: 'ARCANE GOLD PEG' },
  { atSec: 18, id: 'beat_overcharge', label: 'CLOCKWORK OVERCHARGE' },
  { atSec: 30, id: 'beat_fever_pressure', label: 'FEVER PRESSURE' },
];

export function pegRadiusFor(kind: PegKind): number {
  switch (kind) {
    case 'bumper':
      return 23;
    case 'crimson':
      return 15;
    case 'bomb':
      return 16;
    case 'prism':
      return 16;
    case 'armored':
      return 16;
    case 'gold':
      return 15;
    default:
      return 12;
  }
}

export class AlchemySim {
  public state: SimState;
  private director: EscalationDirector;
  private rng: (stream: string) => number;
  private readonly cb: SimCallbacks;

  private readonly previewPool: { x: number; y: number }[] = Array.from({ length: 20 }, () => ({ x: 0, y: 0 }));
  public previewCount = 0;

  private readonly onEscalationBeat = (beat: EscalationBeat): void => {
    const s = this.state;
    s.escalationLevel += 1;
    s.bannerText = beat.label;
    s.bannerTimer = 2.0;
    if (beat.id === 'beat_gold_peg') {
      this.promoteRandomGoldPeg(s);
    } else if (beat.id === 'beat_overcharge') {
      s.overchargeActive = true;
    } else if (beat.id === 'beat_fever_pressure') {
      s.feverPressureActive = true;
    }
  };

  constructor(callbacks: SimCallbacks, seed = getDailySeedUTC(), startTable = 0) {
    this.cb = callbacks;
    this.director = new EscalationDirector(ESCALATION_BEATS);
    this.rng = createKeyedRng('brass-alchemy-v1', seed);
    this.state = this.buildState(startTable, seed, 'title', [], 0, 0);
  }

  private buildState(
    tableIndex: number,
    seed: string,
    phase: GamePhase,
    ownedRelics: RelicId[],
    carryScore: number,
    carryPeakCombo: number,
  ): SimState {
    const idx = Math.max(0, Math.min(TABLES.length - 1, tableIndex));
    const table = TABLES[idx];
    this.director = new EscalationDirector(ESCALATION_BEATS);
    this.rng = createKeyedRng('brass-alchemy-v1', `${seed}:t${table.stage}`);

    const hasReserve = ownedRelics.includes('alchemist_reserve');
    const hasMagnet = ownedRelics.includes('magnet_crucible');

    let idCounter = 1;
    const pegs: Peg[] = table.pegs.map((spec) => ({
      id: idCounter++,
      x: spec.x,
      y: spec.y,
      radius: pegRadiusFor(spec.kind),
      kind: spec.kind,
      hp: spec.kind === 'armored' ? 2 : 1,
      maxHp: spec.kind === 'armored' ? 2 : 1,
      hitThisShot: false,
      alive: true,
      flash: 0,
      spin: 0,
      splitUsedThisShot: false,
    }));

    const coresTotal = pegs.filter((p) => p.kind === 'crimson').length;

    return {
      phase,
      tableIndex: idx,
      table,
      seed,
      fixedTicks: 0,
      elapsedSec: 0,
      escalationLevel: 0,
      overchargeActive: false,
      feverPressureActive: false,

      aimAngle: Math.PI * 0.5 + 0.16,
      cannonRecoil: 0,
      orbsLeft: table.orbsStart + (hasReserve ? 2 : 0),
      orbs: Array.from({ length: MAX_ACTIVE_ORBS }, (_, idx) => ({
        id: idx + 1,
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: ORB_RADIUS,
        isMini: false,
        pierceLeft: 0,
        stuckTicks: 0,
        trailX: new Float32Array(ORB_TRAIL_CAP),
        trailY: new Float32Array(ORB_TRAIL_CAP),
        trailCount: 0,
        trailHead: 0,
      })),
      shotActive: false,
      shotElapsed: 0,
      nudgeUsedThisShot: false,
      quicksilverUsedThisShot: false,
      fireBufferTimer: 0,
      crucibleGraceTimer: COYOTE_TIME,
      hitstopTimer: 0,
      feverSlowMoTimer: 0,
      feverFocusX: BOARD_W * 0.5,
      feverFocusY: BOARD_H * 0.5,

      score: carryScore,
      shotHits: 0,
      shotPoints: 0,
      comboMult: hasReserve ? 2 : 1,
      peakCombo: carryPeakCombo,
      totalClears: idx,
      coresTotal,
      coresLeft: coresTotal,

      crucibleX: BOARD_W * 0.5,
      crucibleDir: 1,
      crucibleWidth: Math.round(table.crucibleWidth * (hasMagnet ? 1.32 : 1.0)),
      crucibleFlash: 0,
      gate: {
        enabled: table.hasMovingGate,
        x: BOARD_W * 0.5,
        y: 238,
        halfW: 54,
        halfH: 9,
        phase: 0,
      },

      ownedRelics: [...ownedRelics],
      draftOptions: [],

      nextId: idCounter + 100,
      pegs,
      shards: Array.from({ length: 140 }, () => ({
        x: 0, y: 0, vx: 0, vy: 0, size: 4, rot: 0, vrot: 0, color: '#fff', life: 0, maxLife: 0.6,
      })),
      rings: Array.from({ length: 24 }, () => ({
        x: 0, y: 0, radius: 10, maxRadius: 60, color: '#fff', life: 0, maxLife: 0.32,
      })),
      arcs: Array.from({ length: 8 }, () => ({
        x1: 0, y1: 0, x2: 0, y2: 0, life: 0, maxLife: 0.32,
      })),
      pops: Array.from({ length: 24 }, () => ({
        x: 0, y: 0, vy: -52, text: '', color: '#fff', scale: 1, life: 0, maxLife: 0.85,
      })),
      bannerText: '',
      bannerTimer: 0,
    };
  }

  public startNewRun(tableIndex = 0): void {
    this.state = this.buildState(tableIndex, this.state.seed, 'playing', [], 0, 0);
    this.cb.onPhaseChange();
  }

  public setTitlePreview(tableIndex: number): void {
    this.state = this.buildState(tableIndex, this.state.seed, 'title', [], 0, 0);
    this.cb.onPhaseChange();
  }

  public retry(): void {
    // Full clean reset of current table (seed, score, orbs, relics kept cleanly for table retry, or full reset if lost on table 1)
    this.state = this.buildState(this.state.tableIndex, this.state.seed, 'playing', this.state.ownedRelics, 0, 0);
    this.cb.onPhaseChange();
  }

  public fullResetRun(): void {
    this.state = this.buildState(0, this.state.seed, 'playing', [], 0, 0);
    this.cb.onPhaseChange();
  }

  public togglePause(): void {
    if (this.state.phase === 'playing') {
      this.state.phase = 'paused';
      this.cb.onPhaseChange();
    } else if (this.state.phase === 'paused') {
      this.state.phase = 'playing';
      this.cb.onPhaseChange();
    }
  }

  public pickRelic(relicId: RelicId): void {
    const s = this.state;
    if (s.phase !== 'draft') return;
    const nextRelics = [...s.ownedRelics];
    let bonusExtraOrbs = 0;
    if (relicId === FALLBACK_BONUS_RELIC.id) {
      bonusExtraOrbs = 2;
    } else if (!nextRelics.includes(relicId)) {
      nextRelics.push(relicId);
    }
    const nextIdx = Math.min(TABLES.length - 1, s.tableIndex + 1);
    this.state = this.buildState(nextIdx, s.seed, 'playing', nextRelics, s.score, s.peakCombo);
    this.state.orbsLeft += bonusExtraOrbs;
    this.cb.onPhaseChange();
  }

  public setAimToward(boardX: number, boardY: number): void {
    const dx = boardX - CANNON_X;
    const dy = Math.max(24, boardY - CANNON_Y);
    const raw = Math.atan2(dy, dx);
    this.state.aimAngle = Math.max(0.24, Math.min(Math.PI - 0.24, raw));
  }

  public adjustAim(deltaRad: number): void {
    this.state.aimAngle = Math.max(0.24, Math.min(Math.PI - 0.24, this.state.aimAngle + deltaRad));
  }

  /** Fresh action press (click or non-repeat Space): fires when ready, or nudges mid-flight after 0.22s. */
  public triggerAction(isFreshEdge: boolean): void {
    const s = this.state;
    if (s.phase !== 'playing') return;

    if (!s.shotActive) {
      s.fireBufferTimer = JUMP_BUFFER_TIME;
      this.tryLaunchOrb();
      return;
    }

    // Mid-flight Nudge requires a fresh edge AND >=0.22s elapsed so holding Space on launch never consumes Nudge!
    if (isFreshEdge && !s.nudgeUsedThisShot && s.shotElapsed >= 0.22 && this.countActiveOrbs() > 0 && s.feverSlowMoTimer <= 0) {
      this.applyMidflightNudge();
    }
  }

  public countActiveOrbs(): number {
    let n = 0;
    for (let i = 0; i < this.state.orbs.length; i += 1) {
      if (this.state.orbs[i].active) n += 1;
    }
    return n;
  }

  private activateOrbSlot(
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number,
    isMini: boolean,
    pierceLeft: number,
  ): boolean {
    const orbs = this.state.orbs;
    for (let i = 0; i < orbs.length; i += 1) {
      const slot = orbs[i];
      if (!slot.active) {
        slot.id = this.state.nextId++;
        slot.active = true;
        slot.x = x;
        slot.y = y;
        slot.vx = vx;
        slot.vy = vy;
        slot.radius = radius;
        slot.isMini = isMini;
        slot.pierceLeft = pierceLeft;
        slot.stuckTicks = 0;
        slot.trailX[0] = x;
        slot.trailY[0] = y;
        slot.trailCount = 1;
        slot.trailHead = 0;
        return true;
      }
    }
    return false;
  }

  private clearAllOrbs(): void {
    const orbs = this.state.orbs;
    for (let i = 0; i < orbs.length; i += 1) {
      orbs[i].active = false;
    }
  }

  private tryLaunchOrb(): void {
    const s = this.state;
    if (s.shotActive || s.orbsLeft <= 0 || s.phase !== 'playing') return;
    s.orbsLeft -= 1;
    s.shotActive = true;
    s.shotElapsed = 0;
    s.nudgeUsedThisShot = false;
    s.quicksilverUsedThisShot = false;
    s.fireBufferTimer = 0;
    s.shotHits = 0;
    s.shotPoints = 0;
    s.comboMult = s.ownedRelics.includes('alchemist_reserve') ? 2 : 1;
    s.cannonRecoil = 1.0;

    for (let i = 0; i < s.pegs.length; i += 1) {
      s.pegs[i].hitThisShot = false;
      s.pegs[i].splitUsedThisShot = false;
    }

    const muzzleDist = 36;
    const ox = CANNON_X + Math.cos(s.aimAngle) * muzzleDist;
    const oy = CANNON_Y + Math.sin(s.aimAngle) * muzzleDist;
    this.activateOrbSlot(
      ox,
      oy,
      Math.cos(s.aimAngle) * LAUNCH_SPEED,
      Math.sin(s.aimAngle) * LAUNCH_SPEED,
      ORB_RADIUS,
      false,
      s.ownedRelics.includes('heavy_mercury') ? 1 : 0,
    );

    this.spawnRing(ox, oy, 46, '#f6d57a');
    this.cb.onFire();
    this.cb.onShake(0.14);
  }

  private applyMidflightNudge(): void {
    const s = this.state;
    let firstOrb: Orb | null = null;
    for (let i = 0; i < s.orbs.length; i += 1) {
      if (s.orbs[i].active) {
        firstOrb = s.orbs[i];
        break;
      }
    }
    if (!firstOrb) return;
    s.nudgeUsedThisShot = true;
    const nearestCore = this.findNearestAliveCore(firstOrb.x, firstOrb.y);

    for (let i = 0; i < s.orbs.length; i += 1) {
      const orb = s.orbs[i];
      if (!orb.active) continue;
      let targetX = s.crucibleX;
      let targetY = CRUCIBLE_Y;
      // Aim nudge gently toward nearest Crimson Core when high on board, or Crucible when descending low
      if (nearestCore && orb.y < BOARD_H - 135) {
        targetX = nearestCore.x;
        targetY = nearestCore.y;
      }
      const dx = targetX - orb.x;
      const dy = targetY - orb.y;
      const dist = Math.hypot(dx, dy) || 1;
      orb.vx = orb.vx * 0.72 + (dx / dist) * 210;
      orb.vy = Math.min(-180, orb.vy * 0.45 - 240);
      this.clampOrbSpeed(orb);
      this.spawnRing(orb.x, orb.y, 72, '#8de8ff');
    }

    s.hitstopTimer = 0.035;
    this.cb.onNudge();
    this.cb.onShake(0.22);
    this.spawnPop(firstOrb.x, firstOrb.y - 18, 'NUDGE!', '#a8f0ff', 1.15);
  }

  public step(aimInputDir: number): void {
    const s = this.state;
    const dt = FIXED_DT;

    // Gentle idle animation on title screen
    if (s.phase === 'title') {
      s.elapsedSec += dt;
      s.aimAngle = Math.PI * 0.5 + Math.sin(s.elapsedSec * 1.15) * 0.58;
      this.stepCrucible(s, dt);
      this.stepVfx(s, dt);
      return;
    }

    if (s.phase !== 'playing') {
      this.stepVfx(s, dt);
      return;
    }

    s.fixedTicks += 1;

    // Keyboard aim always stays responsive!
    if (aimInputDir !== 0) {
      this.adjustAim(aimInputDir * 1.55 * dt);
    }

    // Input buffer for Fire (JUMP_BUFFER_TIME)
    if (s.fireBufferTimer > 0) {
      s.fireBufferTimer = Math.max(0, s.fireBufferTimer - dt);
      if (!s.shotActive && s.orbsLeft > 0) {
        this.tryLaunchOrb();
      }
    }

    // Hitstop freezes physics briefly while VFX shimmer
    if (s.hitstopTimer > 0) {
      s.hitstopTimer = Math.max(0, s.hitstopTimer - dt);
      this.stepVfx(s, dt * 0.35);
      return;
    }

    // Fever Slow-Mo finale on last Crimson Core!
    let effectiveDt = dt;
    if (s.feverSlowMoTimer > 0) {
      s.feverSlowMoTimer = Math.max(0, s.feverSlowMoTimer - dt);
      effectiveDt = dt * 0.28;
      if (s.feverSlowMoTimer <= 0) {
        this.completeTableClear();
        return;
      }
    }

    s.elapsedSec += effectiveDt;
    s.cannonRecoil = Math.max(0, s.cannonRecoil - 5.5 * dt);
    s.crucibleFlash = Math.max(0, s.crucibleFlash - 3.0 * dt);
    s.bannerTimer = Math.max(0, s.bannerTimer - dt);

    // Active EscalationDirector beats (pre-bound zero-GC callback!)
    this.director.step(effectiveDt, this.onEscalationBeat);

    this.stepCrucible(s, effectiveDt);
    this.stepMovingGate(s, effectiveDt);
    this.stepVfx(s, effectiveDt);

    for (let i = 0; i < s.pegs.length; i += 1) {
      const peg = s.pegs[i];
      if (peg.flash > 0) peg.flash = Math.max(0, peg.flash - 4.2 * dt);
      if (peg.kind === 'bumper') peg.spin += (1.1 + peg.flash * 6.5) * effectiveDt;
      if (peg.kind === 'prism') peg.spin += 0.9 * effectiveDt;
    }

    if (!s.shotActive) return;

    s.shotElapsed += effectiveDt;

    // Sub-stepped circle/segment physics to prevent tunneling at high bumper/bomb velocities
    const subDt = effectiveDt / MAX_SUBSTEPS;
    for (let sub = 0; sub < MAX_SUBSTEPS; sub += 1) {
      this.stepOrbsSubstep(s, subDt);
      if (s.phase !== 'playing') return;
    }

    // Record comet trails ONCE per tick into pre-allocated Float32Array ring buffers (zero GC!)
    for (let i = 0; i < s.orbs.length; i += 1) {
      const orb = s.orbs[i];
      if (!orb.active) continue;
      const lx = orb.trailX[orb.trailHead];
      const ly = orb.trailY[orb.trailHead];
      if (Math.hypot(orb.x - lx, orb.y - ly) > 4) {
        orb.trailHead = (orb.trailHead + 1) % ORB_TRAIL_CAP;
        orb.trailX[orb.trailHead] = orb.x;
        orb.trailY[orb.trailHead] = orb.y;
        if (orb.trailCount < ORB_TRAIL_CAP) orb.trailCount += 1;
      }
    }

    // Hard flight termination safety guard (prevents any infinite trapped orb)
    if (s.shotElapsed >= MAX_SHOT_DURATION_SEC && this.countActiveOrbs() > 0) {
      this.clearAllOrbs();
    }

    // Turn ends ONLY when ALL active multiball orbs have exited or been caught!
    if (this.countActiveOrbs() === 0 && s.feverSlowMoTimer <= 0) {
      this.finishShot(s);
    }
  }

  private stepCrucible(s: SimState, dt: number): void {
    const speedBoost = 1 + s.escalationLevel * 0.14;
    const speed = s.table.crucibleSpeed * speedBoost;
    s.crucibleX += s.crucibleDir * speed * dt;
    const minX = BOARD_LEFT + s.crucibleWidth * 0.5 + 8;
    const maxX = BOARD_RIGHT - s.crucibleWidth * 0.5 - 8;
    if (s.crucibleX <= minX) {
      s.crucibleX = minX;
      s.crucibleDir = 1;
    } else if (s.crucibleX >= maxX) {
      s.crucibleX = maxX;
      s.crucibleDir = -1;
    }
  }

  private stepMovingGate(s: SimState, dt: number): void {
    if (!s.gate.enabled) return;
    s.gate.phase += dt * (1.25 + s.escalationLevel * 0.15);
    s.gate.x = BOARD_W * 0.5 + Math.sin(s.gate.phase) * 195;
  }

  private stepOrbsSubstep(s: SimState, dt: number): void {
    const hasMagnet = s.ownedRelics.includes('magnet_crucible');
    const magnetRange = 175;

    for (let i = 0; i < s.orbs.length; i += 1) {
      const orb = s.orbs[i];
      if (!orb.active) continue;
      if (!Number.isFinite(orb.x) || !Number.isFinite(orb.y) || !Number.isFinite(orb.vx) || !Number.isFinite(orb.vy)) {
        orb.active = false;
        continue;
      }

      orb.vy += GRAVITY * dt;

      // Magnet Crucible relic gently pulls descending orbs toward the catcher
      if (hasMagnet && orb.y > CRUCIBLE_Y - magnetRange && orb.vy > 0) {
        const dx = s.crucibleX - orb.x;
        orb.vx += Math.max(-220, Math.min(220, dx * 2.1)) * dt;
      }

      // Anti-horizontal-trap guard: if orb barely moves vertically for >1.2s, apply downward gravity nudge
      if (Math.abs(orb.vy) < 34) {
        orb.stuckTicks += 1;
        if (orb.stuckTicks >= 72 * MAX_SUBSTEPS) {
          orb.vy += 120;
          orb.vx += (orb.x < BOARD_W * 0.5 ? 1 : -1) * 55;
          orb.stuckTicks = 0;
        }
      } else {
        orb.stuckTicks = 0;
      }

      this.clampOrbSpeed(orb);
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;

      // Board brass rail collisions (boundary_wall safety guard)
      if (orb.x - orb.radius < BOARD_LEFT) {
        orb.x = BOARD_LEFT + orb.radius;
        orb.vx = Math.abs(orb.vx) * 0.88;
      } else if (orb.x + orb.radius > BOARD_RIGHT) {
        orb.x = BOARD_RIGHT - orb.radius;
        orb.vx = -Math.abs(orb.vx) * 0.88;
      }
      if (orb.y - orb.radius < BOARD_TOP) {
        orb.y = BOARD_TOP + orb.radius;
        orb.vy = Math.abs(orb.vy) * 0.85;
      }

      // Table IV oscillating Brass Pendulum Gate collision
      if (s.gate.enabled) {
        const g = s.gate;
        const nearX = Math.max(g.x - g.halfW, Math.min(orb.x, g.x + g.halfW));
        const nearY = Math.max(g.y - g.halfH, Math.min(orb.y, g.y + g.halfH));
        const dx = orb.x - nearX;
        const dy = orb.y - nearY;
        const dSq = dx * dx + dy * dy;
        if (dSq < orb.radius * orb.radius && dSq > 1e-6) {
          const dist = Math.sqrt(dSq);
          const nx = dx / dist;
          const ny = dy / dist;
          orb.x = nearX + nx * (orb.radius + 0.5);
          orb.y = nearY + ny * (orb.radius + 0.5);
          const dot = orb.vx * nx + orb.vy * ny;
          if (dot < 0) {
            orb.vx = (orb.vx - 2 * dot * nx) * 0.92;
            orb.vy = (orb.vy - 2 * dot * ny) * 0.92;
          }
          this.cb.onBumper();
        }
      }

      // Deterministic peg collision order (ascending peg id)
      for (const peg of s.pegs) {
        if (!peg.alive) continue;
        const dx = orb.x - peg.x;
        const dy = orb.y - peg.y;
        const minDist = orb.radius + peg.radius;
        const dSq = dx * dx + dy * dy;
        if (dSq >= minDist * minDist) continue;

        const dist = Math.sqrt(dSq) || 0.001;
        const nx = dx / dist;
        const ny = dy / dist;

        // Heavy Mercury relic: main orb pierces first Emerald peg without bouncing!
        const shouldPierce = peg.kind === 'emerald' && orb.pierceLeft > 0 && !peg.hitThisShot;
        if (shouldPierce) {
          orb.pierceLeft -= 1;
        } else {
          orb.x = peg.x + nx * (minDist + 0.6);
          orb.y = peg.y + ny * (minDist + 0.6);
          const vn = orb.vx * nx + orb.vy * ny;
          const restitution = peg.kind === 'bumper' ? (s.overchargeActive ? 1.52 : 1.38) : 0.84;
          if (vn < 0) {
            orb.vx -= (1 + restitution) * vn * nx;
            orb.vy -= (1 + restitution) * vn * ny;
          }
          if (peg.kind === 'bumper') {
            // Ensure minimum punchy ejection speed off Brass Bumper Gears
            const spd = Math.hypot(orb.vx, orb.vy);
            if (spd < 440) {
              orb.vx = nx * 460;
              orb.vy = ny * 460;
            }
          }
          this.clampOrbSpeed(orb);
        }

        this.resolvePegHit(s, peg, orb);
        if (s.feverSlowMoTimer > 0) break;
      }

      // Golden Crucible catch check (with COYOTE_TIME rim generosity!)
      const catchHalfW = s.crucibleWidth * 0.5 + orb.radius * 0.65;
      if (
        orb.vy > 0 &&
        orb.y >= CRUCIBLE_Y - 12 &&
        orb.y <= CRUCIBLE_Y + 26 &&
        Math.abs(orb.x - s.crucibleX) <= catchHalfW
      ) {
        orb.active = false;
        s.orbsLeft += 1;
        s.crucibleFlash = 1.0;
        s.crucibleGraceTimer = COYOTE_TIME;
        s.score += 250;
        this.spawnRing(s.crucibleX, CRUCIBLE_Y, 76, '#ffe078');
        this.spawnShards(s.crucibleX, CRUCIBLE_Y, '#ffd85e', 12);
        this.spawnPop(s.crucibleX, CRUCIBLE_Y - 26, '+1 ORB!', '#ffe98a', 1.25);
        this.cb.onCrucibleCatch();
        continue;
      }

      // Kill-plane exit below board
      if (orb.y > KILL_PLANE_Y) {
        orb.active = false;
        continue;
      }
    }
  }

  private resolvePegHit(s: SimState, peg: Peg, orb: Orb): void {
    peg.flash = 1.0;
    const firstTime = !peg.hitThisShot;
    peg.hitThisShot = true;

    s.shotHits += 1;
    s.peakCombo = Math.max(s.peakCombo, s.shotHits);
    const stepDiv = s.overchargeActive ? 3 : 4;
    s.comboMult = Math.min(10, (s.ownedRelics.includes('alchemist_reserve') ? 2 : 1) + Math.floor(s.shotHits / stepDiv));

    if (peg.kind === 'bumper') {
      const pts = 75 * s.comboMult;
      s.shotPoints += pts;
      s.score += pts;
      this.spawnRing(peg.x, peg.y, 58, '#f5c758');
      this.spawnShards(peg.x, peg.y, '#f5c758', 7);
      this.spawnPop(peg.x, peg.y - 18, `+${pts}`, '#ffe49c', 1.05);
      this.cb.onBumper();
      this.cb.onShake(0.18);

      // Quicksilver Split relic: first bumper hit each shot spawns a bonus mini orb!
      if (s.ownedRelics.includes('quicksilver_split') && !s.quicksilverUsedThisShot) {
        s.quicksilverUsedThisShot = true;
        this.spawnSplitOrb(s, orb, 0.42);
      }
      return;
    }

    if (peg.kind === 'prism') {
      const pts = 120 * s.comboMult;
      s.shotPoints += pts;
      s.score += pts;
      this.spawnRing(peg.x, peg.y, 64, '#7be8ff');
      this.spawnShards(peg.x, peg.y, '#8ef0ff', 10);
      this.spawnPop(peg.x, peg.y - 18, 'SPLIT!', '#9cf3ff', 1.2);
      if (!peg.splitUsedThisShot) {
        peg.splitUsedThisShot = true;
        this.spawnSplitOrb(s, orb, 0.48);
        this.cb.onSplit();
      } else {
        this.cb.onPegHit(s.shotHits, false);
      }
      return;
    }

    if (peg.kind === 'bomb') {
      peg.alive = false;
      this.detonateRadius(s, peg.x, peg.y, 118, '#ff9838');
      s.hitstopTimer = 0.085;
      this.cb.onBomb();
      this.cb.onShake(0.55);
      this.spawnPop(peg.x, peg.y - 22, 'BLAST!', '#ffb866', 1.35);
      return;
    }

    if (peg.kind === 'armored') {
      peg.hp -= 1;
      const pts = 90 * s.comboMult;
      s.shotPoints += pts;
      s.score += pts;
      this.spawnShards(peg.x, peg.y, '#b9c6d4', 8);
      if (peg.hp <= 0) {
        peg.alive = false;
        this.spawnPop(peg.x, peg.y - 18, `CRACKED +${pts}`, '#dce7f2', 1.1);
      } else {
        this.spawnPop(peg.x, peg.y - 18, 'ARMOR -1', '#c7d3e0', 0.95);
      }
      this.cb.onBumper();
      this.cb.onShake(0.16);
      return;
    }

    // Standard Emerald, Arcane Gold, or Crimson Philosopher Core!
    if (firstTime) {
      const isCore = peg.kind === 'crimson';
      const isGold = peg.kind === 'gold';
      const base = isCore ? (s.feverPressureActive ? 300 : 200) : isGold ? 250 : 40;
      const pts = base * s.comboMult;
      s.shotPoints += pts;
      s.score += pts;

      if (isGold) {
        s.comboMult = Math.min(10, s.comboMult + 2);
      }

      this.spawnShards(peg.x, peg.y, isCore ? '#ff4a5e' : isGold ? '#ffe066' : '#58e096', isCore ? 12 : 6);
      this.spawnPop(
        peg.x,
        peg.y - 16,
        `+${pts}`,
        isCore ? '#ff9ea8' : isGold ? '#fff099' : '#a8f5c8',
        isCore ? 1.2 : 0.92,
      );
      this.cb.onPegHit(s.shotHits, isCore);

      if (isCore) {
        peg.alive = false;
        s.coresLeft = Math.max(0, s.coresLeft - 1);
        this.spawnRing(peg.x, peg.y, 68, '#ff4d63');
        s.hitstopTimer = 0.048; // 48ms Celeste light freeze!
        this.cb.onShake(0.28);

        // Volatile Crimson relic: shattered cores burst neighbors!
        if (s.ownedRelics.includes('volatile_crimson')) {
          this.detonateRadius(s, peg.x, peg.y, 78, '#ff5c72');
        }

        // Check Final Crimson Core -> Peggle-style FEVER SLOW-MO!
        if (s.coresLeft === 0) {
          this.triggerFeverFinale(s, peg.x, peg.y);
          return;
        }
      }

      // Arcane Chain Lightning relic: every 5th hit in a shot zaps nearest Crimson Core!
      if (s.ownedRelics.includes('arcane_lightning') && s.shotHits % 5 === 0) {
        const target = this.findNearestAliveCore(peg.x, peg.y);
        if (target) {
          this.spawnArc(peg.x, peg.y, target.x, target.y);
          this.resolvePegHit(s, target, orb);
        }
      }
    } else {
      this.cb.onPegHit(s.shotHits, false);
    }
  }

  private detonateRadius(s: SimState, cx: number, cy: number, radius: number, color: string): void {
    this.spawnRing(cx, cy, radius, color);
    this.spawnShards(cx, cy, color, 16);
    for (const other of s.pegs) {
      if (!other.alive || other.kind === 'bumper' || other.kind === 'prism') continue;
      if (Math.hypot(other.x - cx, other.y - cy) <= radius) {
        if (other.kind === 'crimson') {
          other.alive = false;
          s.coresLeft = Math.max(0, s.coresLeft - 1);
          const pts = 200 * s.comboMult;
          s.score += pts;
          this.spawnShards(other.x, other.y, '#ff4d63', 10);
          if (s.coresLeft === 0) {
            this.triggerFeverFinale(s, other.x, other.y);
            return;
          }
        } else if (other.kind === 'armored') {
          other.hp = 0;
          other.alive = false;
          s.score += 120 * s.comboMult;
        } else if (other.kind === 'emerald' || other.kind === 'gold') {
          other.alive = false;
          s.score += 60 * s.comboMult;
        }
      }
    }
  }

  private spawnSplitOrb(_s: SimState, src: Orb, spreadRad: number): void {
    const activeCount = this.countActiveOrbs();
    if (activeCount >= MAX_ACTIVE_ORBS) return;
    const speed = Math.max(360, Math.hypot(src.vx, src.vy));
    const baseAng = Math.atan2(src.vy, src.vx);
    const newAng = baseAng + (activeCount % 2 === 0 ? spreadRad : -spreadRad);
    this.activateOrbSlot(
      src.x,
      src.y,
      Math.cos(newAng) * speed,
      Math.sin(newAng) * speed,
      ORB_RADIUS - 2,
      true,
      0,
    );
  }

  private triggerFeverFinale(s: SimState, fx: number, fy: number): void {
    s.feverSlowMoTimer = 0.85;
    s.feverFocusX = fx;
    s.feverFocusY = fy;
    s.bannerText = 'PHILOSOPHER FEVER!';
    s.bannerTimer = 1.6;
    this.spawnRing(fx, fy, 180, '#ffd85e');
    this.spawnShards(fx, fy, '#ffd85e', 24);
    this.cb.onTableClear();
    this.cb.onShake(0.45);
  }

  private completeTableClear(): void {
    const s = this.state;
    // Bonus score for every unspent orb!
    s.score += s.orbsLeft * 500;
    this.clearAllOrbs();
    s.shotActive = false;

    if (s.tableIndex >= TABLES.length - 1) {
      s.phase = 'won';
      s.totalClears = TABLES.length;
      this.cb.onPhaseChange();
      return;
    }

    s.phase = 'draft';
    s.draftOptions = rollRelicDraft(new Set(s.ownedRelics), this.rng);
    this.cb.onPhaseChange();
  }

  private finishShot(s: SimState): void {
    s.shotActive = false;
    // Clear hit Emerald/Gold pegs at end of shot (classic Peggle crisp table cleanup!)
    for (const peg of s.pegs) {
      if (peg.alive && peg.hitThisShot && (peg.kind === 'emerald' || peg.kind === 'gold')) {
        peg.alive = false;
        this.spawnShards(peg.x, peg.y, peg.kind === 'gold' ? '#ffe066' : '#52d68d', 4);
      }
      peg.hitThisShot = false;
    }

    if (s.coresLeft === 0) {
      this.completeTableClear();
      return;
    }

    if (s.orbsLeft <= 0) {
      s.phase = 'lost';
      this.cb.onFail();
      this.cb.onPhaseChange();
    }
  }

  private promoteRandomGoldPeg(s: SimState): void {
    let count = 0;
    for (let i = 0; i < s.pegs.length; i += 1) {
      if (s.pegs[i].alive && s.pegs[i].kind === 'emerald') count += 1;
    }
    if (count === 0) return;
    let targetIdx = Math.floor(this.rng('gold_peg') * count);
    for (let i = 0; i < s.pegs.length; i += 1) {
      const p = s.pegs[i];
      if (!p.alive || p.kind !== 'emerald') continue;
      if (targetIdx === 0) {
        p.kind = 'gold';
        p.radius = pegRadiusFor('gold');
        p.flash = 1.0;
        this.spawnRing(p.x, p.y, 62, '#ffe066');
        return;
      }
      targetIdx -= 1;
    }
  }

  private findNearestAliveCore(x: number, y: number): Peg | null {
    let best: Peg | null = null;
    let bestD = Infinity;
    for (const p of this.state.pegs) {
      if (!p.alive || p.kind !== 'crimson') continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private clampOrbSpeed(orb: Orb): void {
    const spd = Math.hypot(orb.vx, orb.vy);
    if (spd > MAX_ORB_SPEED) {
      const k = MAX_ORB_SPEED / spd;
      orb.vx *= k;
      orb.vy *= k;
    }
  }

  private spawnShards(x: number, y: number, color: string, count: number): void {
    const pool = this.state.shards;
    let spawned = 0;
    for (let i = 0; i < pool.length && spawned < count; i += 1) {
      const slot = pool[i];
      if (slot.life > 0) continue;
      const ang = this.rng('vfx') * Math.PI * 2;
      const spd = 65 + this.rng('vfx') * 210;
      slot.x = x;
      slot.y = y;
      slot.vx = Math.cos(ang) * spd;
      slot.vy = Math.sin(ang) * spd - 65;
      slot.size = 3.5 + this.rng('vfx') * 4.5;
      slot.rot = ang;
      slot.vrot = (this.rng('vfx') - 0.5) * 14;
      slot.color = color;
      slot.life = 0.45 + this.rng('vfx') * 0.25;
      slot.maxLife = 0.65;
      spawned += 1;
    }
  }

  private spawnRing(x: number, y: number, maxRadius: number, color: string): void {
    const pool = this.state.rings;
    for (let i = 0; i < pool.length; i += 1) {
      const slot = pool[i];
      if (slot.life <= 0) {
        slot.x = x;
        slot.y = y;
        slot.radius = 10;
        slot.maxRadius = maxRadius;
        slot.color = color;
        slot.life = 0.32;
        slot.maxLife = 0.32;
        return;
      }
    }
  }

  private spawnArc(x1: number, y1: number, x2: number, y2: number): void {
    const pool = this.state.arcs;
    for (let i = 0; i < pool.length; i += 1) {
      const slot = pool[i];
      if (slot.life <= 0) {
        slot.x1 = x1;
        slot.y1 = y1;
        slot.x2 = x2;
        slot.y2 = y2;
        slot.life = 0.32;
        slot.maxLife = 0.32;
        return;
      }
    }
  }

  private spawnPop(x: number, y: number, text: string, color: string, scale: number): void {
    const pool = this.state.pops;
    for (let i = 0; i < pool.length; i += 1) {
      const slot = pool[i];
      if (slot.life <= 0) {
        slot.x = x;
        slot.y = y;
        slot.vy = -52;
        slot.text = text;
        slot.color = color;
        slot.scale = scale;
        slot.life = 0.85;
        slot.maxLife = 0.85;
        return;
      }
    }
  }

  private stepVfx(s: SimState, dt: number): void {
    for (let i = 0; i < s.shards.length; i += 1) {
      const sh = s.shards[i];
      if (sh.life <= 0) continue;
      sh.life -= dt;
      sh.vy += 380 * dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += sh.vrot * dt;
    }
    for (let i = 0; i < s.rings.length; i += 1) {
      const r = s.rings[i];
      if (r.life <= 0) continue;
      r.life -= dt;
      const t = 1 - Math.max(0, r.life / r.maxLife);
      r.radius = 10 + (r.maxRadius - 10) * t;
    }
    for (let i = 0; i < s.arcs.length; i += 1) {
      const arc = s.arcs[i];
      if (arc.life > 0) arc.life -= dt;
    }
    for (let i = 0; i < s.pops.length; i += 1) {
      const p = s.pops[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      p.y += p.vy * dt;
      p.vy *= Math.pow(0.25, dt);
    }
  }

  /** Dotted ballistic aim preview including 1st bounce off a rail or peg (zero-GC pre-allocated buffer). */
  public computeAimPreview(): readonly { x: number; y: number }[] {
    const s = this.state;
    let count = 0;
    let x = CANNON_X + Math.cos(s.aimAngle) * 36;
    let y = CANNON_Y + Math.sin(s.aimAngle) * 36;
    let vx = Math.cos(s.aimAngle) * LAUNCH_SPEED;
    let vy = Math.sin(s.aimAngle) * LAUNCH_SPEED;
    let bounced = false;
    const dt = 0.014;

    for (let step = 0; step < 34 && count < this.previewPool.length; step += 1) {
      vy += GRAVITY * dt;
      x += vx * dt;
      y += vy * dt;

      if (x - ORB_RADIUS < BOARD_LEFT) {
        x = BOARD_LEFT + ORB_RADIUS;
        vx = Math.abs(vx) * 0.88;
        bounced = true;
      } else if (x + ORB_RADIUS > BOARD_RIGHT) {
        x = BOARD_RIGHT - ORB_RADIUS;
        vx = -Math.abs(vx) * 0.88;
        bounced = true;
      }

      if (!bounced) {
        for (const peg of s.pegs) {
          if (!peg.alive) continue;
          const dx = x - peg.x;
          const dy = y - peg.y;
          const md = ORB_RADIUS + peg.radius;
          if (dx * dx + dy * dy <= md * md) {
            const dist = Math.hypot(dx, dy) || 1;
            const nx = dx / dist;
            const ny = dy / dist;
            const vn = vx * nx + vy * ny;
            vx -= 1.84 * vn * nx;
            vy -= 1.84 * vn * ny;
            bounced = true;
            break;
          }
        }
      }

      if (step % 2 === 0) {
        this.previewPool[count].x = x;
        this.previewPool[count].y = y;
        count += 1;
      }
      if (y > BOARD_H - 40) break;
    }
    this.previewCount = count;
    return this.previewPool;
  }
}
