import { ENERGY_MAX, ENERGY_REGEN_MS, STARTING_GOLD } from '../data/config';
import type { CityId } from '../data/world';
import { DAILY_CANDIDATES, RECRUIT_COST } from '../data/recruitment';
import { upgradeCost, upgradeValue, maxUpgradeLevel, UPGRADES, type UpgradeId } from '../data/upgrades';
import {
  HOUR_MS, LABYRINTH_ENERGY_COST, LABYRINTH_GOLD_PER_HOUR, LABYRINTH_LOOT, LABYRINTH_LOOT_CHANCE_PER_HOUR,
  TRAINING_DURATION_MS, TRAINING_ENERGY_COST, TRAINING_GAIN, type TrainableStat,
} from '../data/activities';
import { STAT_LABELS } from '../data/adventurers';
import { STAT_MAX } from '../data/config';
import { addExperience, addHeldItem, addHistory, missionGoldMultiplier, type AdventurerData } from './Adventurer';
import {
  canTakeMission, CONSUMABLES, FIXED_MISSIONS, MISSION_ITEMS, MISSION_PLACES, MISSION_RULES, MISSION_STEP_MS, MISSION_TITLES,
  lootItemWeight, missionEnergy, missionGold, missionOddsFor, PARTY_RULES, type MissionRank,
} from '../data/missions';
import { equipItem as equipOn, type EquipmentSlot } from './Adventurer';
import { cannotEquipReason, equipmentCategory, isShield, itemInfo, SLOT_CATEGORY } from '../data/items';
import { maxHealth, maxResource, modifierActive, resourceType } from './Adventurer';
import { generateCandidates } from './AdventurerGenerator';
import { gameDayIndex } from './GameClock';

/** Símbolo da guilda: um dos prontos ou uma imagem enviada pelo jogador (data URL). */
export type GuildEmblem = { kind: 'preset'; id: string } | { kind: 'custom'; dataUrl: string };

export type GuildData = {
  name: string;
  emblem: GuildEmblem;
  gold: number;
  prestige: number;
  adventurers: AdventurerData[];
  /** Loot da guilda (ainda sem itens no jogo). */
  inventory?: InventoryItem[];
  /** Times escolhidos para os Duelos (ids): 1 para o Single 1x1, 3 para o Equipe 3x3. */
  duelTeams?: { single?: string[]; team?: string[] };
  /** Nível de cada melhoria (começa no 1). */
  upgrades?: Partial<Record<UpgradeId, number>>;
};

/** Item de loot. Formato provisório: será detalhado quando existirem itens. */
export type InventoryItem = { id: string; name: string; quantity: number };

/** Candidatos do Recrutamento do dia `day` (dia do jogo, 0 = fundação). */
export type RecruitmentData = { day: number; candidates: AdventurerData[] };

/** Uma missão do quadro do dia. */
export type MissionData = {
  id: string;
  rank: MissionRank;
  title: string;
  /** Quantos aventureiros a missão pede (1 a 3). */
  partySize: number;
  /** Duração em ms (20 min a 8 h). */
  durationMs: number;
  /** Ouro que a missão paga (cresce com a duração). */
  gold: number;
  /** Energia para mandar o grupo (cresce com a duração). */
  energy: number;
  /** Prestígio fixo (missões com valores do usuário); sem isso, sorteado na faixa do rank. */
  prestige?: number;
  /** aberta = ninguém pegou; andamento = um grupo está nela; concluida = já foi feita hoje. */
  status: 'aberta' | 'andamento' | 'concluida';
  adventurerIds?: string[];
};

/** Loot que um aventureiro do grupo trouxe. */
export type MemberLoot = {
  adventurerId: string;
  name: string;
  consumables: string[];
  items: string[];
  promoted: string[];
  /** Loot que não coube no inventário da guilda e ficou na bolsa do aventureiro. */
  toBag?: string[];
};
/** Recompensa sorteada ao concluir uma missão. */
export type MissionReward = { gold: number; prestige: number; xp: number; members: MemberLoot[] };

/** Mensagem do Correio. */
export type MailMessage = { id: string; from: string; to: string; subject: string; body: string; at: number; read: boolean };

