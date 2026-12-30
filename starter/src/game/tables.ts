export type Lang = 'en' | 'ko';

export type PegKind = 'emerald' | 'crimson' | 'bumper' | 'bomb' | 'prism' | 'armored' | 'gold';

export interface PegSpec {
  x: number; // Normalized board space [0..BOARD_W]
  y: number; // Normalized board space [0..BOARD_H]
  kind: PegKind;
}

export interface TableConfig {
  stage: number;
  nameEn: string;
  nameKo: string;
  subtitleEn: string;
  subtitleKo: string;
  orbsStart: number;
  crucibleWidth: number;
  crucibleSpeed: number;
  hasMovingGate: boolean;
  pegs: PegSpec[];
}

// Logical playfield inside the painted brass frame (matches the exact green baize aperture!)
export const BOARD_W = 860;
export const BOARD_H = 680;
export const CANNON_X = BOARD_W * 0.5;
export const CANNON_Y = 58;

function makeArc(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number,
  count: number,
  kindFn: (i: number) => PegKind,
): PegSpec[] {
  const out: PegSpec[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const deg = startDeg + (endDeg - startDeg) * t;
    const rad = (deg * Math.PI) / 180;
    out.push({
      x: Math.round(cx + Math.cos(rad) * radius),
      y: Math.round(cy + Math.sin(rad) * radius),
      kind: kindFn(i),
    });
  }
  return out;
}

function makeRow(
  y: number,
  xStart: number,
  xEnd: number,
  count: number,
  kindFn: (i: number) => PegKind,
): PegSpec[] {
  const out: PegSpec[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    out.push({
      x: Math.round(xStart + (xEnd - xStart) * t),
      y: Math.round(y),
      kind: kindFn(i),
    });
  }
  return out;
}

// Table I: Apprentice's Alcove — wide welcoming crescent, 8 Crimson Cores, 2 Brass Bumpers (clean >=50px spacing)
const TABLE_1_PEGS: PegSpec[] = [
  ...makeArc(BOARD_W * 0.5, 200, 210, 20, 160, 11, (i) =>
    i === 2 || i === 5 || i === 8 ? 'crimson' : 'emerald',
  ),
  ...makeArc(BOARD_W * 0.5, 210, 125, 25, 155, 7, (i) =>
    i === 1 || i === 5 ? 'crimson' : 'emerald',
  ),
  { x: 175, y: 315, kind: 'bumper' },
  { x: 685, y: 315, kind: 'bumper' },
  ...makeRow(480, 175, 685, 7, (i) => (i === 1 || i === 3 || i === 5 ? 'crimson' : 'emerald')),
  ...makeRow(555, 240, 620, 5, () => 'emerald'),
];

// Table II: Clockwork Foundry — central bumper triangle + Volatile Bomb Vials tucked behind pegs
const TABLE_2_PEGS: PegSpec[] = [
  { x: 430, y: 215, kind: 'bumper' },
  { x: 295, y: 335, kind: 'bumper' },
  { x: 565, y: 335, kind: 'bumper' },
  // Volatile Bomb Vials flanked by Crimson Cores for explosive bank shots
  { x: 195, y: 255, kind: 'bomb' },
  { x: 665, y: 255, kind: 'bomb' },
  { x: 430, y: 390, kind: 'bomb' },
  ...makeRow(175, 185, 675, 6, (i) => (i === 0 || i === 5 ? 'crimson' : 'emerald')),
  ...makeRow(285, 145, 715, 8, (i) => (i === 1 || i === 6 ? 'crimson' : 'emerald')),
  ...makeRow(435, 165, 695, 7, (i) => (i === 1 || i === 3 || i === 5 ? 'crimson' : 'emerald')),
  ...makeRow(525, 220, 640, 6, (i) => (i === 2 || i === 3 ? 'crimson' : 'emerald')),
];

// Table III: Prism Cathedral — twin Arcane Split Prisms + symmetrical jewel chutes (Multiball heaven!)
const TABLE_3_PEGS: PegSpec[] = [
  { x: 300, y: 215, kind: 'prism' },
  { x: 560, y: 215, kind: 'prism' },
  { x: 430, y: 305, kind: 'bumper' },
  { x: 195, y: 405, kind: 'bumper' },
  { x: 665, y: 405, kind: 'bumper' },
  { x: 430, y: 418, kind: 'bomb' },
  ...makeArc(BOARD_W * 0.5, 130, 225, 22, 158, 9, (i) =>
    i === 1 || i === 4 || i === 7 ? 'crimson' : 'emerald',
  ),
  ...makeRow(330, 125, 235, 3, (i) => (i === 1 ? 'crimson' : 'emerald')),
  ...makeRow(330, 625, 735, 3, (i) => (i === 1 ? 'crimson' : 'emerald')),
  ...makeRow(490, 155, 705, 7, (i) => (i === 0 || i === 2 || i === 4 || i === 6 ? 'crimson' : 'emerald')),
  ...makeRow(560, 250, 610, 5, (i) => (i === 2 ? 'crimson' : 'emerald')),
];

