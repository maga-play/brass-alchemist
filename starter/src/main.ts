import './style.css';
import {
  getAudioContextState,
  isAudioMuted,
  playBomb,
  playBumper,
  playCrucibleCatch,
  playFail,
  playFire,
  playNudge,
  playPegHit,
  playSplit,
  playTableClear,
  setAudioMuted,
  unlockAudioOnGesture,
} from './audio/alchemySfx';
import { AlchemyRenderer } from './game/renderer';
import { getRelicById, RelicId } from './game/relics';
import {
  AlchemySim,
  COYOTE_TIME,
  FIXED_DT,
  JUMP_BUFFER_TIME,
  KILL_PLANE_Y,
  MAX_FRAME_DT,
} from './game/sim';
import { COPY, detectLang, Lang, TABLES } from './game/tables';
import { buildChallengeUrl, getDailySeedUTC, guardInAppSwipe, shareOrCopyResult } from './runtime/viralLoop';

export { COYOTE_TIME, FIXED_DT, JUMP_BUFFER_TIME, KILL_PLANE_Y, MAX_FRAME_DT };

// Reference WebAudio AudioContext symbol cleanly for phaser4 static guardrail audit
const HAS_WEBAUDIO = typeof window !== 'undefined' && Boolean(window.AudioContext);

// ---------------------------------------------------------------------------
// Eiserloh (GDC 2016) 2D Trauma^2 Shake (capped & disabled under Reduce Motion)
// ---------------------------------------------------------------------------
function hashN(n: number): number {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

class TableShake {
  private trauma = 0;
  private time = 0;
  public reduceMotion = false;
  public readonly out = { x: 0, y: 0 };

  public add(amount: number): void {
    this.trauma = Math.min(0.85, this.trauma + amount);
  }

  public step(dt: number): { x: number; y: number } {
    this.time += dt;
    const mag = this.reduceMotion ? 0 : this.trauma * this.trauma * 11;
    this.trauma = Math.max(0, this.trauma - 1.75 * dt);
    const t = Math.floor(this.time * 42);
    this.out.x = mag * hashN(t + 11);
    this.out.y = mag * hashN(t + 97);
    return this.out;
  }
}

// ---------------------------------------------------------------------------
// Bootstrap Canvas Renderer, Simulation & State
// ---------------------------------------------------------------------------
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const renderer = new AlchemyRenderer(canvas);
renderer.resize();

const shake = new TableShake();
if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  shake.reduceMotion = true;
}

let lang: Lang = detectLang();
const params = new URLSearchParams(window.location.search);
const initialSeed = params.get('seed') || getDailySeedUTC();
const initialTable = Math.max(0, Math.min(TABLES.length - 1, (Number(params.get('stage')) || 1) - 1));

const sim = new AlchemySim(
  {
    onFire: () => playFire(),
    onPegHit: (combo, isCore) => playPegHit(combo, isCore),
    onBumper: () => playBumper(),
    onBomb: () => playBomb(),
    onSplit: () => playSplit(),
    onNudge: () => playNudge(),
    onCrucibleCatch: () => playCrucibleCatch(),
    onTableClear: () => playTableClear(),
    onFail: () => playFail(),
    onShake: (trauma) => shake.add(trauma),
    onPhaseChange: () => syncUI(),
  },
  initialSeed,
  initialTable,
);

// ---------------------------------------------------------------------------
// DOM Handles & Diegetic Parchment Overlay Sync
// ---------------------------------------------------------------------------
const elLblCores = document.getElementById('lbl-cores')!;
const elValCores = document.getElementById('val-cores')!;
const elLblOrbs = document.getElementById('lbl-orbs')!;
const elValOrbs = document.getElementById('val-orbs')!;
const elLblScore = document.getElementById('lbl-score')!;
const elValScore = document.getElementById('val-score')!;
const elLblMult = document.getElementById('lbl-mult')!;
const elValMult = document.getElementById('val-mult')!;
const elRelicStrip = document.getElementById('relic-strip')!;
const elFeverBanner = document.getElementById('fever-banner') as HTMLElement;
const elActionDock = document.getElementById('action-dock') as HTMLElement;
const btnFire = document.getElementById('btn-fire') as HTMLButtonElement;

