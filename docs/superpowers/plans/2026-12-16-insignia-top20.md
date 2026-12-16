# Insígnia do Top 20 no perfil - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mostrar, na fila de troféus da capa do perfil, um selo com o ano e a posição de cada jogador que entrou no Top 20 do ano. O clique leva à matéria daquele ano.

**Architecture:**
- Um script Python desenha os 20 selos de um ano em SVG e salva cada um como PNG, com o Chromium do Playwright.
- O app.js guarda, por ano, a matéria e os 20 PUUIDs. O perfil junta os selos do jogador aos troféus só na fila da capa.
- A lista de 2024 só entra no app.js no dia da matéria (Task 4). Até lá, o selo aparece apenas na prévia local, injetado pelo servidor de prévia.

**Tech Stack:**
- Python 3 com Playwright (Chromium) e Pillow para o gerador; pytest.
- JavaScript puro no app.js; teste em Node com `vm`, no padrão de `scripts/test_premios_individuais.js`.

**Spec:** `docs/superpowers/specs/2026-12-16-insignia-top20-design.md`

## Global Constraints

- **Desenho do selo:** moeda preenchida com borda e fita no vermelho da marca, centro de metal com o número em relevo, "TOP 20 · UNIVLR" na borda com uma estrela de cada lado e o ano na fita. A base é a versão "vermelho" de `selo_cheio` em `.superpowers/brainstorm/1972-1797394727/selo.py`.
- **Metal:** ouro para o 1º, prata do 2º ao 5º, bronze do 6º ao 20º.
- **Arquivo:** `assets/trofeus-top20/<ano>-<NN>.png` (`2024-01.png` a `2024-20.png`), com 288x322 px e fundo transparente.
- **Lista:** constante `TOP20_DO_ANO` no app.js, no formato `{ <ano>: { noticia: "<slug>", jogadores: ["<puuid 1º>", ..., "<puuid 20º>"] } }`.
- **O selo no perfil:**
  - data `Date.UTC(ano, 11, 31)`;
  - rótulo exato `"<N>º no Top 20 de <ano>"`;
  - link `#/news/<noticia>`;
  - só na fila da capa, nunca em Campanhas, Troféus, Recordes ou Hall da Fama.
- **Publicação:**
  - Lista de ano nenhum entra no app.js antes da matéria daquele ano, porque o app.js é público. A de 2024 entra só na Task 4.
  - Nunca commitar nem dar push sem o dono pedir.
- **Texto:**
  - Português do Brasil.
  - A marca é sempre UNIVLR.
  - Nunca travessão (U+2014) nem meia-risca (U+2013); sempre hífen.
  - Nenhuma menção a fonte ou arquivo no site.
  - Nada de rolagem lateral nem informação escondida.

## Review Focus

1. **Conta emprestada:** um PUUID da lista pode aparecer nas `accounts` de outro jogador. O selo vai só para o dono, nunca para dois perfis.
   - Por isso o plano busca o jogador com `jogadorPremiado` (a mesma busca do EVP) e não com `playerMvpKeys`, que o desenho cita: as chaves do MVP podem casar a conta emprestada em dois perfis.
   - Teste na Task 2.
2. **Lista mal formada no dia da publicação:** 19 ids, id repetido ou imagem faltando. O teste valida cada ano de `TOP20_DO_ANO`: 20 ids únicos e 20 imagens no disco. A Task 4 ainda confere, no banco real, que cada id acha um jogador com perfil.
3. **Posição de dois algarismos:** o 13º vira `2024-13.png` e "13º no Top 20 de 2024", e o número cabe na moeda. Teste na Task 2 e conferência visual na Task 1.
4. **Fila com setas:** o André já tem 14 troféus, e o selo é o 15º. As setas e as cópias do carrossel precisam incluir o selo sem quebrar a volta. Conferido na Task 3.
5. **Celular e tema claro:** no tamanho do celular (52x58) o ano na fita precisa ser legível, e no tema claro o fundo transparente não pode mostrar caixa. Conferido na Task 3.

---

### Task 1: Gerador dos selos e as imagens de 2024

