import * as Phaser from 'phaser';
import { CLASSES, RACES, RESOURCE_LABELS, XP_TO_NEXT_RANK } from '../data/adventurers';
import {
  EQUIPMENT_SLOTS, EQUIPMENT_SLOT_LABELS, effectiveStats, equipmentOf, maxHealth, maxResource, resourceType,
  modifierActive, type AdventurerData, type EquipmentSlot, type StatModifier,
} from '../systems/Adventurer';
import { formatGameDate, gameDate } from '../systems/GameClock';
import { activityLabel, GameState } from '../systems/GameState';
import { bar } from './AdventurerCard';
import { Button } from './Button';
import { toast } from './Dialog';
import { ARMOR_WEIGHT_LABELS, armorWeight, cannotEquipReason, EQUIPMENT_CATEGORY_LABELS, itemInfo, SLOT_CATEGORY } from '../data/items';
import { StatBars } from './StatBars';
import { COLORS, FONT, css } from './theme';

const RESOURCE_COLOR = { mana: 0x4a7bc9, stamina: 0x5aa05a } as const;
const SLOT_SIZE = 74;

/**
 * Painel de detalhes do aventureiro (abre ao clicar nele): status, Vida, Stamina/Mana,
 * experiência, equipamento (5 espaços), loot que está carregando e histórico de aventuras.
 */