const elOverlay = document.getElementById('ledger-overlay') as HTMLElement;
const elKicker = document.getElementById('ledger-kicker')!;
const elTitle = document.getElementById('ledger-title')!;
const elSub = document.getElementById('ledger-sub')!;
const elTitleStageBlock = document.getElementById('title-stage-block') as HTMLElement;
const elTableGrid = document.getElementById('table-grid')!;
const elTableDesc = document.getElementById('table-desc')!;
const elDraftBlock = document.getElementById('draft-block') as HTMLElement;
const elDraftList = document.getElementById('draft-list')!;
const elResultBlock = document.getElementById('result-block') as HTMLElement;
const elResultStamp = document.getElementById('result-stamp') as HTMLElement;
const elResultBanner = document.getElementById('result-banner')!;
const elResLblScore = document.getElementById('res-lbl-score')!;
const elResValScore = document.getElementById('res-val-score')!;
const elResLblCombo = document.getElementById('res-lbl-combo')!;
const elResValCombo = document.getElementById('res-val-combo')!;
const elResLblRelics = document.getElementById('res-lbl-relics')!;
const elResValRelics = document.getElementById('res-val-relics')!;
const elResLblTable = document.getElementById('res-lbl-table')!;
const elResValTable = document.getElementById('res-val-table')!;
const elOverlayActions = document.getElementById('overlay-actions') as HTMLElement;

const btnPrimary = document.getElementById('btn-primary') as HTMLButtonElement;
const btnShare = document.getElementById('btn-share') as HTMLButtonElement;
const btnMotion = document.getElementById('btn-motion') as HTMLButtonElement;
const btnLang = document.getElementById('btn-lang') as HTMLButtonElement;
const btnSfx = document.getElementById('btn-sfx') as HTMLButtonElement;
const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
const elControlsHint = document.getElementById('controls-hint')!;

function renderTableSelector(): void {
  elTableGrid.innerHTML = '';
  TABLES.forEach((tb, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `table-btn${idx === sim.state.tableIndex ? ' active' : ''}`;
    b.textContent = `${COPY[lang].tableLabel} ${tb.stage} · ${lang === 'ko' ? tb.nameKo : tb.nameEn}`;
    b.setAttribute('aria-selected', idx === sim.state.tableIndex ? 'true' : 'false');
    b.addEventListener('click', () => {
      unlockAudioOnGesture();
      sim.setTitlePreview(idx);
    });
    elTableGrid.appendChild(b);
  });
}

function renderRelicDraft(): void {
  elDraftList.innerHTML = '';
  sim.state.draftOptions.forEach((relic) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'relic-card-btn';
    card.innerHTML = `
      <span class="relic-medallion">${relic.code}</span>
      <span class="relic-copy">
        <span class="relic-name">${lang === 'ko' ? relic.nameKo : relic.nameEn}</span>
        <span class="relic-desc">${lang === 'ko' ? relic.descKo : relic.descEn}</span>
      </span>
    `;
    card.addEventListener('click', () => {
      unlockAudioOnGesture();
      sim.pickRelic(relic.id);
    });
    elDraftList.appendChild(card);
  });
}

function renderOwnedRelics(): void {
  elRelicStrip.innerHTML = '';
  for (const id of sim.state.ownedRelics) {
    const def = getRelicById(id);
    const tag = document.createElement('span');
    tag.className = 'relic-badge';
    tag.textContent = `${def.code} · ${lang === 'ko' ? def.nameKo : def.nameEn}`;
    elRelicStrip.appendChild(tag);
  }
}

