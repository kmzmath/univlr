# Insígnia do Top 20 no perfil do jogador (desenho curto)

16/12/2026. Desenho aprovado em conversa, passo a passo. As maquetes estão em `.superpowers/brainstorm/1972-1797394727/content/selo-v3.html`, e o gerador em SVG das maquetes está em `selo.py` (que importa `insignias.py`), na mesma pasta.

## Intenção

A colocação no Top 20 do ano vira um título no perfil do jogador, como a HLTV faz com as insígnias do top 20 dela. A HLTV serve de inspiração, mas o desenho é do UNIVLR. Quem abre o perfil vê, entre os troféus, que aquele jogador esteve entre os 20 melhores de um ano. O clique leva à matéria que explica a posição.

## Objetivos

- Um selo por ano em que o jogador entrou no Top 20, com o ano e a posição.
- O selo fica na fila de troféus da capa do perfil e leva à matéria daquele ano.

## Fora do escopo

- Campanhas, o quadro de Troféus e Recordes e o Hall da Fama: eles contam campeonatos e prêmios de campeonato.
- A página de equipe e as cartinhas.
- 2025 e 2026 por enquanto: cada ano entra com a matéria dele.

## O que tornaria isto um fracasso

- Um selo no ar antes da matéria do ano, ou uma lista de estudo exposta no app.js, que é público.
- Um selo no perfil errado, por nick trocado ou conta secundária.
- Um selo que destoa dos troféus em volta: sem acabamento, ou com tamanho diferente.

## Decisões do dono

- **Quando:** cada ano entra nos perfis no mesmo dia em que a matéria daquele ano é publicada ("Junto com a matéria"). A lista de 2024 entra no site na mesma mudança que publica a matéria de 2024.
- **Modelo:** selo (moeda) preenchido, com borda e fita no vermelho da marca.
  - O centro é de metal, com o número em relevo.
  - A borda é serrilhada e tem "TOP 20 · UNIVLR" escrito em volta, com uma estrela de cada lado.
  - O ano vai numa fita embaixo.
  - É a versão "Selo com borda vermelha" da maquete. A placa octogonal, o escudo chapado e o selo todo em metal foram recusados.
- **Comportamento** ("Está certo"):
  - **Metal:** ouro para o 1º, prata do 2º ao 5º e bronze do 6º ao 20º.
  - **Onde:** só na fila de troféus da capa do perfil.
  - **Ordem:** pela data, como o último dia daquele ano. O selo de 2024 fica antes dos troféus de 2024 e depois dos de 2025.
  - **Balão e clique:** o balão mostra "1º no Top 20 de 2024", e o clique abre a matéria daquele ano.
  - **De quem é:** o selo fica ligado à conta da Riot, como o MVP. Vale para qualquer conta do jogador e sobrevive à troca de nick ou de equipe.
  - **Celular e tema claro:** o selo tem o mesmo tamanho dos outros troféus no celular e aparece igual no tema claro.
- **Construção:** uma imagem por selo ("Imagem por selo").

## Formas consideradas

1. **Uma imagem por selo (escolhida).**
   - Como funciona: um script desenha cada selo e salva como imagem.
   - A favor: fica igual aos outros troféus, que já são imagens; aparece do mesmo jeito no tema claro e no celular; o acabamento pode ser caprichado.
   - Contra: 20 arquivos por ano, e mudar o desenho pede rodar o script de novo.
2. **Desenho ao vivo no navegador.**
   - Como funciona: o selo é desenhado em SVG dentro do app.js.
   - A favor: nenhum arquivo.
   - Contra: a fila de troféus ganha um caminho à parte, o desenho depende da fonte carregada e o acabamento fica abaixo dos troféus.
3. **Três moedas base com o número por cima.**
   - Contra: no celular (52 px), o texto sobre a imagem desalinha fácil. Descartada.

## Como fica (decidido)

- **Imagens:** um script do repositório gera os selos a partir do desenho da maquete, um arquivo por posição: `assets/trofeus-top20/<ano>-<NN>.png` (`2024-01.png` a `2024-20.png`).
  - O script recebe o ano e desenha no navegador headless, com as fontes de `assets/fonts` (Oswald e Barlow Condensed).
  - O tamanho é próximo ao dos troféus atuais, entre 256 e 320 px de largura, na proporção da caixa do troféu (72x80).
- **Lista:** uma constante no app.js, junto do resto dos prêmios. Para cada ano, ela guarda o slug da matéria e os 20 PUUIDs em ordem; o índice é a posição.
  - O ano entra na constante na mesma mudança que publica a matéria dele.
  - Os PUUIDs saem da lista do estudo: `pid` em `outputs/top20-univlr-2026/materia-2024/fichas-2024.json`.
- **Perfil:** `playerTrophyAchievements` acrescenta os selos do jogador aos troféus.
  - O jogador é achado pelas mesmas chaves do MVP (`playerMvpKeys`).
  - Cada selo tem a data de 31/12 do ano, o rótulo "Nº no Top 20 de <ano>", a imagem do selo e o link `#/news/<slug>`.
  - A fila da capa (`teamCapaTrofeus`) e o rótulo (`rotuloDoTrofeuEmTexto`) passam a aceitar esse tipo de troféu, que não tem campeonato. Ele não aparece em nenhuma outra lista.
- **Teste:** um teste no padrão de `scripts/test_premios_individuais.js` (app.js num contexto vm) cobre quatro casos:
  - o jogador da lista ganha o selo com posição, rótulo, link e data certos;
  - quem não está na lista não ganha nada;
  - uma conta secundária do jogador também acha o selo;
  - o selo fica antes dos troféus do mesmo ano e depois dos do ano seguinte.

## Deixado para quem constrói (decisões minhas, marcadas)

- **Desenho final:** o selo final é o da maquete, refeito com mais acabamento: brilho, sombra e louros visíveis. A comparação é com o selo de MVP do site, lado a lado. Decisão minha.
- **Data:** 31/12 do ano, para a ordem. Decisão minha.
- **Ordem no mesmo dia:** se dois selos caírem no mesmo dia, ficam pela posição. Não acontece com um selo por ano.
- **Testes:** como a lista de 2024 só entra com a matéria, o teste usa uma lista de teste injetada no contexto. A prévia local mostra 2024 sem gravar a constante. Decisão minha.
