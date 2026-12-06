/** Categorias de equipamento e que tipo de item vai em cada espaço do aventureiro. */
import type { EquipmentSlot } from '../systems/Adventurer';
import { CLASSES, type ClassId, type Rank, type Stats } from './adventurers';

export type EquipmentCategory = 'armor' | 'hand' | 'ring' | 'necklace';

export const EQUIPMENT_CATEGORY_LABELS: Record<EquipmentCategory, string> = {
  armor: 'Armaduras',
  hand: 'Armas e escudos',
  ring: 'Anéis',
  necklace: 'Colares',
};

/** Categoria aceita por cada espaço. As duas mãos aceitam armas, escudos, varinhas, maças etc. */
export const SLOT_CATEGORY: Record<EquipmentSlot, EquipmentCategory> = {
  armor: 'armor',
  mainHand: 'hand',
  offHand: 'hand',
  ring: 'ring',
  necklace: 'necklace',
};

/**
 * Palavras que identificam a categoria pelo nome do item (provisório, até existir uma
 * tabela de itens de verdade). Itens como elmo, botas, capa e capuz não vão nos 5 espaços.
 */
const CATEGORY_WORDS: Record<EquipmentCategory, string[]> = {
  armor: ['armadura', 'cota de', 'peitoral', 'couraça', 'gibão', 'brunea'],
  hand: [
    'adaga', 'espada', 'lâmina', 'machado', 'maça', 'martelo', 'lança', 'arco', 'besta', 'cajado', 'varinha',
    'cetro', 'grimório', 'escudo', 'punhal', 'clava', 'foice', 'tomo',
  ],
  ring: ['anel'],
  necklace: ['colar', 'amuleto', 'pingente', 'medalhão', 'talismã'],
};

/** Categoria de equipamento do item pelo nome, ou null se ele não pode ser equipado. */
export function equipmentCategory(name: string): EquipmentCategory | null {
  const n = name.toLowerCase();
  for (const [cat, words] of Object.entries(CATEGORY_WORDS) as [EquipmentCategory, string[]][]) {
    if (words.some((w) => n.startsWith(w) || n.includes(' ' + w))) return cat;
  }
  return null;
}

// ---------- Armaduras (regras do usuário, 2026-12-06) ----------

export type ArmorWeight = 'leve' | 'media' | 'pesada';

export const ARMOR_WEIGHT_LABELS: Record<ArmorWeight, string> = { leve: 'Leve', media: 'Média', pesada: 'Pesada' };

/** Quanto cada tipo de armadura tira de cada golpe recebido. */
export const ARMOR_REDUCTION: Record<ArmorWeight, number> = { leve: 1, media: 2, pesada: 3 };

/**
 * Tipos de armadura que cada classe pode vestir. Guerreiro e Clérigo: qualquer uma; Mago: só leve
 * (regras do usuário). Ladino: leve e média (padrão escolhido por Claude, o usuário pode mudar).
 */
export const CLASS_ARMOR: Record<ClassId, ArmorWeight[]> = {
  guerreiro: ['leve', 'media', 'pesada'],
  clerigo: ['leve', 'media', 'pesada'],
  ladino: ['leve', 'media'],
  mago: ['leve'],
};

/** Palavras que dizem o tipo da armadura pelo nome (provisório). Sem nenhuma, conta como média. */
const ARMOR_WEIGHT_WORDS: [ArmorWeight, string[]][] = [
  ['leve', ['leve', 'couro', 'gibão', 'acolchoad', 'tecido']],
  ['pesada', ['pesada', 'placas', 'couraça', 'bastião']],
  ['media', ['média', 'media', 'malha', 'escamas', 'brunea']],
];

/** Tipo da armadura pelo nome, ou null se o item não é armadura. */
export function armorWeight(name: string): ArmorWeight | null {
  if (equipmentCategory(name) !== 'armor') return null;
  const n = name.toLowerCase();
  return ARMOR_WEIGHT_WORDS.find(([, words]) => words.some((w) => n.includes(w)))?.[0] ?? 'media';
}

// ---------- Armas e escudos (regras do usuário, 2026-12-06) ----------

