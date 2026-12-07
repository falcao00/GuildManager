import * as Phaser from 'phaser';
import { CLASSES, RACES } from '../data/adventurers';
import { RECRUIT_COST, rankOddsFor } from '../data/recruitment';
import { effectiveStats, maxHealth } from '../systems/Adventurer';
import { msUntilNextDay } from '../systems/GameClock';
import { ensureStartingStats } from '../systems/AdventurerGenerator';
import { GameState } from '../systems/GameState';
import { adventurerCard } from '../ui/AdventurerCard';
import { adventurerPanel } from '../ui/AdventurerPanel';
import { Button } from '../ui/Button';
import { confirmDialog, toast } from '../ui/Dialog';
import { screenLayout } from '../ui/ScreenLayout';
import { COLORS, FONT, css } from '../ui/theme';

type Tab = 'candidates' | 'roster';
const ROWS_PER_PAGE = 8;

/**
 * Recrutamento: 5 candidatos por dia (somem na virada do dia) e a lista dos
 * aventureiros da guilda, com a opção de liberá-los.
 */
export class RecruitmentScene extends Phaser.Scene {
  private tab: Tab = 'candidates';
  private page = 0;

  constructor() {
    super('Recruitment');
  }

  init(data: { tab?: Tab; page?: number }) {
    this.tab = data.tab ?? 'candidates';
    this.page = data.page ?? 0;
  }

  create() {
    const state = GameState.get();
    const { guild } = state;
    const top = screenLayout(this, 'Recrutamento', `Ouro ${guild.gold}   ·   Prestígio ${guild.prestige}`);
    const { width } = this.scale;

    const tabs: [Tab, string][] = [
      ['candidates', 'Candidatos de hoje'],
      ['roster', `Seus aventureiros (${guild.adventurers.length}/${state.adventurerLimit})`],
    ];
    tabs.forEach(([id, label], i) => {
      new Button(this, width / 2 + (i === 0 ? -150 : 150), top + 10, label, () => this.scene.restart({ tab: id }), {
        width: 280,
        height: 40,
      }).setSelected(this.tab === id);
    });

    if (this.tab === 'candidates') this.showCandidates(top + 60);
    else this.showRoster(top + 60);
  }

  private showCandidates(y: number) {
    const state = GameState.get();
    const { width } = this.scale;
    const candidates = state.getCandidates();
    // Candidatos salvos por versões antigas podem não somar 15: sorteia os status deles de novo.
    if (candidates.map((c) => ensureStartingStats(c)).some(Boolean)) state.save();

    const ms = msUntilNextDay();
    const h = Math.floor(ms / 3_600_000);
    const m = Math.floor((ms % 3_600_000) / 60_000);
    const odds = Object.entries(rankOddsFor(state.guild.prestige))
      .map(([rank, p]) => `${rank} ${p}%`)
      .join(' · ');
    this.add.text(width / 2, y, `Novos candidatos em ${h}h ${String(m).padStart(2, '0')}min   ·   Chances de rank: ${odds}`, FONT.small).setOrigin(0.5);

    // Botão de debug (só no npm run dev): sorteia 5 candidatos novos na hora, sem esperar a virada do dia.
    if (import.meta.env.DEV) {
      new Button(this, width - 120, y, 'DEBUG: novos candidatos', () => {
        delete state.data.recruitment;
        state.getCandidates();
        this.scene.restart({ tab: 'candidates' });
      }, { width: 210, height: 30, fontSize: 13 });
    }

    if (!candidates.length) {
      this.add.text(width / 2, y + 180, 'Você já recrutou todos os candidatos de hoje. Volte amanhã!', FONT.body).setOrigin(0.5);
      return;
    }

    const full = state.guild.adventurers.length >= state.adventurerLimit;
    if (full) {
      this.add
        .text(width / 2, y + 360, `Dormitórios cheios (${state.adventurerLimit} aventureiros). Melhore os Dormitórios em Melhorias para recrutar mais.`, {
          ...FONT.body,
          color: css(COLORS.danger),
        })
        .setOrigin(0.5);
    }
    const cardW = 228;
    const gap = 14;
    const cardH = 280;
    const startX = width / 2 - ((cardW + gap) * candidates.length - gap) / 2 + cardW / 2;
    const cy = y + 40 + cardH / 2;
    candidates.forEach((c, i) => {
      const x = startX + i * (cardW + gap);
      adventurerCard(this, x, cy, cardW, cardH, c, 'compact');
      const cost = RECRUIT_COST[c.rank];
      const affordable = state.guild.gold >= cost;
      this.add
        .text(x, cy + 70, `${cost} de ouro`, { ...FONT.heading, fontSize: '20px', color: css(affordable ? COLORS.gold : COLORS.danger) })
        .setOrigin(0.5);
      new Button(this, x, cy + 112, 'Recrutar', () => {
        const error = state.recruit(c.id);
        if (error) return toast(this, error, COLORS.danger);
        this.scene.restart({ tab: 'candidates' });
      }, { width: cardW - 30, height: 38, primary: affordable && !full }).setEnabled(affordable && !full);
    });
  }