// Table IV: Grand Philosopher's Vault — moving Brass Pendulum Gate + Armored Lead Locks + Prisms + Bombs
const TABLE_4_PEGS: PegSpec[] = [
  { x: 310, y: 205, kind: 'prism' },
  { x: 550, y: 205, kind: 'prism' },
  // Armored 2-hit Lead Shields guarding high-value pockets
  { x: 235, y: 295, kind: 'armored' },
  { x: 430, y: 280, kind: 'armored' },
  { x: 625, y: 295, kind: 'armored' },
  { x: 200, y: 405, kind: 'bomb' },
  { x: 660, y: 405, kind: 'bomb' },
  { x: 335, y: 410, kind: 'bumper' },
  { x: 525, y: 410, kind: 'bumper' },
  ...makeRow(165, 165, 695, 7, (i) => (i === 0 || i === 3 || i === 6 ? 'crimson' : 'emerald')),
  ...makeRow(350, 150, 710, 7, (i) => (i === 1 || i === 3 || i === 5 ? 'crimson' : 'emerald')),
  ...makeRow(490, 160, 700, 8, (i) => (i === 0 || i === 2 || i === 5 || i === 7 ? 'crimson' : 'emerald')),
  ...makeRow(558, 250, 610, 5, (i) => (i === 1 || i === 3 ? 'crimson' : 'emerald')),
];

export const TABLES: TableConfig[] = [
  {
    stage: 1,
    nameEn: "Apprentice's Alcove",
    nameKo: '견습 연금술사의 탁자',
    subtitleEn: 'Shatter all 8 Crimson Cores. Catch falling orbs in the Golden Crucible for +1 Orb!',
    subtitleKo: '진홍 코어 8개를 모두 깨세요. 바닥 황금 도가니에 구슬을 받으면 +1 구슬 반환!',
    orbsStart: 10,
    crucibleWidth: 136,
    crucibleSpeed: 175,
    hasMovingGate: false,
    pegs: TABLE_1_PEGS,
  },
  {
    stage: 2,
    nameEn: 'Clockwork Foundry',
    nameKo: '태엽 주조실',
    subtitleEn: 'Bank off Brass Bumpers into Volatile Bomb Vials for chain explosions!',
    subtitleKo: '황동 범퍼에 튕겨 폭발 플라스크를 터뜨려 연쇄 콤보를 노리세요!',
    orbsStart: 10,
    crucibleWidth: 126,
    crucibleSpeed: 205,
    hasMovingGate: false,
    pegs: TABLE_2_PEGS,
  },
  {
    stage: 3,
    nameEn: 'Prism Cathedral',
    nameKo: '프리즘 대성당',
    subtitleEn: 'Hit Arcane Split Prisms to unleash chaotic multiball cascades!',
    subtitleKo: '비전 분열 프리즘을 맞춰 멀티볼 연쇄 콤보를 폭발시키세요!',
    orbsStart: 11,
    crucibleWidth: 120,
    crucibleSpeed: 225,
    hasMovingGate: false,
    pegs: TABLE_3_PEGS,
  },
  {
    stage: 4,
    nameEn: "Grand Philosopher's Vault",
    nameKo: '현자의 대금고',
    subtitleEn: 'Crack Armored Lead Locks and slip past the Moving Brass Gate!',
    subtitleKo: '장갑 납 자물쇠와 움직이는 황동 문을 뚫고 12개 진홍 코어를 정복하세요!',
    orbsStart: 12,
    crucibleWidth: 114,
    crucibleSpeed: 245,
    hasMovingGate: true,
    pegs: TABLE_4_PEGS,
  },
];

