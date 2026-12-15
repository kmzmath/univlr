# MVP e EVP no site - plano de implementação

> **Para quem executa:** use superpowers:executing-plans (ou subagent-driven-development) tarefa por tarefa. Os passos usam caixa (`- [ ]`).

**Objetivo:** gravar os prêmios aprovados (31 MVPs, 133 EVPs) e mostrá-los na Colocação do campeonato, em Campanhas do perfil e no Hall da Fama.

**Arquitetura:**
- Os prêmios ficam no `TOURNAMENT_OVERRIDES` da etapa que decide (`mvp` e o campo novo `evps`). O build copia o override inteiro para o evento (`{ ...event, ...override }`, app.js:29049).
- O front lê `event.mvp` e `event.evps` por três funções puras novas, testadas no vm como `scripts/test_stats_series_trofeus.js`.
- O cálculo sai de `outputs/` (fora do git) e vai para `scripts/estudos/premios_mvp_evp/`.

**Stack:** JS puro no `app.js` (UTF-8 com BOM, CRLF), CSS em `placar.css`, Python para o cálculo.

**Desenho:** `docs/superpowers/specs/2026-12-15-mvp-evp-no-site-design.md`

## Restrições globais

- Nunca travessão, só hífen, em código, comentário e texto.
- Nenhum texto explicativo na página. Nada escondido nem rolagem lateral.
- Os prêmios gravados são os da lista aprovada (`outputs/mvp-evp-2026-12-15/COMPARACAO.md`). O cálculo nunca reescreve um prêmio já gravado.
- Preservar BOM e CRLF do `app.js` em qualquer edição por script.
- Antes de editar, ver `~/.codex/sessions` (o Codex trabalha na mesma pasta).
- Não commitar nem dar push sem pedido do dono. O deploy é decisão dele.
- `node scripts/testar.js` passa no fim.

## Pontos de atenção para a revisão

1. Prêmio gravado com PUUID de conta secundária, ou o PUUID principal mudou: o jogador ainda é achado (índice por `playerMvpKeys`). Teste na Tarefa 2.
2. Jogador que jogou o campeonato por duas equipes: aparece com a de mais séries naquele campeonato, empate pelo id. Teste nas Tarefas 2 e 4.
3. Id que não casa com nenhum jogador: some da lista, sem quebrar o resto. Teste na Tarefa 2.
4. Campeonato não encerrado (`eventIsDone` falso): não mostra prêmio em lugar nenhum. Teste nas Tarefas 2 e 4.
5. Filtros do Hall da Fama (ano, período, tier, equipe): valem também para MVP e EVP. Quem só tem um EVP de 2024 some no filtro 2025. Teste na Tarefa 4.

---

### Tarefa 1: Método no repositório e gravação dos prêmios

**Arquivos:**
- Criar `scripts/estudos/premios_mvp_evp/premios.py` (cópia de `outputs/mvp-evp-2026-12-15/premios.py` com `--grava`) e `scripts/estudos/premios_mvp_evp/extrair.js` (cópia, com o caminho do `carregar_univlr.js` ajustado para `../carregar_univlr.js`).
- Criar `docs/premios-individuais.md`.
- Modificar `.gitignore` (acrescentar `/scripts/estudos/premios_mvp_evp/*.json`) e `app.js` (overrides das 31 etapas que decidem).

**Produz:** em cada uma das 31 etapas que decidem, `mvp: "<id>"` e `evps: ["<id>", ...]` na ordem da conta, um id por linha com `// nick`. Os ids são o `p.id` das linhas de partida (id do jogador no site).

- [ ] **Passo 1:** guardar o banco de antes. Rodar `NODE_OPTIONS=--max-old-space-size=4096 node scripts/build_database.js` e depois `node scripts/apply_team_colors.js`. Copiar `database.json` para o scratchpad como `antes.json`.
- [ ] **Passo 2:** criar a função `grava(resultados: list[dict], app_js: Path) -> int` em `premios.py`, acionada por `--grava`. Ela devolve quantas etapas foram gravadas.
  - Para cada campeonato premiado, acha o bloco do override pela linha de abertura (`  "<decide>": {` ou `  <decide>: {`).
  - Se o bloco já tem `evps`, pula. Se já tem `mvp`, insere `evps` logo depois dele. Se não tem, insere os dois logo depois da linha de abertura, com 4 espaços de recuo.
  - Lê e grava em bytes, preservando o BOM e o CRLF.
  - No fim, relê o arquivo e faz assert: 31 etapas com `mvp`, 133 ids em `evps`, nenhum MVP dentro dos próprios EVPs.
- [ ] **Passo 3:** rodar `python -I scripts/estudos/premios_mvp_evp/premios.py outputs/mvp-evp-2026-12-15 --grava`. Usa a base aprovada, então a lista sai idêntica à do `COMPARACAO.md`.
  - Esperado: "31 etapas gravadas" e os asserts passando.
  - Rodar de novo deve gravar 0, porque nunca reescreve.
