/**
 * Diário das missões: o que o aventureiro (ou o grupo) está fazendo enquanto a missão corre.
 * As falas são espalhadas pela duração da missão e aparecem conforme o tempo real passa.
 * O sorteio usa o id da missão como semente, então o diário é sempre o mesmo para aquela missão.
 *
 * Marcadores nos textos:
 *   {quem}  = o aventureiro (missão solo) ou "O grupo"
 *   {um}    = um aventureiro sorteado do grupo
 *   {outro} = outro aventureiro do grupo (ou o mesmo, na missão solo)
 *   {lugar} = o lugar da missão ("na Floresta Sombria")
 *   {rumo}  = para onde vão ("à Floresta Sombria")
 */
import { MISSION_PLACES, type MissionRank } from './missions';

type Script = {
  /** Caminho até o local. */
  ida: string[];
  /** Acontecimentos da missão em si (em ordem: os primeiros vêm antes). */
  meio: string[];
  /** Momento decisivo, perto do fim. */
  climax: string[];
};

const IDA_COMUM = [
  '{quem} saiu pelos portões da cidade rumo {rumo}.',
  '{um} confere o mapa e escolhe o caminho mais curto.',
  '{quem} parou para descansar e encher os cantis.',
  '{um} ouviu um barulho na mata, mas era só um esquilo.',
  'Uma chuva fina começa a cair. {quem} segue em frente.',
];

const VOLTA_COMUM = ['{quem} está voltando para a guilda.', '{um} conta vantagem sobre a missão no caminho de volta.'];

