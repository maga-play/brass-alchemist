export type RelicId =
  | 'quicksilver_split'
  | 'magnet_crucible'
  | 'arcane_lightning'
  | 'heavy_mercury'
  | 'volatile_crimson'
  | 'alchemist_reserve'
  | 'bonus_orbs_fallback';

export interface RelicDef {
  id: RelicId;
  code: string;
  nameEn: string;
  nameKo: string;
  descEn: string;
  descKo: string;
}

export const RELIC_POOL: RelicDef[] = [
  {
    id: 'quicksilver_split',
    code: 'II',
    nameEn: 'Quicksilver Split',
    nameKo: '수은 분열기',
    descEn: 'First Brass Bumper hit each shot spawns a bonus mini orb.',
    descKo: '매 턴 첫 황동 범퍼 타격 시 보너스 미니 구슬을 1개 생성합니다.',
  },
  {
    id: 'magnet_crucible',
    code: 'MG',
    nameEn: 'Magnet Crucible',
    nameKo: '자석 도가니',
    descEn: 'Golden Crucible widens by 32% and gently pulls falling orbs.',
    descKo: '황금 도가니 폭이 32% 넓어지고 낙하하는 구슬을 끌어당깁니다.',
  },
  {
    id: 'arcane_lightning',
    code: 'ARC',
    nameEn: 'Arcane Chain',
    nameKo: '비전 연쇄 번개',
    descEn: 'Every 5th peg hit in a shot zaps the nearest Crimson Core.',
    descKo: '한 턴에 5회 타격마다 가장 가까운 진홍 코어를 번개로 타격합니다.',
  },
  {
    id: 'heavy_mercury',
    code: 'Hg',
    nameEn: 'Heavy Mercury',
    nameKo: '중금속 관통탄',
    descEn: 'Your main orb pierces cleanly through the first Emerald peg.',
    descKo: '메인 구슬이 첫 번째 에메랄드 페그를 튕기지 않고 관통합니다.',
  },
  {
    id: 'volatile_crimson',
    code: 'Vb',
    nameEn: 'Volatile Crimson',
    nameKo: '휘발성 현자의 돌',
    descEn: 'Shattered Crimson Cores burst outward, hitting adjacent pegs.',
    descKo: '진홍 코어가 깨질 때 주변 페그를 함께 타격하는 충격파를 냅니다.',
  },
  {
    id: 'alchemist_reserve',
    code: '+2',
    nameEn: "Alchemist's Reserve",
    nameKo: '연금술사의 예비탄',
    descEn: 'Grants +2 extra orbs per table and +1 starting combo multiplier.',
    descKo: '모든 탁자에서 구슬 +2개 추가 및 시작 배수 +1배가 적용됩니다.',
  },
];

export const FALLBACK_BONUS_RELIC: RelicDef = {
  id: 'bonus_orbs_fallback',
  code: '+2',
  nameEn: 'Elixir Refill',
  nameKo: '엘릭서 보충',
  descEn: 'Adds +2 extra alchemical orbs for the next table.',
  descKo: '다음 탁자에 사용할 연금술 구슬 2개를 보충합니다.',
};

export function getRelicById(id: RelicId): RelicDef {
  return RELIC_POOL.find((r) => r.id === id) || FALLBACK_BONUS_RELIC;
}

/** Deterministic 3-card relic draft excluding owned relics (never duplicates). */
export function rollRelicDraft(
  owned: ReadonlySet<RelicId>,
  rng: (stream: string) => number,
): RelicDef[] {
  const candidates = RELIC_POOL.filter((r) => !owned.has(r.id));
  const pool = [...candidates];
  const picks: RelicDef[] = [];
  while (picks.length < 3 && pool.length > 0) {
    const idx = Math.floor(rng('relic_draft') * pool.length);
    picks.push(pool.splice(idx, 1)[0]);
  }
  while (picks.length < 3) {
    picks.push(FALLBACK_BONUS_RELIC);
  }
  return picks;
}
