// A votacao (/votacao/) num navegador de verdade, com o Supabase trocado por
// scripts/fake_supabase.js: nada chega ao banco.
//
//   node scripts/test_votacao_navegador.cjs [pasta-para-capturas]
//
// CHROMIUM=<caminho do executavel> usa um navegador ja instalado.
//
// Cada cenario roda na propria janela, todos ao mesmo tempo: o caminho inteiro
// no computador e no celular, conta nova com codigo, falhas no envio, prazo
// vencendo com a pagina aberta, troca de conta, resultado e larguras.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { chromium } = require("playwright");

const raiz = path.join(__dirname, "..");
const capturas = process.argv[2] || null;
if (capturas) fs.mkdirSync(capturas, { recursive: true });
const fakeSdk = fs.readFileSync(path.join(__dirname, "fake_supabase.js"), "utf8");
const cedula = JSON.parse(fs.readFileSync(path.join(raiz, "votacao/cedula.json"), "utf8"));
delete cedula.vencedores; // depois de 24/12 o arquivo tem o resultado; aqui a votacao esta aberta
const todas = [...cedula.misto, ...cedula.inclusivo];
const nulos = Object.fromEntries(todas.map((c) => [c.id, "nulo"]));

const ALICE = "11111111-1111-4111-8111-111111111111";
const BRUNO = "22222222-2222-4222-8222-222222222222";
const usuarios = [
  { id: ALICE, email: "alice@teste.univlr", senha: "senha-da-alice", username: "alice_teste" },
  { id: BRUNO, email: "bruno@teste.univlr", senha: "senha-do-bruno", username: "bruno_teste" },
];
const daqui = (ms) => new Date(Date.now() + ms).toISOString();
const DIA = 864e5;
const dados = (extra = {}, votacao = {}) => ({
  atraso: [5, 40], usuarios,
  votacao: { fecha: daqui(4 * DIA), categorias: Object.fromEntries(todas.map((c) => [c.id, c.itens.map((i) => i.id)])), ...votacao },
  ...extra,
});

function servidor() {
  const porta = 20000 + Math.floor(Math.random() * 20000);
  const processo = spawn(process.execPath, ["local-static-server.cjs"], { cwd: raiz, env: { ...process.env, PORT: String(porta) } });
  return new Promise((ok, falha) => {
    processo.stdout.on("data", (d) => { if (String(d).includes("local server")) ok({ url: `http://127.0.0.1:${porta}`, processo }); });
    processo.on("exit", (c) => falha(new Error(`servidor saiu com ${c}`)));
  });
}

let navegador;
let base;

async function abre(fake, { largura = 1440, altura = 900, tema, antes, folha = cedula, caminho = "/votacao/" } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura } });
  const pagina = await contexto.newPage();
  pagina.setDefaultTimeout(8000);
  const erros = [];
  pagina.on("pageerror", (e) => erros.push(String(e)));
  await pagina.addInitScript(([d, t]) => {
    window.__FAKE_SUPABASE__ = d;
    if (t) localStorage.setItem("univlr-tema", t);
  }, [fake, tema]);
  if (antes) await pagina.addInitScript(antes.fn, antes.arg);
  await pagina.route("**/*", (rota) => {
    const url = new URL(rota.request().url());
    if (url.hostname !== "127.0.0.1") return rota.abort();
    if (url.pathname === "/supabase-js.js") return rota.fulfill({ contentType: "application/javascript", body: fakeSdk });
    if (url.pathname === "/votacao/cedula.json" && folha) return rota.fulfill({ json: folha, headers: { date: new Date().toUTCString() } });
    // O Render responde /votacao sem redirecionar para /votacao/.
    if (url.pathname === "/votacao") return rota.fulfill({ contentType: "text/html", body: fs.readFileSync(path.join(raiz, "votacao/index.html"), "utf8") });
    return rota.continue();
  });
  await pagina.goto(base + caminho);
  return { pagina, fecha: async () => { assert.deepStrictEqual(erros, []); await contexto.close(); } };
}

const foto = async (pagina, nome, inteira = false) => {
  if (!capturas) return;
  await pagina.waitForTimeout(700); // a troca de tela acaba antes
  await pagina.screenshot({ path: path.join(capturas, `${nome}.png`), fullPage: inteira });
};
const texto = (pagina, seletor) => pagina.locator(seletor).first().innerText();
const entra = async (pagina, email, senha) => {
  if (await pagina.locator('.auth-corpo [data-ir="entrar"]').count()) await pagina.click('.auth-corpo [data-ir="entrar"]');
  await pagina.fill('.auth-corpo [name="email"]', email);
  await pagina.fill('.auth-corpo [name="senha"]', senha);
  await pagina.click('.auth-corpo button[type="submit"]');
  await pagina.waitForSelector(".auth-overlay", { state: "detached" });
};