**Files:**
- Create: `scripts/gerar_selos_top20.py`
- Create: `scripts/test_gerar_selos_top20.py`
- Create: `assets/trofeus-top20/2024-01.png` a `2024-20.png` (saída do script)

**Interfaces:**
- Produces:
  - `metal(pos: int) -> str`, que devolve `"ouro"`, `"prata"` ou `"bronze"` e dá `ValueError` fora de 1 a 20;
  - `selo_svg(ano: int, pos: int) -> str`, o SVG completo com viewBox `0 0 120 134`;
  - `gerar(ano: int, saida: Path) -> list[Path]`, que grava os 20 PNGs e devolve os caminhos em ordem de posição;
  - CLI: `python scripts/gerar_selos_top20.py 2024`, que grava em `assets/trofeus-top20/`.

- [ ] **Step 1: Write the failing test** (`scripts/test_gerar_selos_top20.py`, pytest)

```python
def test_metal_por_faixa():
    assert [metal(p) for p in (1, 2, 5, 6, 13, 20)] == ['ouro', 'prata', 'prata', 'bronze', 'bronze', 'bronze']
    for fora in (0, 21):
        with pytest.raises(ValueError): metal(fora)

def test_svg_traz_ano_posicao_e_borda():
    s = selo_svg(2024, 13)
    assert '>13<' in s and '>2024<' in s and 'TOP 20 · UNIVLR' in s and 'viewBox="0 0 120 134"' in s
    assert '\u2014' not in s and '\u2013' not in s

def test_gerar_grava_20_pngs_transparentes(tmp_path):
    arqs = gerar(2024, tmp_path)
    assert [a.name for a in arqs] == [f'2024-{p:02d}.png' for p in range(1, 21)]
    im = Image.open(arqs[0])
    assert im.size == (288, 322) and im.mode == 'RGBA' and im.getpixel((0, 0))[3] == 0
```

- [ ] **Step 2: Run test to verify it fails**

Run: `python -m pytest scripts/test_gerar_selos_top20.py -q`
Expected: FAIL com `ModuleNotFoundError: No module named 'gerar_selos_top20'`

- [ ] **Step 3: Implement `metal`, `selo_svg` and `gerar` in `scripts/gerar_selos_top20.py`**
  - **Desenho:** porte de `selo_cheio(..., var='vermelho')` e de `estrela`/`louro` de `.superpowers/brainstorm/1972-1797394727/selo.py`, com as cores de `METAIS` de `insignias.py` (mesma pasta).
  - **Acabamento** (decisão do desenho):
    - Os louros precisam ficar visíveis na borda, acima da fita, em vez de escondidos.
    - Sombra e brilho como na maquete.
    - O número de dois algarismos com o tamanho menor da maquete.
  - **`gerar`:**
    - Abre uma página do Chromium com `@font-face` apontando para `assets/fonts/oswald-600-latin.woff2` e `assets/fonts/barlow-condensed-700-latin.woff2` (URL `file://`).
    - Espera `document.fonts.ready`.
    - Tira `screenshot(omit_background=True)` do `<svg>` em 288x322 CSS px com `device_scale_factor=1`.

- [ ] **Step 4: Run test to verify it passes**

Run: `python -m pytest scripts/test_gerar_selos_top20.py -q`
Expected: `3 passed`

- [ ] **Step 5: Gerar 2024 e olhar**

Run: `python scripts/gerar_selos_top20.py 2024`
Expected: `20 selos em assets/trofeus-top20`

Monte uma folha com o 1º, o 2º, o 5º, o 6º, o 13º e o 20º ao lado de `assets/trofeus-campeonatos/mvp.png`, no tamanho do perfil (72x80) e no do celular (52x58), e olhe:
- o ano legível na fita;
- o número de dois algarismos dentro da moeda;
- os louros à mostra;
- o acabamento comparável ao do MVP.

Anote o que viu numa linha por item no ledger.

- [ ] **Step 6: Sem commit** (o dono pede quando quiser)

---

### Task 2: Selos na fila de troféus do perfil

