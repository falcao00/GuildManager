import * as Phaser from 'phaser';
import { CLASSES, RACES, RESOURCE_LABELS, XP_TO_NEXT_RANK } from '../data/adventurers';
import {
  EQUIPMENT_SLOTS, EQUIPMENT_SLOT_LABELS, effectiveStats, equipmentOf, maxHealth, maxResource, resourceType,
  type AdventurerData, type EquipmentSlot,
} from '../systems/Adventurer';
import { formatGameDate, gameDate } from '../systems/GameClock';
import { activityLabel, GameState } from '../systems/GameState';
import { bar } from './AdventurerCard';
import { Button } from './Button';
import { StatBars } from './StatBars';
import { COLORS, FONT, css } from './theme';

const RESOURCE_COLOR = { mana: 0x4a7bc9, stamina: 0x5aa05a } as const;
const MAX_HISTORY_LINES = 5;
const SLOT_SIZE = 74;

/**
 * Painel de detalhes do aventureiro (abre ao clicar nele): status, Vida, Stamina/Mana,
 * experiência, equipamento (5 espaços), loot que está carregando e histórico de aventuras.
 */
export function adventurerPanel(scene: Phaser.Scene, a: AdventurerData) {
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
  const gap = (colW - SLOT_SIZE * EQUIPMENT_SLOTS.length) / (EQUIPMENT_SLOTS.length - 1);
  EQUIPMENT_SLOTS.forEach((slot, i) => {
    const cx = colX + SLOT_SIZE / 2 + i * (SLOT_SIZE + gap);
    const cy = top + 150 + SLOT_SIZE / 2;
    const item = equipment[slot];
    layer.add(scene.add.rectangle(cx, cy, SLOT_SIZE, SLOT_SIZE, COLORS.bg).setStrokeStyle(2, item ? COLORS.gold : COLORS.panelLight));
    if (item) {
      layer.add(scene.add.text(cx, cy, item.name, { ...FONT.small, color: css(COLORS.text), fontSize: '13px', align: 'center', wordWrap: { width: SLOT_SIZE - 8 } }).setOrigin(0.5));
    } else {
      layer.add(slotIcon(scene, slot, cx, cy));
    }
    layer.add(scene.add.text(cx, cy + SLOT_SIZE / 2 + 14, EQUIPMENT_SLOT_LABELS[slot], { ...FONT.small, fontSize: '13px' }).setOrigin(0.5));
  });

  const items = a.items ?? [];
  const bag = items.length ? items.map((it) => `${it.name}${it.quantity > 1 ? ` ×${it.quantity}` : ''}`).join(', ') : 'nada';
  layer.add(scene.add.text(colX, top + 262, `Na bolsa: ${bag}`, { ...FONT.small, color: css(COLORS.text), lineSpacing: 2, wordWrap: { width: colW } })
    .setOrigin(0, 0).setMaxLines(2));

  layer.add(scene.add.text(colX, top + 330, 'Histórico de aventuras', { ...FONT.heading, fontSize: '22px' }).setOrigin(0, 0.5));
  const history = [...(a.history ?? [])].reverse(); // mais recente primeiro
  const foundedAt = GameState.readSave()?.foundedAt ?? Date.now();
  if (!history.length) {
    layer.add(scene.add.text(colX, top + 355, 'Nenhuma aventura ainda.', FONT.body).setOrigin(0, 0));
  } else {
    history.slice(0, MAX_HISTORY_LINES).forEach((h, i) => {
      const y = top + 365 + i * 26;
      layer.add([
        scene.add.text(colX, y, formatGameDate(gameDate(foundedAt, h.at)), { ...FONT.small, color: css(COLORS.gold) }).setOrigin(0, 0.5),
        scene.add.text(colX + 130, y, h.text, { ...FONT.small, color: css(COLORS.text) }).setOrigin(0, 0.5),
      ]);
    });
    if (history.length > MAX_HISTORY_LINES) {
      layer.add(scene.add.text(colX, top + 365 + MAX_HISTORY_LINES * 26, `e mais ${history.length - MAX_HISTORY_LINES} registros antigos`, FONT.small).setOrigin(0, 0.5));
    }
  }

  layer.add(new Button(scene, width / 2, top + ph - 40, 'Fechar', close, { width: 200 }));
  return layer;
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