/** Diários das missões com nome próprio (as missões D do usuário e as dos outros ranks). */
const SCRIPTS: Record<string, Script> = {
  'Colher ervas raras': {
    ida: ['{quem} está indo {rumo} atrás das ervas.'],
    meio: [
      '{um} encontrou as primeiras folhas de erva-lunar entre as pedras.',
      '{um} se espetou num espinheiro, mas segue colhendo.',
      'Um javali apareceu farejando a cesta. {um} espantou o bicho com o cajado.',
      '{quem} está separando as ervas boas das murchas.',
    ],
    climax: ['{um} achou um canteiro raro de flor-de-orvalho e colheu tudo com cuidado.'],
  },
  'Entregar uma carta selada': {
    ida: ['{quem} guardou a carta selada no peito e partiu em direção {rumo}.'],
    meio: [
      '{um} percebeu que um encapuzado está seguindo pela estrada.',
      '{um} despistou o encapuzado cortando caminho pelo bosque.',
      'Um guarda de posto pediu para ver a carta. {um} mostrou só o selo e passou.',
      '{quem} atravessou a ponte velha com a carta ainda lacrada.',
    ],
    climax: ['{um} entregou a carta ao destinatário, que quebrou o selo e sorriu.'],
  },
  'Espantar lobos da fazenda': {
    ida: ['{quem} está indo até a fazenda {lugar}.'],
    meio: [
      'O fazendeiro mostrou as cercas arrebentadas e as pegadas dos lobos.',
      '{um} e {outro} montaram guarda no curral.',
      'Uivos ao longe. Os lobos estão chegando.',
      '{um} encontrou um lobo cinzento e está em combate!',
      '{outro} acendeu tochas para afastar a matilha.',
    ],
    climax: ['O líder da matilha recuou ferido e os lobos fugiram para a floresta.'],
  },
  'Caçar ratos gigantes': {
    ida: ['{quem} está indo até os porões {lugar}.'],
    meio: [
      '{um} desceu ao porão com uma lanterna. O cheiro é horrível.',
      '{outro} encontrou um rato gigante do tamanho de um cachorro e está em combate!',
      '{um} pisou num ninho e acordou uma ninhada inteira.',
      'O grupo bloqueou os buracos na parede com tábuas.',
      '{outro} achou umas moedas roídas no meio da palha.',
    ],
    climax: ['{um} derrotou a rainha dos ratos no fundo do esgoto.'],
  },
  'Escoltar o mercador': {
    ida: ['{quem} encontrou o mercador e a carroça na saída da cidade.'],
    meio: [
      'A caravana pegou a estrada. O mercador não para de falar de preços.',
      'Uma roda da carroça quebrou. {um} ajuda a trocar.',
      '{um} avistou bandidos na colina e avisou o grupo.',
      'Bandidos bloquearam a estrada! {quem} está em combate.',
      '{outro} espantou os últimos bandidos e a caravana segue viagem.',
      'O grupo montou acampamento. {um} fica de vigia à noite.',
    ],
    climax: ['A caravana chegou inteira ao mercado. O mercador pagou e agradeceu.'],
  },
  'Limpar um ninho de goblins': {
    ida: [],
    meio: ['{um} achou pegadas de goblin na lama.', '{quem} encontrou um goblin batedor e está em combate!', '{outro} desarmou uma armadilha de corda.', 'O grupo entrou na caverna do ninho.'],
    climax: ['{um} derrubou o chefe goblin e o ninho foi limpo.'],
  },
  'Proteger a caravana': {
    ida: [],
    meio: ['{quem} assumiu a frente da caravana.', 'Lobos rondam os cavalos. {um} afasta os bichos.', 'Saqueadores atacaram a retaguarda! {outro} está em combate.'],
    climax: ['A caravana passou pelo trecho perigoso sem perder nenhuma carroça.'],
  },
  'Investigar a mina abandonada': {
    ida: [],
    meio: ['{um} acendeu uma tocha na entrada da mina.', 'Os trilhos estão cobertos de teias enormes.', '{quem} encontrou uma aranha gigante e está em combate!', '{outro} achou anotações de um mineiro desaparecido.'],
    climax: ['{um} descobriu a câmara funda onde os mineiros sumiram.'],
  },
  'Capturar um ladrão foragido': {
    ida: [],
    meio: ['{um} interrogou o taverneiro sobre o ladrão.', '{quem} seguiu o rastro até um esconderijo.', 'O ladrão fugiu pelos telhados! {outro} está correndo atrás.'],
    climax: ['{um} encurralou o ladrão num beco e amarrou as mãos dele.'],
  },
  'Recuperar um relicário roubado': {
    ida: [],
    meio: ['{um} encontrou uma pista: uma pena preta de corvo.', '{quem} invadiu o acampamento dos ladrões à noite.', 'Os ladrões acordaram! {outro} está em combate.'],
    climax: ['{um} recuperou o relicário dentro de um baú escondido.'],
  },
  'Caçar um troll das pontes': {
    ida: [],
    meio: ['{um} achou ossos roídos embaixo da ponte.', 'O troll saiu da água rugindo! {quem} está em combate.', '{outro} ateou fogo na pele do troll, que recua.'],
    climax: ['{um} acertou o golpe final e o troll caiu no rio.'],
  },
  'Escoltar um nobre': {
    ida: [],
    meio: ['O nobre reclama da poeira da estrada o tempo todo.', '{um} percebeu um assassino entre os criados.', 'O assassino atacou! {outro} está em combate.'],
    climax: ['{quem} entregou o nobre em segurança no castelo.'],
  },
  'Purificar o cemitério': {
    ida: [],
    meio: ['A névoa cobre as lápides. {um} sente um frio estranho.', 'Mortos-vivos saíram das covas! {quem} está em combate.', '{outro} benze o portão do mausoléu.'],
    climax: ['{um} destruiu o altar profano e os mortos voltaram ao descanso.'],
  },
  'Derrotar o bando de saqueadores': {
    ida: [],
    meio: ['{um} contou trinta saqueadores no acampamento.', '{quem} armou uma emboscada na trilha.', 'A emboscada começou! {outro} está em combate.'],
    climax: ['O líder dos saqueadores se rendeu e o bando debandou.'],
  },
  'Explorar as ruínas afundadas': {
    ida: [],
    meio: ['{um} encontrou uma escadaria coberta de musgo.', 'A água sobe até a cintura. {quem} segue com cuidado.', 'Uma serpente das ruínas atacou! {outro} está em combate.'],
    climax: ['{um} achou a sala do tesouro esquecido.'],
  },
  'Matar a quimera': {
    ida: [],
    meio: ['{um} encontrou carcaças queimadas pelo caminho.', 'A quimera desceu do penhasco! {quem} está em combate.', 'A cabeça de cabra cuspiu fogo. {outro} se protege atrás de uma rocha.'],
    climax: ['{um} cortou a cabeça de serpente e a quimera tombou.'],
  },
  'Romper o cerco ao forte': {
    ida: [],
    meio: ['{quem} chegou à colina e vê o exército inimigo.', '{um} sabotou as catapultas à noite.', 'A investida começou! {outro} está em combate nas muralhas.'],
    climax: ['O cerco foi rompido e os portões do forte se abriram.'],
  },
  'Caçar o vampiro do vale': {
    ida: [],
    meio: ['{um} pendurou alho na porta da estalagem.', 'Os aldeões apontam o castelo no alto do vale.', 'O vampiro surgiu das sombras! {quem} está em combate.'],
    climax: ['{um} cravou uma estaca no coração do vampiro ao amanhecer.'],
  },
  'Selar a fenda arcana': {
    ida: [],
    meio: ['O ar estala com magia descontrolada.', 'Criaturas saíram da fenda! {quem} está em combate.', '{um} começou a recitar o encantamento de selamento.'],
    climax: ['{outro} completou o ritual e a fenda se fechou com um estrondo.'],
  },
  'Resgatar o príncipe sequestrado': {
    ida: [],
    meio: ['{um} encontrou o anel do príncipe na estrada.', '{quem} invadiu a fortaleza dos sequestradores.', 'Os guardas deram o alarme! {outro} está em combate.'],
    climax: ['{um} abriu a cela e o príncipe está livre.'],
  },
  'Enfrentar o dragão ancião': {
    ida: [],
    meio: ['O chão treme. O dragão está acordado.', '{um} encontrou o covil cheio de ouro derretido.', 'O dragão atacou com fogo! {quem} está em combate.', '{outro} acertou a asa do dragão e ele não consegue voar.'],
    climax: ['{um} desferiu o golpe final e o dragão ancião caiu.'],
  },
  'Banir o lorde demônio': {
    ida: [],
    meio: ['{um} traçou o círculo de proteção.', 'O lorde demônio se manifestou! {quem} está em combate.', '{outro} resiste aos sussurros do demônio.'],
    climax: ['O demônio foi banido de volta ao abismo.'],
  },
  'Recuperar a coroa perdida': {
    ida: [],
    meio: ['{um} decifrou o mapa antigo.', '{quem} desceu à tumba do rei esquecido.', 'O guardião de pedra despertou! {outro} está em combate.'],
    climax: ['{um} ergueu a coroa perdida do sarcófago.'],
  },
  'Destruir o lich da torre': {
    ida: [],
    meio: ['{quem} subiu os primeiros andares da torre.', 'Esqueletos guardam a escada! {um} está em combate.', '{outro} encontrou o filactério escondido.'],
    climax: ['{um} quebrou o filactério e o lich virou pó.'],
  },
  'Deter a horda das montanhas': {
    ida: [],
    meio: ['{um} avistou a horda descendo a montanha.', '{quem} fechou o desfiladeiro com pedras.', 'A horda atacou! {outro} está em combate na linha de frente.'],
    climax: ['O chefe da horda caiu e os invasores recuaram.'],
  },
};