**Files:**
- Modify: `app.js`
  - Constante e funções novas logo depois de `playerEvpAwards` (perto da linha 41752).
  - `teamCapaTrofeus` (perto da 37741), `rotuloDoTrofeuEmTexto` (perto da 37735) e `trophyVisual` (perto da 40040).
  - `renderPlayerDetail`, na chamada de `playerCapa` (perto da 40426).
- Test: `scripts/test_top20_selos.js`

**Interfaces:**
- Consumes:
  - os arquivos `assets/trofeus-top20/<ano>-<NN>.png` da Task 1;
  - `jogadorPremiado(chave)`, que já existe.
- Produces:
  - `const TOP20_DO_ANO = {}`, vazio até a Task 4;
  - `playerSelosTop20(player) -> Array<{ trophyKey: "top20", ano, posicao, date, placement, rotulo, href, imagem }>`, com:
    - `placement` igual à posição;
    - `imagem` igual a `assets/trofeus-top20/<ano>-<NN>.png`;
  - `trofeusDaCapa(trophies, selos) -> Array`, que junta os dois em ordem de data, do mais novo para o mais antigo, mantendo a ordem que os troféus já tinham entre si;
  - os três ramos novos:
    - `trophyVisual(selo)` desenha `<img class="trophy-image" src="<imagem>">`, sem logo de evento;
    - `rotuloDoTrofeuEmTexto(selo)` devolve `selo.rotulo`;
    - `teamCapaTrofeus` usa `trophy.href` quando existe, no lugar de `#/tournaments/<id>`.

- [ ] **Step 1: Write the failing test** (`scripts/test_top20_selos.js`)
  - Copie de `scripts/test_premios_individuais.js` o cabeçalho até `const valor` e o bloco do banco falso (`rodar(\`state.db = ...\`)`), junto do helper `jogador`.
  - No banco falso, o `p9` tem a conta `p3` emprestada, e o `p2` tem a conta secundária `p2b`.
  - Injete a lista de teste no contexto com `rodar('TOP20_DO_ANO[2023] = { noticia: "top-20-teste", jogadores: [...] }')`, com 20 ids. São `"p1"` no índice 0, `"p2b"` no índice 1, `"p3"` no índice 12, e os outros, ids sem jogador.

```js
const selos = (id) => valor(context.playerSelosTop20(jogador(id)));
assert.deepStrictEqual(selos("p1").map((s) => [s.posicao, s.rotulo, s.href, s.imagem, s.date]),
  [[1, "1º no Top 20 de 2023", "#/news/top-20-teste", "assets/trofeus-top20/2023-01.png", Date.UTC(2023, 11, 31)]]);
assert.strictEqual(selos("p2")[0].rotulo, "2º no Top 20 de 2023", "conta secundaria acha o dono");
assert.strictEqual(selos("p3")[0].imagem, "assets/trofeus-top20/2023-13.png", "dois algarismos");
assert.deepStrictEqual(selos("p9"), [], "conta emprestada nao leva o selo do dono");
const t = (ano, mes, nome) => ({ event: { id: nome, name: nome }, date: Date.UTC(ano, mes, 1), placement: 1, trophyKey: "champion" });
const fila = context.trofeusDaCapa([t(2024, 5, "novo"), t(2023, 6, "mesmo-ano"), t(2022, 1, "velho")], context.playerSelosTop20(jogador("p1")));
assert.deepStrictEqual(valor(fila.map((x) => x.event?.id || x.rotulo)), ["novo", "1º no Top 20 de 2023", "mesmo-ano", "velho"]);
const html = context.teamCapaTrofeus(context.playerSelosTop20(jogador("p1")));
assert(html.includes('href="#/news/top-20-teste"') && html.includes('title="1º no Top 20 de 2023"') && html.includes('src="assets/trofeus-top20/2023-01.png"'));
assert(!html.includes("#/tournaments/"), "selo nao leva a campeonato");
// Lista de verdade (vazia ate a Task 4): cada ano com 20 ids unicos e as 20 imagens no disco.
for (const [ano, { noticia, jogadores }] of Object.entries(rodar("TOP20_DO_ANO"))) {
  if (ano === "2023") continue;
  assert(noticia && jogadores.length === 20 && new Set(jogadores).size === 20, `lista de ${ano}`);
  for (let p = 1; p <= 20; p++) assert(fs.existsSync(path.join(raiz, `assets/trofeus-top20/${ano}-${String(p).padStart(2, "0")}.png`)), `imagem ${ano}-${p}`);
}
console.log("test_top20_selos ok");
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node scripts/test_top20_selos.js`
Expected: FAIL com `ReferenceError: TOP20_DO_ANO is not defined`

