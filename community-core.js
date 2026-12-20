// UNIVLR - camada de dados da comunidade (contas, perfis, comentarios).
//
// Unico arquivo que fala com o Supabase. As telas (auth.js, comments.js,
// profile.js) chamam daqui e nunca montam requisicao na mao - assim a forma de
// cada consulta fica num lugar so, e a desambiguacao de embed (ver
// COMENTARIO_COM_AUTOR) nao precisa ser lembrada em quatro lugares.
//
// Carrega ANTES do app.js, junto com os outros *-core. Nada aqui toca `state`
// no momento da carga: `state` e `const` no app.js, entao ler no load cairia na
// zona morta temporal. Tudo que precisa do app roda em evento ou em render.

(function () {
  "use strict";

  const SUPABASE_URL = "https://ruqomwmdmhwivooqdlcf.supabase.co";
  // Chave publicavel: nasceu para ficar exposta no navegador. Quem protege o
  // banco e a RLS, nao o segredo desta linha. A `service_role` NUNCA entra aqui.
  const SUPABASE_KEY = "sb_publishable_ca2ZnTmgztXW4g84lx7lNQ_OhilNLB9";

  // O PostgREST enxerga tres caminhos entre `comments` e `profiles`: a FK
  // direta de author_id, mais `comment_votes` e `reports`, que tem chave para
  // as duas pontas e por isso parecem tabelas de juncao. Sem nomear a
  // constraint, a consulta morre com "more than one relationship was found".
  const COMENTARIO_COM_AUTOR =
    "id, body, score, created_at, edited_at, deleted_at, parent_id, author_id, profiles!comments_author_id_fkey(username, role, fav_team, fav_player)";

  // ---------------------------------------------------- resgate do fragmento
  //
  // O /auth/v1/verify do Supabase devolve o resultado NO FRAGMENTO, mesmo com
  // PKCE ligado no cliente. Um link de recuperacao vencido volta assim:
  //
  //   #error=access_denied&error_code=otp_expired&error_description=...
  //
  // O UNIVLR roteia por hash. Sem tirar isso da frente, `route()` le
  // "error=access_denied&..." como nome de secao, cai na home por fallback, e
  // a pessoa nunca descobre por que o link nao funcionou.
  //
  // Roda AGORA, na carga do script, e nao dentro do init(): o init e async e o
  // app.js chama render() antes de ele terminar. Rodar aqui e seguro porque
  // este arquivo carrega antes do app.js e nao toca em `state`.
  const AUTH_FRAG = (function resgataFragmento() {
    const bruto = window.location.hash || "";
    // Rota de verdade sempre comeca com "#/". Carga de auth vem sem a barra e
    // com "=" dentro - e o que separa os dois casos sem falso positivo.
    if (!bruto.startsWith("#") || bruto.startsWith("#/") || !bruto.includes("=")) return null;
    const p = new URLSearchParams(bruto.slice(1));
    if (!p.has("error") && !p.has("access_token") && !p.has("error_description")) return null;
    const dados = Object.fromEntries(p.entries());
    // Devolve a URL a uma rota limpa antes de qualquer render.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    return dados;
  })();

  let client = null;
  let sessao = null;
  let perfil = null;
  // Ligado pelo evento PASSWORD_RECOVERY; o auth.js le para abrir a janela de
  // nova senha. Fica aqui, e nao numa variavel do auth.js, porque o evento
  // chega antes de o auth.js terminar de iniciar.
  let recuperando = false;
  const ouvintes = new Set();
  const COLUNA_FAV = { team: "fav_team", player: "fav_player" };
  // Chave de par tipo+id, usada pelo cache de contagem de comentarios.
  const chave = (kind, refId) => `${kind}:${refId}`;

  function api() {
    if (client) return client;
    if (!window.supabase) throw new Error("SDK do Supabase não carregou");
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        // PKCE devolve o retorno como `?code=` na query. O padrao devolveria
        // `#access_token=` no fragmento, que o roteador por hash do UNIVLR
        // leria como rota e destruiria antes do login terminar.
        flowType: "pkce",
        persistSession: true,
        autoRefreshToken: true,
        // Trocamos o code na mao em init(), para limpar a URL antes de
        // qualquer render. Deixar o SDK fazer sozinho abriria uma janela em
        // que o roteador ja rodou com a URL suja.
        detectSessionInUrl: false,
      },
    });
    return client;
  }

  function esc(valor) {
    return String(valor ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function avisa(evento) {
    ouvintes.forEach((fn) => {
      try {
        fn(sessao, perfil, evento);
      } catch (erro) {
        console.error("ouvinte da comunidade falhou", erro);
      }
    });
  }

  async function carregaPerfil() {
    if (!sessao) {
      perfil = null;
      return null;
    }
    const uid = sessao.user.id;
    const { data, error } = await api()
      .from("profiles")
      .select("id, username, bio, role, created_at, banned_until, fav_team, fav_player")
      .eq("id", uid)
      .maybeSingle();
    // Rede ruim na renovacao do token nao pode parecer que a pessoa saiu.
    if (error && perfil?.id === uid) return perfil;
    perfil = data || null;
    return perfil;
  }

  // ------------------------------------------------------------------ inicio

  async function init() {
    const url = new URL(window.location.href);
    const code = url.searchParams.get("code");
    // O erro pode chegar pelos dois caminhos: query (fluxo PKCE) ou fragmento
    // (resposta do /verify). O fragmento ja foi resgatado na carga.
    const erroAuth =
      url.searchParams.get("error_description") ||
      (AUTH_FRAG && (AUTH_FRAG.error_description || AUTH_FRAG.error)) ||
      null;

    if (code) {
      const { error } = await api().auth.exchangeCodeForSession(code);
      limpaQuery(["code", "error", "error_description"]);
      if (error) console.warn("troca de code falhou:", error.message);
    } else if (url.searchParams.has("error_description")) {
      limpaQuery(["error", "error_description"]);
    } else if (AUTH_FRAG && AUTH_FRAG.access_token && AUTH_FRAG.refresh_token) {
      // Caminho sem PKCE: o Supabase pode devolver a sessao pronta no
      // fragmento. Acontece quando o link e aberto em OUTRO navegador, onde o
      // verificador PKCE guardado localmente nao existe.
      const { error } = await api().auth.setSession({
        access_token: AUTH_FRAG.access_token,
        refresh_token: AUTH_FRAG.refresh_token,
      });
      if (error) console.warn("sessao do fragmento falhou:", error.message);
      else if (AUTH_FRAG.type === "recovery") recuperando = true;
    }

    const { data } = await api().auth.getSession();
    sessao = data.session || null;
    await carregaPerfil();

    api().auth.onAuthStateChange(async (evento, nova) => {
      sessao = nova || null;
      await carregaPerfil();
      // O link de "esqueci a senha" volta como `?code=` igual a qualquer outro
      // retorno PKCE - nao da para saber pela URL que veio de recuperacao. O
      // SDK avisa por este evento, e e a unica forma confiavel de abrir a
      // janela de nova senha no momento certo.
      if (evento === "PASSWORD_RECOVERY") recuperando = true;
      avisa(evento);
    });

    return { sessao, perfil, erroAuth };
  }

  // Tira so os parametros do OAuth e devolve a URL ao que era, preservando o
  // hash - que e a rota de verdade neste site.
  function limpaQuery(chaves) {
    const url = new URL(window.location.href);
    chaves.forEach((c) => url.searchParams.delete(c));
    const busca = url.searchParams.toString();
    const limpa = url.pathname + (busca ? "?" + busca : "") + url.hash;
    window.history.replaceState(null, "", limpa);
  }

  // ------------------------------------------------------------------- conta

  async function usernameLivre(nome) {
    const { data, error } = await api().rpc("username_available", { candidate: nome });
    if (error) throw error;
    return data === true;
  }

  async function cadastrar({ username, email, password }) {
    const { data, error } = await api().auth.signUp({
      email,
      password,
      // A trigger handle_new_user() le este metadata para criar o perfil.
      options: { data: { username } },
    });
    if (error) throw error;
    // Com a confirmacao ligada, o Supabase nao diz que o e-mail ja tem conta:
    // devolve um usuario sem identidades, e nenhum codigo chega.
    if (!data.session && !data.user?.identities?.length) throw new Error("User already registered");
    // O Supabase guarda a senha e o nome da PRIMEIRA tentativa com um e-mail, que
    // pode nem ter sido desta pessoa. Ele recusa repetir em menos de um minuto,
    // entao conta criada bem antes deste pedido e tentativa repetida.
    const u = data.user;
    const repetida = !(Date.parse(u.last_sign_in_at || u.confirmation_sent_at) - Date.parse(u.created_at) < 30000);
    if (data.session) await assumeConta(data.session, { username, password, repetida });
    return { session: data.session, repetida };
  }

  // O codigo do e-mail de cadastro. Certo, ja entra com a conta.
  async function confirmarCodigo({ email, codigo, username, password, repetida }) {
    const { data, error } = await api().auth.verifyOtp({ email, token: codigo, type: "email" });
    if (error) throw error;
    await assumeConta(data.session, { username, password, repetida });
  }

  // Quem confirmou fica com a senha e o nome que digitou.
  async function assumeConta(nova, { username, password, repetida }) {
    sessao = nova;
    if (repetida) {
      const { error } = await api().auth.updateUser({ password }).catch((erro) => ({ error: erro }));
      // Sem gravar, a senha da outra tentativa ainda abriria a conta: sai, e a
      // senha nova vem pelo e-mail. Senha igual tambem chega como erro, e serve.
      if (error && !/different from the old password/i.test(error.message || "")) {
        await sair();
        throw new Error("Conta confirmada, mas a senha não foi gravada. Para entrar, use \"Esqueci a senha\".");
      }
    }
    await carregaPerfil();
    if (username && perfil && perfil.username !== username) {
      const { error } = await api().rpc("set_username", { p_username: username });
      if (error) return;
      await carregaPerfil();
      avisa("USER_UPDATED");
    }
  }

  async function reenviarCodigo(email) {
    const { error } = await api().auth.resend({ type: "signup", email });
    if (error) throw error;
  }

  async function entrar({ email, password }) {
    const { data, error } = await api().auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }

  async function sair() {
    await api().auth.signOut();
  }

  async function pedirRedefinicao(email) {
    const { error } = await api().auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname,
    });
    if (error) throw error;
  }

  async function trocarSenha(novaSenha) {
    const { error } = await api().auth.updateUser({ password: novaSenha });
    if (error) throw error;
  }

  async function salvarBio(bio) {
    if (!sessao) throw new Error("não autenticado");
    const { error } = await api().from("profiles").update({ bio }).eq("id", sessao.user.id);
    if (error) throw error;
    if (perfil) perfil.bio = bio;
  }

  async function trocarUsername(nome) {
    const { error } = await api().rpc("set_username", { p_username: nome });
    if (error) throw error;
    await carregaPerfil();
  }

  async function excluirConta() {
    const { error } = await api().rpc("delete_account");
    if (error) throw error;
    await api().auth.signOut();
  }

  async function perfilPublico(username) {
    const { data, error } = await api()
      .from("profiles")
      .select("id, username, bio, role, created_at, fav_team, fav_player")
      .eq("username", username)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  // ------------------------------------------------------------- comentarios

  async function listarComentarios(kind, subjectId) {
    const { data: thread } = await api()
      .from("threads")
      .select("id")
      .eq("subject_kind", kind)
      .eq("subject_id", String(subjectId))
      .maybeSingle();
    // Sem thread significa que ninguem comentou ainda - e um estado normal,
    // nao um erro. A thread nasce no primeiro post_comment().
    if (!thread) return { comentarios: [], meusVotos: new Map() };

    const { data, error } = await api()
      .from("comments")
      .select(COMENTARIO_COM_AUTOR)
      .eq("thread_id", thread.id)
      .order("created_at", { ascending: true });
    if (error) throw error;

    const comentarios = data || [];
    let meusVotos = new Map();
    if (sessao && comentarios.length) {
      // A policy de leitura de voto e `user_id = auth.uid()`, entao isto so
      // volta com o que o proprio usuario votou - que e o que a tela precisa
      // para pintar o botao. O total publico vem de comments.score.
      const { data: votos } = await api()
        .from("comment_votes")
        .select("comment_id, value")
        .in("comment_id", comentarios.map((c) => c.id));
      // Map e nao Set: agora interessa o SINAL do voto, nao so se votou.
      meusVotos = new Map((votos || []).map((v) => [v.comment_id, v.value]));
    }
    return { comentarios, meusVotos };
  }

  async function comentar(kind, subjectId, body, parentId) {
    const { data, error } = await api().rpc("post_comment", {
      p_kind: kind,
      p_subject_id: String(subjectId),
      p_body: body,
      p_parent_id: parentId || null,
    });
    if (error) throw error;
    // Com await, e nao solto: sem esperar, quem le a contagem logo depois de
    // publicar pega o valor de antes. Custa uma consulta pequena no caminho de
    // publicar, que ja e uma acao com espera.
    await invalidarContagens();
    return data;
  }

  async function editarComentario(id, body) {
    const { error } = await api().rpc("edit_comment", { p_comment_id: id, p_body: body });
    if (error) throw error;
  }

  async function apagarComentario(id) {
    const { error } = await api().rpc("delete_comment", { p_comment_id: id });
    if (error) throw error;
    await invalidarContagens();
  }

  // ---------------------------------------------------------- threads livres
  // O assunto mora em `topics`; a conversa e a de sempre, no tipo `topic`, com
  // o id do topico como subject_id. Escrita so pelas RPCs do 0008.

  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  const COLUNAS_TOPICO_RESUMO = "id, title, created_at, edited_at, author_username, respostas, ultima_atividade, secao";
  let topicosCache = []; // as 5 mais recentes, para o painel da home (sincrono)
  const titulos = new Map(); // id -> titulo, para assuntoDaThread (sincrono)

  function guardaTitulos(itens) {
    (itens || []).forEach((t) => {
      if (t && t.id && t.title) titulos.set(t.id, t.title);
    });
  }

  // Ordem pela ultima atividade, como na HLTV: a thread comentada agora sobe.
  // `secao` separa os patch notes (0011) das threads comuns; sem ela vem tudo,
  // como no painel da home.
  async function listarTopicos({ pagina = 1, porPagina = 50, secao = "" } = {}) {
    const de = (Math.max(1, pagina) - 1) * porPagina;
    let consulta = api().from("topic_list").select(COLUNAS_TOPICO_RESUMO, { count: "exact" });
    if (secao) consulta = consulta.eq("secao", secao);
    const { data, error, count } = await consulta
      .order("ultima_atividade", { ascending: false })
      .range(de, de + porPagina - 1);
    if (error) throw error;
    guardaTitulos(data);
    return { itens: data || [], total: count || 0 };
  }

  async function carregarTopicosRecentes() {
    try {
      topicosCache = (await listarTopicos({ pagina: 1, porPagina: 5 })).itens;
    } catch (erro) {
      // Mesma regra da contagem: falha de rede nao apaga o que ja estava certo.
    }
    return topicosCache;
  }

  const topicosRecentes = () => topicosCache;

  // A thread inteira, com o autor no mesmo embed do comentario. A apagada volta
  // assim mesmo (com titulo vazio), para a tela dizer "apagada" e nao "nao
  // encontrada". Id que nao e uuid nem vai ao banco: o Postgres recusaria.
  async function topico(id) {
    if (!UUID.test(String(id || ""))) return null;
    const { data, error } = await api()
      .from("topics")
      .select("id, title, body, created_at, edited_at, deleted_at, author_id, secao, profiles(username, role, fav_team, fav_player)")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const { profiles, ...resto } = data;
    if (resto.title) titulos.set(resto.id, resto.title);
    return { ...resto, autor: profiles || null };
  }

  async function depoisDeEscrever() {
    await Promise.all([carregarTopicosRecentes(), invalidarContagens()]);
  }

  // A secao so vai quando nao e a geral: a chamada de dois argumentos e a
  // mesma de antes do 0011.
  async function criarTopico(titulo, texto, secao = "geral") {
    const args = { p_title: titulo, p_body: texto || "" };
    if (secao !== "geral") args.p_secao = secao;
    const { data, error } = await api().rpc("create_topic", args);
    if (error) throw error;
    await depoisDeEscrever();
    return data;
  }

  // Devolve a thread como ficou no banco. O banco apara o titulo com regra
  // propria (invisiveis nas pontas, ver limpa_titulo no 0008); relendo, a tela
  // mostra exatamente o que foi salvo em vez de um trim parecido.
  async function editarTopico(id, titulo, texto) {
    const { error } = await api().rpc("edit_topic", { p_topic_id: id, p_title: titulo, p_body: texto || "" });
    if (error) throw error;
    const salvo = await topico(id);
    await depoisDeEscrever();
    return salvo;
  }

  // Fotos dos patch notes (0013): pasta publica `patch-notes` do Storage, so admin
  // envia. A foto chega aqui ja reduzida (a reducao precisa de canvas, e mora na
  // tela); o endereco publico e o que vai no texto, dentro de [img].
  const PASTA_DAS_FOTOS = "patch-notes";
  const EXTENSAO_DA_FOTO = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };

  function prefixoDasFotos() {
    return `${SUPABASE_URL}/storage/v1/object/public/${PASTA_DAS_FOTOS}/`;
  }

  async function enviarFotoDePatch(foto) {
    const ext = EXTENSAO_DA_FOTO[foto && foto.type];
    if (!ext) throw { message: "formato de foto nao aceito" };
    const agora = new Date();
    const id = (window.crypto && window.crypto.randomUUID && window.crypto.randomUUID()) || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const caminho = `${agora.getFullYear()}/${String(agora.getMonth() + 1).padStart(2, "0")}/${id}.${ext}`;
    const pasta = api().storage.from(PASTA_DAS_FOTOS);
    const { error } = await pasta.upload(caminho, foto, { contentType: foto.type, upsert: false });
    if (error) throw error;
    return pasta.getPublicUrl(caminho).data.publicUrl;
  }

  async function apagarTopico(id) {
    const { error } = await api().rpc("delete_topic", { p_topic_id: id });
    if (error) throw error;
    titulos.delete(id);
    await depoisDeEscrever();
  }

  // Para o perfil: os titulos das threads onde a pessoa comentou, numa
  // consulta so. A apagada fica de fora e vira "conteudo removido" na tela.
  async function titulosDeTopicos(ids) {
    const validos = [...new Set((ids || []).map(String))].filter((id) => UUID.test(id) && !titulos.has(id));
    if (!validos.length) return;
    const { data, error } = await api().from("topics").select("id, title").in("id", validos).is("deleted_at", null);
    if (error) throw error;
    guardaTitulos(data);
  }

  const tituloDoTopico = (id) => titulos.get(String(id)) || null;

  // `sinal` e +1, -1 ou 0 (tirar o voto). Devolve o sinal que ficou, para a
  // tela nao precisar adivinhar.
  async function votar(id, sinal) {
    if (!sessao) throw new Error("não autenticado");
    const uid = sessao.user.id;

    if (sinal === 0) {
      const { error } = await api()
        .from("comment_votes")
        .delete()
        .eq("comment_id", id)
        .eq("user_id", uid);
      if (error) throw error;
      return 0;
    }

    // Trocar de voto e UPDATE, e nao apagar e inserir: apagar abriria uma
    // janela sem voto nenhum, e o gatilho ja sabe somar a diferenca.
    const { data: existente } = await api()
      .from("comment_votes")
      .select("value")
      .eq("comment_id", id)
      .eq("user_id", uid)
      .maybeSingle();

    if (existente) {
      if (existente.value === sinal) return sinal;
      const { error } = await api()
        .from("comment_votes")
        .update({ value: sinal })
        .eq("comment_id", id)
        .eq("user_id", uid);
      if (error) throw error;
      return sinal;
    }

    const { error } = await api()
      .from("comment_votes")
      .insert({ comment_id: id, user_id: uid, value: sinal });
    if (error) throw error;
    return sinal;
  }

  async function denunciar(id, motivo) {
    if (!sessao) throw new Error("não autenticado");
    const { error } = await api()
      .from("reports")
      .insert({ comment_id: id, reporter_id: sessao.user.id, reason: motivo });
    if (error) throw error;
  }

  async function comentariosDoPerfil(userId, limite = 20) {
    const { data, error } = await api()
      .from("comments")
      .select("id, body, score, created_at, thread_id, threads(subject_kind, subject_id)")
      .eq("author_id", userId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(limite);
    if (error) throw error;
    return data || [];
  }

  async function contarComentarios(userId) {
    const { count, error } = await api()
      .from("comments")
      .select("id", { count: "exact", head: true })
      .eq("author_id", userId)
      .is("deleted_at", null);
    if (error) throw error;
    return count || 0;
  }

  // --------------------------------------------------------------- favoritos
  //
  // Um time e um jogador, no maximo. Escolher outro TROCA o atual, e clicar no
  // que ja e favorito desmarca. Nao ha "lista de favoritos" para gerenciar -
  // por isso isso e um UPDATE de coluna, e nao insert/delete de linha.

  function favoritoAtual(kind) {
    if (!perfil) return null;
    return perfil[COLUNA_FAV[kind]] || null;
  }

  function ehFavorito(kind, refId) {
    return favoritoAtual(kind) === String(refId);
  }

  // Devolve o valor que ficou, para quem chamou saber se marcou ou desmarcou.
  async function definirFavorito(kind, refId) {
    if (!sessao) throw new Error("não autenticado");
    const coluna = COLUNA_FAV[kind];
    if (!coluna) throw new Error("tipo de favorito invalido: " + kind);
    const alvo = ehFavorito(kind, refId) ? null : String(refId);
    const { error } = await api()
      .from("profiles")
      .update({ [coluna]: alvo })
      .eq("id", sessao.user.id);
    if (error) throw error;
    if (perfil) perfil[coluna] = alvo;
    return alvo;
  }

  // --------------------------------------------------------------- contagens
  //
  // Uma consulta so, na carga, para TODAS as listas do site. As listas sao
  // montadas sincronamente a partir do JSON buildado, entao perguntar a
  // contagem por linha custaria uma requisicao por item.

  let contagens = null; // Map "kind:id" -> { comentarios, ultimo_em }

  async function carregarContagens() {
    try {
      const { data, error } = await api()
        .from("thread_counts")
        .select("subject_kind, subject_id, comentarios, ultimo_em")
        // O Supabase corta a resposta em 1.000 linhas por padrao. Sem ordem o
        // corte tiraria linhas ao acaso, inclusive a atividade mais nova; assim
        // saem as mais antigas. Thread sem comentario (ultimo_em nulo) vai ao fim.
        .order("ultimo_em", { ascending: false, nullsFirst: false });
      if (error) throw error;
      contagens = new Map((data || []).map((r) => [chave(r.subject_kind, r.subject_id), r]));
    } catch (erro) {
      // Falha de rede nao pode APAGAR o que ja estava certo: sem cache, todo
      // selo do site vira zero. Na primeira carga vira mapa vazio (nao ha o
      // que preservar) e o selo so nao aparece; numa recarga, o valor antigo
      // fica de pe ate a proxima tentativa dar certo.
      if (!contagens) contagens = new Map();
    }
    return contagens;
  }

  function contagem(kind, refId) {
    if (!contagens) return 0;
    const linha = contagens.get(chave(kind, String(refId)));
    return linha ? linha.comentarios : 0;
  }

  // Chamado depois de publicar ou apagar. NAO zera o cache: zerar fazia todo
  // selo do site e o bloco de atividade da home sumirem ate o proximo F5,
  // porque contagem() e atividadeRecente() devolvem vazio sem cache. Recarrega
  // em segundo plano e troca quando o valor novo chega.
  function invalidarContagens() {
    return carregarContagens();
  }

  // A home desenha a atividade recente por THREAD, nao por comentario: dez
  // comentarios numa partida viram uma linha "essa partida tem 10", e nao dez
  // linhas iguais. E a `thread_counts` ja traz `ultimo_em`, entao isso sai da
  // mesma consulta da contagem - a home carrega uma requisicao a menos.
  function atividadeRecente(limite = 8) {
    if (!contagens) return [];
    return [...contagens.values()]
      .filter((r) => r.comentarios > 0)
      .sort((a, b) => (a.ultimo_em < b.ultimo_em ? 1 : a.ultimo_em > b.ultimo_em ? -1 : 0))
      .slice(0, limite);
  }

  // Perfis para a busca global. A busca do site e SINCRONA (varre listas ja em
  // memoria), entao os usuarios precisam estar carregados antes de alguem
  // digitar. O teto de 500 e proposital: acima disso a busca deixa de caber
  // numa lista em memoria e vira consulta por termo.
  let usuarios = [];

  const usuariosParaBusca = () => usuarios;

  async function carregarUsuarios() {
    try {
      const { data, error } = await api()
        .from("profiles")
        .select("username, role, created_at")
        .order("created_at", { ascending: true })
        .limit(500);
      if (error) throw error;
      usuarios = data || [];
    } catch (erro) {
      if (!usuarios.length) usuarios = [];
    }
    return usuarios;
  }

  // O que a home precisa saber sobre a comunidade. Duas consultas pequenas e
  // independentes de sessao, entao rodam antes de qualquer login.
  async function carregarResumo() {
    await Promise.all([carregarContagens(), carregarUsuarios(), carregarTopicosRecentes()]);
    return contagens;
  }

  // ------------------------------------------------------------ notificacoes  // ------------------------------------------------------------ notificacoes

  async function listarNotificacoes(limite = 30) {
    if (!sessao) return [];
    const { data, error } = await api()
      .from("notifications")
      // O embed diz onde o comentario esta, para o aviso de thread livre
      // levar direto a ela.
      .select("id, kind, comment_id, created_at, read_at, comments(thread_id, threads(subject_kind, subject_id))")
      .eq("user_id", sessao.user.id)
      .order("created_at", { ascending: false })
      .limit(limite);
    if (error) throw error;
    return data || [];
  }

  async function contarNaoLidas() {
    if (!sessao) return 0;
    const { count } = await api()
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", sessao.user.id)
      .is("read_at", null);
    return count || 0;
  }

  // Uma so. Abrir o painel marcava TUDO como lido, entao um aviso que a pessoa
  // nao chegou a abrir sumia do contador junto com os que ela leu.
  async function marcarLida(id) {
    if (!sessao) return;
    await api()
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", sessao.user.id);
  }

  async function marcarLidas() {
    if (!sessao) return;
    await api()
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", sessao.user.id)
      .is("read_at", null);
  }

  // ------------------------------------------------------------------- erros
  // As RPCs levantam P0001 com texto ja em portugues e ja legivel para quem
  // esta lendo a tela. O que precisa de traducao e o resto: codigo de RLS,
  // de constraint e as mensagens do GoTrue, que chegam em ingles.

  const TRADUCAO = {
    "Invalid login credentials": "E-mail ou senha incorretos.",
    "User already registered": "Já existe conta com esse e-mail.",
    "Email address is invalid": "Esse e-mail não parece válido.",
    "Password should be at least 6 characters":
      "A senha precisa de pelo menos 6 caracteres.",
    "Email not confirmed": "Confirme o e-mail antes de entrar.",
    "Error sending confirmation email": "Não deu para enviar o código agora. Tente de novo em alguns minutos.",
    "votacao encerrada": "A votação encerrou.",
    "faltam categorias": "A votação mudou. Recarregue a página e confira seus votos.",
    "opcao invalida": "A votação mudou. Recarregue a página e confira seus votos.",
    // O numero de segundos varia com o intervalo configurado no painel, entao
    // a chave para antes dele.
    "For security purposes, you can only request this after":
      "Espere um minuto antes de tentar de novo.",
    // Limite de envios por hora do Supabase, comum logo depois de ligar o
    // reset: aparece para quem pede o link e nao e culpa de quem pediu.
    "rate limit exceeded":
      "Muitos e-mails enviados agora. Tente de novo em alguns minutos.",
    // Chega pelo fragmento, quando o link de recuperacao venceu ou ja foi
    // usado. E o texto que a pessoa mais tem chance de encontrar na pratica.
    "Email link is invalid or has expired":
      "Esse link expirou ou já foi usado. Peça um novo em \"Esqueci a senha\".",
    "Token has expired or is invalid":
      "Esse link expirou ou já foi usado. Peça um novo em \"Esqueci a senha\".",
    "New password should be different from the old password":
      "A senha nova precisa ser diferente da atual.",
    // Threads livres: as mensagens do 0008 chegam sem acento, como todas as
    // do banco; estas aparecem no formulario, entao saem escritas direito.
    "titulo precisa ter entre 5 e 120 caracteres": "O título precisa ter entre 5 e 120 caracteres.",
    "texto pode ter no maximo 2000 caracteres": "O texto pode ter no máximo 2.000 caracteres.",
    "muitas threads seguidas, espere um pouco": "Você abriu muitas threads seguidas. Espere um pouco antes da próxima.",
    "limite diario de threads atingido": "Você chegou ao limite de threads por hoje.",
    "so da para editar thread propria, nos primeiros 15 minutos":
      "Só dá para editar a própria thread, nos primeiros 15 minutos.",
    "texto pode ter no maximo 8000 caracteres": "O texto pode ter no máximo 8.000 caracteres.",
    "so admin publica patch notes": "Só admin publica patch notes.",
    "so admin edita patch notes": "Só admin edita patch notes.",
    "formato de foto nao aceito": "Essa foto não é WebP, PNG nem JPEG.",
    "new row violates row-level security policy": "Você não tem permissão para isso.",
    "The object exceeded the maximum allowed size": "A foto passou de 5 MB.",
    "secao desconhecida": "Essa seção do Fórum não existe.",
    "thread nao existe": "Esta thread não existe mais.",
    "thread nao encontrada": "Esta thread não existe mais.",
    "conta suspensa": "Sua conta está suspensa.",
  };

  function mensagemDeErro(erro) {
    if (!erro) return "Algo deu errado.";
    const texto = erro.message || String(erro);
    for (const chave in TRADUCAO) if (texto.includes(chave)) return TRADUCAO[chave];
    if (erro.code === "23505") return "Isso já existe.";
    if (erro.code === "42501") return "Você não tem permissão para isso.";
    if (texto.includes("Failed to fetch") || texto.includes("NetworkError"))
      return "Sem conexão com o servidor. Tente de novo.";
    return texto;
  }

  // ----------------------------------------------------------------- votacao
  // Os melhores do ano (/votacao/, 0016). A pessoa so le os proprios votos; o
  // envio e um so, com todas as categorias.

  async function fechamentoDaVotacao() {
    const { data, error } = await api().from("votacao").select("fecha").maybeSingle();
    if (error) throw error;
    return data ? Date.parse(data.fecha) : null;
  }

  async function meusVotos() {
    const { data, error } = await api().from("votos").select("categoria, opcao");
    if (error) throw error;
    return Object.fromEntries(data.map((v) => [v.categoria, v.opcao]));
  }

  async function enviarVotos(votos) {
    const { error } = await api().rpc("enviar_votos", { p_votos: votos });
    if (error) throw error;
  }

  window.Community = {
    init,
    esc,
    aoMudar: (fn) => {
      ouvintes.add(fn);
      return () => ouvintes.delete(fn);
    },
    sessao: () => sessao,
    // Consome de uma vez: a janela de nova senha abre uma unica vez por volta
    // do link, e nao de novo a cada render.
    consomeRecuperacao: () => {
      const valor = recuperando;
      recuperando = false;
      return valor;
    },
    usuario: () => (sessao ? sessao.user : null),
    perfil: () => perfil,
    // Exige sessao E perfil, nao so sessao. O token sobrevive ao apagar da
    // conta ate expirar, entao "tem sessao" chega a ser verdade com a linha de
    // profiles ja deletada - e sem ela nao da para fazer nada, porque toda
    // escrita tem chave estrangeira para profiles. Definir logado() so por
    // `sessao` fazia o cabecalho dizer "Entrar" e a caixa de comentario
    // aparecer ao mesmo tempo, e o envio morria num erro de chave.
    logado: () => Boolean(sessao && perfil),
    ehAdmin: () => Boolean(perfil && perfil.role === "admin"),
    banido: () =>
      Boolean(perfil && perfil.banned_until && new Date(perfil.banned_until) > new Date()),
    usernameLivre,
    cadastrar,
    confirmarCodigo,
    reenviarCodigo,
    fechamentoDaVotacao,
    meusVotos,
    enviarVotos,
    entrar,
    sair,
    pedirRedefinicao,
    trocarSenha,
    salvarBio,
    trocarUsername,
    excluirConta,
    perfilPublico,
    listarComentarios,
    comentar,
    editarComentario,
    apagarComentario,
    listarTopicos,
    topicosRecentes,
    topico,
    criarTopico,
    editarTopico,
    apagarTopico,
    prefixoDasFotos,
    enviarFotoDePatch,
    titulosDeTopicos,
    tituloDoTopico,
    votar,
    denunciar,
    comentariosDoPerfil,
    contarComentarios,
    favoritoAtual,
    definirFavorito,
    ehFavorito,
    carregarContagens,
    carregarResumo,
    atividadeRecente,
    contagem,
    invalidarContagens,
    listarNotificacoes,
    contarNaoLidas,
    marcarLida,
    marcarLidas,
    usuariosParaBusca,
    mensagemDeErro,
    recarregarPerfil: carregaPerfil,
  };
})();