/** Dados de um item conhecido. damage = dano a mais por golpe; reduction = dano a menos em cada golpe recebido. */
export type ItemInfo = {
  rank: Rank;
  damage?: number;
  reduction?: number;
  shield?: boolean;
  /** Pontos a mais nos status (anéis). */
  stats?: Partial<Stats>;
  /** Vida, Stamina ou Mana máximas a mais (anéis). */
  health?: number;
  stamina?: number;
  mana?: number;
  /** Colares: chance a mais de ataque duplo (0,05 = +5%). */
  doubleAttack?: number;
  /** Colares: Vida recuperada a cada golpe que acerta. */
  lifeOnHit?: number;
  /** Colares: dano devolvido a quem bate, a cada golpe recebido. */
  thorns?: number;
  /** Colares: XP a mais (0,1 = +10%). */
  xpBonus?: number;
  /** Colares: ouro a mais nas missões (0,1 = +10%). */
  missionGoldBonus?: number;
  /** Consumível: o que faz ao ser usado num aventureiro (some do inventário). */
  consumable?: ConsumableEffect;
};

/** Efeito de um consumível. Vida/Stamina/Mana voltam na hora; buff soma status por um tempo. */
export type ConsumableEffect = {
  health?: number;
  stamina?: number;
  mana?: number;
  buff?: { stats: Partial<Stats>; durationMs?: number; untilMissionEnd?: boolean };
};

const TWO_HOURS = 2 * 60 * 60 * 1000;

/** Itens com regras definidas, pelo nome em minúsculas. Todos são rank D por enquanto. */
export const ITEM_CATALOG: Record<string, ItemInfo> = {
  'espada curta': { rank: 'D', damage: 1 },
  'espada longa': { rank: 'D', damage: 2 },
  'maça': { rank: 'D', damage: 2 },
  'varinha simples': { rank: 'D', damage: 1 },
  'varinha complexa': { rank: 'D', damage: 2 },
  'adaga': { rank: 'D', damage: 1 },
  'escudo grande': { rank: 'D', reduction: 2, shield: true },
  // Anéis (regras do usuário, 2026-12-06). Rank D é padrão de Claude.
  'anel de rubi': { rank: 'D', health: 20 },
  'anel de esmeralda': { rank: 'D', stamina: 20 },
  'anel de turmalina': { rank: 'D', mana: 20 },
  'anel de safira': { rank: 'D', stats: { intelligence: 1 } },
  'anel de âmbar': { rank: 'D', stats: { strength: 1 } },
  'anel de mox': { rank: 'D', stats: { speed: 1 } },
  // Colares (regras do usuário, 2026-12-06). Rank D é padrão de Claude.
  'amuleto da fúria': { rank: 'D', doubleAttack: 0.05 },
  'colar do sangue': { rank: 'D', lifeOnHit: 2 },
  'pingente de espinhos': { rank: 'D', thorns: 1 },
  'colar do herói': { rank: 'D', xpBonus: 0.1 },
  'medalhão do mercador': { rank: 'D', missionGoldBonus: 0.1 },
  // Consumíveis (regras do usuário, 2026-12-06). Rank D é padrão de Claude.
  'poção de vida': { rank: 'D', consumable: { health: 30 } },
  'poção de stamina': { rank: 'D', consumable: { stamina: 30 } },
  'poção de mana': { rank: 'D', consumable: { mana: 30 } },
  'tônico da força': { rank: 'D', consumable: { buff: { stats: { strength: 1 }, untilMissionEnd: true } } },
  'elixir da agilidade': { rank: 'D', consumable: { buff: { stats: { speed: 1 }, durationMs: TWO_HOURS } } },
  'chá do sábio': { rank: 'D', consumable: { buff: { stats: { intelligence: 1 }, durationMs: TWO_HOURS } } },
  'armadura leve': { rank: 'D' },
  'armadura média': { rank: 'D' },
  'armadura pesada': { rank: 'D' },
};

export const itemInfo = (name: string): ItemInfo | undefined => ITEM_CATALOG[name.toLowerCase()];

/** Tipos de item de mão, para saber que classe pode usar. */
export type WeaponKind = 'espadaCurta' | 'espadaLonga' | 'maca' | 'varinha' | 'adaga' | 'escudo';

/** Tipo pelo nome (a ordem importa: "espada curta" antes de "espada"). */
const WEAPON_KIND_WORDS: [WeaponKind, string[]][] = [
  ['espadaCurta', ['espada curta']],
  ['espadaLonga', ['espada']],
  ['maca', ['maça']],
  ['varinha', ['varinha']],
  ['adaga', ['adaga', 'punhal']],
  ['escudo', ['escudo']],
];

