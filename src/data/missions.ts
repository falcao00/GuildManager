/**
 * Regras das Missões (do usuário, 2026-12). Ouro, prestígio, loot, duração de 20 min a 8 h e
 * grupos de 1 a 3 aventureiros são do usuário; as faixas de energia, de duração por tamanho de grupo,
 * XP, o ouro da missão S e as listas de itens são padrões e podem mudar.
 */
import type { Rank } from './adventurers';
import { RANK_D_CONSUMABLES, RANK_D_EQUIPMENT, RANK_D_JEWELRY, RANK_D_WEAPONS } from './items';

/** Ranks de missão: vão de D até S (não existe missão SS). */
export const MISSION_RANKS = ['D', 'C', 'B', 'A', 'S'] as const;
export type MissionRank = (typeof MISSION_RANKS)[number];

/** Chance (0 a 1) de cair 1, 2 ou 3 consumíveis. O que faltar para 100% é nenhum. */
export type ConsumableOdds = { count: number; chance: number }[];
/** Cada item tem a sua chance de cair, sorteada separadamente. */
export type ItemDrop = { rank: MissionRank; chance: number };

export type MissionRankDef = {
  gold: [number, number];
  prestige: [number, number];
  consumables: ConsumableOdds;
  items: ItemDrop[];
  /** Energia da missão mais curta e da mais longa deste rank (cresce com o tempo). */
  energy: [number, number];
  /** XP que cada aventureiro do grupo ganha. */
  xp: number;
};

const MIN = 60 * 1000;
const H = 60 * MIN;

/** Missão mais curta e mais longa (qualquer rank). O ouro e a energia crescem entre esses dois tempos. */
export const MISSION_MIN_MS = 20 * MIN;
export const MISSION_MAX_MS = 8 * H;
/** Durações arredondadas para múltiplos de 10 min. */
export const MISSION_STEP_MS = 10 * MIN;

/**
 * Quantos aventureiros a missão pede e a faixa de duração de cada tamanho de grupo:
 * missão solo é curta, missão de 3 é longa. Chance (0 a 1) de cada tamanho aparecer.
 */
export const PARTY_RULES: { size: 1 | 2 | 3; chance: number; duration: [number, number] }[] = [
  { size: 1, chance: 0.5, duration: [20 * MIN, 3 * H] },
  { size: 2, chance: 0.3, duration: [1 * H, 5 * H] },
  { size: 3, chance: 0.2, duration: [2 * H, 8 * H] },
];

/** 0 na missão mais curta, 1 na mais longa. */
export const durationFactor = (ms: number) => Math.max(0, Math.min(1, (ms - MISSION_MIN_MS) / (MISSION_MAX_MS - MISSION_MIN_MS)));
const lerp = (range: [number, number], t: number) => Math.round(range[0] + (range[1] - range[0]) * t);
/** Ouro da missão: dentro da faixa do rank, maior quanto mais longa. */
export const missionGold = (rank: MissionRank, ms: number) => lerp(MISSION_RULES[rank].gold, durationFactor(ms));
/** Energia da missão: dentro da faixa do rank, maior quanto mais longa. */
export const missionEnergy = (rank: MissionRank, ms: number) => lerp(MISSION_RULES[rank].energy, durationFactor(ms));

export const MISSION_RULES: Record<MissionRank, MissionRankDef> = {
  D: {
    gold: [10, 30],
    prestige: [0, 100],
    consumables: [{ count: 1, chance: 1 }],
    items: [{ rank: 'D', chance: 0.4 }],
    energy: [5, 20],
    xp: 20,
  },
  C: {
    gold: [30, 70],
    prestige: [100, 500],
    consumables: [{ count: 2, chance: 1 }],
    items: [
      { rank: 'C', chance: 0.3 },
      { rank: 'D', chance: 0.7 },
    ],
    energy: [8, 25],
    xp: 50,
  },
  B: {
    gold: [70, 150],
    prestige: [500, 1000],
    consumables: [
      { count: 1, chance: 0.3 },
      { count: 2, chance: 0.4 },
      { count: 3, chance: 0.2 },
    ],
    items: [
      { rank: 'C', chance: 0.6 },
      { rank: 'B', chance: 0.4 },
    ],
    energy: [10, 30],
    xp: 120,
  },
  A: {
    gold: [150, 300],
    prestige: [1000, 2000],
    consumables: [
      { count: 2, chance: 0.3 },
      { count: 3, chance: 0.6 },
    ],
    items: [
      { rank: 'B', chance: 0.6 },
      { rank: 'A', chance: 0.3 },
    ],
    energy: [12, 35],
    xp: 300,
  },
  S: {
    gold: [300, 600], // padrão: o usuário não definiu o ouro da missão S
    prestige: [2000, 4000],
    consumables: [{ count: 3, chance: 1 }],
    items: [
      { rank: 'A', chance: 0.6 },
      { rank: 'S', chance: 0.3 },
    ],
    energy: [15, 40],
    xp: 700,
  },
};

