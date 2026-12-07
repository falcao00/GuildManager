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
  'Buscar o gato da padeira': {
    ida: ['{quem} saiu procurando o gato Bolinho pelas ruas e telhados.'],
    meio: [
      '{um} perguntou pelo gato a umas crianças, que apontaram o beco do curtume.',
      '{um} achou pegadas de patinhas na farinha derramada.',
      'Um cachorro bravo bloqueou o beco. {um} distraiu o bicho com um pedaço de pão.',
      '{um} ouviu um miado vindo do alto da torre do sino.',
    ],
    climax: ['{um} subiu na torre e desceu com o gato no colo, todo arranhado.'],
  },
  'Limpar o poço da vila': {
    ida: ['{quem} desceu até a praça com cordas e um balde.'],
    meio: [
      '{um} desceu pela corda até o fundo do poço. A água está verde.',
      '{um} tirou do poço uma bota velha, um balde furado e uma cobra-d’água.',
      'Uma lesma gigante grudou na parede do poço! {um} está em combate.',
      '{um} raspou o limo das pedras até a água clarear.',
    ],
    climax: ['A água do poço voltou a ficar limpa e os moradores comemoram.'],
  },
  'Levar remédios ao eremita': {
    ida: ['{quem} pegou a sacola de remédios com o boticário e partiu para as montanhas.'],
    meio: [
      '{um} subiu a trilha da montanha. O vento frio corta o rosto.',
      'Um lobo magro seguiu {um} pela trilha, mas desistiu.',
      '{um} atravessou um riacho de pedra em pedra sem molhar os remédios.',
      '{um} achou a cabana do eremita escondida atrás de uma cachoeira.',
    ],
    climax: ['O eremita tomou o remédio e, agradecido, contou uma lenda antiga a {um}.'],
  },
  'Vigiar o celeiro à noite': {
    ida: ['{quem} chegou ao celeiro ao pôr do sol e acendeu um lampião.'],
    meio: [
      '{um} subiu no palheiro para ter visão da estrada.',
      'Um barulho no milho! Era só uma coruja caçando ratos.',
      '{um} viu duas sombras se aproximando da porta dos fundos.',
      'Ladrões de grãos tentaram arrombar a porta! {um} está em combate.',
    ],
    climax: ['Os ladrões fugiram de mãos vazias e o celeiro amanheceu intacto.'],
  },
  'Expulsar os kobolds do moinho': {
    ida: ['{quem} está indo até o moinho {lugar}.'],
    meio: [
      'O moleiro conta que os kobolds roubam farinha toda noite.',
      '{um} achou um túnel cavado embaixo da roda d’água.',
      '{outro} entrou no túnel e caiu numa armadilha de rede.',
      'Kobolds atacaram com lanças pequenas! {quem} está em combate.',
      '{um} derrubou o xamã kobold, que fugiu gritando.',
    ],
    climax: ['O grupo tapou o túnel e os kobolds abandonaram o moinho.'],
  },
  'Recuperar as ovelhas roubadas': {
    ida: ['{quem} partiu atrás do rebanho roubado {lugar}.'],
    meio: [
      '{um} encontrou lã presa nos espinhos ao lado da trilha.',
      '{outro} seguiu as pegadas até um acampamento de ladrões de gado.',
      'O grupo esperou a noite cair para se aproximar.',
      'Os ladrões perceberam! {um} está em combate.',
      '{outro} abriu o cercado enquanto {um} segurava os ladrões.',
    ],
    climax: ['O grupo trouxe as ovelhas de volta, contando uma por uma.'],
  },
  'Destruir o ninho de vespas gigantes': {
    ida: ['{quem} juntou fumaça, tochas e panos grossos e partiu rumo {rumo}.'],
    meio: [
      'O zumbido dá para ouvir de longe. O ninho é do tamanho de uma carroça.',
      '{um} acendeu as tochas para fazer fumaça.',
      'As vespas saíram em enxame! {quem} está em combate.',
      '{outro} levou uma ferroada no braço e está inchado, mas aguenta.',
      '{um} acertou a rainha das vespas quando ela saiu do ninho.',
    ],
    climax: ['{outro} ateou fogo no ninho, que caiu da árvore em chamas.'],
  },
  'Investigar a cripta da vila': {
    ida: ['{quem} pegou a chave da cripta com o padre da vila.'],
    meio: [
      'Os moradores falam de gemidos vindos da cripta à noite.',
      '{um} desceu a escada com uma tocha. O ar cheira a mofo.',
      '{outro} achou um caixão aberto e vazio.',
      'Um esqueleto levantou do nicho! {quem} está em combate.',
      '{um} encontrou um amuleto amaldiçoado que fazia os mortos andarem.',
    ],
    climax: ['{outro} quebrou o amuleto e a cripta ficou em silêncio de novo.'],
  },
  'Proteger a colheita dos saqueadores': {
    ida: ['{quem} chegou às fazendas {lugar} no meio da colheita.'],
    meio: [
      'Os fazendeiros contam que saqueadores vêm toda lua cheia.',
      '{um} e {outro} cavaram valas e armaram estacas no campo.',
      '{um} treina os fazendeiros a segurar forcados como lanças.',
      'Os saqueadores chegaram a cavalo! {quem} está em combate.',
      '{outro} derrubou o cavalo do líder com uma corda esticada.',
      'Os fazendeiros ajudam a expulsar os últimos saqueadores.',
    ],
    climax: ['A colheita foi salva e a vila fez uma festa para o grupo.'],
  },
  'Escoltar os peregrinos ao santuário': {
    ida: ['{quem} reuniu os peregrinos na saída da cidade, rumo ao santuário.'],
    meio: [
      'Os peregrinos cantam hinos pela estrada. {um} pede silêncio na floresta.',
      'Uma senhora torceu o pé. {outro} carrega a bagagem dela.',
      'Goblins armaram uma emboscada na ponte! {quem} está em combate.',
      '{um} espantou os goblins e ninguém se feriu.',
      'O grupo acampou numa clareira. {outro} fica de vigia.',
    ],
    climax: ['Os peregrinos chegaram ao santuário e rezaram pela guilda.'],
  },
  'Caçar o lobo de duas cabeças': {
    ida: ['{quem} partiu rumo {rumo} atrás do lobo de duas cabeças.'],
    meio: [
      '{um} achou ovelhas mortas com duas mordidas iguais.',
      'Um uivo duplo ecoa pela floresta. A fera está perto.',
      '{um} armou uma isca com carne fresca e se escondeu.',
      'O lobo de duas cabeças saltou do mato! {um} está em combate.',
      'Uma das cabeças mordeu o escudo de {um}, que aguenta firme.',
    ],
    climax: ['{um} acertou as duas cabeças e a fera caiu sem vida.'],
  },
  'Resgatar o mensageiro perdido': {
    ida: ['{quem} partiu {rumo} atrás do mensageiro que não voltou.'],
    meio: [
      '{um} achou o cavalo do mensageiro pastando sozinho.',
      '{um} seguiu marcas de arrasto até uma ravina.',
      'Bandidos fizeram o mensageiro de refém! {um} está em combate.',
      '{um} soltou as cordas do mensageiro, que está ferido mas vivo.',
    ],
    climax: ['{um} trouxe o mensageiro de volta com a carta ainda lacrada.'],
  },
  'Desarmar as armadilhas da estrada': {
    ida: ['{quem} partiu para a estrada {lugar}, onde viajantes estão sumindo.'],
    meio: [
      '{um} achou um fio esticado entre duas árvores, bem na altura do pescoço.',
      '{um} desmontou uma armadilha de urso escondida nas folhas.',
      'Um alçapão quase engoliu {um}, que se segurou na borda.',
      'Os caçadores de viajantes voltaram para conferir as armadilhas! {um} está em combate.',
    ],
    climax: ['{um} desarmou a última armadilha e a estrada voltou a ser segura.'],
  },
  'Espionar o acampamento dos orcs': {
    ida: ['{quem} sujou o rosto de lama e partiu rumo {rumo}.'],
    meio: [
      '{um} subiu numa árvore e contou as tendas do acampamento.',
      'Um orc farejou o ar perto de {um}, que prendeu a respiração.',
      '{um} entrou escondido na tenda do chefe e copiou o mapa de ataque.',
      'Um sentinela viu {um}! Agora é correr ou lutar.',
      '{um} despistou o sentinela atravessando o rio.',
    ],
    climax: ['{um} voltou com o plano dos orcs: eles atacam na lua nova.'],
  },
  'Matar a aranha gigante do bosque': {
    ida: ['{quem} partiu rumo {rumo}, onde as teias cobrem as árvores.'],
    meio: [
      '{um} cortou caminho pelas teias com a espada.',
      '{outro} achou casulos com animais presos dentro.',
      'Aranhas pequenas desceram das árvores! {quem} está em combate.',
      'A aranha gigante prendeu {outro} numa teia.',
      '{um} soltou {outro} enquanto a aranha recuava.',
    ],
    climax: ['{um} cravou a lâmina na cabeça da aranha gigante, que despencou da árvore.'],
  },
  'Caçar o urso-coruja': {
    ida: ['{quem} está indo {rumo} atrás do urso-coruja.'],
    meio: [
      '{um} achou penas grandes e marcas de garra num tronco.',
      'Um pio grave e um rugido ao mesmo tempo. Que bicho estranho.',
      '{outro} preparou uma armadilha com mel e carne.',
      'O urso-coruja atacou! {quem} está em combate.',
      'O bico do urso-coruja rasgou o escudo de {outro}.',
    ],
    climax: ['{um} e {outro} derrubaram o urso-coruja juntos.'],
  },
  'Afugentar as harpias do penhasco': {
    ida: ['{quem} partiu para o penhasco {lugar}, onde as harpias atacam pescadores.'],
    meio: [
      'O canto das harpias deixa {outro} tonto.',
      '{um} tapou os ouvidos com cera de vela.',
      'As harpias mergulharam do céu! {quem} está em combate.',
      '{outro} acertou uma harpia em pleno voo.',
      '{um} subiu até o ninho no alto do penhasco.',
    ],
    climax: ['O ninho caiu no mar e as harpias fugiram para longe.'],
  },
  'Calar a bruxa do pântano': {
    ida: ['{quem} partiu rumo ao pântano, onde as crianças da vila adoecem.'],
    meio: [
      'Bonecos de palha pendurados nas árvores marcam o caminho.',
      '{um} afundou até o joelho na lama e {outro} puxou de volta.',
      'Sapos enormes saltaram da água! {quem} está em combate.',
      '{outro} achou a cabana da bruxa sobre palafitas.',
      'A bruxa lançou uma maldição em {um}, que resistiu com fé.',
    ],
    climax: ['{um} quebrou o caldeirão da bruxa e o feitiço sobre a vila acabou.'],
  },
  'Defender a vila do ataque orc': {
    ida: ['{quem} chegou à vila {lugar} antes do ataque orc.'],
    meio: [
      '{um} ajuda os moradores a erguer uma paliçada.',
      '{outro} ensina os jovens a usar arcos.',
      'Tambores de guerra ao longe. Os orcs estão chegando.',
      'Os orcs atacaram a paliçada! {quem} está em combate.',
      '{um} segurou o portão enquanto {outro} acertava os orcs de cima.',
      'O chefe orc desafiou o grupo para um duelo.',
    ],
    climax: ['{um} venceu o chefe orc e o bando fugiu de volta para as montanhas.'],
  },
  'Escoltar o cobrador de impostos': {
    ida: ['{quem} encontrou o cobrador de impostos e o baú de moedas na prefeitura.'],
    meio: [
      'O cobrador reclama de tudo e não larga o baú.',
      'Moradores irritados jogam frutas podres na carroça.',
      '{um} percebeu que estão sendo seguidos desde a última vila.',
      'Ladrões atacaram para roubar o baú! {quem} está em combate.',
      '{outro} protegeu o baú com o próprio corpo.',
      'O grupo acampou. {um} dorme abraçado no baú por precaução.',
    ],
    climax: ['O cobrador chegou ao castelo com cada moeda contada.'],
  },
  'Limpar um ninho de goblins': {
    ida: ['{quem} partiu rumo {rumo}, onde os goblins fizeram ninho.'],
    meio: ['{um} achou pegadas de goblin na lama.', '{quem} encontrou um goblin batedor e está em combate!', '{outro} desarmou uma armadilha de corda.', 'O grupo entrou na caverna do ninho.'],
    climax: ['{um} derrubou o chefe goblin e o ninho foi limpo.'],
  },
  'Proteger a caravana': {
    ida: ['{quem} se juntou à caravana de mercadores na saída da cidade.'],
    meio: ['{quem} assumiu a frente da caravana.', 'Lobos rondam os cavalos. {um} afasta os bichos.', 'Saqueadores atacaram a retaguarda! {outro} está em combate.'],
    climax: ['A caravana passou pelo trecho perigoso sem perder nenhuma carroça.'],
  },
  'Investigar a mina abandonada': {
    ida: ['{quem} está indo até a mina abandonada {lugar}.'],
    meio: ['{um} acendeu uma tocha na entrada da mina.', 'Os trilhos estão cobertos de teias enormes.', '{quem} encontrou uma aranha gigante e está em combate!', '{outro} achou anotações de um mineiro desaparecido.'],
    climax: ['{um} descobriu a câmara funda onde os mineiros sumiram.'],
  },
  'Capturar um ladrão foragido': {
    ida: ['{quem} pegou o cartaz de procurado e partiu atrás do ladrão.'],
    meio: ['{um} interrogou o taverneiro sobre o ladrão.', '{quem} seguiu o rastro até um esconderijo.', 'O ladrão fugiu pelos telhados! {outro} está correndo atrás.'],
    climax: ['{um} encurralou o ladrão num beco e amarrou as mãos dele.'],
  },
  'Recuperar um relicário roubado': {
    ida: ['{quem} ouviu do sacerdote como o relicário foi roubado do templo.'],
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
  // Se a missão já tem a própria frase de partida, não repete a saída pelos portões.
  const extras = IDA_COMUM.filter((_, i) => !(i === 0 && idaPropria.length)).filter(() => rnd() < 0.6).slice(0, Math.max(0, budget - meio.length));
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