export function weaponKind(name: string): WeaponKind | null {
  const n = name.toLowerCase();
  return WEAPON_KIND_WORDS.find(([, words]) => words.some((w) => n.includes(w)))?.[0] ?? null;
}

/**
 * O que cada classe pode usar nas mãos (regras do usuário, 2026-12-06): Guerreiro espadas (1 ou 2) ou
 * espada + escudo; Clérigo maça e escudo; Ladino espada curta (1 ou 2); Mago só varinhas.
 * Adaga: Ladino (padrão escolhido por Claude, o usuário pode mudar).
 */
export const CLASS_WEAPONS: Record<ClassId, { kinds: WeaponKind[]; label: string }> = {
  guerreiro: { kinds: ['espadaCurta', 'espadaLonga', 'escudo'], label: 'espadas e escudo' },
  clerigo: { kinds: ['maca', 'escudo'], label: 'maça e escudo' },
  ladino: { kinds: ['espadaCurta', 'adaga'], label: 'espada curta e adaga' },
  mago: { kinds: ['varinha'], label: 'varinhas' },
};

/** Soma um efeito numérico de todos os itens equipados. */
export function equippedTotal(equipment: Partial<Record<string, { name: string } | null>> | undefined, key: 'doubleAttack' | 'lifeOnHit' | 'thorns' | 'xpBonus' | 'missionGoldBonus'): number {
  return Object.values(equipment ?? {}).reduce((sum, it) => sum + ((it && itemInfo(it.name)?.[key]) || 0), 0);
}

/** Escudos ocupam uma mão; só dá para usar um. */
export const isShield = (name: string) => itemInfo(name)?.shield ?? name.toLowerCase().includes('escudo');

/** Por que a classe não pode equipar o item, ou null se pode. */
export function cannotEquipReason(classId: ClassId, name: string): string | null {
  if (equipmentCategory(name) === 'hand') {
    const kind = weaponKind(name);
    if (!kind) return 'Nenhuma classe usa este item por enquanto.';
    if (!CLASS_WEAPONS[classId].kinds.includes(kind)) return `${CLASSES[classId].name} só usa ${CLASS_WEAPONS[classId].label}.`;
  }
  // Anel de Stamina não serve para quem usa Mana, e vice-versa.
  const info = itemInfo(name);
  const res = CLASSES[classId].resource;
  if (info?.stamina && res !== 'stamina') return `${CLASSES[classId].name} usa Mana, não Stamina.`;
  if (info?.mana && res !== 'mana') return `${CLASSES[classId].name} usa Stamina, não Mana.`;
  const weight = armorWeight(name);
  if (!weight || CLASS_ARMOR[classId].includes(weight)) return null;
  const allowed = CLASS_ARMOR[classId].map((w) => ARMOR_WEIGHT_LABELS[w].toLowerCase()).join(' e ');
  return `${CLASSES[classId].name} só usa armadura ${allowed}.`;
}

/** Equipamentos rank D com regras (nomes como aparecem no jogo). Usados no loot das missões rank D. */
export const RANK_D_WEAPONS = [
  'Armadura leve', 'Armadura média', 'Armadura pesada', 'Espada curta', 'Espada longa', 'Maça', 'Adaga', 'Varinha simples', 'Varinha complexa', 'Escudo grande',
];
export const RANK_D_JEWELRY = [
  'Anel de Rubi', 'Anel de Esmeralda', 'Anel de Turmalina', 'Anel de Safira', 'Anel de Âmbar', 'Anel de Mox',
  'Amuleto da Fúria', 'Colar do Sangue', 'Pingente de Espinhos', 'Colar do Herói', 'Medalhão do Mercador',
];
export const RANK_D_EQUIPMENT = [...RANK_D_WEAPONS, ...RANK_D_JEWELRY];
/** Consumíveis rank D. Usados no loot de todas as missões. */
export const RANK_D_CONSUMABLES = ['Poção de Vida', 'Poção de Stamina', 'Poção de Mana', 'Tônico da Força', 'Elixir da Agilidade', 'Chá do Sábio'];

/** Itens de teste para os botões de debug do Inventário (só no npm run dev). Três grupos para caber nos 16 espaços. */
export const DEBUG_EQUIPMENT: { label: string; items: string[] }[] = [
  { label: 'armas', items: RANK_D_WEAPONS },
  { label: 'joias', items: RANK_D_JEWELRY },
  { label: 'consumíveis', items: RANK_D_CONSUMABLES },
];
