// Publica cada posicao do Top 25 de 2026 na hora marcada (.github/workflows/top25.yml).
// Os textos e as artes de quem falta ficam trancados em noticias/<materia>.enc (AES-256-GCM);
// a chave e o segredo TOP25_CHAVE do GitHub. O log do Actions e publico: aqui so se
// escreve o que ja saiu.
//
//   node scripts/revelar_top25.js espera   (dorme ate a hora da proxima, no maximo 5 horas)
//   node scripts/revelar_top25.js          (grava a posicao vencida e imprime a mensagem do commit)

const { createCipheriv, createDecipheriv, randomBytes } = require("crypto");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const MATERIA = "2026-12-26-top-25-jogadores-de-2026";
const SLUG = MATERIA.slice(11);
const ESPERA_MAXIMA = 5 * 3600000; // um job do GitHub morre em 6 horas

function tranca(pacote, chave) {
  const iv = randomBytes(12);
  const cifra = createCipheriv("aes-256-gcm", Buffer.from(chave, "hex"), iv);
  const corpo = Buffer.concat([cifra.update(zlib.gzipSync(JSON.stringify(pacote))), cifra.final()]);
  return Buffer.concat([iv, cifra.getAuthTag(), corpo]);
}

function abre(arquivo, chave) {
  const cifra = createDecipheriv("aes-256-gcm", Buffer.from(chave, "hex"), arquivo.subarray(0, 12), { authTagLength: 16 });
  cifra.setAuthTag(arquivo.subarray(12, 28));
  return JSON.parse(zlib.gunzipSync(Buffer.concat([cifra.update(arquivo.subarray(28)), cifra.final()])));
}

// A posicao mais adiantada cuja hora ja passou. Cada estado do pacote e a materia inteira
// ate ali, entao uma que atrasou sai junto da seguinte.
function posicaoDevida(horas, agora) {
  return Math.min(...Object.keys(horas).map(Number).filter((n) => Date.parse(horas[n]) <= agora));
}

// Quanto esta execucao dorme e se ainda resta posicao para a proxima execucao esperar.
function espera(horas, publicada, agora) {
  const falta = Math.min(...Object.values(horas).map((h) => Date.parse(h) - agora).filter((ms) => ms > 0));
  const segue = falta < Infinity;
  const atrasada = posicaoDevida(horas, agora) < publicada;
  return { segue, ms: segue && !atrasada ? Math.min(falta + 1000, ESPERA_MAXIMA) : 0 };
}

function blocoDe2026(app) {
  const inicio = app.indexOf("  2026: {\n", app.indexOf("const TOP20_DO_ANO"));
  const fim = app.indexOf("\n  },\n", inicio) + 6;
  if (inicio < 0 || fim < 6) throw new Error("nao achei o 2026 do TOP20_DO_ANO no app.js");
  return { inicio, fim, publicada: 26 - (app.slice(inicio, fim).match(/^ {6}"[\w-]{60,}"/gm) || []).length };
}

function aplica(raiz, pacote, n) {
  const { artigo, bloco, previa, imagens } = pacote.estados[n];
  const em = (...partes) => path.join(raiz, ...partes);
  const troca = (arquivo, muda) => fs.writeFileSync(em(arquivo), muda(fs.readFileSync(em(arquivo), "utf8")));

  troca("app.js", (s) => { const { inicio, fim } = blocoDe2026(s); return s.slice(0, inicio) + bloco + s.slice(fim); });
  troca("index.html", (s) => s.replace(/app\.js\?v=(\d+)/, (_, v) => `app.js?v=${Number(v) + 1}`));
  troca("news.json", (s) => {
    const news = JSON.parse(s);
    const i = news.artigos.findIndex((a) => a.slug === SLUG);
    if (i < 0) throw new Error("a materia nao esta no news.json");
    news.artigos[i] = artigo;
    news.geradoEm = new Date().toISOString();
    return JSON.stringify(news, null, 2);
  });
  fs.writeFileSync(em("news", SLUG, "index.html"), previa);

  const pasta = em("assets/noticias", SLUG);
  fs.readdirSync(pasta).filter((f) => f.startsWith("imagem-")).forEach((f) => fs.rmSync(path.join(pasta, f)));
  for (const [nome, id] of imagens) fs.writeFileSync(path.join(pasta, nome), Buffer.from(pacote.imagens[id], "base64"));
}

async function main() {
  const raiz = path.resolve(__dirname, "..");
  const trancado = path.join(raiz, "noticias", `${MATERIA}.enc`);
  if (!fs.existsSync(trancado)) return; // depois do no 1, o .enc sai do repositorio
  const pacote = abre(fs.readFileSync(trancado), process.env.TOP25_CHAVE);
  const { publicada } = blocoDe2026(fs.readFileSync(path.join(raiz, "app.js"), "utf8"));
  if (process.argv[2] === "espera") {
    const { segue, ms } = espera(pacote.horas, publicada, Date.now());
    if (segue && process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "segue=1\n");
    await new Promise((pronto) => setTimeout(pronto, ms));
    return;
  }
  const n = posicaoDevida(pacote.horas, Date.now());
  const refazer = Boolean(process.env.REFAZER);
  if (!pacote.estados[n] || (publicada <= n && !refazer)) return;
  aplica(raiz, pacote, n);
  console.log(`noticia: Top 25 de 2026, Nº ${n} ${pacote.nicks[n]}${refazer ? " (refeito)" : ""}`);
}

module.exports = { tranca, abre, posicaoDevida, espera, blocoDe2026, aplica, SLUG, MATERIA };
if (require.main === module) main();