export function adventurerPanel(scene: Phaser.Scene, adventurer: AdventurerData) {
  // Usa sempre os dados atuais da guilda (candidatos do Recrutamento não estão nela).
  const state = GameState.isLoaded() ? GameState.get() : null;
  const guildMember = state?.adventurer(adventurer.id);
  const member = !!guildMember;
  const a = guildMember ?? adventurer;
  const { width, height } = scene.scale;
  const pw = 940;
  const ph = 580;
  const left = width / 2 - pw / 2 + 30;
  const top = height / 2 - ph / 2;
  const colX = width / 2 + 10;

  const layer = scene.add.container(0, 0).setDepth(2000);
  const close = () => layer.destroy();
  const overlay = scene.add.rectangle(0, 0, width, height, 0x000000, 0.7).setOrigin(0).setInteractive();
  overlay.on('pointerup', close);
  // O painel bloqueia o clique para não fechar ao clicar dentro dele.
  const panel = scene.add.rectangle(width / 2, height / 2, pw, ph, COLORS.panel).setStrokeStyle(3, COLORS.gold).setInteractive();
  layer.add([overlay, panel]);

  // Cabeçalho
  layer.add([
    scene.add.text(left, top + 40, a.name, FONT.title).setOrigin(0, 0.5),
    scene.add.rectangle(left + pw - 110, top + 40, 56, 40, COLORS.gold),
    scene.add.text(left + pw - 110, top + 40, a.rank, { ...FONT.heading, color: css(COLORS.bg) }).setOrigin(0.5),
    scene.add.text(left, top + 82, `${CLASSES[a.classId].name} · ${RACES[a.raceId].name}`, FONT.body).setOrigin(0, 0.5),
    scene.add.text(left + pw - 60, top + 82, activityLabel(a), { ...FONT.small, color: css(a.activity ? COLORS.gold : COLORS.muted) }).setOrigin(1, 0.5),
  ]);

  // Coluna da esquerda: status e recursos
  const colW = pw / 2 - 60;
  layer.add(scene.add.text(left, top + 125, 'Status', { ...FONT.heading, fontSize: '22px' }).setOrigin(0, 0.5));
  const stats = new StatBars(scene, left, top + 165, colW - 160, 120, 32);
  stats.setStats(effectiveStats(a));
  layer.add(stats);
  const res = resourceType(a);
  const resources = scene.add.container(0, 0);
  bar(scene, resources, left, top + 275, colW, 'Vida', a.health, maxHealth(a), COLORS.danger);
  bar(scene, resources, left, top + 325, colW, RESOURCE_LABELS[res], a.resource, maxResource(a), RESOURCE_COLOR[res]);
  const next = XP_TO_NEXT_RANK[a.rank];
  if (next === null) resources.add(scene.add.text(left, top + 375, 'Rank máximo', FONT.small).setOrigin(0, 0.5));
  else bar(scene, resources, left, top + 375, colW, 'Experiência', a.xp, next, COLORS.gold);
  layer.add(resources);

  // Coluna da direita: equipamento + loot e histórico
  layer.add(scene.add.text(colX, top + 125, 'Loot carregado', { ...FONT.heading, fontSize: '22px' }).setOrigin(0, 0.5));
  const equipment = equipmentOf(a);
  // Só aventureiros da guilda equipam (candidatos do Recrutamento só mostram os espaços).
  const reopen = () => {
    layer.destroy();
    adventurerPanel(scene, a);
  };
  if (member) layer.add(scene.add.text(colX + colW, top + 125, 'Clique num espaço para equipar', FONT.small).setOrigin(1, 0.5));
  const gap = (colW - SLOT_SIZE * EQUIPMENT_SLOTS.length) / (EQUIPMENT_SLOTS.length - 1);
  EQUIPMENT_SLOTS.forEach((slot, i) => {
    const cx = colX + SLOT_SIZE / 2 + i * (SLOT_SIZE + gap);
    const cy = top + 150 + SLOT_SIZE / 2;
    const item = equipment[slot];
    const box = scene.add.rectangle(cx, cy, SLOT_SIZE, SLOT_SIZE, COLORS.bg).setStrokeStyle(2, item ? COLORS.gold : COLORS.panelLight);
    layer.add(box);
    if (member) {
      box.setInteractive({ useHandCursor: true })
        .on('pointerover', () => box.setFillStyle(COLORS.panelLight))
        .on('pointerout', () => box.setFillStyle(COLORS.bg))
        .on('pointerup', () => equipmentPicker(scene, a, slot, reopen));
    }
    if (item) {
      layer.add(scene.add.text(cx, cy, itemLabel(item.name), { ...FONT.small, color: css(COLORS.text), fontSize: '13px', align: 'center', wordWrap: { width: SLOT_SIZE - 8 } }).setOrigin(0.5));
      rankBadge(scene, layer, item.name, cx + SLOT_SIZE / 2, cy - SLOT_SIZE / 2);
    } else {
      layer.add(slotIcon(scene, slot, cx, cy));
    }
    layer.add(scene.add.text(cx, cy + SLOT_SIZE / 2 + 14, EQUIPMENT_SLOT_LABELS[slot], { ...FONT.small, fontSize: '13px' }).setOrigin(0.5));
  });

  const items = a.items ?? [];
  const bag = items.length ? items.map((it) => `${it.name}${it.quantity > 1 ? ` ×${it.quantity}` : ''}`).join(', ') : 'nada';
  layer.add(scene.add.text(colX, top + 262, `Na bolsa: ${bag}`, { ...FONT.small, color: css(COLORS.text), lineSpacing: 2, wordWrap: { width: member && items.length ? colW - 130 : colW } })
    .setOrigin(0, 0).setMaxLines(2));
  if (member && items.length) {
    // Leva o loot da bolsa para o inventário da guilda, onde dá para equipar e usar.
    layer.add(new Button(scene, colX + colW - 60, top + 272, 'Guardar', () => {
      const result = state!.stashBag(a.id);
      if (typeof result === 'string') return toast(scene, result, COLORS.danger);
      reopen();
      toast(scene, `${result} ${result === 1 ? 'item guardado' : 'itens guardados'} no inventário da guilda.`);
    }, { width: 120, height: 30, fontSize: 14 }));
  }

  layer.add(scene.add.text(colX, top + 318, 'Histórico de aventuras', { ...FONT.heading, fontSize: '22px' }).setOrigin(0, 0.5));
  const history = [...(a.history ?? [])].reverse(); // mais recente primeiro
  const foundedAt = GameState.readSave()?.foundedAt ?? Date.now();
  if (!history.length) {
    layer.add(scene.add.text(colX, top + 340, 'Nenhuma aventura ainda.', FONT.body).setOrigin(0, 0));
  } else {
    // Textos longos quebram linha dentro da coluna; mostra os registros que couberem acima do botão Fechar.
    const dateW = 112;
    const bottom = top + ph - 84;
    let y = top + 340;
    let shown = 0;
    for (const h of history) {
      const text = scene.add.text(colX + dateW, y, h.text, { ...FONT.small, fontSize: '14px', color: css(COLORS.text), wordWrap: { width: colW - dateW } });
      if (y + text.height > bottom && shown > 0) {
        text.destroy();
        break;
      }
      layer.add([scene.add.text(colX, y, formatGameDate(gameDate(foundedAt, h.at)), { ...FONT.small, fontSize: '14px', color: css(COLORS.gold) }), text]);
      y += text.height + 6;
      shown++;
    }
    const rest = history.length - shown;
    if (rest > 0) layer.add(scene.add.text(colX, y, `e mais ${rest} ${rest === 1 ? 'registro antigo' : 'registros antigos'}`, { ...FONT.small, fontSize: '13px' }));
  }

  // Efeitos de consumíveis que estão valendo e botão para usar um consumível do inventário.
  const effects = a.modifiers.filter((m) => m.source === 'buff' && modifierActive(m)).map((m) => `${m.name} (${buffTimeLeft(m)})`);
  layer.add(scene.add.text(left, top + 432, `Efeitos: ${effects.length ? effects.join(', ') : 'nenhum'}`, { ...FONT.small, color: css(COLORS.text), wordWrap: { width: colW } }).setOrigin(0, 0.5));
  if (member) layer.add(new Button(scene, left + 110, top + 482, 'Usar consumível', () => consumablePicker(scene, a, reopen), { width: 220, height: 36, fontSize: 15 }));

  layer.add(new Button(scene, width / 2, top + ph - 40, 'Fechar', close, { width: 200 }));
  return layer;
}