// Nada passa da borda, nenhum texto cortado e nada do topo por cima do conteudo.
async function confereLayout(pagina, onde) {
  const r = await pagina.evaluate(() => {
    const engrenagem = document.querySelector(".vp-ajustes-botao").getBoundingClientRect();
    const coberto = (e) => { const b = e.getBoundingClientRect(); return b.right > engrenagem.left && b.left < engrenagem.right && b.bottom > engrenagem.top && b.top < engrenagem.bottom; };
    // Palavra partida no meio: um pedaco em cada linha.
    const partida = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).some((n) => [...n.data.matchAll(/\S+/g)].some((m) => {
      const r = document.createRange();
      r.setStart(n, m.index);
      r.setEnd(n, m.index + m[0].length);
      return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1;
    }));
    const v = (e) => { const b = e.getBoundingClientRect(); return b.width && b.height ? b : null; };
    return {
      rola: document.documentElement.scrollWidth - innerWidth,
      fora: [...document.querySelectorAll("#vt *")].filter((e) => { const b = v(e); return b && !e.closest(".vt-anuncio, .vt-folha, .vt-arte, .vt-campo") && (b.right > innerWidth + 1 || b.left < -1); }).map((e) => e.className || e.tagName),
      coberto: [...document.querySelectorAll(".vt-envio p, .vt-envio button")].filter(coberto).map((e) => e.textContent),
      partida: [...document.querySelectorAll("#vt strong, #vt em, #vt small, #vt h1, #vt h2")].filter((e) => v(e) && partida(e)).map((e) => e.textContent),
      cortado: [...document.querySelectorAll("#vt strong, #vt em, #vt small, #vt h1, #vt h2, #vt p, #vt .vt-botao")].filter((e) => v(e) && (e.scrollWidth > e.clientWidth + 1) && getComputedStyle(e).display !== "inline").map((e) => `${e.tagName}: ${e.textContent}`),
    };
  });
  assert.deepStrictEqual(r, { rola: Math.min(0, r.rola), fora: [], coberto: [], partida: [], cortado: [] }, onde);
}

// Nenhuma categoria que falta revelar pode estar em lugar nenhum da pagina.
async function semVazar(pagina, lista, ate) {
  const html = await pagina.evaluate(() => document.querySelector("#vt").innerHTML);
  for (const c of cedula[lista].slice(ate)) {
    assert(!html.includes(c.id), `${lista}: ${c.id} apareceu antes da hora`);
    if (!cedula[lista].slice(0, ate).some((a) => a.nome.includes(c.nome))) assert(!html.includes(`>${c.nome}<`), `${lista}: "${c.nome}" apareceu antes da hora`);
  }
}

// Vota na lista inteira; `escolhe(c, i)` diz em quem. Com `pressa`, a pessoa
// clica na porta para nao esperar a revelacao.
async function votaLista(pagina, lista, escolhe, { de = 0, pressa, cadaUma } = {}) {
  for (let i = de; i < cedula[lista].length; i++) {
    const c = cedula[lista][i];
    if (pressa) {
      for (let n = 0; n < 40 && !(await pagina.locator(`.vt-grade[aria-label="${c.nome}"]`).count()); n++) {
        await pagina.evaluate(() => document.querySelector(".vt-porta")?.click());
        await pagina.waitForTimeout(60);
      }
    }
    await pagina.waitForSelector(`.vt-grade[aria-label="${c.nome}"]`);
    assert.strictEqual(await texto(pagina, ".vt-cat-topo h2"), c.nome);
    assert.strictEqual(await pagina.locator(".vt-grade .vt-peca").count(), c.itens.length);
    assert.strictEqual(await pagina.locator(".vt-votos .vt-fatia").count(), i);
    await semVazar(pagina, lista, i + 1);
    if (cadaUma) await cadaUma(c, i);
    await pagina.locator(`[data-voto="${escolhe(c, i)}"]`).click();
  }
  await pagina.waitForSelector(".vt-poster");
}
const primeiro = (c) => c.itens[0].id;