/** Para títulos sem diário próprio. */
const GENERIC: Record<MissionRank, Script> = {
  D: { ida: [], meio: ['{um} encontrou um goblin e está em combate!', '{quem} ajuda os moradores da região.'], climax: ['{quem} cumpriu o pedido.'] },
  C: { ida: [], meio: ['{um} encontrou bandidos e está em combate!', '{quem} segue as pistas.'], climax: ['{quem} cumpriu a missão.'] },
  B: { ida: [], meio: ['{um} encontrou um ogro e está em combate!', '{quem} avança com cuidado.'], climax: ['{quem} cumpriu a missão.'] },
  A: { ida: [], meio: ['{um} encontrou um monstro terrível e está em combate!', '{quem} se prepara para o pior.'], climax: ['{quem} venceu a ameaça.'] },
  S: { ida: [], meio: ['{um} enfrenta uma criatura lendária!', '{quem} luta pela vida.'], climax: ['{quem} realizou o impossível.'] },
};

export type LogLine = { at: number; text: string };

function seededRandom(seed: string) {
  let h = 1779033703;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** "na Floresta Sombria" vira "à Floresta Sombria" etc., para frases de ida. */
const toward = (place: string) => place.replace(/^na /, 'à ').replace(/^no /, 'ao ').replace(/^nas /, 'às ').replace(/^nos /, 'aos ');

/**
 * Diário completo da missão (todas as falas com o horário em que aparecem).
 * Mostre só as que já passaram: `missionLog(...).filter((l) => l.at <= Date.now())`.
 */
export function missionLog(opts: { missionId: string; title: string; rank: MissionRank; names: string[]; since: number; until: number }): LogLine[] {
  const rnd = seededRandom(opts.missionId);
  const pickOne = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)];
  const base = Object.keys(SCRIPTS).find((k) => opts.title.startsWith(k));
  const script = base ? SCRIPTS[base] : GENERIC[opts.rank];
  const place = MISSION_PLACES.find((p) => opts.title.endsWith(p)) ?? pickOne(MISSION_PLACES);
  const names = opts.names.length ? opts.names : ['O aventureiro'];
  const quem = names.length === 1 ? names[0] : 'O grupo';

  const fill = (text: string) => {
    const um = pickOne(names);
    const others = names.filter((n) => n !== um);
    const outro = others.length ? pickOne(others) : um;
    return text
      .replaceAll('{quem}', quem)
      .replaceAll('{um}', um)
      .replaceAll('{outro}', outro)
      .replaceAll('{lugar}', place)
      .replaceAll('{rumo}', toward(place));
  };

  const duration = opts.until - opts.since;
  const minutes = duration / 60_000;
  // Cerca de uma fala a cada 20 a 40 min, entre 5 e 14 falas.
  const total = Math.max(5, Math.min(14, Math.round(minutes / 30) + 4));

  const volta = [pickOne(VOLTA_COMUM)];
  const climax = [pickOne(script.climax)];
  // Vagas para o meio da missão: primeiro a ida própria da missão, depois os acontecimentos
  // (os de combate têm prioridade em missões curtas), e o que sobrar vira caminho/clima.
  const slots = Math.max(2, total - 3);
  const idaPropria = script.ida.slice(0, 1);
  let meio = script.meio;
  const budget = slots - idaPropria.length;
  if (meio.length > budget) {
    const keep = new Set(meio.map((t, i) => ({ t, i })).sort((x, y) => Number(y.t.includes('combate')) - Number(x.t.includes('combate')) || x.i - y.i).slice(0, budget).map((x) => x.i));
    meio = meio.filter((_, i) => keep.has(i));
  }
  const extras = IDA_COMUM.filter(() => rnd() < 0.6).slice(0, Math.max(0, budget - meio.length));
  const idaUsed = [...idaPropria, ...extras];
  const texts = [
    names.length === 1 ? `${names[0]} aceitou a missão e está se preparando.` : `${names.join(', ').replace(/, ([^,]*)$/, ' e $1')} aceitaram a missão e estão se preparando.`,
    ...idaUsed,
    ...meio,
    ...climax,
    ...volta,
  ];

  const lines: LogLine[] = texts.map((t, i) => {
    // Espalha as falas pela missão com um pouco de variação; a primeira sai na hora.
    const slot = duration / texts.length;
    const jitter = i === 0 ? 0 : (rnd() - 0.5) * slot * 0.6;
    return { at: Math.round(opts.since + i * slot + jitter), text: fill(t) };
  });
  lines.push({ at: opts.until, text: `${quem === 'O grupo' ? 'O grupo voltou' : `${quem} voltou`} para a guilda. Missão cumprida!` });
  return lines;
}