/** Nome do item; armaduras mostram também o tipo (Leve, Média, Pesada). */
function itemLabel(name: string, sep = '\n') {
  const weight = armorWeight(name);
  if (!weight || name.toLowerCase().includes(ARMOR_WEIGHT_LABELS[weight].toLowerCase())) return name;
  return `${name}${sep}(${ARMOR_WEIGHT_LABELS[weight]})`;
}

/** Quanto falta para um buff acabar. */
function buffTimeLeft(m: StatModifier) {
  if (m.untilMissionEnd) return 'até o fim da próxima missão';
  if (m.until === undefined) return 'sem prazo';
  const min = Math.max(1, Math.ceil((m.until - Date.now()) / 60000));
  return min >= 60 ? `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}min` : `${min} min`;
}

/** Consumíveis do inventário da guilda: clicar num usa no aventureiro. */
function consumablePicker(scene: Phaser.Scene, a: AdventurerData, onChange: () => void) {
  const state = GameState.get();
  const { width, height } = scene.scale;
  const pw = 700;
  const ph = 420;
  const top = height / 2 - ph / 2;
  const layer = scene.add.container(0, 0).setDepth(2100);
  const close = () => layer.destroy();
  const overlay = scene.add.rectangle(0, 0, width, height, 0x000000, 0.6).setOrigin(0).setInteractive();
  overlay.on('pointerup', close);
  layer.add([overlay, scene.add.rectangle(width / 2, height / 2, pw, ph, COLORS.panel).setStrokeStyle(3, COLORS.gold).setInteractive()]);
  layer.add([
    scene.add.text(width / 2, top + 36, `Usar consumível em ${a.name}`, { ...FONT.heading, fontSize: '24px' }).setOrigin(0.5),
    scene.add.text(width / 2, top + 68, 'Inventário da guilda · Consumíveis', FONT.small).setOrigin(0.5),
  ]);
  const items = state.consumables;
  const gap = 12;
  const gridW = PICK_COLS * PICK_SIZE + (PICK_COLS - 1) * gap;
  const x0 = width / 2 - gridW / 2 + PICK_SIZE / 2;
  const y0 = top + 105 + PICK_SIZE / 2;
  if (!items.length) layer.add(scene.add.text(width / 2, top + 180, 'Nenhum consumível no inventário da guilda.', { ...FONT.body, color: css(COLORS.muted) }).setOrigin(0.5));
  items.slice(0, PICK_COLS * 2).forEach((it, i) => {
    const x = x0 + (i % PICK_COLS) * (PICK_SIZE + gap);
    const y = y0 + Math.floor(i / PICK_COLS) * (PICK_SIZE + gap);
    const box = scene.add.rectangle(x, y, PICK_SIZE, PICK_SIZE, COLORS.bg).setStrokeStyle(2, COLORS.muted, 0.6).setInteractive({ useHandCursor: true });
    box.on('pointerover', () => box.setStrokeStyle(2, COLORS.gold));
    box.on('pointerout', () => box.setStrokeStyle(2, COLORS.muted, 0.6));
    box.on('pointerup', () => {
      const error = state.useConsumable(a.id, it.id);
      if (error) return toast(scene, error, COLORS.danger);
      close();
      onChange();
      toast(scene, `${a.name} usou ${it.name}.`);
    });
    layer.add([box, scene.add.text(x, y, it.name, { ...FONT.small, color: css(COLORS.text), fontSize: '14px', align: 'center', wordWrap: { width: PICK_SIZE - 8 } }).setOrigin(0.5)]);
    if (it.quantity > 1) layer.add(scene.add.text(x + PICK_SIZE / 2 - 5, y + PICK_SIZE / 2 - 3, `x${it.quantity}`, FONT.small).setOrigin(1));
    rankBadge(scene, layer, it.name, x + PICK_SIZE / 2, y - PICK_SIZE / 2);
  });
  layer.add(new Button(scene, width / 2, top + ph - 40, 'Fechar', close, { width: 200 }));
}