export type SaveData = {
  version: 1;
  city: CityId;
  guild: GuildData;
  energy: number;
  lastEnergyTick: number;
  /** Quando a guilda foi fundada (ms). É o "Dia 01, Ano 01" do calendário do jogo. */
  foundedAt: number;
  recruitment?: RecruitmentData;
  /** Quadro de missões do dia `day` (dia do jogo). `v` = versão das regras com que foi sorteado. */
  missions?: { day: number; list: MissionData[]; v?: number };
  /** Correio: mensagens recebidas e enviadas. */
  mail?: { inbox: MailMessage[]; sent: MailMessage[] };
};

/** Um único save por jogador: uma guilda só, numa cidade só. */
const SAVE_KEY = 'guildmanager:save';
/** Versões antigas guardavam um save por cidade. */
const LEGACY_PREFIX = 'guildmanager:save:';

/**
 * Estado global do jogo. O jogador tem UMA guilda; para jogar em outra cidade
 * precisa excluir a guilda atual e começar do zero.
 * A energia regenera com o tempo real, mesmo com o jogo fechado.
 */
export class GameState {
  private static current: GameState | null = null;

  private constructor(public data: SaveData) {}

  static get(): GameState {
    if (!GameState.current) throw new Error('Nenhum jogo carregado');
    return GameState.current;
  }

