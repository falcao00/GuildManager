import { STAT_MAX, STAT_MIN } from '../data/config';
import {
  CLASSES, RACES, RANKS, RANK_MULTIPLIER, XP_TO_NEXT_RANK,
  type ClassId, type RaceId, type Rank, type ResourceType, type Stats,
} from '../data/adventurers';

/** Algo que altera status: arma, armadura, maldição ou buff. */
export type StatModifier = {
  id: string;
  source: 'arma' | 'armadura' | 'maldicao' | 'buff';
  name: string;
  stats: Partial<Stats>;
};

/** Item que o aventureiro está carregando. Formato provisório: será detalhado quando existirem itens. */
export type HeldItem = { id: string; name: string; quantity: number };

/** Os 5 espaços de equipamento de todo aventureiro. */
export type EquipmentSlot = 'armor' | 'mainHand' | 'offHand' | 'ring' | 'necklace';

/** Ordem em que os espaços aparecem na tela. */
export const EQUIPMENT_SLOTS: EquipmentSlot[] = ['armor', 'mainHand', 'offHand', 'ring', 'necklace'];

export const EQUIPMENT_SLOT_LABELS: Record<EquipmentSlot, string> = {
  armor: 'Armadura',
  mainHand: 'Mão 1',
  offHand: 'Mão 2',
  ring: 'Anel',
  necklace: 'Colar',
};

/**
 * Item equipado. Formato provisório: será detalhado quando existirem itens.
 * As duas mãos aceitam arma, escudo, varinha, maça etc. (duas armas ou arma + escudo).
 */
export type EquippedItem = { id: string; name: string };

/** O que está em cada espaço (null = vazio). */
export type Equipment = Record<EquipmentSlot, EquippedItem | null>;

export const emptyEquipment = (): Equipment => ({ armor: null, mainHand: null, offHand: null, ring: null, necklace: null });

/** Equipamento do aventureiro; saves antigos sem o campo contam como tudo vazio. */
export const equipmentOf = (a: Pick<AdventurerData, 'equipment'>): Equipment => ({ ...emptyEquipment(), ...a.equipment });

/** Põe (ou tira, com null) um item num espaço. Retorna o que estava lá antes. */
export function equipItem(a: AdventurerData, slot: EquipmentSlot, item: EquippedItem | null): EquippedItem | null {
  const equipment = (a.equipment = equipmentOf(a));
  const previous = equipment[slot];
  equipment[slot] = item;
  return previous;
}

/** Uma entrada do histórico de aventuras (recrutamento, missões, lutas...). */
export type AdventureRecord = {
  /** Quando aconteceu (ms, hora real). */
  at: number;
  kind: 'entrada' | 'missao' | 'duelo' | 'rank' | 'treino' | 'labirinto';
  text: string;
};

/** Dados salvos de um aventureiro (JSON puro, vai para o save). */
export type AdventurerData = {
  id: string;
  name: string;
  classId: ClassId;
  raceId: RaceId;
  /** Status base sorteados na criação. Fixos: só mudam via modificadores. */
  stats: Stats;
  rank: Rank;
  xp: number;
  health: number;
  resource: number;
  modifiers: StatModifier[];
  /** Equipamento nos 5 espaços (saves antigos podem não ter: tudo vazio). */
  equipment?: Equipment;
  /** Loot que está carregando agora (saves antigos podem não ter). */
  items?: HeldItem[];
  /** Histórico de aventuras, do mais antigo para o mais novo (saves antigos podem não ter). */
  history?: AdventureRecord[];
  /** O que está fazendo agora. Sem isso, está livre no salão. */
  activity?: AdventurerActivity;
};

export type AdventurerActivity =
  | { kind: 'treino'; stat: keyof Stats; since: number; until: number }
  | { kind: 'labirinto'; since: number };

/** Adiciona um item ao loot carregado, somando a quantidade se já tiver. */
export function addHeldItem(a: AdventurerData, name: string, quantity = 1) {
  const items = (a.items ??= []);
  const existing = items.find((it) => it.name === name);
  if (existing) existing.quantity += quantity;
  else items.push({ id: crypto.randomUUID(), name, quantity });
}

/** Registra um acontecimento no histórico do aventureiro. */
export function addHistory(a: AdventurerData, kind: AdventureRecord['kind'], text: string, at = Date.now()) {
  (a.history ??= []).push({ at, kind, text });
}

export const clampStat = (v: number) => Math.max(STAT_MIN, Math.min(STAT_MAX, v));

/** Status típicos de uma classe + raça (o gerador sorteia variações em cima disso). */
export function typicalStats(classId: ClassId, raceId: RaceId): Stats {
  const c = CLASSES[classId].baseStats;
  const r = RACES[raceId].statBonus;
  return {
    strength: clampStat(c.strength + r.strength),
    speed: clampStat(c.speed + r.speed),
    intelligence: clampStat(c.intelligence + r.intelligence),
  };
}

/** Status final: base + equipamentos, maldições e buffs, sempre entre 0 e 10. */
export function effectiveStats(a: Pick<AdventurerData, 'classId' | 'raceId' | 'stats' | 'modifiers'>): Stats {
  const s = { ...(a.stats ?? typicalStats(a.classId, a.raceId)) };
  for (const m of a.modifiers) {
    s.strength += m.stats.strength ?? 0;
    s.speed += m.stats.speed ?? 0;
    s.intelligence += m.stats.intelligence ?? 0;
  }
  return { strength: clampStat(s.strength), speed: clampStat(s.speed), intelligence: clampStat(s.intelligence) };
}

export function maxHealth(a: Pick<AdventurerData, 'classId' | 'raceId' | 'rank'>): number {
  return Math.round((CLASSES[a.classId].health + RACES[a.raceId].healthBonus) * RANK_MULTIPLIER[a.rank]);
}

export function resourceType(a: Pick<AdventurerData, 'classId'>): ResourceType {
  return CLASSES[a.classId].resource;
}

export function maxResource(a: Pick<AdventurerData, 'classId' | 'rank'>): number {
  return Math.round(CLASSES[a.classId].resourceMax * RANK_MULTIPLIER[a.rank]);
}

export function createAdventurer(name: string, classId: ClassId, raceId: RaceId, stats: Stats, rank: Rank = 'D'): AdventurerData {
  const a: AdventurerData = {
    id: crypto.randomUUID(),
    name,
    classId,
    raceId,
    stats: { ...stats },
    rank,
    xp: 0,
    health: 0,
    resource: 0,
    modifiers: [],
    equipment: emptyEquipment(),
    items: [],
    history: [],
  };
  a.health = maxHealth(a);
  a.resource = maxResource(a);
  return a;
}

/** Dá experiência e sobe de rank quantas vezes for preciso. Retorna os ranks alcançados. */
export function addExperience(a: AdventurerData, amount: number): Rank[] {
  const promoted: Rank[] = [];
  a.xp += amount;
  let needed = XP_TO_NEXT_RANK[a.rank];
  while (needed !== null && a.xp >= needed) {
    a.xp -= needed;
    a.rank = RANKS[RANKS.indexOf(a.rank) + 1];
    promoted.push(a.rank);
    needed = XP_TO_NEXT_RANK[a.rank];
  }
  if (needed === null) a.xp = 0;
  for (const r of promoted) addHistory(a, 'rank', `Subiu para o rank ${r}`);
  if (promoted.length) {
    a.health = maxHealth(a);
    a.resource = maxResource(a);
  }
  return promoted;
}