/** Ordem dos ranks para comparar (D < C < B < A < S < SS). */
const ORDER: Rank[] = ['D', 'C', 'B', 'A', 'S', 'SS'];
/** Aventureiro faz missões do próprio rank e dos ranks abaixo. */
export const canTakeMission = (adventurerRank: Rank, missionRank: MissionRank) =>
  ORDER.indexOf(adventurerRank) >= ORDER.indexOf(missionRank);

/**
 * Chance (em %) de cada rank de missão aparecer no quadro, pelo prestígio da guilda.
 * Padrão: segue as faixas do Recrutamento, mas sempre com missões abaixo para quem ainda é rank baixo.
 */
export const MISSION_ODDS_BY_PRESTIGE: { minPrestige: number; odds: Partial<Record<MissionRank, number>> }[] = [
  { minPrestige: 0, odds: { D: 80, C: 18, B: 2 } },
  { minPrestige: 101, odds: { D: 45, C: 35, B: 15, A: 5 } },
  { minPrestige: 501, odds: { D: 20, C: 40, B: 25, A: 12, S: 3 } },
  { minPrestige: 1001, odds: { D: 10, C: 20, B: 35, A: 25, S: 10 } },
  { minPrestige: 2001, odds: { D: 5, C: 15, B: 30, A: 30, S: 20 } },
];

export function missionOddsFor(prestige: number) {
  let current = MISSION_ODDS_BY_PRESTIGE[0];
  for (const tier of MISSION_ODDS_BY_PRESTIGE) if (prestige >= tier.minPrestige) current = tier;
  return current.odds;
}

/**
 * Missões com valores fixos definidos pelo usuário (2026-12-06): grupo, duração, ouro, energia e prestígio.
 * Loot e XP continuam pelas regras do rank.
 */
export type FixedMission = { title: string; partySize: 1 | 2 | 3; durationMs: number; gold: number; energy: number; prestige: number };

export const FIXED_MISSIONS: Partial<Record<MissionRank, FixedMission[]>> = {
  D: [
    { title: 'Colher ervas raras', partySize: 1, durationMs: 2 * H, gold: 15, energy: 25, prestige: 30 },
    { title: 'Entregar uma carta selada', partySize: 1, durationMs: 2 * H, gold: 15, energy: 25, prestige: 30 },
    { title: 'Espantar lobos da fazenda', partySize: 2, durationMs: 5 * H, gold: 20, energy: 35, prestige: 50 },
    { title: 'Caçar ratos gigantes', partySize: 2, durationMs: 5 * H, gold: 20, energy: 35, prestige: 50 },
    { title: 'Escoltar o mercador', partySize: 3, durationMs: 8 * H, gold: 50, energy: 45, prestige: 70 },
    // 10 novas (pedido do usuário 2026-12-07), nos mesmos três formatos.
    { title: 'Buscar o gato da padeira', partySize: 1, durationMs: 2 * H, gold: 15, energy: 25, prestige: 30 },
    { title: 'Limpar o poço da vila', partySize: 1, durationMs: 2 * H, gold: 15, energy: 25, prestige: 30 },
    { title: 'Levar remédios ao eremita', partySize: 1, durationMs: 2 * H, gold: 15, energy: 25, prestige: 30 },
    { title: 'Vigiar o celeiro à noite', partySize: 1, durationMs: 2 * H, gold: 15, energy: 25, prestige: 30 },
    { title: 'Expulsar os kobolds do moinho', partySize: 2, durationMs: 5 * H, gold: 20, energy: 35, prestige: 50 },
    { title: 'Recuperar as ovelhas roubadas', partySize: 2, durationMs: 5 * H, gold: 20, energy: 35, prestige: 50 },
    { title: 'Destruir o ninho de vespas gigantes', partySize: 2, durationMs: 5 * H, gold: 20, energy: 35, prestige: 50 },
    { title: 'Investigar a cripta da vila', partySize: 2, durationMs: 5 * H, gold: 20, energy: 35, prestige: 50 },
    { title: 'Proteger a colheita dos saqueadores', partySize: 3, durationMs: 8 * H, gold: 50, energy: 45, prestige: 70 },
    { title: 'Escoltar os peregrinos ao santuário', partySize: 3, durationMs: 8 * H, gold: 50, energy: 45, prestige: 70 },
  ],
  // 15 missões C (pedido do usuário 2026-12-07); valores dentro das faixas C do usuário, energia padrão Claude.
  C: [
    { title: 'Capturar um ladrão foragido', partySize: 1, durationMs: 2 * H, gold: 30, energy: 30, prestige: 150 },
    { title: 'Recuperar um relicário roubado', partySize: 1, durationMs: 2 * H, gold: 30, energy: 30, prestige: 150 },
    { title: 'Caçar o lobo de duas cabeças', partySize: 1, durationMs: 2 * H, gold: 30, energy: 30, prestige: 150 },
    { title: 'Resgatar o mensageiro perdido', partySize: 1, durationMs: 2 * H, gold: 30, energy: 30, prestige: 150 },
    { title: 'Desarmar as armadilhas da estrada', partySize: 1, durationMs: 2 * H, gold: 30, energy: 30, prestige: 150 },
    { title: 'Espionar o acampamento dos orcs', partySize: 1, durationMs: 2 * H, gold: 30, energy: 30, prestige: 150 },
    { title: 'Limpar um ninho de goblins', partySize: 2, durationMs: 5 * H, gold: 45, energy: 40, prestige: 250 },
    { title: 'Investigar a mina abandonada', partySize: 2, durationMs: 5 * H, gold: 45, energy: 40, prestige: 250 },
    { title: 'Matar a aranha gigante do bosque', partySize: 2, durationMs: 5 * H, gold: 45, energy: 40, prestige: 250 },
    { title: 'Caçar o urso-coruja', partySize: 2, durationMs: 5 * H, gold: 45, energy: 40, prestige: 250 },
    { title: 'Afugentar as harpias do penhasco', partySize: 2, durationMs: 5 * H, gold: 45, energy: 40, prestige: 250 },
    { title: 'Calar a bruxa do pântano', partySize: 2, durationMs: 5 * H, gold: 45, energy: 40, prestige: 250 },
    { title: 'Proteger a caravana', partySize: 3, durationMs: 8 * H, gold: 70, energy: 50, prestige: 400 },
    { title: 'Defender a vila do ataque orc', partySize: 3, durationMs: 8 * H, gold: 70, energy: 50, prestige: 400 },
    { title: 'Escoltar o cobrador de impostos', partySize: 3, durationMs: 8 * H, gold: 70, energy: 50, prestige: 400 },
  ],
};