  /** Lê o save (ou null se o jogador ainda não tem guilda). */
  static readSave(): SaveData | null {
    try {
      GameState.migrateLegacy();
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw) as SaveData;
      data.foundedAt ??= Date.now();
      GameState.undoScaleExperiment(data);
      // "Guilda vs Guilda" virou "Duelos": o time de 3 antigo passa a ser o time do Duelo Equipe.
      const legacy = data.guild as typeof data.guild & { gvgTeam?: string[] };
      if (legacy.gvgTeam) {
        legacy.duelTeams = { ...legacy.duelTeams, team: legacy.duelTeams?.team ?? legacy.gvgTeam };
        delete legacy.gvgTeam;
      }
      return data;
    } catch {
      return null;
    }
  }

  /** Se já existe um jogo carregado (GameState.get() não vai falhar). */
  static isLoaded() {
    return GameState.current !== null;
  }

  static load(): GameState | null {
    const data = GameState.readSave();
    GameState.current = data ? new GameState(data) : null;
    return GameState.current;
  }

  static newGame(city: CityId, guild: Omit<GuildData, 'gold' | 'prestige'>): GameState {
    if (GameState.readSave()) throw new Error('O jogador já tem uma guilda');
    const now = Date.now();
    for (const a of guild.adventurers) addHistory(a, 'entrada', `Membro fundador da guilda ${guild.name}`, now);
    GameState.current = new GameState({
      version: 1,
      city,
      guild: { ...guild, gold: STARTING_GOLD, prestige: 0 },
      energy: ENERGY_MAX,
      lastEnergyTick: now,
      foundedAt: now,
    });
    GameState.current.save();
    return GameState.current;
  }

  /** Apaga a guilda para sempre. Depois disso o jogador pode fundar outra em qualquer cidade. */
  static deleteGuild() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* sem storage, nada a apagar */
    }
    GameState.current = null;
  }

  /**
   * Por um tempo os status foram de 0 a 100 e a Vida foi 10x maior (statScale/healthScale no save).
   * Isso foi desfeito: saves convertidos naquela época voltam para status 0 a 10 e Vida normal.
   */
  private static undoScaleExperiment(data: SaveData & { statScale?: number; healthScale?: number }) {
    if (data.statScale === undefined && data.healthScale === undefined) return;
    for (const a of [...data.guild.adventurers, ...(data.recruitment?.candidates ?? [])]) {
      if (data.statScale === 100) {
        for (const k of ['strength', 'speed', 'intelligence'] as const) {
          if (a.stats) a.stats[k] = Math.round(a.stats[k] / 10);
          for (const m of a.modifiers ?? []) if (m.stats[k] !== undefined) m.stats[k] = Math.round(m.stats[k]! / 10);
        }
      }
      if (data.healthScale === 10) a.health = Math.round(a.health / 10);
    }
    delete data.statScale;
    delete data.healthScale;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      /* sem storage */
    }
  }

  /** Converte saves antigos (um por cidade) no save único, ficando com o primeiro encontrado. */
  private static migrateLegacy() {
    if (localStorage.getItem(SAVE_KEY)) return;
    const legacyKeys = Object.keys(localStorage).filter((k) => k.startsWith(LEGACY_PREFIX));
    if (!legacyKeys.length) return;
    localStorage.setItem(SAVE_KEY, localStorage.getItem(legacyKeys[0])!);
    legacyKeys.forEach((k) => localStorage.removeItem(k));
  }

  get guild() {
    return this.data.guild;
  }

  /** Candidatos de hoje. Na virada do dia somem e são sorteados 5 novos. */
  getCandidates(now = Date.now()): AdventurerData[] {
    const day = gameDayIndex(this.data.foundedAt, now);
    if (this.data.recruitment?.day !== day) {
      this.data.recruitment = {
        day,
        candidates: generateCandidates(DAILY_CANDIDATES, this.guild.prestige, this.guild.adventurers.map((a) => a.name)),
      };
      this.save();
    }
    return this.data.recruitment.candidates;
  }

  /** Recruta um candidato de hoje. Retorna uma mensagem de erro, ou null se deu certo. */
  recruit(candidateId: string): string | null {
    const candidates = this.getCandidates();
    const c = candidates.find((x) => x.id === candidateId);
    if (!c) return 'Este aventureiro não está mais disponível.';
    const cost = RECRUIT_COST[c.rank];
    if (this.guild.adventurers.length >= this.adventurerLimit)
      return `Dormitórios cheios (${this.adventurerLimit} aventureiros). Melhore os Dormitórios para recrutar mais.`;
    if (this.guild.gold < cost) return `Ouro insuficiente: precisa de ${cost}.`;
    this.guild.gold -= cost;
    addHistory(c, 'entrada', `Recrutado pela guilda por ${cost} de ouro`);
    this.guild.adventurers.push(c);
    candidates.splice(candidates.indexOf(c), 1);
    this.save();
    return null;
  }

  upgradeLevel(id: UpgradeId): number {
    return this.guild.upgrades?.[id] ?? 1;
  }

  /** Limite de aventureiros (Dormitórios). */
  get adventurerLimit() {
    return upgradeValue('dormitorios', this.upgradeLevel('dormitorios'));
  }

  /** Quantas missões ficam disponíveis no quadro. */
  get missionSlots() {
    return upgradeValue('quadro', this.upgradeLevel('quadro'));
  }

  /** Espaços de loot do inventário (Arsenal). */
  get lootSlots() {
    return upgradeValue('arsenal', this.upgradeLevel('arsenal'));
  }

  /** Compra o próximo nível de uma melhoria. Retorna uma mensagem de erro, ou null se deu certo. */
  buyUpgrade(id: UpgradeId): string | null {
    const level = this.upgradeLevel(id);
    const cost = upgradeCost(id, level);
    if (cost === null || level >= maxUpgradeLevel(id)) return `${UPGRADES[id].name} já está no nível máximo.`;
    if (this.guild.gold < cost) return `Ouro insuficiente: precisa de ${cost}.`;
    this.guild.gold -= cost;
    this.guild.upgrades = { ...this.guild.upgrades, [id]: level + 1 };
    this.save();
    return null;
  }

  /** Libera (dispensa) um aventureiro da guilda para sempre. */
  release(adventurerId: string): string | null {
    if (this.guild.adventurers.length <= 1) return 'A guilda precisa ter pelo menos 1 aventureiro.';
    const a = this.adventurer(adventurerId);
    if (a?.activity) return `${a.name} está ocupado (${activityLabel(a)}). Espere ele voltar para liberar.`;
    this.guild.adventurers = this.guild.adventurers.filter((a) => a.id !== adventurerId);
    const teams = this.guild.duelTeams;
    if (teams) {
      teams.single = teams.single?.filter((id) => id !== adventurerId);
      teams.team = teams.team?.filter((id) => id !== adventurerId);
    }
    this.save();
    return null;
  }

  adventurer(id: string) {
    return this.guild.adventurers.find((a) => a.id === id);
  }

  get energy() {
    this.regenerateEnergy(Date.now());
    return this.data.energy;
  }

  /** Gasta energia. Retorna uma mensagem de erro, ou null se deu certo. */
  private spendEnergy(amount: number): string | null {
    if (this.energy < amount) return `Energia insuficiente: precisa de ${amount}.`;
    if (this.data.energy >= ENERGY_MAX) this.data.lastEnergyTick = Date.now();
    this.data.energy -= amount;
    return null;
  }

  // ---------- Campo de Treino ----------

  /** Começa a treinar um status. O ganho vem quando o treino termina e é concluído. */
  startTraining(id: string, stat: TrainableStat, now = Date.now()): string | null {
    const a = this.adventurer(id);
    if (!a) return 'Aventureiro não encontrado.';
    if (a.activity) return `${a.name} está ocupado (${activityLabel(a)}).`;
    if (a.stats[stat] >= STAT_MAX) return `${STAT_LABELS[stat]} de ${a.name} já está no máximo.`;
    const error = this.spendEnergy(TRAINING_ENERGY_COST);
    if (error) return error;
    a.activity = { kind: 'treino', stat, since: now, until: now + TRAINING_DURATION_MS };
    this.save();
    return null;
  }

  /** Conclui um treino que já terminou: +1 no status treinado. */
  finishTraining(id: string, now = Date.now()): string | null {
    const a = this.adventurer(id);
    const act = a?.activity;
    if (!a || act?.kind !== 'treino') return 'Este aventureiro não está treinando.';
    if (now < act.until) return 'O treino ainda não terminou.';
    a.stats[act.stat] = Math.min(STAT_MAX, a.stats[act.stat] + TRAINING_GAIN);
    addHistory(a, 'treino', `Treinou ${STAT_LABELS[act.stat]} (+${TRAINING_GAIN}, agora ${a.stats[act.stat]})`, now);
    delete a.activity;
    this.save();
    return null;
  }

  /** Desiste do treino (a energia gasta não volta). */
  cancelTraining(id: string) {
    const a = this.adventurer(id);
    if (a?.activity?.kind === 'treino') delete a.activity;
    this.save();
  }

  // ---------- Labirinto ----------

  enterLabyrinth(id: string, now = Date.now()): string | null {
    const a = this.adventurer(id);
    if (!a) return 'Aventureiro não encontrado.';
    if (a.activity) return `${a.name} está ocupado (${activityLabel(a)}).`;
    const error = this.spendEnergy(LABYRINTH_ENERGY_COST);
    if (error) return error;
    a.activity = { kind: 'labirinto', since: now };
    addHistory(a, 'labirinto', 'Entrou no Labirinto', now);
    this.save();
    return null;
  }

  /** Horas completas e ouro acumulado até agora por quem está no Labirinto. */
  labyrinthProgress(a: AdventurerData, now = Date.now()) {
    const since = a.activity?.kind === 'labirinto' ? a.activity.since : now;
    const hours = Math.max(0, Math.floor((now - since) / HOUR_MS));
    return { hours, gold: hours * LABYRINTH_GOLD_PER_HOUR[a.rank], elapsedMs: now - since };
  }

  /** Tira do Labirinto: o ouro vai para a guilda e os itens achados ficam com o aventureiro. */
  leaveLabyrinth(id: string, now = Date.now()): { gold: number; items: string[] } | string {
    const a = this.adventurer(id);
    if (!a || a.activity?.kind !== 'labirinto') return 'Este aventureiro não está no Labirinto.';
    const { hours, gold } = this.labyrinthProgress(a, now);
    const items: string[] = [];
    for (let h = 0; h < hours; h++) {
      if (Math.random() < LABYRINTH_LOOT_CHANCE_PER_HOUR) items.push(LABYRINTH_LOOT[Math.floor(Math.random() * LABYRINTH_LOOT.length)]);
    }
    items.forEach((name) => addHeldItem(a, name));
    this.guild.gold += gold;
    const itemText = items.length ? ` e ${items.length} ${items.length === 1 ? 'item' : 'itens'}` : '';
    addHistory(a, 'labirinto', `Voltou do Labirinto após ${hours}h com ${gold} de ouro${itemText}`, now);
    delete a.activity;
    this.save();
    return { gold, items };
  }

  // ---------- Missões ----------

  /**
   * Missões de hoje. Na virada do dia (meia-noite de Brasília) o quadro é trocado.
   * A quantidade vem do Quadro de Missões (5 no nível 1); se ele for melhorado no meio do dia,
   * as missões que faltam aparecem na hora.
   */
  getMissions(now = Date.now()): MissionData[] {
    const day = gameDayIndex(this.data.foundedAt, now);
    if (this.data.missions?.day !== day) this.data.missions = { day, list: [], v: MISSION_RULES_VERSION };
    const board = this.data.missions;
    // Quadro sorteado com regras antigas: as missões ainda abertas são sorteadas de novo.
    const before = board.list.length;
    if (board.v !== MISSION_RULES_VERSION) {
      board.list = board.list.filter((m) => m.status !== 'aberta');
      board.v = MISSION_RULES_VERSION;
    }
    const list = board.list;
    if (list.length < this.missionSlots || list.length !== before) {
      while (list.length < this.missionSlots) list.push(rollMission(this.guild.prestige, list.map((m) => m.title)));
      list.sort((a, b) => MISSION_RANK_ORDER.indexOf(a.rank) - MISSION_RANK_ORDER.indexOf(b.rank) || a.durationMs - b.durationMs);
      this.save();
    }
    return list;
  }

  /** Manda um grupo (do tamanho que a missão pede) para uma missão de hoje. */
  startMission(missionId: string, adventurerIds: string[], now = Date.now()): string | null {
    const m = this.getMissions(now).find((x) => x.id === missionId);
    if (!m || m.status !== 'aberta') return 'Esta missão não está mais disponível.';
    const ids = [...new Set(adventurerIds)];
    if (ids.length !== m.partySize)
      return m.partySize === 1 ? 'Escolha 1 aventureiro.' : `Esta missão pede ${m.partySize} aventureiros.`;
    const party: AdventurerData[] = [];
    for (const id of ids) {
      const a = this.adventurer(id);
      if (!a) return 'Aventureiro não encontrado.';
      if (a.activity) return `${a.name} está ocupado (${activityLabel(a)}).`;
      if (!canTakeMission(a.rank, m.rank)) return `${a.name} é rank ${a.rank} e não pode fazer missão rank ${m.rank}.`;
      party.push(a);
    }
    const error = this.spendEnergy(m.energy);
    if (error) return error;
    m.status = 'andamento';
    m.adventurerIds = ids;
    const names = party.map((a) => a.name).join(', ');
    for (const a of party) {
      a.activity = { kind: 'missao', missionId: m.id, rank: m.rank, title: m.title, gold: m.gold, prestige: m.prestige, partyIds: ids, since: now, until: now + m.durationMs };
      addHistory(a, 'missao', `Partiu para a missão rank ${m.rank}: ${m.title}${party.length > 1 ? ` (grupo: ${names})` : ''}`, now);
    }
    this.save();
    return null;
  }

  /** Conclui uma missão que já terminou (para o grupo todo) e entrega as recompensas. */
  finishMission(adventurerId: string, now = Date.now()): MissionReward | string {
    const first = this.adventurer(adventurerId);
    const act = first?.activity;
    if (!first || act?.kind !== 'missao') return 'Este aventureiro não está em missão.';
    if (now < act.until) return 'A missão ainda não terminou.';
    const r = MISSION_RULES[act.rank];
    const party = this.guild.adventurers.filter((a) => a.activity?.kind === 'missao' && a.activity.missionId === act.missionId);
    const reward: MissionReward = {
      // Medalhão do Mercador: +10% para cada membro do grupo que estiver usando.
      gold: Math.round((act.gold ?? randInt(r.gold[0], r.gold[1])) * missionGoldMultiplier(party)),
      prestige: act.prestige ?? randInt(r.prestige[0], r.prestige[1]),
      xp: r.xp,
      members: [],
    };
    this.guild.gold += reward.gold;
    this.guild.prestige += reward.prestige;
    // Cada aventureiro do grupo sorteia o próprio loot: missão de 3 rende 3 vezes mais loot.
    for (const a of party) {
      const loot: MemberLoot = { adventurerId: a.id, name: a.name, consumables: [], items: [], promoted: [] };
      let roll = Math.random();
      for (const c of r.consumables) {
        if (roll < c.chance) {
          for (let i = 0; i < c.count; i++) loot.consumables.push(pick(CONSUMABLES));
          break;
        }
        roll -= c.chance;
      }
      for (const drop of r.items) {
        if (Math.random() >= drop.chance) continue;
        const name = rollWeighted(MISSION_ITEMS[drop.rank].map((n) => [n, lootItemWeight(n)] as [string, number]));
        // Itens com regras já mostram o rank na etiqueta; os provisórios levam "(rank)" no nome.
        loot.items.push(itemInfo(name) ? name : `${name} (${drop.rank})`);
      }
      // O loot vai para o inventário da guilda (para equipar e usar); se o Arsenal estiver cheio, fica na bolsa.
      loot.toBag = [];
      for (const name of [...loot.consumables, ...loot.items]) {
        if (this.addToInventory(name)) {
          addHeldItem(a, name);
          loot.toBag.push(name);
        }
      }
      const n = loot.consumables.length + loot.items.length;
      addHistory(
        a,
        'missao',
        `Concluiu a missão rank ${act.rank}: ${act.title} (guilda: +${reward.gold} de ouro, +${reward.prestige} de prestígio${n ? `; trouxe ${n} ${n === 1 ? 'item' : 'itens'}` : ''})`,
        now,
      );
      delete a.activity;
      // Buffs "até o fim da próxima missão" (Tônico da Força) acabam aqui; buffs vencidos saem também.
      a.modifiers = a.modifiers.filter((mod) => !mod.untilMissionEnd && modifierActive(mod, now));
      loot.promoted = addExperience(a, reward.xp);
      reward.members.push(loot);
    }
    const m = this.data.missions?.list.find((x) => x.id === act.missionId);
    if (m) m.status = 'concluida';
    this.save();
    return reward;
  }

  // ---------- Correio ----------

  get mail() {
    if (!this.data.mail) {
      this.data.mail = {
        inbox: [
          {
            id: crypto.randomUUID(),
            from: 'Conselho das Guildas',
            to: this.guild.name,
            subject: 'Bem-vindo ao Correio',
            body: `Saudações, Mestre da guilda ${this.guild.name}! Pelo Correio você pode mandar mensagens para as outras guildas da cidade. As respostas delas vão chegar nesta caixa de entrada.`,
            at: this.data.foundedAt,
            read: false,
          },
        ],
        sent: [],
      };
      this.save();
    }
    return this.data.mail;
  }

  sendMail(to: string, subject: string, body: string): string | null {
    if (!to) return 'Escolha a guilda que vai receber.';
    if (!subject.trim()) return 'Escreva um assunto.';
    if (!body.trim()) return 'Escreva a mensagem.';
    this.mail.sent.push({ id: crypto.randomUUID(), from: this.guild.name, to, subject: subject.trim(), body: body.trim(), at: Date.now(), read: true });
    this.save();
    return null;
  }

  markRead(id: string) {
    const m = this.mail.inbox.find((x) => x.id === id);
    if (m && !m.read) {
      m.read = true;
      this.save();
    }
  }

  get maxEnergy() {
    return ENERGY_MAX;
  }

  // ---------- Inventário e equipamento ----------

  /** Itens do inventário da guilda. */
  get inventory() {
    return (this.guild.inventory ??= []);
  }

  /** Põe um item no inventário da guilda (soma se já tiver). Retorna erro se o Arsenal estiver cheio. */
  addToInventory(name: string, quantity = 1): string | null {
    const existing = this.inventory.find((it) => it.name === name);
    if (existing) existing.quantity += quantity;
    else if (this.inventory.length >= this.lootSlots) return 'O inventário da guilda está cheio.';
    else this.inventory.push({ id: crypto.randomUUID(), name, quantity });
    return null;
  }

  /** Itens do inventário que servem num espaço de equipamento. */
  inventoryForSlot(slot: EquipmentSlot) {
    return this.inventory.filter((it) => equipmentCategory(it.name) === SLOT_CATEGORY[slot]);
  }

  /**
   * Equipa um item do inventário no aventureiro. O que estava no espaço volta para o inventário.
   * Retorna uma mensagem de erro, ou null se deu certo.
   */
  equipFromInventory(adventurerId: string, slot: EquipmentSlot, inventoryItemId: string): string | null {
    const a = this.adventurer(adventurerId);
    if (!a) return 'Só aventureiros da guilda podem equipar itens.';
    if (a.activity) return `${a.name} está ocupado (${activityLabel(a)}).`;
    const idx = this.inventory.findIndex((it) => it.id === inventoryItemId);
    const item = this.inventory[idx];
    if (!item) return 'Item não encontrado no inventário.';
    if (equipmentCategory(item.name) !== SLOT_CATEGORY[slot]) return 'Esse item não serve nesse espaço.';
    const forbidden = cannotEquipReason(a.classId, item.name);
    if (forbidden) return forbidden;
    const otherHand = slot === 'mainHand' ? a.equipment?.offHand : slot === 'offHand' ? a.equipment?.mainHand : null;
    if (otherHand && isShield(otherHand.name) && isShield(item.name)) return 'Só dá para usar um escudo.';
    if (item.quantity > 1) item.quantity -= 1;
    else this.inventory.splice(idx, 1);
    const previous = equipOn(a, slot, { id: crypto.randomUUID(), name: item.name });
    if (previous) {
      // A troca libera um espaço do inventário quando o item equipado era o último daquele tipo.
      const error = this.addToInventory(previous.name);
      if (error) {
        equipOn(a, slot, previous);
        this.addToInventory(item.name);
        return error;
      }
    }
    this.save();
    return null;
  }

  /** Tira o item do espaço e devolve para o inventário da guilda. */
  unequipToInventory(adventurerId: string, slot: EquipmentSlot): string | null {
    const a = this.adventurer(adventurerId);
    if (!a) return 'Só aventureiros da guilda podem equipar itens.';
    if (a.activity) return `${a.name} está ocupado (${activityLabel(a)}).`;
    const current = a.equipment?.[slot];
    if (!current) return null;
    const error = this.addToInventory(current.name);
    if (error) return error;
    equipOn(a, slot, null);
    this.save();
    return null;
  }

  /**
   * Guarda no inventário da guilda o loot que o aventureiro carrega na bolsa (até o Arsenal encher).
   * Retorna quantos itens foram guardados, ou uma mensagem de erro.
   */
  stashBag(adventurerId: string): number | string {
    const a = this.adventurer(adventurerId);
    if (!a) return 'Aventureiro não encontrado.';
    if (a.activity) return `${a.name} está ocupado (${activityLabel(a)}).`;
    let moved = 0;
    for (const it of [...(a.items ?? [])]) {
      while (it.quantity > 0 && !this.addToInventory(it.name)) {
        it.quantity -= 1;
        moved += 1;
      }
    }
    a.items = (a.items ?? []).filter((it) => it.quantity > 0);
    this.save();
    if (!moved && a.items.length) return 'O inventário da guilda está cheio.';
    return moved;
  }

  /** Consumíveis do inventário da guilda. */
  get consumables() {
    return this.inventory.filter((it) => itemInfo(it.name)?.consumable);
  }

  /** Usa um consumível do inventário num aventureiro. Retorna uma mensagem de erro, ou null se deu certo. */
  useConsumable(adventurerId: string, inventoryItemId: string, now = Date.now()): string | null {
    const a = this.adventurer(adventurerId);
    if (!a) return 'Só aventureiros da guilda podem usar consumíveis.';
    if (a.activity) return `${a.name} está ocupado (${activityLabel(a)}).`;
    const idx = this.inventory.findIndex((it) => it.id === inventoryItemId);
    const item = this.inventory[idx];
    const effect = item && itemInfo(item.name)?.consumable;
    if (!item || !effect) return 'Consumível não encontrado no inventário.';
    const res = resourceType(a);
    if (effect.stamina && res !== 'stamina') return `${a.name} usa Mana, não Stamina.`;
    if (effect.mana && res !== 'mana') return `${a.name} usa Stamina, não Mana.`;
    if (effect.health && a.health >= maxHealth(a)) return `${a.name} já está com a Vida cheia.`;
    if ((effect.stamina || effect.mana) && a.resource >= maxResource(a)) return `${a.name} já está com ${res === 'mana' ? 'a Mana cheia' : 'a Stamina cheia'}.`;
    if (effect.health) a.health = Math.min(maxHealth(a), a.health + effect.health);
    if (effect.stamina || effect.mana) a.resource = Math.min(maxResource(a), a.resource + (effect.stamina ?? effect.mana ?? 0));
    if (effect.buff) {
      // O mesmo buff não acumula: usar de novo renova o prazo.
      a.modifiers = a.modifiers.filter((m) => modifierActive(m, now) && m.name !== item.name);
      a.modifiers.push({
        id: crypto.randomUUID(),
        source: 'buff',
        name: item.name,
        stats: { ...effect.buff.stats },
        until: effect.buff.durationMs ? now + effect.buff.durationMs : undefined,
        untilMissionEnd: effect.buff.untilMissionEnd,
      });
    }
    if (item.quantity > 1) item.quantity -= 1;
    else this.inventory.splice(idx, 1);
    this.save();
    return null;
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch (e) {
      console.warn('Não foi possível salvar o jogo', e);
    }
  }

  /** Atualiza a energia pelo tempo passado. Retorna true se mudou. */
  regenerateEnergy(now: number): boolean {
    const d = this.data;
    if (d.energy >= ENERGY_MAX) {
      d.lastEnergyTick = now;
      return false;
    }
    const gained = Math.floor((now - d.lastEnergyTick) / ENERGY_REGEN_MS);
    if (gained <= 0) return false;
    d.energy = Math.min(ENERGY_MAX, d.energy + gained);
    d.lastEnergyTick += gained * ENERGY_REGEN_MS;
    this.save();
    return true;
  }
}