- [ ] **Passo 4:** conferir. `node -e "require('vm').createScript(require('fs').readFileSync('app.js','utf8'))"` não acusa erro. O `git diff --stat app.js` só tem linhas acrescentadas dentro dos overrides.
- [ ] **Passo 5:** escrever `docs/premios-individuais.md`.
  - As três regras (JUBS, Univavá e a própria), com os pesos copiados do `cabecalho.md`.
  - A quantidade de EVPs por tier.
  - As decisões do dono de 15/12: paralelas não premiam e os 5 MVPs ficam.
  - Os comandos para premiar um campeonato novo (extrair, rodar com `--grava`, rebuild).

### Tarefa 2: EVP na Colocação, com a equipe da época

**Arquivos:**
- Modificar `app.js`:
  - `tournamentMvpGrupo` (34109) vira `tournamentPremiosGrupo`, e quem a chama (34135) também muda.
  - `eventoDoGeral` (~43874) acrescenta `evps: decide.evps`.
- Modificar `placar.css` (perto de `.vp-col-mvp`, 3610).
- Criar o teste `scripts/test_premios_individuais.js`, com o mesmo cabeçalho vm de `test_stats_series_trofeus.js`.

**Produz:**
- `jogadorPremiado(chave: string) -> player | null`.
  - Usa um Map em cache por `state.db`.
  - Primeiro passa por todos os jogadores com id, puuid e contas. Depois acrescenta as chaves de nick (`playerLookupKeys`) só onde ainda estão livres.
- `eventEvps(event) -> string[]`: `event.evps` limpo de vazios.
- `equipeNoEvento(player, series: object[]) -> string`.
  - Devolve a equipe com mais séries do jogador naquelas séries, empate pelo id.
  - Casa as linhas por `playerMvpKeys(player).has(p.id)`, e a equipe pela cor do lado, como em `medalhasDosJogadores`.
- `tournamentPremiosGrupo(event) -> string`.
  - Grupo `vp-col-mvp` com o rótulo "MVP" e, abaixo, o grupo `vp-col-mvp vp-col-evp` com o rótulo "EVP", com um `vp-col-equipe` por jogador na ordem gravada.
  - Logo e `nomeNaEpoca(teamId, event)` da equipe de `equipeNoEvento(player, matchSeriesForEvent(event.id))`.
  - Devolve "" quando o campeonato não está encerrado.

- [ ] **Passo 1: o teste que falha.** Banco falso com 3 jogadores, sendo que `p2` tem conta secundária `p2b`.
  - Evento encerrado `e1` com `mvp: "p1"` e `evps: ["p2b", "inexistente", "p3"]`.
  - Séries: `p1` joga por A em duas e por B em uma.
  - Asserts:
    - `jogadorPremiado("p2b").id === "p2"`.
    - `equipeNoEvento(p1, series) === "A"`.
    - O HTML de `tournamentPremiosGrupo(e1)` tem `>MVP<` antes de `>EVP<`, os nicks na ordem Dois, Tres, e não tem "inexistente".
    - Com `status: "Em andamento"`, devolve "".
- [ ] **Passo 2:** rodar `node scripts/test_premios_individuais.js`. Esperado: falha com `tournamentPremiosGrupo is not a function`.
- [ ] **Passo 3:** implementar as quatro funções, trocar a chamada e acrescentar `evps` em `eventoDoGeral`. O CSS do grupo EVP usa o mesmo espaçamento do MVP.
- [ ] **Passo 4:** rodar o teste. Esperado: "testes passaram".

### Tarefa 3: Selo e filtro EVP em Campanhas

**Arquivos:** modificar `app.js`:
- contexto do perfil (40154 e a chamada de `renderPlayerTab`);
- `playerCampanhas` (40935), `playerCampanhaLinha` (40952) e as duas chamadas (40279, 40977);
- `teamCampanhaPassa` e `teamCampeonatosResumo` (~38650-38695);
- `placar.css` perto de `.vp-cp-premios` (12214);
- o teste da Tarefa 2.

**Consome:** `jogadorPremiado` e `eventEvps`.

**Produz:**
- `playerEvpAwards(player, tournamentRows) -> {event, teamId}[]`. Mesma regra de `playerMvpAwards`: evento visível e encerrado, linha `principal` do jogador naquele evento.
- No contexto do perfil, entra `evps: playerEvpAwards(player, tournamentRows)`.
- `playerCampanhas(tournamentRows, trophies, evps = [])` marca `linha.evp = true` quando há prêmio com o mesmo evento e a mesma equipe.
- O selo é `<span class="vp-cp-evp">EVP</span>` dentro de `.vp-cp-premios`, depois das medalhas.
- O filtro ganha `["evp", "EVP"]` logo depois de `["mvp", "MVP"]`. O valor `"evp"` filtra como o `"mvp"`. A página da equipe não muda, porque lá nenhuma linha tem `evp`.

- [ ] **Passo 1: o teste que falha.**
  - `playerEvpAwards` do `p2` no `e1` dá 1 prêmio, pela equipe principal.
  - `playerCampanhaLinha` de uma linha com `evp: true` contém `vp-cp-evp`.
  - `teamCampanhaPassa({ evp: true, event }, { colocacao: "evp" })` é verdadeiro e, sem `evp`, falso.
  - O HTML de `teamCampeonatosResumo` com uma linha EVP tem `data-valor="evp"`.