/** Etiqueta com o rank do item no canto do quadro (itens do catálogo). */
function rankBadge(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, name: string, right: number, top: number) {
  const rank = itemInfo(name)?.rank;
  if (!rank) return;
  layer.add([
    scene.add.rectangle(right - 2, top + 2, 20, 16, COLORS.gold).setOrigin(1, 0),
    scene.add.text(right - 12, top + 10, rank, { ...FONT.small, fontSize: '12px', color: css(COLORS.bg) }).setOrigin(0.5),
  ]);
}

const PICK_COLS = 6;
const PICK_ROWS = 3;
const PICK_SIZE = 92;

/**
 * Inventário da guilda filtrado pelo que serve no espaço clicado: clicar num item equipa;
 * o que estava no espaço volta para o inventário.
 */
function equipmentPicker(scene: Phaser.Scene, a: AdventurerData, slot: EquipmentSlot, onChange: () => void) {
  const state = GameState.get();
  const { width, height } = scene.scale;
  const pw = 700;
  const ph = 500;
  const top = height / 2 - ph / 2;
  const layer = scene.add.container(0, 0).setDepth(2100);
  const close = () => layer.destroy();
  const overlay = scene.add.rectangle(0, 0, width, height, 0x000000, 0.6).setOrigin(0).setInteractive();
  overlay.on('pointerup', close);
  const panel = scene.add.rectangle(width / 2, height / 2, pw, ph, COLORS.panel).setStrokeStyle(3, COLORS.gold).setInteractive();
  layer.add([overlay, panel]);
  const done = (error: string | null) => {
    if (error) return toast(scene, error, COLORS.danger);
    close();
    onChange();
  };

  layer.add([
    scene.add.text(width / 2, top + 36, `${EQUIPMENT_SLOT_LABELS[slot]} de ${a.name}`, { ...FONT.heading, fontSize: '24px' }).setOrigin(0.5),
    scene.add.text(width / 2, top + 68, `Inventário da guilda · ${EQUIPMENT_CATEGORY_LABELS[SLOT_CATEGORY[slot]]}`, FONT.small).setOrigin(0.5),
  ]);

  const current = equipmentOf(a)[slot];
  const left = width / 2 - pw / 2 + 40;
  layer.add(scene.add.text(left, top + 108, `Equipado agora: ${current ? itemLabel(current.name, ' ') : 'nada'}`, FONT.body).setOrigin(0, 0.5));
  if (current) {
    layer.add(new Button(scene, width / 2 + pw / 2 - 110, top + 108, 'Tirar item', () => done(state.unequipToInventory(a.id, slot)), { width: 160, height: 34, fontSize: 15 }));
  }

  const items = state.inventoryForSlot(slot);
  const gap = 12;
  const gridW = PICK_COLS * PICK_SIZE + (PICK_COLS - 1) * gap;
  const x0 = width / 2 - gridW / 2 + PICK_SIZE / 2;
  const y0 = top + 145 + PICK_SIZE / 2;
  if (!items.length) {
    layer.add(scene.add.text(width / 2, top + 240, 'Nenhum item desta categoria no inventário da guilda.', { ...FONT.body, color: css(COLORS.muted) }).setOrigin(0.5));
  }
  items.slice(0, PICK_COLS * PICK_ROWS).forEach((it, i) => {
    const x = x0 + (i % PICK_COLS) * (PICK_SIZE + gap);
    const y = y0 + Math.floor(i / PICK_COLS) * (PICK_SIZE + gap);
    // Itens que a classe não pode usar (ex.: armadura pesada para Mago) aparecem apagados.
    const forbidden = cannotEquipReason(a.classId, it.name);
    const box = scene.add.rectangle(x, y, PICK_SIZE, PICK_SIZE, COLORS.bg).setStrokeStyle(2, COLORS.muted, 0.6).setInteractive({ useHandCursor: true });
    box.on('pointerover', () => box.setStrokeStyle(2, forbidden ? COLORS.danger : COLORS.gold));
    box.on('pointerout', () => box.setStrokeStyle(2, COLORS.muted, 0.6));
    box.on('pointerup', () => (forbidden ? toast(scene, forbidden, COLORS.danger) : done(state.equipFromInventory(a.id, slot, it.id))));
    const label = scene.add.text(x, y, itemLabel(it.name), { ...FONT.small, color: css(COLORS.text), fontSize: '14px', align: 'center', wordWrap: { width: PICK_SIZE - 8 } }).setOrigin(0.5);
    if (forbidden) label.setAlpha(0.4);
    layer.add([box, label]);
    rankBadge(scene, layer, it.name, x + PICK_SIZE / 2, y - PICK_SIZE / 2);
    if (it.quantity > 1) layer.add(scene.add.text(x + PICK_SIZE / 2 - 5, y + PICK_SIZE / 2 - 3, `x${it.quantity}`, FONT.small).setOrigin(1));
  });
  if (items.length > PICK_COLS * PICK_ROWS) {
    layer.add(scene.add.text(width / 2, top + ph - 82, `e mais ${items.length - PICK_COLS * PICK_ROWS} itens`, FONT.small).setOrigin(0.5));
  }

  layer.add(new Button(scene, width / 2, top + ph - 40, 'Fechar', close, { width: 200 }));
}

