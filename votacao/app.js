// UNIVLR - votacao dos melhores de 2026.
//
// As categorias aparecem uma a uma: uma porta fechada abre, mostra o nome, e
// depois do voto vem a proxima. Com misto e inclusivo completos, os votos viram
// uma cedula, e so entao a pessoa confirma e envia tudo de uma vez.
//
// Os candidatos vem do cedula.json, congelado; o banco (0016) tem a mesma lista
// e recusa o que nao bater. Enquanto nao envia, a escolha fica so no navegador.

(function () {
  "use strict";

  const Conta = window.Community;
  const LISTAS = ["misto", "inclusivo"];
  const NOME = { misto: "Misto", inclusivo: "Inclusivo" };
  const NULO = { id: "nulo", nome: "Nulo", sub: "", estilo: "--placa-campo:#3a3e4b;--placa-peca:#a3a5af;--placa-tinta:#040306;--placa-campo-tinta:#f5f1f2" };
  const ICONE = { duelista: "Duelist", controlador: "Controller", iniciador: "Initiator", sentinela: "Sentinel" };
  // Colunas que fecham fileira: 50 nomes em 5 fileiras de 10, menos nomes em pecas maiores.
  const COLUNAS = { 50: 10, 20: 7, 15: 8, 12: 6, 8: 8, 6: 6 };
  const NO_VOTO = 380; // o voto marcado, antes de a tela trocar
  const FECHADA = 480; // a porta parada, antes de abrir
  const ABERTA = 1150; // o nome da categoria na tela

  let cedula = null;
  let fecha = null;
  let desvio = 0; // quanto o relogio do aparelho esta atras do servidor
  // ab = quantas categorias ja foram reveladas; cat = a da vez; volta = para
  // onde ir depois de mudar um voto ja dado. fase: porta, aberta, lista, cedula.
  const novo = () => ({ ab: 0, cat: 0, fase: "porta", volta: null });
  // votos = o que esta na tela; enviado = o que vale no banco.
  const s = { uid: null, pronto: false, falhou: false, lista: "misto", votos: {}, enviado: null, aviso: "", enviando: false, encerrou: false, comecar: false, nova: false, foco: null, misto: novo(), inclusivo: novo() };

  const q = (x) => document.querySelector(x);
  const e = (t) => Conta.esc(t);
  const E = () => s[s.lista];
  const cats = (l = s.lista) => cedula[l];
  const todas = () => LISTAS.flatMap((l) => cedula[l]);
  const outra = () => LISTAS.find((l) => l !== s.lista);
  const agora = () => Date.now() + desvio;
  const encerrada = () => s.encerrou || (fecha !== null && agora() >= fecha);
  const quem = () => Conta.usuario()?.id || null;
  // Suspensa nao vota; se ja tinha enviado, ainda ve os proprios votos.
  const barrada = () => Conta.banido() && !s.enviado;
  const item = (c, id) => (id === "nulo" ? NULO : c.itens.find((i) => i.id === id));
  // Depois do prazo, o que mudou e nao foi enviado deixa de existir.
  const voto = (c) => item(c, (encerrada() ? s.enviado || {} : s.votos)[c.id]);
  const feitos = (l) => cats(l).filter(voto).length;
  const completa = () => todas().every(voto);
  const mudou = () => todas().filter((c) => s.enviado[c.id] !== s.votos[c.id]).length;
  const limpa = () => Boolean(s.enviado) && (encerrada() || !mudou());
  const diaDoResultado = () => cedula.resultado.split("-").reverse().slice(0, 2).join("/");

  // ---------------------------------------------------------------- rascunho
  // Por conta, para o rascunho de uma nao aparecer (nem ser enviado) pela outra.

  const chave = () => `univlr-votacao-2026:${s.uid}`;

  function guarda() {
    if (!s.uid || !s.pronto || s.falhou || encerrada()) return;
    try {
      if (s.enviado && !mudou()) localStorage.removeItem(chave());
      else localStorage.setItem(chave(), JSON.stringify({ votos: s.votos, base: s.enviado, lista: s.lista, ab: { misto: s.misto.ab, inclusivo: s.inclusivo.ab } }));
    } catch (_e) {
      /* sem armazenamento, quem sair no meio recomeca */
    }
  }

  function leRascunho() {
    try {
      return JSON.parse(localStorage.getItem(chave())) || null;
    } catch (_e) {
      return null;
    }
  }

  // So o que ainda existe na cedula: um rascunho velho nao pode travar o envio.
  const soValidos = (votos) => Object.fromEntries(todas().filter((c) => item(c, votos?.[c.id])).map((c) => [c.id, votos[c.id]]));

  function retoma(rascunho) {
    // `base` = o envio sobre o qual o rascunho foi feito. Se a pessoa enviou de
    // outro aparelho depois, vale o que esta no banco.
    if (s.enviado && todas().some((c) => rascunho?.base?.[c.id] !== s.enviado[c.id])) rascunho = null;
    s.votos = { ...s.enviado, ...soValidos(rascunho?.votos) };
    for (const l of LISTAS) {
      const em = (s[l] = novo());
      const semVoto = cats(l).findIndex((c) => !voto(c));
      if (semVoto < 0) Object.assign(em, { ab: cats(l).length, cat: cats(l).length - 1, fase: "cedula" });
      else {
        // A categoria que ja tinha sido revelada volta direto na lista.
        const vista = (rascunho?.ab?.[l] || 0) > semVoto;
        Object.assign(em, { cat: semVoto, ab: semVoto + (vista ? 1 : 0), fase: vista ? "lista" : "porta" });
      }
    }
    if (LISTAS.includes(rascunho?.lista)) s.lista = rascunho.lista;
    if (completa()) s.lista = "misto";
  }

  // ------------------------------------------------------------------- telas

  function falta() {
    const min = Math.max(0, Math.ceil((fecha - agora()) / 6e4));
    const d = Math.floor(min / 1440);
    const h = Math.floor(min / 60) % 24;
    return d ? `${d}d ${h}h` : h ? `${h}h ${min % 60}min` : `${min}min`;
  }

  function topo() {
    const botao = (l) => `<button type="button" data-lista="${l}" aria-pressed="${s.lista === l}">${NOME[l]}<span>${feitos(l)}/${cats(l).length}</span></button>`;
    const venceu = Boolean(cedula.vencedores);
    let h1 = "Vote nos melhores de 2026";
    if (venceu) h1 = "Os escolhidos do público";
    else if (encerrada()) h1 = s.enviado ? "Meus votos de 2026" : "Melhores de 2026";
    else if (completa() && E().fase === "cedula") h1 = limpa() ? "Meus votos de 2026" : "Confira seus votos";
    const prazo = venceu ? "" : encerrada() ? `<p class="vt-prazo"><b>Votação encerrada.</b> Resultado em ${diaDoResultado()}</p>` : fecha ? `<p class="vt-prazo">Encerra em <b data-falta>${falta()}</b></p>` : "";
    // Ate a conta carregar, o lugar das listas fica guardado, sem mostrar contagem.
    const listas = venceu || encerrada() || completa() ? "" : `<div class="vt-listas" role="group" aria-label="Votação"${s.pronto ? "" : ` style="visibility:hidden"`}>${LISTAS.map(botao).join("")}</div>`;
    return `<header class="vt-topo"><div><h1>${h1}</h1>${prazo}</div>${listas}</header>`;
  }

  const arte = (i) => {
    if (i === NULO) return `<span class="vt-arte"></span>`;
    return `<span class="vt-arte">${i.logo ? `<img class="vt-logo" src="${e(i.logo)}" alt="" />` : i.foto ? `<img src="${e(i.foto)}" alt="" />` : `<span class="vt-sombra"></span>`}</span>`;
  };
  const icone = (c) => {
    const papel = ICONE[c.id.split("-")[1]];
    return papel ? `<img src="/assets/roles/${papel}ClassSymbol.webp" alt="" />` : "";
  };
  const titulo = (c) => `${icone(c)}<h2 tabindex="-1" style="view-transition-name:titulo">${e(c.nome)}</h2>${c.frase ? `<p>${e(c.frase)}</p>` : ""}`;

  // So o que ja foi revelado. A categoria aberta sai da fila e volta voando com
  // o voto; a que falta revelar nao existe em lugar nenhum da tela.
  function votos() {
    const em = E();
    const fatias = cats().slice(0, em.ab).map((c, i) => {
      if (i === em.cat) return i === em.ab - 1 ? "" : `<span class="vt-fatia vao"></span>`;
      const v = voto(c);
      // Sem voto so a da vez, enquanto a pessoa muda uma anterior.
      if (!v) return `<button type="button" class="vt-fatia vazia" data-ir="${i}" aria-label="${e(c.nome)}: votar" style="view-transition-name:${c.id}"><em>${e(c.nome)}</em><strong>Votar</strong></button>`;
      return `<button type="button" class="vt-fatia" data-ir="${i}" aria-label="${e(c.nome)}: ${e(v.nome)}, mudar" style="view-transition-name:${c.id};${e(v.estilo)}"><em>${e(c.nome)}</em>${arte(v)}<strong>${e(v.nome)}</strong></button>`;
    }).join("");
    return fatias ? `<nav class="vt-votos" aria-label="Seus votos" style="--q:${cats().length}">${fatias}</nav>` : "";
  }

  function porta() {
    const em = E();
    const aberta = em.fase === "aberta";
    let lacre = `<p>Categoria ${em.cat + 1} de ${cats().length}</p>${em.ab ? "" : `<button type="button" class="vt-botao forte">Começar</button>`}`;
    if (encerrada()) lacre = `<p>Votação encerrada</p>`;
    else if (!s.pronto) lacre = "";
    else if (s.falhou) lacre = `<p class="menor">Não foi possível carregar seus votos.</p><button type="button" class="vt-botao forte" data-recarrega>Tentar de novo</button>`;
    else if (barrada()) lacre = `<p class="menor">Sua conta está suspensa.</p>`;
    return `<section class="vt-palco vt-porta${aberta ? " aberta" : ""}" data-porta><div class="vt-anuncio" aria-live="polite">${aberta ? titulo(cats()[em.cat]) : ""}</div><div class="vt-folha"></div><div class="vt-folha"></div><div class="vt-lacre">${lacre}</div></section>`;
  }

  function lista() {
    const em = E();
    const c = cats()[em.cat];
    const v = voto(c);
    const n = COLUNAS[c.itens.length] || 5;
    const peca = (i, k) => `<button type="button" class="vt-peca" aria-pressed="${v === i}" data-voto="${e(i.id)}" style="--k:${k};${e(i.estilo)}" aria-label="${e(i.nome)}${i.sub ? `, ${e(i.sub)}` : ""}"><span class="vt-campo"><i></i></span>${arte(i)}<span class="vt-txt"><strong>${e(i.nome)}</strong><small>${e(i.sub)}</small></span>${v === i ? `<span class="vt-seu">Seu voto</span>` : ""}</button>`;
    const nova = s.nova;
    s.nova = false;
    return `<section class="vt-palco"><div class="vt-cat-topo">${titulo(c)}<span class="vt-passo">${em.cat + 1} de ${cats().length}</span>
      <div class="vt-anda"><button type="button" class="vt-botao vt-nulo" data-voto="nulo" aria-pressed="${v === NULO}">Votar nulo</button>${v || em.volta ? `<button type="button" class="vt-botao" data-segue>${em.volta ? "Voltar" : "Próxima"}</button>` : ""}</div></div>
      <div class="vt-grade n${n}${v ? " votada" : ""}${nova ? " nova" : ""}" role="group" aria-label="${e(c.nome)}" style="--n:${n};--m:${n}">${c.itens.map(peca).join("")}</div></section>`;
  }

  // Um quadrado da cedula. No resultado pode haver empate: os dois no mesmo quadrado.
  function quadrado(l, c, i, grande) {
    const mudavel = !encerrada() && !cedula.vencedores;
    const quem = cedula.vencedores ? cedula.vencedores[c.id].map((id) => item(c, id)) : [voto(c)];
    const nomes = quem.map((x) => x.nome).join(" e ");
    const miolo = `<span class="vt-campo"><i></i></span>${quem.length > 1 ? `<span class="vt-par">${quem.map(arte).join("")}</span>` : arte(quem[0])}<span class="vt-txt"><em>${e(c.nome)}</em><strong>${e(nomes)}</strong>${grande && quem.length === 1 && quem[0].sub ? `<small>${e(quem[0].sub)}</small>` : ""}</span>`;
    const maior = Math.max(...nomes.split(" ").map((p) => p.length));
    const estilo = `style="view-transition-name:${c.id};--l:${maior};${e(quem[0].estilo)}"`;
    return mudavel
      ? `<button type="button" class="vt-peca" data-ir="${i}" data-de="${l}" ${estilo} aria-label="${e(c.nome)}: ${e(nomes)}, mudar">${miolo}<span class="vt-seu">Mudar</span></button>`
      : `<div class="vt-peca" ${estilo}>${miolo}</div>`;
  }

  function folha(l) {
    const n = cats(l).length;
    const ordem = [n - 1, ...Array(n - 1).keys()]; // o premio principal abre a cedula
    return `<section><div class="vt-cat-topo vt-parte"><h2>${NOME[l]}</h2>${limpa() || cedula.vencedores ? "" : "<p>Clique em um quadrado para mudar o voto</p>"}</div><div class="vt-poster ${l}${limpa() ? "" : " mudar"}">${ordem.map((i, k) => quadrado(l, cats(l)[i], i, k === 0)).join("")}</div></section>`;
  }

  // Um lugar so diz o que falta: a outra votacao, confirmar, reenviar ou nada.
  function envio() {
    if (encerrada() || cedula.vencedores) return "";
    const o = outra();
    const barra = (texto, botao, ok = "") => `<div class="vt-envio${ok}" role="status"><p>${s.aviso ? `<b class="ruim">${e(s.aviso)}</b>` : texto}</p>${botao}</div>`;
    const enviar = `<button type="button" class="vt-botao forte" data-enviar${s.enviando ? " disabled" : ""}>${s.enviando ? "Enviando" : "Confirmar e enviar"}</button>`;
    if (!completa()) return barra(`<b>${NOME[s.lista]} completo.</b> Para enviar, falta o ${o}.`, `<button type="button" class="vt-botao forte" data-lista="${o}">Votar no ${o}</button>`);
    if (!s.enviado) return barra(`<b>Seus votos ainda não foram enviados.</b>`, enviar);
    const m = mudou();
    if (m) return barra(`<b>${m === 1 ? "1 voto mudou" : `${m} votos mudaram`}.</b> Confirme para valer.`, enviar);
    return barra(`<b>Votos enviados.</b> Para mudar, clique em um quadrado.`, "", " ok");
  }

  const asDuas = () => `<div class="vt-duas">${LISTAS.map(folha).join("")}</div>`;

  function corpo() {
    if (cedula.vencedores) return asDuas();
    if (encerrada()) return s.enviado ? asDuas() : porta();
    if (barrada()) return porta();
    const f = E().fase;
    if (f === "cedula") return (completa() ? asDuas() : folha(s.lista)) + envio();
    return votos() + (f === "lista" ? lista() : porta());
  }

  function pinta() {
    q("#vt").innerHTML = topo() + corpo();
    guarda();
  }

  // --------------------------------------------------------------- movimento

  let ativa = null;
  let trocando = false;
  let espera = 0;

  // O que do topo do site fica preso ao rolar: ele inteiro no computador, so o
  // menu no celular (la o `top` e negativo).
  function fixo() {
    const t = q(".topbar");
    return t.offsetHeight + (parseFloat(getComputedStyle(t).top) || 0);
  }
  const medeTopo = () => document.documentElement.style.setProperty("--vt-fixo", `${fixo()}px`);

  // Troca de tela com o voto andando de um lugar para o outro; sem suporte, so troca.
  function troca(muda) {
    clearTimeout(espera);
    ativa?.skipTransition();
    trocando = true;
    const faz = () => {
      trocando = false;
      muda();
      pinta();
      agenda();
      const vira = !q(".vt-palco");
      document.documentElement.classList.toggle("vira", vira);
      if (vira) {
        const f = s.foco && q(`[data-ir="${s.foco}"][data-de="${s.lista}"]`);
        s.foco = null;
        f?.focus({ preventScroll: true });
        return f ? f.scrollIntoView({ block: "center" }) : scrollTo(0, 0);
      }
      const alto = (x) => q(x).getBoundingClientRect();
      const y = alto(".vt-votos, .vt-palco").top;
      const f = fixo();
      if ((E().fase === "lista" ? alto(".vt-palco").top : y) < f) scrollBy(0, y - f - 12);
      if (E().fase === "porta") scrollBy(0, Math.max(0, alto(".vt-porta").bottom - innerHeight + 12)); // a porta abre inteira na tela
      q(".vt-cat-topo h2")?.focus({ preventScroll: true });
    };
    if (!document.startViewTransition || document.hidden) return faz();
    const t = (ativa = document.startViewTransition(faz));
    t.ready.catch(() => {}); // interrompida de proposito
    t.finished.finally(() => {
      if (ativa !== t) return;
      ativa = null;
      document.documentElement.classList.remove("vira");
    });
  }

  // A porta abre sozinha, menos a do "Começar"; o nome fica um instante e
  // encolhe para o topo da lista.
  function agenda() {
    clearTimeout(espera);
    if (!s.pronto || encerrada() || barrada()) return;
    const em = E();
    if (em.fase === "porta" && em.ab) espera = setTimeout(abre, FECHADA);
    if (em.fase === "aberta") espera = setTimeout(mostra, ABERTA);
  }

  function abre() {
    const em = E();
    const c = cats()[em.cat];
    c.itens.forEach((i) => { if (i.foto || i.logo) new Image().src = i.foto || i.logo; });
    em.fase = "aberta";
    em.ab = em.cat + 1;
    q(".vt-anuncio").innerHTML = titulo(c);
    q(".vt-porta").classList.add("aberta");
    guarda();
    agenda();
  }

  const mostra = () => troca(() => {
    E().fase = "lista";
    s.nova = true;
  });

  function segue() {
    const em = E();
    const de = q('.vt-peca[aria-pressed="true"], .vt-nulo[aria-pressed="true"]');
    if (de) de.style.viewTransitionName = cats()[em.cat].id;
    troca(() => {
      if (em.volta) {
        s.foco = String(em.cat);
        Object.assign(em, em.volta);
        em.volta = null;
      } else if (em.ab < cats().length) {
        em.cat = em.ab;
        em.fase = "porta";
      } else em.fase = "cedula";
    });
  }

  // ------------------------------------------------------------------- conta

  // Roda na carga e a cada mudanca de conta. A renovacao do token tambem avisa,
  // e nao pode apagar o que a pessoa esta fazendo: so conta nova recomeca (ou a
  // mesma, se antes nao deu para carregar).
  async function carregaConta(forca) {
    const uid = quem();
    if (!forca && uid === s.uid && !(s.falhou && Conta.logado())) return;
    Object.assign(s, { uid, pronto: false, falhou: false, enviando: false, aviso: "", enviado: null, votos: {} });
    let enviado = null;
    let falhou = Boolean(uid) && !Conta.logado(); // ha sessao, mas o perfil nao carregou
    if (uid && !falhou) {
      try {
        enviado = soValidos(await Conta.meusVotos());
        if (Object.keys(enviado).length < todas().length) enviado = null;
      } catch (_e) {
        falhou = true;
      }
      if (s.uid !== uid) return; // trocou de conta enquanto buscava
    }
    const rascunho = uid ? leRascunho() : null;
    troca(() => {
      Object.assign(s, { pronto: true, falhou, enviado, misto: novo(), inclusivo: novo() });
      if (!falhou) retoma(rascunho);
    });
    if (uid && s.comecar && !falhou) {
      s.comecar = false;
      await (ativa?.updateCallbackDone ?? Promise.resolve());
      if (podeAbrir()) abre();
    }
  }

  const podeAbrir = () => s.pronto && s.uid && !s.falhou && !barrada() && !encerrada() && E().fase === "porta";

  function comeca() {
    if (!s.pronto || s.falhou || encerrada() || barrada()) return;
    if (podeAbrir()) return abre();
    s.comecar = true; // entrando, a primeira porta abre sozinha
    window.Auth.abrir("cadastrar");
  }

  async function envia() {
    // A conta pode ter mudado em outra aba: estes votos sao de quem os deu.
    const uid = s.uid;
    if (quem() !== uid) return carregaConta();
    const votos = { ...s.votos };
    Object.assign(s, { enviando: true, aviso: "" });
    pinta();
    try {
      await Conta.enviarVotos(votos);
      if (s.uid !== uid) return; // trocou de conta enquanto enviava
      s.enviando = false;
      troca(() => { s.enviado = votos; });
    } catch (erro) {
      if (s.uid !== uid) return;
      s.enviando = false;
      const texto = erro.message || "";
      if (texto.includes("votacao encerrada")) s.encerrou = true;
      if (texto.includes("nao autenticado") || erro.code === "42501" || /JWT/.test(texto)) {
        s.aviso = "Entre de novo para enviar.";
        window.Auth.abrir("entrar");
      } else s.aviso = Conta.mensagemDeErro(erro);
      pinta();
    }
  }

  // ------------------------------------------------------------------ cliques

  q("#vt").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-lista],[data-voto],[data-ir],[data-segue],[data-enviar],[data-recarrega],[data-porta]");
    // `trocando`: a tela antiga ainda esta ali por um quadro, e o voto cairia na
    // categoria errada.
    if (!b || trocando || !s.pronto || s.enviando) return;
    const d = b.dataset;
    const em = E();
    // Prazo vencido com a pagina aberta: qualquer clique mostra o encerramento.
    if (encerrada()) return cedula.vencedores ? undefined : troca(() => {});
    clearTimeout(espera);
    s.aviso = "";
    if (d.lista) return troca(() => { s.lista = d.lista; });
    if (d.voto) {
      s.votos[cats()[em.cat].id] = d.voto;
      const y = scrollY;
      pinta();
      scrollTo(0, y);
      q('[data-voto][aria-pressed="true"]').focus({ preventScroll: true });
      espera = setTimeout(segue, NO_VOTO);
      return;
    }
    if (d.ir) {
      return troca(() => {
        if (d.de) s.lista = d.de;
        const alvo = E();
        alvo.volta ||= { cat: alvo.cat, fase: alvo.fase === "aberta" ? "lista" : alvo.fase };
        alvo.cat = Number(d.ir);
        alvo.fase = "lista";
      });
    }
    if ("segue" in d) return segue();
    if ("enviar" in d) return envia();
    if ("recarrega" in d) return location.reload();
    if (em.fase === "aberta") return mostra();
    return em.ab && !barrada() ? abre() : comeca();
  });

  // ------------------------------------------------------------------ inicio

  // Uma vez por minuto o prazo anda; no fim, a tela vira a de encerrada.
  function relogio() {
    const b = q("[data-falta]");
    if (!b) return;
    if (encerrada()) return troca(() => {});
    b.textContent = falta();
  }

  async function inicia() {
    medeTopo();
    addEventListener("resize", medeTopo);
    document.fonts?.ready.then(medeTopo);
    try {
      if (!Conta || !window.Auth) throw new Error("sem conta");
      const r = await fetch("/votacao/cedula.json?v=3", { cache: "no-store" });
      if (!r.ok) throw new Error(`cedula ${r.status}`);
      desvio = Date.parse(r.headers.get("date")) - Date.now() || 0;
      cedula = await r.json();
    } catch (_e) {
      q("#vt").insertAdjacentHTML("beforeend", `<p class="vt-falha">Não foi possível carregar a votação.</p>`);
      return;
    }
    pinta();
    const conta = window.Auth.iniciar().then(() => window.Auth.pintaSlot()).catch(() => {});
    if (cedula.vencedores) return;
    const prazo = Conta.fechamentoDaVotacao().then((f) => { fecha = f; }).catch(() => {}); // sem o prazo, quem decide e o banco
    await Promise.all([conta, prazo]);
    await carregaConta(true);
    // O auth.js chama window.render() quando a conta muda; a chamada logo em
    // seguida pega quem entrou enquanto a primeira carga rodava.
    window.render = () => { medeTopo(); carregaConta(); };
    carregaConta();
    setInterval(relogio, 3e4);
  }

  inicia();
})();