export const COPY = {
  en: {
    brand: 'BRASS ALCHEMIST',
    tagline: 'Clockwork Pinball Roguelite',
    kicker: 'ALCHEMIST LEDGER · DAILY SEED',
    startBtn: 'BEGIN ALCHEMY',
    fireBtn: 'FIRE ORB [SPACE]',
    nudgeBtn: 'NUDGE PULSE [SPACE]',
    nudgeSpent: 'NUDGE USED',
    retryBtn: 'RETRY TABLE [R]',
    playAgainBtn: 'NEW RUN [R]',
    resumeBtn: 'RESUME',
    pauseTitle: 'WORKSHOP PAUSED',
    draftTitle: 'CHOOSE A BRASS RELIC',
    draftSub: 'Table cleared! Select one relic to transform your next table.',
    wonTitle: 'PHILOSOPHER MASTERPIECE',
    wonBanner: 'All 4 Tables Transmuted Into Gold!',
    lostTitle: 'CRUCIBLE COLD',
    tableLabel: 'TABLE',
    coresLabel: 'CORES',
    orbsLabel: 'ORBS',
    scoreLabel: 'SCORE',
    multLabel: 'MULT',
    relicsLabel: 'RELICS',
    bestComboLabel: 'PEAK COMBO',
    nearMissPrefix: 'Only',
    nearMissSuffix: 'Crimson Core(s) left!',
    controlsHint: 'Aim: Mouse/Drag or ←/→ · Fire / Mid-flight Nudge: Click or SPACE · Retry: R',
    shareBtn: 'COPY SEED LINK',
    sharedBtn: 'SHARED!',
    copiedBtn: 'COPIED!',
    copyFailBtn: 'COPY FAILED',
    motionFull: 'MOTION: FULL',
    motionReduced: 'MOTION: REDUCED',
    sfxOn: 'SFX: ON',
    sfxOff: 'SFX: OFF',
    feverBanner: 'PHILOSOPHER FEVER!',
    freeOrb: '+1 FREE ORB!',
    nudgeCallout: 'ARCANE NUDGE!',
    splitCallout: 'MULTIBALL SPLIT!',
    bombCallout: 'ALCHEMICAL BLAST!',
    lightningCallout: 'ARCANE CHAIN!',
  },
  ko: {
    brand: '황동 연금술 핀볼',
    tagline: '시계태엽 연금술 로그라이트',
    kicker: '연금술 장부 · 데일리 시드',
    startBtn: '연금술 시작',
    fireBtn: '구슬 발사 [SPACE]',
    nudgeBtn: '비전 충격파 [SPACE]',
    nudgeSpent: '충격파 소진',
    retryBtn: '즉시 재도전 [R]',
    playAgainBtn: '새 여정 시작 [R]',
    resumeBtn: '계속 진행',
    pauseTitle: '작업실 일시정지',
    draftTitle: '황동 유물 선택',
    draftSub: '탁자 정복! 다음 탁자의 물리를 바꿀 유물 하나를 고르세요.',
    wonTitle: '현자의 걸작 완성',
    wonBanner: '4개 연금술 탁자를 모두 황금으로 연성했습니다!',
    lostTitle: '도가니가 식었습니다',
    tableLabel: '탁자',
    coresLabel: '진홍 코어',
    orbsLabel: '남은 구슬',
    scoreLabel: '연성 점수',
    multLabel: '배수',
    relicsLabel: '보유 유물',
    bestComboLabel: '최고 연쇄',
    nearMissPrefix: '진홍 코어 단',
    nearMissSuffix: '개 남기고 종료!',
    controlsHint: '조준: 마우스·드래그 또는 ←/→ · 발사/공중 충격파: 클릭·SPACE · 재도전: R',
    shareBtn: '시드 링크 복사',
    sharedBtn: '공유됨!',
    copiedBtn: '복사됨!',
    copyFailBtn: '복사 실패',
    motionFull: '연출: 전체',
    motionReduced: '연출: 축소',
    sfxOn: '효과음: 켜짐',
    sfxOff: '효과음: 꺼짐',
    feverBanner: '현자의 피버 타임!',
    freeOrb: '+1 보너스 구슬!',
    nudgeCallout: '비전 충격파!',
    splitCallout: '멀티볼 분열!',
    bombCallout: '연금술 폭발!',
    lightningCallout: '연쇄 번개!',
  },
} as const;

export function detectLang(): Lang {
  try {
    const saved = window.localStorage.getItem('brass_alchemist_lang');
    if (saved === 'en' || saved === 'ko') return saved;
  } catch {}
  const q = new URLSearchParams(window.location.search).get('lang');
  if (q === 'en' || q === 'ko') return q;
  return navigator.language.toLowerCase().startsWith('ko') ? 'ko' : 'en';
}