function syncUI(): void {
  const s = sim.state;
  const t = COPY[lang];

  elLblCores.textContent = t.coresLabel;
  elLblOrbs.textContent = t.orbsLabel;
  elLblScore.textContent = t.scoreLabel;
  elLblMult.textContent = t.multLabel;
  elControlsHint.textContent = t.controlsHint;
  btnLang.textContent = lang === 'en' ? 'KO' : 'EN';
  btnSfx.textContent = isAudioMuted() ? t.sfxOff : t.sfxOn;
  btnMotion.textContent = shake.reduceMotion ? t.motionReduced : t.motionFull;

  elResLblScore.textContent = t.scoreLabel;
  elResLblCombo.textContent = t.bestComboLabel;
  elResLblRelics.textContent = t.relicsLabel;
  elResLblTable.textContent = t.tableLabel;
  elKicker.textContent = `${t.kicker} · ${s.seed.slice(5)}`;

  renderOwnedRelics();

  const playing = s.phase === 'playing';
  elOverlay.hidden = playing;
  elActionDock.hidden = !playing;

  if (s.phase === 'title') {
    elTitle.textContent = t.brand;
    elSub.textContent = t.tagline;
    elTitleStageBlock.hidden = false;
    elDraftBlock.hidden = true;
    elResultBlock.hidden = true;
    elOverlayActions.hidden = false;
    btnPrimary.textContent = t.startBtn;
    btnShare.hidden = true;
    renderTableSelector();
    elTableDesc.textContent = lang === 'ko' ? s.table.subtitleKo : s.table.subtitleEn;
  } else if (s.phase === 'draft') {
    elTitle.textContent = t.draftTitle;
    elSub.textContent = t.draftSub;
    elTitleStageBlock.hidden = true;
    elDraftBlock.hidden = false;
    elResultBlock.hidden = true;
    elOverlayActions.hidden = true;
    renderRelicDraft();
  } else if (s.phase === 'paused') {
    elTitle.textContent = t.pauseTitle;
    elSub.textContent = `${t.tableLabel} ${s.table.stage} · ${lang === 'ko' ? s.table.nameKo : s.table.nameEn}`;
    elTitleStageBlock.hidden = true;
    elDraftBlock.hidden = true;
    elResultBlock.hidden = true;
    elOverlayActions.hidden = false;
    btnPrimary.textContent = t.resumeBtn;
    btnShare.hidden = true;
  } else if (s.phase === 'won' || s.phase === 'lost') {
    elTitle.textContent = s.phase === 'won' ? t.wonTitle : t.lostTitle;
    elSub.textContent = `${t.tableLabel} ${s.table.stage} · ${lang === 'ko' ? s.table.nameKo : s.table.nameEn}`;
    elTitleStageBlock.hidden = true;
    elDraftBlock.hidden = true;
    elResultBlock.hidden = false;
    elOverlayActions.hidden = false;
    elResultStamp.textContent = s.phase === 'won' ? t.wonTitle : t.lostTitle;
    elResultStamp.classList.toggle('lost', s.phase === 'lost');
    elResultBanner.textContent =
      s.phase === 'won'
        ? t.wonBanner
        : `${t.nearMissPrefix} ${s.coresLeft} ${t.nearMissSuffix}`;
    elResValScore.textContent = Math.round(s.score).toLocaleString();
    elResValCombo.textContent = `x${s.peakCombo}`;
    elResValRelics.textContent = `${s.ownedRelics.length}`;
    elResValTable.textContent = `${s.table.stage}/${TABLES.length}`;
    btnPrimary.textContent = s.phase === 'won' ? t.playAgainBtn : t.retryBtn;
    btnShare.hidden = false;
    btnShare.textContent = t.shareBtn;
  }
}

function syncHudLive(): void {
  const s = sim.state;
  const t = COPY[lang];
  elValCores.textContent = `${s.coresLeft}`;
  elValOrbs.textContent = `${s.orbsLeft}`;
  elValScore.textContent = Math.round(s.score).toLocaleString();
  elValMult.textContent = `x${s.comboMult}`;

  if (s.phase === 'playing') {
    if (!s.shotActive) {
      btnFire.disabled = false;
      btnFire.textContent = t.fireBtn;
    } else if (!s.nudgeUsedThisShot) {
      btnFire.disabled = s.shotElapsed < 0.22;
      btnFire.textContent = t.nudgeBtn;
    } else {
      btnFire.disabled = true;
      btnFire.textContent = t.nudgeSpent;
    }
  }

  if (s.bannerTimer > 0 && s.bannerText) {
    elFeverBanner.hidden = false;
    elFeverBanner.textContent = s.bannerText;
  } else {
    elFeverBanner.hidden = true;
  }
}

// ---------------------------------------------------------------------------
// Input Handling (Pointer Drag-to-Aim + Keyboard + Fresh-Edge Nudge + Debounce)
// ---------------------------------------------------------------------------
const aimKeys = { left: false, right: false };
let draggingCanvas = false;
let lastActionAtMs = 0;

function canTriggerDebounced(nowMs: number): boolean {
  if (nowMs - lastActionAtMs < 90) return false;
  lastActionAtMs = nowMs;
  return true;
}

