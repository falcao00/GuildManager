import * as Phaser from 'phaser';
import { CLASSES } from '../data/adventurers';
import { canTakeMission, MISSION_RULES, type MissionRank } from '../data/missions';
import { activityLabel, formatDuration, GameState, type MissionData } from '../systems/GameState';
import { msUntilNextDay } from '../systems/GameClock';
import { Button } from '../ui/Button';
import { toast } from '../ui/Dialog';
import { screenLayout } from '../ui/ScreenLayout';
import { COLORS, FONT, css } from '../ui/theme';

type SceneData = { page?: number; selected?: string; pickPage?: number; pickedId?: string };

/** Uma linha da lista: missão de hoje ou missão de um dia anterior que ainda não foi concluída. */
type Row = { id: string; rank: MissionRank; title: string; status: MissionData['status']; adventurerId?: string; old?: boolean };

const ROWS_PER_PAGE = 7;
const PICKS_PER_PAGE = 4;

/**
 * Missões: o quadro do dia troca à meia-noite (Brasília). Cada missão é feita por um aventureiro
 * de rank igual ou maior que o dela, custa energia e leva um tempo real; ao concluir, rende ouro,
 * prestígio, XP, consumíveis e itens.
 */
export class MissionsScene extends Phaser.Scene {
  private d: SceneData = {};

  constructor() {
    super('Missions');
  }

  init(data: SceneData) {
    this.d = { ...data };
  }

  create() {
    const state = GameState.get();
    const top = screenLayout(this, 'Missões', `${state.missionSlots} missões por dia (Quadro de Missões) · novo quadro em ${formatDuration(msUntilNextDay())}`);
    const restart = (d: SceneData = {}) => this.scene.restart({ ...this.d, ...d });

    const rows: Row[] = state.getMissions().map((m) => ({ ...m }));
    for (const a of state.guild.adventurers) {
      const act = a.activity;
      if (act?.kind === 'missao' && !rows.some((r) => r.id === act.missionId))
        rows.push({ id: act.missionId, rank: act.rank, title: act.title, status: 'andamento', adventurerId: a.id, old: true });
    }

    // ---------- Lista de missões ----------
    const lx = 40;
    const lw = 660;
    const pages = Math.max(1, Math.ceil(rows.length / ROWS_PER_PAGE));
    const page = Math.min(this.d.page ?? 0, pages - 1);
    this.add.text(lx, top + 10, 'Quadro de hoje (clique para ver)', { ...FONT.small, color: css(COLORS.gold) }).setOrigin(0, 0.5);
    rows.slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE).forEach((r, i) => {
      const y = top + 52 + i * 56;
      const selected = r.id === this.d.selected;
      const done = r.status === 'concluida';
      this.add
        .rectangle(lx + lw / 2, y, lw, 50, selected ? COLORS.panelLight : COLORS.panel)
        .setStrokeStyle(2, COLORS.gold, selected ? 1 : 0.2)
        .setInteractive({ useHandCursor: true })
        .on('pointerup', () => restart({ selected: r.id, pickPage: 0, pickedId: undefined }));
      this.add.text(lx + 30, y, r.rank, { ...FONT.heading, color: css(done ? COLORS.muted : COLORS.gold) }).setOrigin(0.5);
      this.add.text(lx + 60, y, r.title, { ...FONT.body, fontSize: '16px', color: css(done ? COLORS.muted : COLORS.text) }).setOrigin(0, 0.5);
      this.add
        .text(lx + lw - 14, y, this.rowStatus(r), { ...FONT.small, fontSize: '13px', color: css(r.status === 'andamento' ? COLORS.gold : COLORS.muted) })
        .setOrigin(1, 0.5);
    });
    if (pages > 1) {
      const py = top + 52 + ROWS_PER_PAGE * 56;
      const cx = lx + lw / 2;
      new Button(this, cx - 80, py, '◀', () => restart({ page: (page - 1 + pages) % pages }), { width: 44, height: 36 });
      this.add.text(cx, py, `${page + 1} / ${pages}`, FONT.body).setOrigin(0.5);
      new Button(this, cx + 80, py, '▶', () => restart({ page: (page + 1) % pages }), { width: 44, height: 36 });
    }

    // ---------- Painel da missão escolhida ----------
    const px = 1000;
    const pw = 480;
    const ph = 520;
    const py = top + ph / 2 - 10;
    const t = py - ph / 2;
    this.add.rectangle(px, py, pw, ph, COLORS.panel).setStrokeStyle(2, COLORS.gold, 0.5);
    const row = rows.find((r) => r.id === this.d.selected);
    if (!row) {
      this.add
        .text(px, py, 'Escolha uma missão no quadro.\n\nAventureiros só fazem missões\ndo próprio rank ou abaixo.', { ...FONT.body, align: 'center' })
        .setOrigin(0.5);
      return;
    }
    const rules = MISSION_RULES[row.rank];
    this.add.text(px, t + 28, `Missão rank ${row.rank}`, FONT.heading).setOrigin(0.5);
    this.add.text(px, t + 62, row.title, { ...FONT.body, align: 'center', wordWrap: { width: pw - 40 } }).setOrigin(0.5);
    this.add
      .text(px - pw / 2 + 24, t + 92, this.rewardText(row.rank), { ...FONT.small, fontSize: '14px', lineSpacing: 4, wordWrap: { width: pw - 48 } })
      .setOrigin(0, 0);

