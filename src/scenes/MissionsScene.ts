import * as Phaser from 'phaser';
import { CLASSES } from '../data/adventurers';
import { missionLog } from '../data/missionLog';
import { canTakeMission, MISSION_RULES } from '../data/missions';
import { formatDuration, GameState, type MissionData, type MissionReward } from '../systems/GameState';
import { msUntilNextDay } from '../systems/GameClock';
import { Button } from '../ui/Button';
import { toast } from '../ui/Dialog';
import { screenLayout } from '../ui/ScreenLayout';
import { COLORS, FONT, css } from '../ui/theme';

type SceneData = { page?: number; selected?: string; pickPage?: number; picked?: string[] };

/** Uma linha da lista: missão de hoje ou missão de um dia anterior que ainda não foi concluída. */
type Row = Omit<MissionData, 'partySize' | 'durationMs' | 'gold' | 'energy'> &
  Partial<Pick<MissionData, 'partySize' | 'durationMs' | 'gold' | 'energy' | 'prestige'>> & { old?: boolean };

const ROWS_PER_PAGE = 7;
const PICKS_PER_PAGE = 4;

const partyLabel = (n?: number) => (n === undefined ? '' : n === 1 ? 'Solo' : `Grupo de ${n}`);

/**
 * Missões: o quadro do dia troca à meia-noite (Brasília). Cada missão pede de 1 a 3 aventureiros
 * de rank igual ou maior que o dela, dura de 20 min a 8 h e custa energia; quanto mais longa, mais
 * ouro e mais energia. Ao concluir, rende ouro, prestígio e, para cada membro, XP, consumíveis e itens.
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
        rows.push({
          id: act.missionId,
          rank: act.rank,
          title: act.title,
          status: 'andamento',
          adventurerIds: act.partyIds ?? [a.id],
          gold: act.gold,
          prestige: act.prestige,
          partySize: act.partyIds?.length,
          durationMs: act.until - act.since,
          old: true,
        });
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
        .on('pointerup', () => restart({ selected: r.id, pickPage: 0, picked: [] }));
      this.add.text(lx + 30, y, r.rank, { ...FONT.heading, color: css(done ? COLORS.muted : COLORS.gold) }).setOrigin(0.5);
      this.add.text(lx + 60, y - 10, r.title, { ...FONT.body, fontSize: '16px', color: css(done ? COLORS.muted : COLORS.text) }).setOrigin(0, 0.5);
      const info = [partyLabel(r.partySize), r.durationMs !== undefined ? formatDuration(r.durationMs) : '', r.gold !== undefined ? `${r.gold} de ouro` : '']
        .filter(Boolean)
        .join(' · ');
      this.add.text(lx + 60, y + 12, info, { ...FONT.small, fontSize: '13px' }).setOrigin(0, 0.5);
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
    this.add.text(px, t + 26, `Missão rank ${row.rank}`, FONT.heading).setOrigin(0.5);
    this.add.text(px, t + 58, row.title, { ...FONT.body, align: 'center', wordWrap: { width: pw - 40 } }).setOrigin(0.5);
    if (row.status !== 'andamento') {
      this.add
        .text(px - pw / 2 + 24, t + 82, this.detailText(row), { ...FONT.small, fontSize: '14px', lineSpacing: 3, wordWrap: { width: pw - 48 } })
        .setOrigin(0, 0);
    }

    const body = t + 250;
    if (row.status === 'concluida') {
      this.add.text(px, body + 80, 'Missão concluída hoje.', FONT.body).setOrigin(0.5);
      return;
    }
    if (row.status === 'andamento') {
      const party = (row.adventurerIds ?? []).map((id) => state.adventurer(id)).filter((a) => a?.activity?.kind === 'missao');
      const lead = party[0];
      if (!lead || lead.activity?.kind !== 'missao') return;
      const act = lead.activity;
      this.add
        .text(px, t + 90, `Em missão: ${party.map((a) => `${a!.name} (${a!.rank})`).join(', ')}`, { ...FONT.small, color: css(COLORS.text), align: 'center', wordWrap: { width: pw - 40 } })
        .setOrigin(0.5);
      const status = this.add.text(px, t + 116, '', { ...FONT.body, fontSize: '16px', color: css(COLORS.gold) }).setOrigin(0.5);

      // Diário da missão: as falas vão aparecendo conforme o tempo real passa.
      const boxTop = t + 136;
      const boxH = Date.now() >= act.until || import.meta.env.DEV ? 290 : 360;
      this.add.rectangle(px, boxTop + boxH / 2, pw - 32, boxH, COLORS.bg).setStrokeStyle(1, COLORS.gold, 0.3);
      this.add.text(px - pw / 2 + 26, boxTop + 10, 'Diário da missão', { ...FONT.small, fontSize: '13px', color: css(COLORS.gold) });
      const logText = this.add
        .text(px - pw / 2 + 26, boxTop + 32, '', { ...FONT.small, fontSize: '14px', color: css(COLORS.text), lineSpacing: 4, wordWrap: { width: pw - 64 } })
        .setOrigin(0, 0);
      const log = missionLog({
        missionId: act.missionId,
        title: act.title,
        rank: act.rank,
        names: party.map((a) => a!.name),
        since: act.since,
        until: act.until,
      });
      const openedDone = Date.now() >= act.until;
      let shown = -1;
      const refresh = () => {
        const now = Date.now();
        status.setText(now >= act.until ? 'Missão terminada!' : `Falta ${formatDuration(act.until - now)}`);
        const visible = log.filter((l) => l.at <= now);
        if (visible.length === shown) return;
        shown = visible.length;
        // Mostra as falas mais recentes que cabem na caixa (a mais nova embaixo).
        for (let k = visible.length; k >= 1; k--) {
          logText.setText(visible.slice(-k).map((l) => `[${formatDuration(l.at - act.since)}] ${l.text}`).join('\n'));
          if (logText.height <= boxH - 44) break;
        }
        if (shown > 0 && visible.length < log.length) this.tweens.add({ targets: logText, alpha: { from: 0.6, to: 1 }, duration: 400 });
        if (now >= act.until && !openedDone) restart(); // a missão acabou com a tela aberta: mostra o botão de concluir
      };
      refresh();
      this.time.addEvent({ delay: 5_000, loop: true, callback: refresh });
      if (Date.now() >= act.until) {
        new Button(this, px, t + ph - 70, 'Concluir missão', () => {
          const result = state.finishMission(lead.id);
          if (typeof result === 'string') return toast(this, result, COLORS.danger);
          showMissionResult(this, act.title, result, () => restart());
        }, { width: 300, primary: true });
        this.add.text(px, t + ph - 30, 'O loot vai para o inventário da guilda (se estiver cheio, fica na bolsa de quem foi).', { ...FONT.small, fontSize: '13px' }).setOrigin(0.5);
      } else if (import.meta.env.DEV) {
        // Botão de debug (só no npm run dev): termina a missão agora e mostra o resultado.
        new Button(this, px, t + ph - 50, 'DEBUG: concluir agora', () => {
          const now = Date.now();
          for (const a of party) if (a?.activity?.kind === 'missao') a.activity.until = now;
          const result = state.finishMission(lead.id, now);
          if (typeof result === 'string') return toast(this, result, COLORS.danger);
          showMissionResult(this, act.title, result, () => restart());
        }, { width: 260, height: 34, fontSize: 14 });
      }
      return;
    }

    // Aberta: escolher o grupo.
    const size = row.partySize ?? 1;
    const eligible = state.guild.adventurers.filter((a) => !a.activity && canTakeMission(a.rank, row.rank));
    const busy = state.guild.adventurers.filter((a) => a.activity && canTakeMission(a.rank, row.rank));
    if (eligible.length < size) {
      const msg = !eligible.length && !busy.length
        ? `Nenhum aventureiro rank ${row.rank} ou acima na guilda.`
        : `Esta missão pede ${size} aventureiros rank ${row.rank} ou acima livres.\nLivres agora: ${eligible.length}.${busy.length ? `\nOcupados: ${busy.map((a) => a.name).join(', ')}` : ''}`;
      this.add.text(px, body + 80, msg, { ...FONT.small, align: 'center', wordWrap: { width: pw - 40 } }).setOrigin(0.5);
      return;
    }
    const picked = (this.d.picked ?? []).filter((id) => eligible.some((a) => a.id === id));
    this.add.text(px, body - 5, `Quem vai? (${picked.length}/${size})`, { ...FONT.small, color: css(COLORS.gold) }).setOrigin(0.5);
    const toggle = (id: string) => {
      if (picked.includes(id)) return restart({ picked: picked.filter((x) => x !== id) });
      if (size === 1) return restart({ picked: [id] });
      if (picked.length >= size) return toast(this, `Esta missão leva ${size} aventureiros. Tire um antes.`, COLORS.danger);
      restart({ picked: [...picked, id] });
    };
    const pickPages = Math.ceil(eligible.length / PICKS_PER_PAGE);
    const pickPage = Math.min(this.d.pickPage ?? 0, pickPages - 1);
    eligible.slice(pickPage * PICKS_PER_PAGE, (pickPage + 1) * PICKS_PER_PAGE).forEach((a, i) => {
      new Button(this, px, body + 28 + i * 44, `${a.name}  ·  ${a.rank} ${CLASSES[a.classId].name}`, () => toggle(a.id), {
        width: 360,
        height: 38,
        fontSize: 16,
      }).setSelected(picked.includes(a.id));
    });
    if (pickPages > 1) {
      const y = body + 28 + PICKS_PER_PAGE * 44 - 8;
      new Button(this, px - 60, y, '◀', () => restart({ pickPage: (pickPage - 1 + pickPages) % pickPages }), { width: 40, height: 28 });
      this.add.text(px, y, `${pickPage + 1} / ${pickPages}`, FONT.small).setOrigin(0.5);
      new Button(this, px + 60, y, '▶', () => restart({ pickPage: (pickPage + 1) % pickPages }), { width: 40, height: 28 });
    }
    new Button(this, px, t + ph - 32, `Enviar (${row.energy ?? 0} energia)`, () => {
      const error = state.startMission(row.id, picked);
      if (error) return toast(this, error, COLORS.danger);
      toast(this, `${picked.map((id) => state.adventurer(id)?.name).join(', ')} ${picked.length > 1 ? 'partiram' : 'partiu'} para a missão!`, COLORS.gold);
      restart({ picked: [] });
    }, { width: 360, primary: true }).setEnabled(picked.length === size);
  }

  private rowStatus(r: Row) {
    if (r.status === 'concluida') return 'Concluída';
    if (r.status === 'aberta') return `${r.energy} energia`;
    const a = r.adventurerIds?.map((id) => GameState.get().adventurer(id)).find((x) => x?.activity?.kind === 'missao');
    const act = a?.activity;
    const when = act?.kind === 'missao' ? (Date.now() >= act.until ? 'Pronta!' : `Falta ${formatDuration(act.until - Date.now())}`) : '';
    return `${r.old ? 'De outro dia · ' : ''}${when}`;
  }

  private detailText(row: Row) {
    const r = MISSION_RULES[row.rank];
    const pct = (c: number) => `${Math.round(c * 100)}%`;
    const consumables =
      r.consumables.length === 1 && r.consumables[0].chance === 1
        ? `${r.consumables[0].count}`
        : r.consumables.map((c) => `${c.count} (${pct(c.chance)})`).join(', ');
    const items = r.items.map((i) => `rank ${i.rank} (${pct(i.chance)})`).join(', ');
    const size = row.partySize ?? 1;
    return [
      `${partyLabel(size)}${size > 1 ? ' aventureiros' : ': 1 aventureiro'}    Duração: ${row.durationMs !== undefined ? formatDuration(row.durationMs) : '?'}`,
      `Ouro: ${row.gold ?? `${r.gold[0]} a ${r.gold[1]}`}    Prestígio: ${row.prestige ?? `${r.prestige[0]} a ${r.prestige[1]}`}`,
      size > 1 ? `Cada um dos ${size} traz:` : 'Loot:',
      `   Consumíveis: ${consumables}`,
      `   Itens: ${items}`,
      `   Experiência: ${r.xp} XP`,
      `Aceita rank ${row.rank} ou acima.`,
    ].join('\n');
  }
}

/** Janela com o resultado de uma missão concluída: ouro, prestígio e o que cada aventureiro trouxe. */
function showMissionResult(scene: Phaser.Scene, title: string, result: MissionReward, onClose: () => void) {
  const { width, height } = scene.scale;
  const layer = scene.add.container(0, 0).setDepth(2000);
  const overlay = scene.add.rectangle(0, 0, width, height, 0x000000, 0.7).setOrigin(0).setInteractive();
  const lines: string[] = [`+${result.gold} de ouro    +${result.prestige} de prestígio`, ''];
  for (const m of result.members) {
    const loot = [...m.consumables, ...m.items];
    const bag = m.toBag ?? [];
    lines.push(`${m.name}: ${loot.length ? loot.join(', ') : 'nenhum item'}`);
    if (bag.length) lines.push(`   Inventário cheio: ${bag.join(', ')} ficou na bolsa`);
    if (m.promoted.length) lines.push(`   Subiu para o rank ${m.promoted[m.promoted.length - 1]}!`);
  }
  const body = scene.add
    .text(width / 2, 0, lines.join('\n'), { ...FONT.body, fontSize: '16px', align: 'center', lineSpacing: 6, wordWrap: { width: 640 } })
    .setOrigin(0.5, 0);
  const ph = Math.max(260, body.height + 170);
  body.setY(height / 2 - ph / 2 + 92);
  const panel = scene.add.rectangle(width / 2, height / 2, 720, ph, COLORS.panel).setStrokeStyle(3, COLORS.gold);
  const head = scene.add.text(width / 2, height / 2 - ph / 2 + 34, 'Missão concluída!', FONT.heading).setOrigin(0.5);
  const sub = scene.add.text(width / 2, height / 2 - ph / 2 + 64, title, FONT.small).setOrigin(0.5);
  layer.add([overlay, panel, head, sub, body]);
  const ok = new Button(scene, width / 2, height / 2 + ph / 2 - 36, 'OK', () => {
    layer.destroy();
    onClose();
  }, { width: 200, primary: true });
  layer.add(ok);
}