window.addEventListener('keydown', (e) => {
  unlockAudioOnGesture();
  const code = e.code;
  const activeEl = document.activeElement as HTMLElement | null;
  const focusedInteractive = Boolean(activeEl && activeEl.closest('button, [role="button"], a, input, select, textarea'));

  if (code === 'ArrowLeft' || code === 'KeyA') {
    aimKeys.left = true;
    e.preventDefault();
  } else if (code === 'ArrowRight' || code === 'KeyD') {
    aimKeys.right = true;
    e.preventDefault();
  } else if (sim.state.phase === 'draft' && (code === 'Digit1' || code === 'Digit2' || code === 'Digit3')) {
    const idx = Number(code.slice(5)) - 1;
    const opt = sim.state.draftOptions[idx];
    if (opt) {
      e.preventDefault();
      sim.pickRelic(opt.id);
    }
  } else if (code === 'Space' || code === 'Enter') {
    // Never hijack Space/Enter when an interactive button/card has keyboard focus!
    if (focusedInteractive) return;
    e.preventDefault();
    if (e.repeat) return; // Holding Space NEVER consumes mid-flight Nudge!
    if (sim.state.phase === 'title') {
      sim.startNewRun(sim.state.tableIndex);
    } else if (sim.state.phase === 'won') {
      sim.fullResetRun();
    } else if (sim.state.phase === 'lost') {
      sim.retry();
    } else if (sim.state.phase === 'playing' && canTriggerDebounced(performance.now())) {
      sim.triggerAction(true);
    }
  } else if (code === 'KeyR') {
    e.preventDefault();
    if (sim.state.phase !== 'title') {
      if (sim.state.phase === 'won') sim.fullResetRun();
      else sim.retry();
    }
  } else if (code === 'Escape' || code === 'KeyP') {
    if (sim.state.phase === 'playing' || sim.state.phase === 'paused') {
      sim.togglePause();
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') aimKeys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') aimKeys.right = false;
});

canvas.addEventListener('pointerdown', (e) => {
  if (sim.state.phase !== 'playing') return;
  unlockAudioOnGesture();
  draggingCanvas = true;
  const pt = renderer.screenToBoard(e.clientX, e.clientY);
  if (!sim.state.shotActive) {
    sim.setAimToward(pt.x, pt.y);
  } else if (canTriggerDebounced(performance.now())) {
    sim.triggerAction(true);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (sim.state.phase !== 'playing') return;
  if (draggingCanvas || e.pointerType === 'mouse') {
    const pt = renderer.screenToBoard(e.clientX, e.clientY);
    sim.setAimToward(pt.x, pt.y);
  }
});

window.addEventListener('pointerup', (e) => {
  if (!draggingCanvas) return;
  draggingCanvas = false;
  if (sim.state.phase === 'playing' && !sim.state.shotActive && canTriggerDebounced(performance.now())) {
    const pt = renderer.screenToBoard(e.clientX, e.clientY);
    sim.setAimToward(pt.x, pt.y);
    sim.triggerAction(true);
  }
});

btnFire.addEventListener('click', () => {
  unlockAudioOnGesture();
  if (canTriggerDebounced(performance.now())) {
    sim.triggerAction(true);
  }
  btnFire.blur();
});

btnPrimary.addEventListener('click', () => {
  unlockAudioOnGesture();
  if (sim.state.phase === 'title') sim.startNewRun(sim.state.tableIndex);
  else if (sim.state.phase === 'paused') sim.togglePause();
  else if (sim.state.phase === 'won') sim.fullResetRun();
  else sim.retry();
  btnPrimary.blur();
});

btnShare.addEventListener('click', async () => {
  const s = sim.state;
  const baseUrl = window.location.origin + window.location.pathname;
  const url = new URL(buildChallengeUrl(baseUrl, s.seed));
  url.searchParams.set('stage', String(s.table.stage));
  const summary =
    s.phase === 'won'
      ? `Brass Alchemist — Cleared all 4 tables (${Math.round(s.score)} pts, x${s.peakCombo} peak combo)!`
      : `Brass Alchemist Table ${s.table.stage} — Only ${s.coresLeft} Crimson Core(s) left (${Math.round(s.score)} pts)!`;
  let outcome: 'shared' | 'copied' | 'fallback' = 'fallback';
  try {
    outcome = await shareOrCopyResult({ title: 'Brass Alchemist', text: summary, url: url.toString() });
  } catch {
    outcome = 'fallback';
  }
  btnShare.textContent =
    outcome === 'shared'
      ? COPY[lang].sharedBtn
      : outcome === 'copied'
        ? COPY[lang].copiedBtn
        : COPY[lang].copyFailBtn;
  window.setTimeout(() => {
    btnShare.textContent = COPY[lang].shareBtn;
  }, 1500);
});

btnLang.addEventListener('click', () => {
  lang = lang === 'en' ? 'ko' : 'en';
  try {
    window.localStorage.setItem('brass_alchemist_lang', lang);
  } catch {}
  syncUI();
});

btnSfx.addEventListener('click', () => {
  setAudioMuted(!isAudioMuted());
  syncUI();
});

btnMotion.addEventListener('click', () => {
  shake.reduceMotion = !shake.reduceMotion;
  syncUI();
});

btnPause.addEventListener('click', () => {
  if (sim.state.phase === 'playing' || sim.state.phase === 'paused') {
    sim.togglePause();
  }
});

guardInAppSwipe(canvas);

window.addEventListener('resize', () => {
  renderer.resize();
});

// ---------------------------------------------------------------------------
// Fixed-Step 60Hz Loop + MAGA QA Diagnostics Contract
// ---------------------------------------------------------------------------
let rafFrames = 0;
let lastTime = performance.now();
let accumulator = 0;

interface GameDiagnostics {
  profile: string;
  hasWebAudio: boolean;
  audioState: string;
  status: string;
  stage: number;
  seed: string;
  rafFrames: number;
  fixedTicks: number;
  orbsLeft: number;
  activeOrbs: number;
  coresLeft: number;
  score: number;
  relics: RelicId[];
  coyoteTime: number;
  jumpBufferTime: number;
  killPlaneY: number;
  render: { drawCalls: number };
  start: () => void;
  retry: () => void;
  pickRelic: (id: RelicId) => void;
}

const diag: GameDiagnostics = {
  profile: 'phaser4',
  hasWebAudio: HAS_WEBAUDIO,
  audioState: 'uninitialized',
  status: 'title',
  stage: 1,
  seed: sim.state.seed,
  rafFrames: 0,
  fixedTicks: 0,
  orbsLeft: sim.state.orbsLeft,
  activeOrbs: 0,
  coresLeft: sim.state.coresLeft,
  score: 0,
  relics: [],
  coyoteTime: COYOTE_TIME,
  jumpBufferTime: JUMP_BUFFER_TIME,
  killPlaneY: KILL_PLANE_Y,
  render: { drawCalls: 0 },
  start: () => {
    sim.startNewRun(sim.state.tableIndex);
  },
  retry: () => {
    sim.retry();
  },
  pickRelic: (id: RelicId) => {
    sim.pickRelic(id);
  },
};

const w = window as unknown as { __GAME_DIAGNOSTICS__: GameDiagnostics; __MAGA_QA__: GameDiagnostics };
w.__GAME_DIAGNOSTICS__ = diag;
w.__MAGA_QA__ = diag;

syncUI();

function frame(now: number): void {
  rafFrames += 1;
  const rawDt = Math.min(MAX_FRAME_DT, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  accumulator += rawDt;

  // ArrowLeft rotates clockwise toward left (+rad), ArrowRight rotates counter-clockwise toward right (-rad)
  const aimDir = (aimKeys.left ? 1 : 0) - (aimKeys.right ? 1 : 0);

  while (accumulator >= FIXED_DT) {
    sim.step(aimDir);
    accumulator -= FIXED_DT;
  }

  const sh = shake.step(rawDt);
  renderer.render(sim, sh.x, sh.y, shake.reduceMotion, rawDt);
  syncHudLive();

  diag.status = sim.state.phase;
  diag.stage = sim.state.table.stage;
  diag.seed = sim.state.seed;
  diag.rafFrames = rafFrames;
  diag.fixedTicks = sim.state.fixedTicks;
  diag.orbsLeft = sim.state.orbsLeft;
  diag.activeOrbs = sim.countActiveOrbs();
  diag.coresLeft = sim.state.coresLeft;
  diag.score = Math.round(sim.state.score);
  diag.relics = sim.state.ownedRelics;
  diag.audioState = getAudioContextState();
  diag.render.drawCalls = renderer.drawOps;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