/** Desenho apagado que indica o que vai em cada espaço vazio. */
function slotIcon(scene: Phaser.Scene, slot: EquipmentSlot, x: number, y: number) {
  const g = scene.add.graphics({ x, y }).setAlpha(0.45);
  const c = COLORS.muted;
  switch (slot) {
    case 'armor': // peitoral
      g.fillStyle(c).fillPoints(pts(-20, -14, -9, -20, -4, -14, 4, -14, 9, -20, 20, -14, 15, -2, 13, 20, -13, 20, -15, -2), true);
      break;
    case 'mainHand': // espada
      g.lineStyle(5, c).lineBetween(-8, 8, 16, -16);
      g.lineStyle(4, c).lineBetween(-15, 1, -1, 15).lineBetween(-9, 9, -17, 17);
      break;
    case 'offHand': // escudo
      g.fillStyle(c).fillPoints(pts(-15, -18, 15, -18, 15, 0, 0, 20, -15, 0), true);
      break;
    case 'ring':
      g.lineStyle(4, c).strokeCircle(0, 5, 12);
      g.fillStyle(c).fillCircle(0, -11, 6);
      break;
    case 'necklace':
      g.lineStyle(3, c).beginPath().arc(0, -10, 16, 0, Math.PI, false).strokePath();
      g.fillStyle(c).fillTriangle(-6, 6, 6, 6, 0, 18);
      break;
  }
  return g;
}

/** Lista de pontos a partir de pares x, y. */
const pts = (...xy: number[]) => Array.from({ length: xy.length / 2 }, (_, i) => new Phaser.Math.Vector2(xy[2 * i], xy[2 * i + 1]));