- [ ] **Passo 2:** rodar. Esperado: falha.
- [ ] **Passo 3:** implementar. O selo usa a escala de texto pequena do sistema (11px, 600, maiúsculas, `var(--muted)`) e não usa vermelho, porque vermelho é marca.
- [ ] **Passo 4:** rodar. Esperado: passa.

### Tarefa 4: Hall da Fama com as colunas MVP e EVP

**Arquivos:**
- Modificar `app.js`:
  - `STATS_ABA_ROTULOS` (25463), com `trofeus: "Hall da Fama"`;
  - o `<h3>` de `statsTrofeusAba` (43280);
  - `medalhasQuadro`, `medalhasLinha`, `medalhasColunas` e `medalhasFacetas`;
  - o cache de `medalhasIndice`.
- Modificar `placar.css` (`--tr-colunas` em ~14994 e na regra de 15185).
- Modificar `scripts/test_stats_series_trofeus.js`, porque o assert das seis colunas vira oito.
- Modificar o teste da Tarefa 2.

**Consome:** `jogadorPremiado`, `eventEvps` e `equipeNoEvento`.

**Produz:**
- `premiosDosJogadores(eventos, series) -> Map<playerId, item[]>`. O item é `{ event, trophyKey: "mvp"|"evp", placementLabel: "MVP"|"EVP", podiumClass: "place-mvp"|"", placement: 0, date, teamId }`.
  - Só considera eventos encerrados.
  - Ordena do mais recente para o mais antigo.
- `premiosIndice()`: guardado em `cacheDasMedalhas.premios`, com `visibleTournaments()` e `mapaSeriesBase()`.
- `medalhasQuadro(porJogador, f = {}, premios = new Map())`.
  - Cada linha ganha `mvp` e `evp` (listas filtradas por `medalhaPassa`).
  - A linha entra quando tem taça, MVP ou EVP.
  - `total` continua só com as taças.
  - O desempate depois de ouro, prata e bronze passa a ser mvp, evp e nome.
  - `medalhasPosicao` não muda.
- Colunas na ordem: posicao, jogador, ouro, prata, bronze, total, mvp, evp.
  - O MVP mostra `medalhaTaca` (medalha `mvp.png`).
  - O EVP mostra o `eventLogo` do campeonato, com link e título "EVP, <nome>".
  - As duas usam `vp-st-tr-medalha` com as classes `mvp` e `evp` e `data-rotulo`, o que dá o bloco do celular sem CSS novo.
- `medalhasFacetas` conta também os itens de `premiosIndice()`.

- [ ] **Passo 1: o teste que falha.**
  - Em `test_stats_series_trofeus.js`, o assert de colunas passa a esperar `[... "total", "mvp", "evp"]`.
  - No teste novo, `premiosDosJogadores` com `e2` (`mvp: "p2"`, `evps: ["p4"]`) dá ao `p4` um item EVP com o `teamId` da série.
  - `medalhasQuadro(porJogador, {}, premios)` inclui `p4` só com EVP, com `total` 0.
  - Com `{ ano: "2025" }`, o EVP de 2026 sai.
  - `medalhasLinha` tem `data-rotulo="EVP"`.
- [ ] **Passo 2:** rodar os dois testes. Esperado: falham.
- [ ] **Passo 3:** implementar.
  - Na regra `.vp-st-trofeus`, `--tr-colunas` ganha `repeat(2, minmax(0, 1fr))` no fim, tanto no desktop quanto no tamanho médio.
- [ ] **Passo 4:** rodar `node scripts/testar.js`. Esperado: todos passam.

### Tarefa 5: Conferência no banco e no navegador

- [ ] **Passo 1:** rodar o build de novo, como no passo 1 da Tarefa 1, e comparar com `antes.json` por script.
  - Em `tournaments`, só podem mudar `mvp` e `evps`, e em 31 eventos.
  - Em `matches`, `matchSeries`, `players`, `teams` e `rankingSnapshots`, nenhuma diferença.
  - Mostrar a contagem, inclusive o zero, com controle negativo: tirar um `evps` à mão tem que acusar.
- [ ] **Passo 2:** no servidor `univlr-static`, conferir:
  - Colocação da Univavá (Geral e Playoffs), JUBS 2024 e Maricá, com a equipe da época. Exemplo: o sobrunin na Aliança 2023.2.
  - Perfil do greinzera: 3 MVPs na capa, 7 selos EVP em Campanhas, filtro EVP com 7.
  - Hall da Fama: o título, as colunas, a ordenação por MVP e EVP e os filtros.
  - As taças não ficam cortadas em 1180, 1440 e 380px (no celular, uma linha por coluna).
  - O tema claro.
  - O console sem erro.
- [ ] **Passo 3:** mandar as capturas ao dono e atualizar a memória `univlr-mvp-evp-retroativo.md`. Não commitar sem pedido dele.