const cenarios = {
  // Sem conta ate a cedula enviada, mudando um voto depois.
  async computador() {
    const { pagina, fecha } = await abre(dados());
    await pagina.waitForSelector(".vt-porta .vt-botao");
    assert.match(await texto(pagina, ".vt-prazo"), /^Encerra em 4d 0h$|^Encerra em 3d 23h$/);
    await semVazar(pagina, "misto", 0);
    await semVazar(pagina, "inclusivo", 0);
    await foto(pagina, "01-porta");
    await pagina.click(".vt-porta .vt-botao");
    await pagina.waitForSelector(".auth-overlay");
    assert.strictEqual(await texto(pagina, ".auth-corpo h2"), "Criar conta");
    await entra(pagina, "alice@teste.univlr", "senha-da-alice");
    await votaLista(pagina, "misto", (c, i) => (i === 3 ? "nulo" : primeiro(c)), {
      cadaUma: async (c, i) => { if (i === 4) { await confereLayout(pagina, "lista 1440"); await foto(pagina, "02-lista"); } },
    });
    assert.strictEqual(await pagina.locator("[data-enviar]").count(), 0, "so envia com as duas listas");
    assert.match(await texto(pagina, ".vt-envio"), /Misto completo/);
    await foto(pagina, "03-misto-completo", true);
    await pagina.click('.vt-envio [data-lista="inclusivo"]');
    await pagina.click('.vt-lacre .vt-botao:text("Começar")');
    await votaLista(pagina, "inclusivo", primeiro, { pressa: true });
    assert.strictEqual(await texto(pagina, "h1"), "Confira seus votos");
    assert.strictEqual(await pagina.locator(".vt-poster .vt-peca").count(), 16);
    assert.strictEqual(await pagina.locator(".vt-poster .vt-seu").count(), 16);
    assert.match(await texto(pagina, ".vt-envio"), /ainda não foram enviados/);
    await confereLayout(pagina, "cedula 1440");
    await foto(pagina, "04-cedula", true);
    await pagina.dblclick("[data-enviar]"); // clique duplo envia uma vez
    await pagina.waitForSelector(".vt-envio.ok");
    assert.strictEqual(await texto(pagina, "h1"), "Meus votos de 2026");
    const gravados = () => pagina.evaluate(() => window.Community.meusVotos());
    const esperado = Object.fromEntries(todas.map((c) => [c.id, primeiro(c)]));
    esperado[cedula.misto[3].id] = "nulo";
    assert.deepStrictEqual(await gravados(), esperado);
    assert.strictEqual(await pagina.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("univlr-votacao"))), false, "enviado, o rascunho sai");

    // Mudar um voto: o antigo vale ate confirmar de novo.
    const c = cedula.inclusivo[0];
    await pagina.click('[data-de="inclusivo"][data-ir="0"]');
    await pagina.waitForSelector(`.vt-grade[aria-label="${c.nome}"]`);
    assert.strictEqual(await pagina.getAttribute(`[data-voto="${primeiro(c)}"]`, "aria-pressed"), "true");
    await pagina.locator(`[data-voto="${c.itens[1].id}"]`).click();
    await pagina.waitForSelector("[data-enviar]");
    assert.match(await texto(pagina, ".vt-envio"), /1 voto mudou/);
    assert.deepStrictEqual(await gravados(), esperado, "sem confirmar, nada muda no banco");
    await pagina.waitForTimeout(700);
    await pagina.click("[data-enviar]");
    await pagina.waitForSelector(".vt-envio.ok");
    assert.deepStrictEqual(await gravados(), { ...esperado, [c.id]: c.itens[1].id });
    await foto(pagina, "05-enviado", true);
    await fecha();
  },

  // No celular, saindo no meio: volta de onde parou, com a categoria ja vista aberta.
  async celular() {
    const { pagina, fecha } = await abre(dados({ logado: ALICE }), { largura: 375, altura: 667 });
    await pagina.click(".vt-porta .vt-botao");
    for (let i = 0; i < 4; i++) {
      const c = cedula.misto[i];
      await pagina.waitForSelector(`.vt-grade[aria-label="${c.nome}"]`);
      await confereLayout(pagina, `celular ${c.id}`);
      // O titulo da categoria fica colado logo abaixo do menu, sem sumir atras dele.
      await pagina.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      const preso = await pagina.evaluate(() => [document.querySelector(".topbar").getBoundingClientRect().bottom, document.querySelector(".vt-cat-topo").getBoundingClientRect().top]);
      assert(preso[1] >= preso[0] - 1, `titulo atras do menu: ${preso}`);
      if (i === 1) await foto(pagina, "06-celular-lista");
      await pagina.locator(`[data-voto="${primeiro(c)}"]`).click();
    }
    await pagina.waitForSelector(`.vt-grade[aria-label="${cedula.misto[4].nome}"]`);
    await pagina.reload();
    await pagina.waitForSelector(`.vt-grade[aria-label="${cedula.misto[4].nome}"]`);
    assert.strictEqual(await pagina.locator(".vt-votos .vt-fatia").count(), 4);

    // Mudar um ja dado e voltar sem votar na da vez.
    await pagina.click('.vt-fatia[data-ir="1"]');
    await pagina.waitForSelector(`.vt-grade[aria-label="${cedula.misto[1].nome}"]`);
    await pagina.waitForTimeout(500);
    await pagina.click("[data-segue]");
    await votaLista(pagina, "misto", primeiro, { de: 4, pressa: true });
    await pagina.click('.vt-envio [data-lista="inclusivo"]');
    await pagina.click('.vt-lacre .vt-botao:text("Começar")');
    await votaLista(pagina, "inclusivo", primeiro, { cadaUma: (c) => confereLayout(pagina, `celular ${c.id}`) });
    await confereLayout(pagina, "celular cedula");
    await foto(pagina, "07-celular-cedula", true);
    await pagina.reload();
    await pagina.waitForSelector("[data-enviar]");
    await pagina.click("[data-enviar]");
    await pagina.waitForSelector(".vt-envio.ok");
    await fecha();
  },

  // Conta nova: codigo errado, reenvio, troca de e-mail, e-mail repetido. Alguem
  // ja tinha comecado um cadastro com o e-mail dela, com outra senha e outro nome.
  async contaNova() {
    const antes = { id: "33333333-3333-4333-8333-333333333333", email: "carla@teste.univlr", senha: "senha-de-outro", username: "nome_de_outro", pendente: true };
    const antes2 = { ...antes, id: "44444444-4444-4444-8444-444444444444", email: "eva@teste.univlr" };
    const { pagina, fecha } = await abre(dados({ confirmaEmail: true, usuarios: [...usuarios, antes, antes2] }));
    const erro = async (re) => { await pagina.waitForFunction((r) => new RegExp(r).test([...document.querySelectorAll(".auth-erro:not([hidden])")].map((e) => e.textContent).join()), re.source); };
    const cadastra = async (nome, email) => {
      await pagina.fill('[name="username"]', nome);
      await pagina.fill('.auth-corpo [name="email"]', email);
      await pagina.fill('.auth-corpo [name="senha"]', "senha-de-teste");
      await pagina.click('.auth-corpo button[type="submit"]');
    };
    await pagina.click(".vt-porta .vt-botao");
    await pagina.waitForSelector('[name="username"]');
    await cadastra("carla_teste", "alice@teste.univlr");
    await erro(/Já existe conta com esse e-mail/);
    await cadastra("carla_teste", "errado@teste.univlr");
    await pagina.waitForSelector('[name="codigo"]');
    await foto(pagina, "08-codigo");
    await pagina.click('[data-ir="cadastrar"]');
    assert.strictEqual(await pagina.inputValue('[name="username"]'), "carla_teste");
    assert.strictEqual(await pagina.inputValue('.auth-corpo [name="email"]'), "errado@teste.univlr");
    await cadastra("carla_teste", "carla@teste.univlr");
    await pagina.waitForSelector('[name="codigo"]');
    await pagina.fill('[name="codigo"]', "111111");
    await pagina.click('.auth-corpo button[type="submit"]');
    await erro(/Código errado ou vencido/);
    await pagina.click("[data-reenviar]");
    await pagina.waitForFunction(() => document.querySelector("[data-reenviar]").textContent === "Código reenviado");

    await pagina.fill('[name="codigo"]', "123 456"); // colado com espaco
    await pagina.click('.auth-corpo button[type="submit"]');
    await pagina.waitForSelector(`.vt-grade[aria-label="${cedula.misto[0].nome}"]`); // a primeira porta abriu sozinha
    assert.strictEqual(await pagina.locator(".auth-overlay").count(), 0);
    const tenta = (senha) => pagina.evaluate(async (s) => {
      await window.Community.sair();
      return window.Community.entrar({ email: "carla@teste.univlr", password: s }).then(() => "entrou", (e) => e.message);
    }, senha);
    assert.strictEqual(await pagina.evaluate(() => window.Community.perfil().username), "carla_teste");
    assert.strictEqual(await tenta("senha-de-outro"), "Invalid login credentials", "quem comecou o cadastro nao pode entrar");
    assert.strictEqual(await tenta("senha-de-teste"), "entrou");

    // Fechou a janela sem confirmar: entrar com a senha volta ao codigo.
    await pagina.evaluate(() => window.Community.sair());
    await pagina.click(".vt-porta .vt-botao");
    await cadastra("davi_teste", "davi@teste.univlr");
    await pagina.waitForSelector('[name="codigo"]');
    await pagina.click(".auth-fechar");
    await pagina.click(".vt-porta .vt-botao");
    await pagina.click('[data-ir="entrar"]');
    await pagina.fill('.auth-corpo [name="email"]', "davi@teste.univlr");
    await pagina.fill('.auth-corpo [name="senha"]', "senha-de-teste");
    await pagina.click('.auth-corpo button[type="submit"]');
    await pagina.waitForSelector('[name="codigo"]');
    const trocas = () => pagina.evaluate(() => window.__FAKE_SUPABASE_LOG__.filter((x) => x === "updateUser").length);
    const ate = await trocas();
    await pagina.fill('[name="codigo"]', "123456");
    await pagina.click('.auth-corpo button[type="submit"]');
    await pagina.waitForSelector(`.vt-grade[aria-label="${cedula.misto[0].nome}"]`);
    assert.strictEqual(await trocas(), ate, "primeira tentativa nao regrava a senha");

    // E-mail ja tentado por outro, e a senha nao grava: ninguem fica dentro.
    await pagina.evaluate(() => window.Community.sair());
    await pagina.click(".vt-porta .vt-botao");
    await cadastra("eva_teste", "eva@teste.univlr");
    await pagina.waitForSelector('[name="codigo"]');
    await pagina.evaluate(() => { window.__FAKE_FALHA__ = (x) => x === "updateUser"; });
    await pagina.fill('[name="codigo"]', "123456");
    await pagina.click('.auth-corpo button[type="submit"]');
    await erro(/a senha não foi gravada/);
    assert.strictEqual(await pagina.evaluate(() => window.Community.logado()), false);
    await fecha();
  },

  // Tudo votado; a rede cai, a conta e suspensa, o prazo vence.
  async falhasNoEnvio() {
    const rascunho = { fn: ([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, arg: [`univlr-votacao-2026:${ALICE}`, JSON.stringify({ votos: nulos })] };
    const { pagina, fecha } = await abre(dados({ logado: ALICE }), { antes: rascunho });
    await pagina.waitForSelector("[data-enviar]");
    await pagina.evaluate(() => { window.__FAKE_FALHA__ = (x) => x === "enviar_votos"; });
    await pagina.click("[data-enviar]");
    await pagina.waitForSelector(".vt-envio .ruim");
    await foto(pagina, "09-falha-de-rede");
    assert.strictEqual(await pagina.locator("[data-enviar]:not([disabled])").count(), 1, "da para tentar de novo");
    assert.strictEqual(await pagina.locator(".vt-poster .vt-peca").count(), 16, "os votos continuam na tela");
    // A sessao cai: os votos esperam a pessoa entrar de novo.
    await pagina.evaluate(async () => { window.__FAKE_FALHA__ = null; await window.Community.sair(); });
    await pagina.waitForSelector(".vt-porta .vt-botao");
    await pagina.click(".vt-porta .vt-botao");
    await entra(pagina, "alice@teste.univlr", "senha-da-alice");
    await pagina.waitForSelector("[data-enviar]");
    await pagina.click("[data-enviar]");
    await pagina.waitForSelector(".vt-envio.ok");
    await fecha();
  },

  // O banco encerrou e a tela ainda nao sabe.
  async prazoVenceNoEnvio() {
    const arg = [`univlr-votacao-2026:${ALICE}`, JSON.stringify({ votos: nulos })];
    const { pagina, fecha } = await abre(dados({ logado: ALICE }, { fecha: daqui(6000) }), { antes: { fn: ([k, v]) => localStorage.setItem(k, v), arg } });
    await pagina.waitForSelector("[data-enviar]");
    await pagina.evaluate(() => { const real = Date.now(); const ini = performance.now(); Date.now = () => real - 36e5 + performance.now() - ini; }); // relogio da pessoa atrasado
    await pagina.evaluate(() => { const r = window.Community.enviarVotos; window.Community.enviarVotos = () => Promise.reject({ message: "votacao encerrada", code: "P0001" }); void r; });
    await pagina.click("[data-enviar]");
    await pagina.waitForFunction(() => /Votação encerrada/.test(document.querySelector("#vt").innerText));
    assert.match(await texto(pagina, ".vt-prazo"), /Resultado em 24\/12/);
    assert.strictEqual(await pagina.locator("[data-enviar]").count(), 0);
    await fecha();
  },

  // Depois do prazo: quem votou ve a propria cedula, sem mudar nada.
  async encerrada() {
    const fim = { fecha: daqui(-1000), votos: { [ALICE]: Object.fromEntries(todas.map((c) => [c.id, primeiro(c)])) } };
    const com = await abre(dados({ logado: ALICE }, fim));
    await com.pagina.waitForSelector(".vt-poster");
    assert.strictEqual(await com.pagina.locator(".vt-poster .vt-peca").count(), 16);
    assert.strictEqual(await com.pagina.locator(".vt-seu, [data-ir], [data-enviar], [data-lista]").count(), 0);
    await foto(com.pagina, "10-encerrada-com-votos", true);
    await com.fecha();
    const sem = await abre(dados({ logado: BRUNO }, fim));
    await sem.pagina.waitForFunction(() => /Votação encerrada/.test(document.querySelector(".vt-lacre")?.innerText || ""));
    await sem.pagina.waitForTimeout(800);
    await sem.pagina.click(".vt-porta");
    await sem.pagina.waitForTimeout(800);
    await semVazar(sem.pagina, "misto", 0);
    assert.strictEqual(await sem.pagina.locator(".auth-overlay, .vt-grade").count(), 0);
    await foto(sem.pagina, "11-encerrada-sem-votos");
    await sem.fecha();
  },

  // Rascunho de uma conta nao aparece na outra, e o que saiu da cedula e descartado.
  async contasERascunhoVelho() {
    const velho = { votos: { [cedula.misto[0].id]: "ninguem", "misto-inventada": "nulo" }, ab: { misto: 7 }, lista: "xyz" };
    const { pagina, fecha } = await abre(dados({ logado: BRUNO }), { antes: { fn: ([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, arg: [`univlr-votacao-2026:${BRUNO}`, JSON.stringify(velho)] } });
    await pagina.waitForSelector(`.vt-grade[aria-label="${cedula.misto[0].nome}"]`);
    await pagina.locator(`[data-voto="${primeiro(cedula.misto[0])}"]`).click();
    await pagina.waitForSelector(`.vt-grade[aria-label="${cedula.misto[1].nome}"]`);
    await pagina.evaluate(async () => { await window.Community.sair(); await window.Community.entrar({ email: "alice@teste.univlr", password: "senha-da-alice" }); });
    await pagina.waitForSelector(".vt-porta .vt-botao");
    assert.strictEqual(await pagina.locator(".vt-fatia").count(), 0, "voto do Bruno na conta da Alice");
    await pagina.evaluate(async () => { await window.Community.sair(); await window.Community.entrar({ email: "bruno@teste.univlr", password: "senha-do-bruno" }); });
    await pagina.waitForSelector(".vt-fatia");
    assert.strictEqual(await pagina.locator(".vt-fatia").count(), 1);
    await fecha();
  },

  // Os votos, ou o perfil, nao carregam: sem isso a pessoa pareceria nao ter votado.
  async cargaFalha() {
    for (const oque of ["votos", "profiles"]) {
      const { pagina, fecha } = await abre(dados({ logado: ALICE }, { votos: { [ALICE]: nulos } }), { antes: { fn: (x) => { if (!sessionStorage.voltou) window.__FAKE_FALHA__ = (t) => t === x; }, arg: oque } });
      await pagina.waitForSelector("[data-recarrega]");
      await foto(pagina, "12-carga-falha");
      await pagina.evaluate(() => { sessionStorage.voltou = 1; });
      await pagina.click("[data-recarrega]");
      await pagina.waitForSelector(".vt-envio.ok");
      // Com a pagina aberta, a renovacao do token com rede ruim nao desloga ninguem.
      await pagina.evaluate(() => { window.__FAKE_FALHA__ = (t) => t === "profiles"; window.__FAKE_SUPABASE_CLIENTE__.auth.__renova(); });
      await pagina.waitForTimeout(500);
      assert.strictEqual(await pagina.locator(".vt-envio.ok").count(), 1);
      assert.strictEqual(await pagina.evaluate(() => window.Community.logado()), true);
      await fecha();
    }
  },

  // Rascunho feito antes de um envio por outro aparelho: vale o que foi enviado.
  async rascunhoPorCima() {
    const meu = Object.fromEntries(todas.map((c) => [c.id, primeiro(c)]));
    const com = (rascunho) => abre(dados({ logado: ALICE }, { votos: { [ALICE]: meu } }), { antes: { fn: ([k, v]) => localStorage.setItem(k, v), arg: [`univlr-votacao-2026:${ALICE}`, JSON.stringify(rascunho)] } });
    const dois = { [todas[0].id]: "nulo", [todas[1].id]: "nulo" };
    const velho = await com({ votos: dois, base: null, ab: { misto: 2 } });
    await velho.pagina.waitForSelector(".vt-envio.ok");
    assert.strictEqual(await velho.pagina.locator(`.vt-poster strong:text-is("Nulo")`).count(), 0);
    await velho.fecha();
    const atual = await com({ votos: { ...meu, ...dois }, base: meu });
    await atual.pagina.waitForSelector("[data-enviar]");
    assert.match(await texto(atual.pagina, ".vt-envio"), /2 votos mudaram/);
    await atual.fecha();
  },

  // A conta troca enquanto o envio esta no ar: a outra nao pode ver "enviados".
  async trocaDuranteOEnvio() {
    const arg = JSON.stringify({ votos: nulos });
    const { pagina, fecha } = await abre(dados({ logado: ALICE }), { antes: { fn: ([a, b, v]) => { localStorage.setItem(a, v); localStorage.setItem(b, v); }, arg: [`univlr-votacao-2026:${ALICE}`, `univlr-votacao-2026:${BRUNO}`, arg] } });
    await pagina.waitForSelector("[data-enviar]");
    await pagina.evaluate(() => { window.Community.enviarVotos = () => new Promise((ok) => { window.__solta = ok; }); });
    await pagina.click("[data-enviar]");
    await pagina.evaluate(async () => { await window.Community.sair(); await window.Community.entrar({ email: "bruno@teste.univlr", password: "senha-do-bruno" }); });
    await pagina.waitForSelector("[data-enviar]:not([disabled])");
    await pagina.evaluate(() => window.__solta());
    await pagina.waitForTimeout(700);
    assert.match(await texto(pagina, ".vt-envio"), /ainda não foram enviados/);
    await fecha();
  },

  // A conta avisa mais de uma vez enquanto os votos carregam (nome acertado logo
  // depois do codigo, token renovado): a primeira porta abre e continua aberta.
  async avisoRepetido() {
    const { pagina, fecha } = await abre(dados({ atraso: [80, 120] }));
    await pagina.click(".vt-porta .vt-botao");
    await pagina.evaluate(() => { const i = setInterval(() => window.render(), 25); setTimeout(() => clearInterval(i), 4000); });
    await entra(pagina, "alice@teste.univlr", "senha-da-alice");
    await pagina.waitForSelector(`.vt-grade[aria-label="${cedula.misto[0].nome}"]`);
    await pagina.waitForTimeout(1500);
    assert.strictEqual(await pagina.locator(".vt-grade").count(), 1);
    await fecha();
  },

  async suspensa() {
    const { pagina, fecha } = await abre(dados({ logado: ALICE, usuarios: [{ ...usuarios[0], banida: daqui(DIA) }] }), { antes: { fn: ([k, v]) => localStorage.setItem(k, v), arg: [`univlr-votacao-2026:${ALICE}`, JSON.stringify({ votos: { [todas[0].id]: "nulo" }, ab: { misto: 2 } })] } });
    await pagina.waitForFunction(() => /suspensa/.test(document.querySelector(".vt-lacre")?.innerText || ""));
    await pagina.click(".vt-porta");
    await pagina.waitForTimeout(2500); // a porta abriria sozinha antes disto
    assert.match(await texto(pagina, ".vt-lacre"), /suspensa/);
    assert.strictEqual(await pagina.locator(".vt-grade, .vt-fatia, .auth-overlay").count(), 0);
    await fecha();
  },

  // Sem a barra no fim do endereco, e com o relogio do aparelho 5 dias adiantado.
  async semBarraERelogioErrado() {
    const { pagina, fecha } = await abre(dados(), { caminho: "/votacao", antes: { fn: (d) => { const real = Date.now.bind(Date); Date.now = () => real() + d; }, arg: 5 * DIA } });
    await pagina.waitForSelector(".vt-porta .vt-botao");
    assert.match(await texto(pagina, ".vt-prazo"), /^Encerra em (4d 0h|3d 23h)$/);
    await pagina.click(".vt-porta .vt-botao");
    await pagina.waitForSelector(".auth-overlay");
    await fecha();
  },

  async resultado() {
    const vencedores = Object.fromEntries(todas.map((c, i) => [c.id, c.itens.slice(0, i === 1 || i === 9 ? 2 : 1).map((x) => x.id)]));
    for (const [largura, altura] of [[1440, 900], [375, 667]]) {
      const { pagina, fecha } = await abre(dados({}, { fecha: daqui(-DIA) }), { largura, altura, folha: { ...cedula, vencedores } });
      await pagina.waitForSelector(".vt-poster");
      assert.strictEqual(await texto(pagina, "h1"), "Os escolhidos do público");
      assert.strictEqual(await pagina.locator(".vt-poster .vt-peca").count(), 16);
      assert.strictEqual(await pagina.locator(".vt-par").count(), 2);
      assert.strictEqual(await pagina.locator("#vt button").count(), 0);
      await confereLayout(pagina, `resultado ${largura}`);
      await foto(pagina, `13-resultado-${largura}`, true);
      await fecha();
    }
  },

  // Lista maior (50 nomes) e cedula em toda largura, nos dois temas.
  async larguras() {
    const maior = cedula.misto.length - 1;
    const semUltimo = { ...nulos };
    delete semUltimo[cedula.misto[maior].id];
    const votado = (votos) => ({ antes: { fn: ([k, v]) => localStorage.setItem(k, v), arg: [`univlr-votacao-2026:${ALICE}`, JSON.stringify({ votos, ab: { misto: maior + 1 } })] } });
    const longos = Object.fromEntries(todas.map((c) => [c.id, [...c.itens].sort((a, b) => b.nome.length - a.nome.length)[0].id]));
    for (const tema of ["claro", "escuro"]) {
      for (const [votos, espera, nome] of [[semUltimo, ".vt-grade", "lista"], [longos, "[data-enviar]", "cedula"]]) {
        const { pagina, fecha } = await abre(dados({ logado: ALICE }), { tema, ...votado(votos) });
        await pagina.waitForSelector(espera);
        assert.strictEqual(await pagina.evaluate(() => document.documentElement.dataset.tema || "escuro"), tema);
        for (const largura of [320, 360, 414, 600, 768, 1024, 1280, 1536, 1920]) {
          await pagina.setViewportSize({ width: largura, height: 800 });
          await pagina.waitForTimeout(120);
          await confereLayout(pagina, `${nome} ${tema} ${largura}`);
          if (largura === 320 || largura === 1024) await foto(pagina, `14-${nome}-${tema}-${largura}`, nome === "cedula");
        }
        await fecha();
      }
    }
  },

  // "Votação" no menu do site e das cartinhas, numa linha so no computador, com
  // e sem conta. 1425 = tela de 1440 com a barra de rolagem do Windows.
  async menu() {
    for (const logado of [undefined, ALICE]) {
      const { pagina, fecha } = await abre(dados({ logado }));
      for (const onde of ["/votacao/", "/cartas/", "/#/home"]) {
        await pagina.goto(base + onde);
        await pagina.waitForSelector(".topbar .nav-link");
        await pagina.evaluate(() => document.fonts.ready);
        await pagina.waitForSelector(logado ? ".conta-avatar-botao" : ".conta-slot");
        await pagina.waitForTimeout(800); // a home monta o topo de novo quando o resumo chega
        for (const largura of [...(onde === "/votacao/" ? [1080] : []), 1425, 1440, 1480, 1536, 1920]) {
          await pagina.setViewportSize({ width: largura, height: 900 });
          await pagina.waitForTimeout(150);
          const m = await pagina.evaluate(() => {
            const nav = document.querySelector(".topbar .nav").getBoundingClientRect();
            const conta = document.querySelector(".topbar .conta-slot").getBoundingClientRect();
            const links = [...document.querySelectorAll(".topbar .nav-link")];
            return { segundo: [links[1].textContent.trim(), links[1].getAttribute("href")], linhas: new Set(links.map((a) => Math.round(a.getBoundingClientRect().top))).size, conta: conta.top < 50 && conta.right <= innerWidth && conta.left >= nav.right, ultimo: links.at(-1).getBoundingClientRect().right <= nav.right + 1 };
          });
          assert.deepStrictEqual(m, { segundo: ["Votação", "/votacao/"], linhas: 1, conta: true, ultimo: true }, `${onde} a ${largura}, ${logado ? "com" : "sem"} conta`);
        }
      }
      await pagina.setViewportSize({ width: 1440, height: 900 });
      await foto(pagina, `15-menu-${logado ? "com" : "sem"}-conta`);
      await fecha();
    }
  },
};

(async () => {
  const s = await servidor();
  base = s.url;
  navegador = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const so = process.env.SO ? process.env.SO.split(",") : Object.keys(cenarios);
  const r = await Promise.allSettled(so.map((n) => cenarios[n]()));
  await navegador.close();
  s.processo.removeAllListeners("exit");
  s.processo.kill();
  r.forEach((x, i) => console.log(x.status === "fulfilled" ? "ok   " : "FALHA", so[i], x.status === "fulfilled" ? "" : `\n${x.reason.stack.slice(0, 1500)}`));
  process.exit(r.some((x) => x.status === "rejected") ? 1 : 0);
})();