  private showRoster(y: number) {
    const state = GameState.get();
    const { width } = this.scale;
    const list = state.guild.adventurers;
    const pages = Math.max(1, Math.ceil(list.length / ROWS_PER_PAGE));
    this.page = Math.min(this.page, pages - 1);

    const cols = { name: 60, rank: 300, kind: 360, stats: 560, health: 820, action: 1120 };
    const headerStyle = { ...FONT.small, color: css(COLORS.gold) };
    this.add.text(cols.name, y, 'Nome', headerStyle).setOrigin(0, 0.5);
    this.add.text(cols.rank, y, 'Rank', headerStyle).setOrigin(0, 0.5);
    this.add.text(cols.kind, y, 'Classe · Raça', headerStyle).setOrigin(0, 0.5);
    this.add.text(cols.stats, y, 'For / Vel / Int', headerStyle).setOrigin(0, 0.5);
    this.add.text(cols.health, y, 'Vida', headerStyle).setOrigin(0, 0.5);
    this.add.text(width - 40, y, 'Clique num aventureiro para ver os detalhes', FONT.small).setOrigin(1, 0.5);

    list.slice(this.page * ROWS_PER_PAGE, (this.page + 1) * ROWS_PER_PAGE).forEach((a, i) => {
      const ry = y + 40 + i * 50;
      this.add
        .rectangle(width / 2, ry, width - 80, 44, i % 2 ? COLORS.bg : COLORS.panel)
        .setInteractive({ useHandCursor: true })
        .on('pointerup', () => adventurerPanel(this, a));
      const s = effectiveStats(a);
      this.add.text(cols.name, ry, a.name, FONT.body).setOrigin(0, 0.5);
      this.add.text(cols.rank, ry, a.rank, { ...FONT.body, color: css(COLORS.gold) }).setOrigin(0, 0.5);
      this.add.text(cols.kind, ry, `${CLASSES[a.classId].name} · ${RACES[a.raceId].name}`, FONT.body).setOrigin(0, 0.5);
      this.add.text(cols.stats, ry, `${s.strength} / ${s.speed} / ${s.intelligence}`, FONT.body).setOrigin(0, 0.5);
      this.add.text(cols.health, ry, `${a.health} / ${maxHealth(a)}`, FONT.body).setOrigin(0, 0.5);
      new Button(this, cols.action, ry, 'Liberar', () => {
        confirmDialog(this, {
          title: `Liberar ${a.name}?`,
          message: `${a.name} vai deixar a guilda para sempre. O ouro gasto no recrutamento não volta.`,
          confirmLabel: 'Liberar',
          onConfirm: () => {
            const error = state.release(a.id);
            if (error) return toast(this, error, COLORS.danger);
            this.scene.restart({ tab: 'roster', page: this.page });
          },
        });
      }, { width: 120, height: 34, fontSize: 16 }).setEnabled(list.length > 1);
    });

    if (list.length <= 1) {
      this.add.text(width / 2, 640, 'A guilda precisa ter pelo menos 1 aventureiro.', FONT.small).setOrigin(0.5);
    }
    if (pages > 1) {
      const go = (d: number) => this.scene.restart({ tab: 'roster', page: (this.page + d + pages) % pages });
      new Button(this, width / 2 - 80, 670, '◀', () => go(-1), { width: 44, height: 36 });
      this.add.text(width / 2, 670, `${this.page + 1} / ${pages}`, FONT.body).setOrigin(0.5);
      new Button(this, width / 2 + 80, 670, '▶', () => go(1), { width: 44, height: 36 });
    }
  }
}