/** Nomes das missões sem valores fixos (provisórios); ganham um lugar sorteado no fim. */
export const MISSION_TITLES: Record<Exclude<MissionRank, 'D'>, string[]> = {
  C: ['Limpar um ninho de goblins', 'Proteger a caravana', 'Investigar a mina abandonada', 'Capturar um ladrão foragido', 'Recuperar um relicário roubado'],
  B: ['Caçar um troll das pontes', 'Escoltar um nobre', 'Purificar o cemitério', 'Derrotar o bando de saqueadores', 'Explorar as ruínas afundadas'],
  A: ['Matar a quimera', 'Romper o cerco ao forte', 'Caçar o vampiro do vale', 'Selar a fenda arcana', 'Resgatar o príncipe sequestrado'],
  S: ['Enfrentar o dragão ancião', 'Banir o lorde demônio', 'Recuperar a coroa perdida', 'Destruir o lich da torre', 'Deter a horda das montanhas'],
};
export const MISSION_PLACES = ['na Floresta Sombria', 'no Pântano Cinzento', 'nas Colinas de Pedra', 'na Costa Partida', 'no Desfiladeiro Rubro', 'na Estrada Velha'];

/**
 * Peso de cada equipamento no sorteio do loot (pedido do usuário 2026-12-07: mais armas).
 * Quanto maior o peso, mais comum. A chance de cair um equipamento (40% na missão D) não muda,
 * só qual equipamento cai. Itens sem peso aqui valem 1.
 */
export const LOOT_WEIGHTS = { arma: 3, armadura: 1.5, escudo: 1.5, joia: 1 };
export function lootItemWeight(name: string): number {
  const n = name.toLowerCase();
  if (n.startsWith('armadura')) return LOOT_WEIGHTS.armadura;
  if (n.startsWith('escudo')) return LOOT_WEIGHTS.escudo;
  if (RANK_D_JEWELRY.includes(name)) return LOOT_WEIGHTS.joia;
  if (RANK_D_WEAPONS.includes(name)) return LOOT_WEIGHTS.arma;
  return 1;
}

/** Consumíveis do loot (os rank D de src/data/items.ts; pedido do usuário 2026-12-06). */
export const CONSUMABLES = RANK_D_CONSUMABLES;

/**
 * Itens de cada rank. Rank D: os equipamentos com regras (armas, armaduras, escudo, anéis, colares).
 * Ranks C a S ainda são provisórios, sem efeito (aparecem como "Nome (rank)").
 */
export const MISSION_ITEMS: Record<MissionRank, string[]> = {
  D: RANK_D_EQUIPMENT,
  C: ['Espada de aço', 'Cota de malha', 'Arco longo', 'Amuleto de prata', 'Botas reforçadas'],
  B: ['Machado rúnico', 'Armadura de placas', 'Cajado de cristal', 'Manto élfico', 'Elmo do guardião'],
  A: ['Lâmina flamejante', 'Escudo do bastião', 'Grimório arcano', 'Arco da tempestade', 'Coroa de mitral'],
  S: ['Espada do rei antigo', 'Armadura de escamas de dragão', 'Cetro estelar', 'Anel da eternidade', 'Capa da sombra viva'],
};