/** Texto curto do que o aventureiro está fazendo (ou "Livre"). */
export function activityLabel(a: AdventurerData, now = Date.now()): string {
  const act = a.activity;
  if (!act) return 'Livre';
  if (act.kind === 'labirinto') return `No Labirinto há ${formatDuration(now - act.since)}`;
  if (act.kind === 'missao') return now >= act.until ? `Missão ${act.rank} concluída` : `Em missão ${act.rank} · falta ${formatDuration(act.until - now)}`;
  if (now >= act.until) return `Treino de ${STAT_LABELS[act.stat]} pronto`;
  return `Treinando ${STAT_LABELS[act.stat]} · falta ${formatDuration(act.until - now)}`;
}

/** Ex.: "3h 05min", "12min", "2d 4h". */
export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}min`;
  return `${m}min`;
}

/** Sobe quando as regras de sorteio das missões mudam, para refazer as missões abertas do quadro salvo. */
const MISSION_RULES_VERSION = 6;
const MISSION_RANK_ORDER: MissionRank[] = ['D', 'C', 'B', 'A', 'S'];
const randInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/** Sorteia uma missão para o quadro: rank pelas chances do prestígio; missões fixas (D) usam os valores do usuário, as outras sorteiam grupo e duração. */
function rollMission(prestige: number, taken: string[] = []): MissionData {
  const rank = rollWeighted(Object.entries(missionOddsFor(prestige)) as [MissionRank, number][]);
  const fixed = FIXED_MISSIONS[rank];
  if (fixed?.length) {
    // Evita repetir a mesma missão no quadro enquanto houver outra do rank.
    const fresh = fixed.filter((x) => !taken.includes(x.title));
    const f = pick(fresh.length ? fresh : fixed);
    return { id: crypto.randomUUID(), rank, title: f.title, partySize: f.partySize, durationMs: f.durationMs, gold: f.gold, energy: f.energy, prestige: f.prestige, status: 'aberta' };
  }
  const party = rollWeighted(PARTY_RULES.map((p) => [p, p.chance] as [(typeof PARTY_RULES)[number], number]));
  const [lo, hi] = party.duration;
  const steps = Math.round((hi - lo) / MISSION_STEP_MS);
  const durationMs = lo + randInt(0, steps) * MISSION_STEP_MS;
  return {
    id: crypto.randomUUID(),
    rank,
    title: `${pick(MISSION_TITLES[rank as Exclude<MissionRank, 'D'>])} ${pick(MISSION_PLACES)}`,
    partySize: party.size,
    durationMs,
    gold: missionGold(rank, durationMs),
    energy: missionEnergy(rank, durationMs),
    status: 'aberta',
  };
}

function rollWeighted<T>(entries: [T, number][]): T {
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = Math.random() * total;
  for (const [value, w] of entries) {
    if (roll < w) return value;
    roll -= w;
  }
  return entries[entries.length - 1][0];
}
