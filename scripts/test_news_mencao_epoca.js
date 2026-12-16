// Mencao a jogador numa materia com o escudo da equipe da epoca (16/12/2026): o link
// #/players/<id>?equipe=<equipe>[&evento=<evento>] mostra o escudo daquela equipe (e da
// fase dela no evento). Desenho em docs/superpowers/specs/2026-12-16-top20-numeros-design.md.
// Link de equipe #/teams/<id>?fase=<fase> mostra o escudo da fase (matéria de 2025, Black Cyber).
// Carrega app.js e news.js num contexto vm com o DOM em stub, como o test_top20_selos.js.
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
context.document = {
  title: "", body: stub, documentElement: stub,
  getElementById: () => ({ ...stub }),
  querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ ...stub }),
  addEventListener: noop, removeEventListener: noop,
};
context.location = { hash: "" };
context.history = { pushState: noop, replaceState: noop };
context.requestAnimationFrame = () => 0;
context.fetch = () => new Promise(noop);
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(raiz, "raating-core.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(raiz, "app.js"), "utf8"), context);
context.Community = { esc: (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;") };
vm.runInContext(fs.readFileSync(path.join(raiz, "news.js"), "utf8"), context);

// A jogou o e1 como "Fase", com outro escudo; p1 hoje esta na C.
vm.runInContext(`state.db = {
  teams: [
    { id: "A", name: "Alfa", logo: "a.png", profile: { nomes: [{ id: "F", nome: "Fase", logo: "fase.png", eventos: ["e1"] }] } },
    { id: "C", name: "Gama", logo: "c.png" },
  ],
  players: [{ id: "p1", nick: "Um", currentTeam: "C", matches: 3 }],
  tournaments: [{ id: "e1", name: "Copa e1" }],
  matches: [],
};`, context);

const { logoDaMencao } = context.News;
assert.strictEqual(typeof logoDaMencao, "function", "o news.js expoe logoDaMencao");
const q = (s) => new URLSearchParams(s);

assert(logoDaMencao("players", "p1", q("equipe=A")).includes('src="a.png"'), "com ?equipe=, o escudo da equipe da epoca");
assert(logoDaMencao("players", "p1", q("equipe=A&evento=e1")).includes('src="fase.png"'), "com &evento=, o escudo da fase naquele evento");
assert(logoDaMencao("players", "p1").includes('src="c.png"'), "sem parametro, o escudo de hoje");
const errado = logoDaMencao("players", "p1", q("equipe=zzz"));
assert(errado.includes('src="c.png"') && !errado.includes("clean-logo logo-empty"), "equipe que nao existe cai no escudo de hoje, nunca na caixa vazia");
assert(logoDaMencao("teams", "A", q("equipe=C")).includes('src="a.png"'), "link de equipe nao le ?equipe=");
// #/teams/<hoje>?fase=<fase> (a forma que o site usa para a fase): o escudo da fase
assert(logoDaMencao("teams", "A", q("fase=F")).includes('src="fase.png"'), "link de equipe com ?fase=, o escudo da fase");
assert(logoDaMencao("teams", "A", q("")).includes('src="a.png"'), "link de equipe sem fase, o escudo de hoje");
assert(logoDaMencao("teams", "A", q("fase=zzz")).includes('src="a.png"'), "fase que a equipe nao tem cai no escudo de hoje");

console.log("test_news_mencao_epoca: ok");
