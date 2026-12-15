// MVP e EVP no site (15/12/2026): Colocacao do campeonato, Campanhas do perfil e
// Hall da Fama. Desenho em docs/superpowers/specs/2026-12-15-mvp-evp-no-site-design.md.
// Carrega o app.js num contexto vm com o DOM em stub, como o test_stats_series_trofeus.js.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const raiz = path.join(__dirname, "..");
const noop = () => {};
const stub = {
  innerHTML: "", value: "", style: {}, dataset: {},
  addEventListener: noop, removeEventListener: noop, setAttribute: noop, appendChild: noop, focus: noop,
  querySelector: () => null, querySelectorAll: () => [],
  classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
};
const context = {
  console, Date, Intl, JSON, Map, Math, Number, Promise, Set, String, URLSearchParams,
  clearInterval: noop, clearTimeout: noop, setInterval: () => 0, setTimeout: () => 0,
};
context.globalThis = context;
context.window = context;
const appElement = { ...stub };
context.document = {
  title: "", body: stub, documentElement: stub,
  getElementById: (id) => (id === "app" ? appElement : stub),
  querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ ...stub }),
  addEventListener: noop, removeEventListener: noop,
};
context.location = { hash: "" };
context.history = { pushState: noop, replaceState: noop };
context.requestAnimationFrame = () => 0;
context.fetch = () => new Promise(noop);
vm.createContext(context);
// A soma dos jogadores fecha o rAAting pelo nucleo, que o index.html carrega antes.
vm.runInContext(fs.readFileSync(path.join(raiz, "raating-core.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(raiz, "app.js"), "utf8"), context);
const rodar = (codigo) => vm.runInContext(codigo, context);
// Array do contexto vm tem outro prototipo: compara pelo valor.
const valor = (x) => JSON.parse(JSON.stringify(x));

// ---------------------------------------------------------------- banco falso
// p1 joga o e1 por A em duas series e por B em uma, e hoje esta na C: o premio
// mostra A, a equipe da epoca. p2 tem uma conta secundaria, p2b.
const mapa = (time, jogadores) => ({ teamA: { id: time, color: "Blue" }, teamB: { id: "X", color: "Red" }, players: jogadores.map((id) => ({ id, teamColor: "Blue" })) });
rodar(`state.db = {
  teams: [{ id: "A", name: "Alfa" }, { id: "B", name: "Beta" }, { id: "C", name: "Gama" }],
  players: [
    // p9 vem antes no array e tem nas contas o id do p3 e o puuid antigo do p1 (conta
    // emprestada, como Laves e Mendes no banco real): o premio continua do dono.
    { id: "p9", nick: "Nove", teamId: "C", matches: 1, accounts: [{ puuid: "p3" }, { puuid: "p1velho" }] },
    { id: "p1", puuid: "p1velho", nick: "Um", teamId: "C", matches: 3 },
    { id: "p2", nick: "Dois", teamId: "A", matches: 1, accounts: [{ puuid: "p2b" }] },
    { id: "p3", nick: "Tres", teamId: "B", matches: 1 },
  ],
  tournaments: [{ id: "e1", name: "Copa e1", status: "Finalizado", end: ${Date.UTC(2025, 5, 1)}, tier: "S", mvp: "p1", evps: ["p2b", "inexistente", "p3"], teams: ["A", "B"] }],
  matches: [],
  matchSeries: ${JSON.stringify([
    { id: "s1", eventId: "e1", maps: [mapa("A", ["p1", "p2"])] },
    { id: "s2", eventId: "e1", maps: [mapa("A", ["p1"])] },
    { id: "s3", eventId: "e1", maps: [mapa("B", ["p1", "p3"])] },
  ])},
};`);
const evento = rodar("state.db.tournaments[0]");
const series = rodar("state.db.matchSeries");
const jogador = (id) => rodar(`state.db.players.find((p) => p.id === ${JSON.stringify(id)})`);

// ---------------------------------------------------------------- quem e o premiado
assert.strictEqual(context.jogadorPremiado("p2b").id, "p2", "conta secundaria acha o jogador");
assert.strictEqual(context.jogadorPremiado("Tres").id, "p3", "nick tambem acha");
assert.strictEqual(context.jogadorPremiado("inexistente"), null, "id sem jogador nao acha ninguem");
assert.deepStrictEqual(valor(context.eventEvps({ evps: [" a ", "", null, "b"] })), ["a", "b"], "evps limpo de vazios");
assert.deepStrictEqual(valor(context.eventEvps({})), [], "sem evps, lista vazia");
assert.strictEqual(context.equipeNoEvento(jogador("p1"), series), "A", "a equipe com mais series no campeonato");
assert.strictEqual(context.equipeNoEvento(jogador("p2"), series), "A");
assert.strictEqual(context.jogadorPremiado("p3").id, "p3", "id do dono ganha da conta emprestada de quem vem antes");
assert.strictEqual(context.jogadorPremiado("p1velho").id, "p1", "puuid do dono ganha da conta emprestada");
assert.strictEqual(context.equipeNoEvento(jogador("p9"), series), "", "a conta emprestada nao traz as partidas de outro jogador");

// ---------------------------------------------------------------- Colocacao
const grupo = context.tournamentPremiosGrupo(evento);
assert(grupo.indexOf(">MVP<") >= 0 && grupo.indexOf(">MVP<") < grupo.indexOf(">EVP<"), "MVP e depois EVP");
const [parteMvp, parteEvp] = grupo.split(">EVP<");
assert(parteMvp.includes("Um") && parteMvp.includes("Alfa") && !parteMvp.includes("Gama"), "MVP com a equipe da epoca, nao a atual");
assert(parteEvp.indexOf("Dois") >= 0 && parteEvp.indexOf("Dois") < parteEvp.indexOf("Tres"), "EVPs na ordem gravada");
assert(parteEvp.includes("Beta"), "EVP com a equipe dele no campeonato");
assert(!grupo.includes("inexistente"), "id sem jogador some da lista");
assert.strictEqual(context.tournamentPremiosGrupo({ ...evento, status: "Em andamento" }), "", "campeonato em andamento nao mostra premio");
assert(!context.tournamentPremiosGrupo({ ...evento, evps: [] }).includes(">EVP<"), "sem EVP, so o grupo do MVP");
// O Geral de um campeonato com etapas usa a etapa que decide para a equipe e o nome da epoca.
const geral = context.tournamentPremiosGrupo({ ...evento, id: "campeonato", isGeral: true, campeonato: { decide: evento } });
assert(geral.split(">EVP<")[0].includes("Alfa"), "Geral mostra a equipe da etapa que decide");

// ---------------------------------------------------------------- Campanhas do perfil
// Linhas de campanha como as de playerTournamentRows: uma por equipe, `principal` e a de mais series.
const campanha = (teamId, principal) => ({ event: evento, teamId, team: { id: teamId }, principal, campaign: {}, series: 1, maps: 1, rating: 1, acs: 200 });
const doDois = context.playerEvpAwards(jogador("p2"), [campanha("A", true)]);
assert.deepStrictEqual(valor(doDois.map((premio) => `${premio.event.id}:${premio.teamId}`)), ["e1:A"], "EVP pela conta secundaria, na equipe principal");
assert.strictEqual(context.playerEvpAwards(jogador("p1"), [campanha("A", true)]).length, 0, "o MVP nao e EVP");
const linhasDoUm = valor(context.playerCampanhas([campanha("A", true), campanha("B", false)], [], [{ event: evento, teamId: "A" }]).map((linha) => [linha.teamId, Boolean(linha.evp)]));
assert.deepStrictEqual(linhasDoUm, [["A", true], ["B", false]], "o selo fica so na campanha da equipe do premio");
const linhaComSelo = context.playerCampanhaLinha({ ...campanha("A", true), evp: true, trofeu: null, mvp: null, colocacao: { tom: "", valor: "1º", rotulo: "Lugar" } });
assert(/vp-cp-premios[^]*vp-cp-evp[^>]*>EVP</.test(linhaComSelo), "selo EVP ao lado do trofeu");
assert(!context.playerCampanhaLinha({ ...campanha("A", true), trofeu: null, mvp: null, colocacao: { tom: "", valor: "1º", rotulo: "Lugar" } }).includes("vp-cp-evp"), "sem EVP, sem selo");
assert.strictEqual(context.teamCampanhaPassa({ evp: true, event: evento }, { colocacao: "evp" }), true, "filtro EVP deixa a linha com EVP");
assert.strictEqual(context.teamCampanhaPassa({ event: evento }, { colocacao: "evp" }), false, "filtro EVP tira a linha sem EVP");
assert(context.teamCampeonatosResumo([{ evp: true, event: evento, trofeu: null }], {}).includes('data-valor="evp"'), "opcao EVP no filtro");
assert(!context.teamCampeonatosResumo([{ event: evento, trofeu: null }], {}).includes('data-valor="evp"'), "sem EVP, sem a opcao");

// ---------------------------------------------------------------- Hall da Fama
const encerrado = { id: "e9", name: "Copa e9", status: "Em andamento", end: Date.UTC(2026, 0, 1), mvp: "p3", evps: ["p1"] };
const premios = context.premiosDosJogadores([evento, encerrado], series);
assert.deepStrictEqual(valor(premios.get("p1").map((item) => `${item.event.id}:${item.trophyKey}:${item.placementLabel}:${item.teamId}`)), ["e1:mvp:MVP:A"], "MVP com a equipe da epoca; campeonato em andamento fica fora");
assert.deepStrictEqual(valor(premios.get("p2").map((item) => `${item.trophyKey}:${item.teamId}`)), ["evp:A"], "EVP pela conta secundaria");
assert.deepStrictEqual(valor(premios.get("p3").map((item) => `${item.trophyKey}:${item.teamId}`)), ["evp:B"]);
assert(!premios.has("inexistente"), "id sem jogador nao entra");

const hall = context.medalhasQuadro(new Map(), {}, premios);
assert.deepStrictEqual(valor(hall.map((linha) => [linha.player.nick, linha.mvp.length, linha.evp.length, linha.total])), [["Um", 1, 0, 0], ["Dois", 0, 1, 0], ["Tres", 0, 1, 0]], "quem so tem MVP ou EVP entra; o total segue so com as tacas; MVP desempata antes de EVP");
assert.deepStrictEqual(valor(context.medalhasQuadro(new Map(), { ano: "2024" }, premios)), [], "o filtro de ano vale para os premios");
assert.deepStrictEqual(valor(context.medalhasQuadro(new Map(), { equipe: "B" }, premios).map((linha) => linha.player.nick)), ["Tres"], "o filtro de equipe e o da equipe da epoca");
const linhaDoHall = context.medalhasLinha(hall[0], 1);
assert(linhaDoHall.includes('data-rotulo="MVP"') && linhaDoHall.includes('data-rotulo="EVP"'), "colunas MVP e EVP na linha");
assert(/data-rotulo="EVP"[^]*vp-st-tr-n">0</.test(linhaDoHall), "EVP zerado mostra 0");
// So o numero em MVP e EVP (escolha do dono em 15/12/2026): taca ou icone ali dobrava a altura da linha.
const premiosDaLinha = linhaDoHall.slice(linhaDoHall.indexOf('data-rotulo="MVP"'));
assert(!premiosDaLinha.includes("vp-st-taca") && !premiosDaLinha.includes("vp-st-tr-tacas"), "MVP e EVP sem taca nem icone");
assert(/data-rotulo="MVP"[^]*vp-st-tr-n">1</.test(linhaDoHall), "MVP mostra o numero");

console.log("testes passaram");
