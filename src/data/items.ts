/** Categorias de equipamento e que tipo de item vai em cada espaço do aventureiro. */
import type { EquipmentSlot } from '../systems/Adventurer';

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

/** Itens de teste para o botão de debug do Inventário (só no npm run dev). */
export const DEBUG_EQUIPMENT = [
  'Armadura de couro', 'Cota de malha', 'Espada curta', 'Adaga de ferro', 'Escudo de madeira',
  'Varinha de freixo', 'Maça de bronze', 'Anel de cobre', 'Anel de prata', 'Colar de dentes', 'Amuleto de prata',
];