- [ ] **Step 3: Implement the constant, `playerSelosTop20`, `trofeusDaCapa`, the three branches and the `renderPlayerDetail` change in `app.js`**
  - Em `renderPlayerDetail`, troque `playerCapa(player, team, cor, trophies)` por `playerCapa(player, team, cor, trofeusDaCapa(trophies, playerSelosTop20(player)))`.
  - O `trophies` que vai para as abas fica como está: é isso que mantém o selo fora de Campanhas, onde `playerCampanhas` lê `trophy.event.id`.
  - Um comentário de uma linha em cima da constante diz que cada ano entra junto com a matéria dele.

- [ ] **Step 4: Run test to verify it passes, then the neighbours**

Run: `node scripts/test_top20_selos.js && node scripts/test_premios_individuais.js && node scripts/test_stats_series_trofeus.js`
Expected: `test_top20_selos ok`, e os outros dois terminam sem erro.

- [ ] **Step 5: Sem commit**

---

### Task 3: Prévia local e conferência visual

**Files:**
- Modify (scratchpad, fora do repositório): `servidor-materia.cjs`. Ele passa a servir o `app.js` com a linha `TOP20_DO_ANO[2024] = <lista>;` acrescentada no fim, só na resposta.
- Create (scratchpad): `top20-2024.json`, com `{ noticia: "top-20-jogadores-de-2024", jogadores: [pid do 1º ao 20º de outputs/top20-univlr-2026/materia-2024/fichas-2024.json] }`.

**Interfaces:**
- Consumes: as Tasks 1 e 2, e a configuração `univlr-materia-top20` (porta 8050) de `.claude/launch.json`.

- [ ] **Step 1: Montar a lista de 2024 e o acréscimo no servidor de prévia, e reiniciar a prévia**

Run: `node -e "const s=require('fs').readFileSync(process.argv[1],'utf8');console.log(s.includes('TOP20_DO_ANO[2024]'))" <scratchpad>/servidor-materia.cjs`
Expected: `true`

- [ ] **Step 2: Conferir no navegador** (`http://localhost:8050/#/players/andre`)
  - Com `javascript_tool`:
    - `TOP20_DO_ANO[2024].jogadores.map((id) => jogadorPremiado(id)?.nick)` dá os 20 nicks da matéria, na ordem;
    - cada um tem `playerTemPerfil`.
  - No perfil do André:
    - o selo de ouro do 1º aparece entre os troféus de 2025 e os de 2024;
    - o balão mostra "1º no Top 20 de 2024";
    - o clique abre a matéria;
    - as setas da fila dão a volta com o selo incluído.
  - No perfil do kyouko: o bronze do 16º.
  - No perfil do JV: a prata do 4º.
  - Repita no celular (`resize_window` mobile) e no tema claro (botão de aparência).
  - Console sem erro.
  - Screenshot de cada caso.

- [ ] **Step 3: Sem commit.** O `app.js` do disco continua com `TOP20_DO_ANO` vazio.

Run: `git diff app.js | grep -c "TOP20_DO_ANO\[2024\]"`
Expected: `0`

---

### Task 4: Publicação de 2024 junto com a matéria (só quando o dono devolver a matéria com a data)

**Files:**
- Modify: `app.js`, para acrescentar a entrada `2024` em `TOP20_DO_ANO`, com o conteúdo de `top20-2024.json`.

- [ ] **Step 1:** Na mesma mudança que copia a matéria para `noticias/AAAA-MM-DD-top-20-jogadores-de-2024.docx`, acrescentar a entrada 2024.
- [ ] **Step 2:** `node scripts/test_top20_selos.js` (agora valida a lista real e as 20 imagens). Depois, repetir a Task 3, Step 2, sem o acréscimo do servidor de prévia.
- [ ] **Step 3:** Commit e push só quando o dono pedir.
