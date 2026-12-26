// Selo do Top 20 do ano na fila de trofeus do perfil (16/12/2026). Desenho em
// docs/superpowers/specs/2026-12-16-insignia-top20-design.md. Carrega o app.js num
// contexto vm com o DOM em stub, como o test_premios_individuais.js.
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
const jogador = (id) => rodar(`state.db.players.find((p) => p.id === ${JSON.stringify(id)})`);

// ---------------------------------------------------------------- lista de teste
// p1 e o 1º, a conta secundaria p2b e o 2º, p3 e o 13º; os outros ids nao tem jogador.
const ids = Array.from({ length: 25 }, (_, i) => `sem-jogador-${i + 1}`);
ids[0] = "p1";
ids[1] = "p2b";
ids[12] = "p3";
rodar(`TOP20_DO_ANO[2023] = { noticia: "top-20-teste", jogadores: ${JSON.stringify(ids)} };`);

const selos = (id) => valor(context.playerSelosTop20(jogador(id)));
assert.deepStrictEqual(selos("p1").map((s) => [s.posicao, s.rotulo, s.href, s.imagem, s.date]),
  [[1, "1º no Top 25 de 2023", "#/news/top-20-teste", "assets/trofeus-top20/2023-01.png", Date.UTC(2023, 11, 31)]]);
assert.strictEqual(selos("p2")[0].rotulo, "2º no Top 25 de 2023", "conta secundaria acha o dono");
assert.strictEqual(selos("p3")[0].imagem, "assets/trofeus-top20/2023-13.png", "dois algarismos");
assert.deepStrictEqual(selos("p9"), [], "conta emprestada nao leva o selo do dono");

// ---------------------------------------------------------------- ordem na fila da capa
const t = (ano, mes, nome) => ({ event: { id: nome, name: nome }, date: Date.UTC(ano, mes, 1), placement: 1, trophyKey: "champion" });
const fila = context.trofeusDaCapa([t(2024, 5, "novo"), t(2023, 6, "mesmo-ano"), t(2022, 1, "velho")], context.playerSelosTop20(jogador("p1")));
assert.deepStrictEqual(valor(fila.map((x) => x.event?.id || x.rotulo)), ["novo", "1º no Top 25 de 2023", "mesmo-ano", "velho"]);

// ---------------------------------------------------------------- html da fila
const html = context.teamCapaTrofeus(context.playerSelosTop20(jogador("p1")));
assert(html.includes('href="#/news/top-20-teste"') && html.includes('title="1º no Top 25 de 2023"') && html.includes('src="assets/trofeus-top20/2023-01.png"'));
assert(!html.includes("#/tournaments/"), "selo nao leva a campeonato");

// ---------------------------------------------------------------- lista de verdade
// Cada ano publicado com 25 vagas, ids unicos e as 25 imagens no disco (Top 25 desde 16/12/2026).
for (const [ano, { noticia, jogadores }] of Object.entries(rodar("TOP20_DO_ANO"))) {
  if (ano === "2023") continue;
  const saiu = jogadores.filter(Boolean); // 2026 e revelado aos poucos: as vagas ainda secretas sao null, sempre no comeco
  assert(noticia && jogadores.length === 25 && saiu.length && new Set(saiu).size === saiu.length && jogadores.slice(-saiu.length).every(Boolean), `lista de ${ano}`);
  for (let p = 1; p <= 25; p++) assert(fs.existsSync(path.join(raiz, `assets/trofeus-top20/${ano}-${String(p).padStart(2, "0")}.png`)), `imagem ${ano}-${p}`);
}
console.log("test_top20_selos ok");
