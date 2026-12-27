// Publicador do Top 25 de 2026: nada sai antes da hora, a chave errada nao abre e a troca
// so mexe na materia e no 2026 do app.js.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { tranca, abre, posicaoDevida, espera, blocoDe2026, aplica, SLUG } = require("./revelar_top25.js");

const chave = "a".repeat(64);
const id = (c) => c.repeat(70);
const bloco = (...ids) => `  2026: {\n    noticia: "x",\n    jogadores: [\n${ids.map((x) => `      "${x}", // n\n`).join("")}    ],\n  },\n`;
const pacote = {
  horas: { 25: "2026-12-26T19:30:00-03:00", 24: "2026-12-26T21:00:00-03:00", 23: "2026-12-26T22:30:00-03:00" },
  nicks: { 24: "Segredo" },
  imagens: { a: Buffer.from("nova").toString("base64") },
  estados: { 24: { artigo: { slug: SLUG, html: "novo" }, bloco: bloco(id("b"), id("c")), previa: "previa nova", imagens: [["imagem-1.jpg", "a"]] } },
};

const trancado = tranca(pacote, chave);
assert(!trancado.includes("Segredo"), "o arquivo nao mostra nome");
assert.deepStrictEqual(abre(trancado, chave), pacote);
assert.throws(() => abre(trancado, "b".repeat(64)), "chave errada nao abre");

const as = (h) => posicaoDevida(pacote.horas, Date.parse(`2026-12-26T${h}-03:00`));
assert.deepStrictEqual([as("19:00:00"), as("20:59:59"), as("21:00:00"), as("22:29:59"), as("23:50:00")], [Infinity, 25, 24, 24, 23]);

// Espera a proxima hora (no maximo 5 horas); a atrasada sai sem esperar; depois da ultima, a corrente para.
const dorme = (h, publicada) => espera(pacote.horas, publicada, Date.parse(`2026-12-26T${h}-03:00`));
assert.deepStrictEqual(dorme("20:00:00", 25), { segue: true, ms: 3601000 });
assert.deepStrictEqual(dorme("08:00:00", 26), { segue: true, ms: 5 * 3600000 });
assert.deepStrictEqual(dorme("21:10:00", 25), { segue: true, ms: 0 });
assert.deepStrictEqual(dorme("22:31:00", 24), { segue: false, ms: 0 });
assert.deepStrictEqual(dorme("22:31:00", 23), { segue: false, ms: 0 });

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "top25-"));
try {
  const grava = (f, s) => { fs.mkdirSync(path.dirname(path.join(raiz, f)), { recursive: true }); fs.writeFileSync(path.join(raiz, f), s); };
  const le = (f) => fs.readFileSync(path.join(raiz, f), "utf8");
  const app = (b) => `antes\nconst TOP20_DO_ANO = {\n  2025: {\n    jogadores: ["y"],\n  },\n${b}};\ndepois\n`;
  grava("app.js", app(bloco(id("c"))));
  grava("index.html", '<script src="app.js?v=9"></script>');
  grava("news.json", JSON.stringify({ artigos: [{ slug: "outra", html: "fica" }, { slug: SLUG, html: "velho" }] }));
  grava(`news/${SLUG}/index.html`, "previa velha");
  for (const f of ["imagem-1.jpg", "imagem-2.jpg", "capa.webp"]) grava(`assets/noticias/${SLUG}/${f}`, "velha");
  assert.strictEqual(blocoDe2026(le("app.js")).publicada, 25);
  aplica(raiz, pacote, 24);
  assert.strictEqual(le("app.js"), app(bloco(id("b"), id("c"))));
  assert.strictEqual(blocoDe2026(le("app.js")).publicada, 24);
  assert(le("index.html").includes("app.js?v=10"));
  assert.deepStrictEqual(JSON.parse(le("news.json")).artigos, [{ slug: "outra", html: "fica" }, { slug: SLUG, html: "novo" }]);
  assert.deepStrictEqual(fs.readdirSync(path.join(raiz, "assets/noticias", SLUG)).sort(), ["capa.webp", "imagem-1.jpg"]);
  assert.strictEqual(le(`assets/noticias/${SLUG}/imagem-1.jpg`), "nova");
} finally {
  fs.rmSync(raiz, { recursive: true, force: true });
}
console.log("test_revelar_top25 ok");
