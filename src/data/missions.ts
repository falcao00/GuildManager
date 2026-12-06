/**
 * Regras das Missões (do usuário, 2026-12). Ouro, prestígio e loot são do usuário;
 * energia, duração, XP, o ouro da missão S e as listas de itens são padrões e podem mudar.
 */
import type { Rank } from './adventurers';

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
  energy: number;
  durationMs: number;
  xp: number;
};

const H = 60 * 60 * 1000;

export const MISSION_RULES: Record<MissionRank, MissionRankDef> = {
  D: {
    gold: [10, 30],
    prestige: [0, 100],
    consumables: [{ count: 1, chance: 1 }],
    items: [{ rank: 'D', chance: 0.4 }],
    energy: 10,
    durationMs: 1 * H,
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
    energy: 15,
    durationMs: 2 * H,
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
    energy: 20,
    durationMs: 4 * H,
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
    energy: 25,
    durationMs: 6 * H,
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
    energy: 30,
    durationMs: 8 * H,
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

/** Nomes das missões (provisórios). {lugar} é trocado por um lugar sorteado. */
export const MISSION_TITLES: Record<MissionRank, string[]> = {
  D: ['Caçar ratos gigantes', 'Escoltar um mercador', 'Colher ervas raras', 'Espantar lobos da fazenda', 'Entregar uma carta selada'],
  C: ['Limpar um ninho de goblins', 'Proteger a caravana', 'Investigar a mina abandonada', 'Capturar um ladrão foragido', 'Recuperar um relicário roubado'],
  B: ['Caçar um troll das pontes', 'Escoltar um nobre', 'Purificar o cemitério', 'Derrotar o bando de saqueadores', 'Explorar as ruínas afundadas'],
  A: ['Matar a quimera', 'Romper o cerco ao forte', 'Caçar o vampiro do vale', 'Selar a fenda arcana', 'Resgatar o príncipe sequestrado'],
  S: ['Enfrentar o dragão ancião', 'Banir o lorde demônio', 'Recuperar a coroa perdida', 'Destruir o lich da torre', 'Deter a horda das montanhas'],
};
export const MISSION_PLACES = ['na Floresta Sombria', 'no Pântano Cinzento', 'nas Colinas de Pedra', 'na Costa Partida', 'no Desfiladeiro Rubro', 'na Estrada Velha'];

/** Consumíveis provisórios. */
export const CONSUMABLES = ['Poção de vida', 'Poção de mana', 'Tônico de stamina', 'Antídoto', 'Bandagem', 'Pão de viagem', 'Elixir menor'];

/** Itens provisórios de cada rank (aparecem como "Nome (rank)"). */
export const MISSION_ITEMS: Record<MissionRank, string[]> = {
  D: ['Adaga de ferro', 'Escudo de madeira', 'Capuz de couro', 'Cajado simples', 'Anel de cobre'],
  C: ['Espada de aço', 'Cota de malha', 'Arco longo', 'Amuleto de prata', 'Botas reforçadas'],
  B: ['Machado rúnico', 'Armadura de placas', 'Cajado de cristal', 'Manto élfico', 'Elmo do guardião'],
  A: ['Lâmina flamejante', 'Escudo do bastião', 'Grimório arcano', 'Arco da tempestade', 'Coroa de mitral'],
  S: ['Espada do rei antigo', 'Armadura de escamas de dragão', 'Cetro estelar', 'Anel da eternidade', 'Capa da sombra viva'],
};