    const body = t + 225;
    if (row.status === 'concluida') {
      this.add.text(px, body + 80, 'Missão concluída hoje.', FONT.body).setOrigin(0.5);
      return;
    }
    if (row.status === 'andamento') {
      const a = row.adventurerId ? state.adventurer(row.adventurerId) : undefined;
      if (!a || a.activity?.kind !== 'missao') return;
      const act = a.activity;
      this.add.text(px, body + 30, `${a.name} (${a.rank}) está nesta missão.`, FONT.body).setOrigin(0.5);
      const status = this.add.text(px, body + 70, '', FONT.body).setOrigin(0.5);
      const refresh = () => status.setText(Date.now() >= act.until ? 'Missão terminada!' : `Falta ${formatDuration(act.until - Date.now())}`);
      refresh();
      this.time.addEvent({ delay: 30_000, loop: true, callback: refresh });
      if (Date.now() >= act.until) {
        new Button(this, px, body + 140, 'Concluir missão', () => {
          const result = state.finishMission(a.id);
          if (typeof result === 'string') return toast(this, result, COLORS.danger);
          const loot = [...result.consumables, ...result.items];
          const rank = result.promoted.length ? ` Subiu para o rank ${result.promoted[result.promoted.length - 1]}!` : '';
          toast(this, `+${result.gold} ouro, +${result.prestige} prestígio${loot.length ? `, ${loot.join(', ')}` : ''}.${rank}`, COLORS.gold);
          this.time.delayedCall(2500, () => restart());
        }, { width: 300, primary: true });
      }
      return;
    }

    // Aberta: escolher quem vai.
    const eligible = state.guild.adventurers.filter((a) => !a.activity && canTakeMission(a.rank, row.rank));
    const higherBusy = state.guild.adventurers.filter((a) => a.activity && canTakeMission(a.rank, row.rank)).length;
    if (!eligible.length) {
      const msg = higherBusy
        ? `Quem pode fazer esta missão está ocupado.\n(${state.guild.adventurers.filter((a) => a.activity && canTakeMission(a.rank, row.rank)).map((a) => `${a.name}: ${activityLabel(a)}`).join('\n')})`
        : `Nenhum aventureiro rank ${row.rank} ou acima na guilda.`;
      this.add.text(px, body + 80, msg, { ...FONT.small, align: 'center', wordWrap: { width: pw - 40 } }).setOrigin(0.5);
      return;
    }
    this.add.text(px, body + 5, 'Quem vai?', { ...FONT.small, color: css(COLORS.gold) }).setOrigin(0.5);
    const pickPages = Math.ceil(eligible.length / PICKS_PER_PAGE);
    const pickPage = Math.min(this.d.pickPage ?? 0, pickPages - 1);
    eligible.slice(pickPage * PICKS_PER_PAGE, (pickPage + 1) * PICKS_PER_PAGE).forEach((a, i) => {
      new Button(this, px, body + 40 + i * 46, `${a.name}  ·  ${a.rank} ${CLASSES[a.classId].name}`, () => restart({ pickedId: a.id }), {
        width: 360,
        height: 40,
        fontSize: 16,
      }).setSelected(a.id === this.d.pickedId);
    });
    if (pickPages > 1) {
      const y = body + 40 + PICKS_PER_PAGE * 46 - 6;
      new Button(this, px - 60, y, '◀', () => restart({ pickPage: (pickPage - 1 + pickPages) % pickPages }), { width: 40, height: 30 });
      this.add.text(px, y, `${pickPage + 1} / ${pickPages}`, FONT.small).setOrigin(0.5);
      new Button(this, px + 60, y, '▶', () => restart({ pickPage: (pickPage + 1) % pickPages }), { width: 40, height: 30 });
    }
    const picked = eligible.find((a) => a.id === this.d.pickedId);
    new Button(this, px, t + ph - 36, `Enviar (${rules.energy} energia · ${formatDuration(rules.durationMs)})`, () => {
      if (!picked) return toast(this, 'Escolha quem vai para a missão.', COLORS.danger);
      const error = state.startMission(row.id, picked.id);
      if (error) return toast(this, error, COLORS.danger);
      toast(this, `${picked.name} partiu para a missão!`, COLORS.gold);
      restart({ pickedId: undefined });
    }, { width: 360, primary: true }).setEnabled(!!picked);
  }

  private rowStatus(r: Row) {
    if (r.status === 'concluida') return 'Concluída';
    if (r.status === 'aberta') return `${MISSION_RULES[r.rank].energy} energia · ${formatDuration(MISSION_RULES[r.rank].durationMs)}`;
    const a = r.adventurerId ? GameState.get().adventurer(r.adventurerId) : undefined;
    const act = a?.activity;
    const when = act?.kind === 'missao' ? (Date.now() >= act.until ? 'pronta' : `falta ${formatDuration(act.until - Date.now())}`) : '';
    return `${r.old ? 'De outro dia · ' : ''}${a?.name ?? '?'} · ${when}`;
  }

  private rewardText(rank: MissionRank) {
    const r = MISSION_RULES[rank];
    const pct = (c: number) => `${Math.round(c * 100)}%`;
    const consumables =
      r.consumables.length === 1 && r.consumables[0].chance === 1
        ? `${r.consumables[0].count}`
        : r.consumables.map((c) => `${c.count} (${pct(c.chance)})`).join(', ');
    const items = r.items.map((i) => `1 item rank ${i.rank} (${pct(i.chance)})`).join(', ');
    return [
      `Ouro: ${r.gold[0]} a ${r.gold[1]}    Prestígio: ${r.prestige[0]} a ${r.prestige[1]}`,
      `Consumíveis: ${consumables}`,
      `Itens: ${items}`,
      `Experiência: ${r.xp} XP    Custo: ${r.energy} energia · ${formatDuration(r.durationMs)}`,
      `Aceita rank ${rank} ou acima`,
    ].join('\n');
  }
}
