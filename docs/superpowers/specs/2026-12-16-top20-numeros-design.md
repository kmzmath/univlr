# Os números do Top 20: linha do tempo, barras, tabela, intervalo e dispersão (desenho curto, 16/12/2026)

## Por quê

O dono quer mais profundidade na matéria do Top 20 de 2024, que vira o modelo de 2025 e 2026: gráficos de rAAting por posição e a pontuação de todos com o máximo de detalhe.

## O que entra

**"Os números do Top 20"**, no fim, depois do Nº 1 (regra de não dar spoiler: as imagens mostram a ordem inteira). Cinco imagens, nesta ordem: como a lista se formou, de onde vêm os pontos, o detalhe, e os dois olhares sobre o rAAting.

A. **Linha do tempo: o Top 20 ao longo de 2024** (ideia do dono em 16/12; 1078 px, desenhada a 479 px). A mesma conta do ano refeita com os jogos até o fim de cada campeonato: 20/07 (fim da Copa Aliança 2024.1), 17/10 (fim do JUBS 2024) e 07/12 (fim da Copa Aliança 2024.2, a lista final; a final dela não tem estatística, então a data é o fim do evento e não o último mapa com arquivo, de 02/11). Regras do corte: mapas até a data; prêmio e título só de campeonato já encerrado; os mesmos fatores de escala do ano inteiro. Controle: o corte depois do último mapa devolve a lista do ano, posição e pontos. Três colunas de 20, coladas e **sem linhas entre elas** (o dono não gostou das linhas): cada casa tem escudo da época, nome e a mudança desde a data anterior (seta para cima em azul claro `#9dc8f7` com as posições ganhas, seta para baixo em cinza com as perdidas, "=", "novo" para quem entrou no top 20 e "voltou" para quem já tinha estado nele). Casa com fundo azulado e filete azul `#2370cd` para quem está na lista final; fundo cinza e nome cinza para quem não está. Nada de verde e vermelho nas setas (vermelho é marca). Aparecem 28 nomes, 8 fora da lista final (llenn, dntDan, LUCASLUCASLUCASL, piM, bks 2234, jun, naio, Katojin): é a "menção honrosa" que o dono quis, sem número de lista.
B. **Barras: de onde vêm os pontos** (aprovado pelo dono em 16/12; 1080 px, desenhado a 480 px). Uma barra por posição com as cinco partes da conta: prêmios e títulos `#d28e05`, contra o top 10 `#338ced`, contra o top 5 `#00a888`, nota nos decisivos `#9887ef`, mapas decisivos `#e76624` (validadas no fundo, todas as checagens passam). Parte negativa vai para a esquerda do zero (Docas). Total escrito no fim da barra.
C. **Tabela em imagem** (o item 3 abaixo).
D. **Gráfico de intervalo** (o item 1 abaixo).
E. **Dispersão** (o item 2 abaixo).

1. **Gráfico de intervalo** (1080 px, desenhado a 480 px): uma linha por posição, do 1º ao 20º, com escudo e nome; dois pontos por linha, rAAting contra o top 10 (azul claro `#9dc8f7`) e no ano (azul `#2370cd`), ligados por um traço; linha tracejada na média do ano (1,07).
2. **Dispersão: rAAting e nível dos adversários** (pedido do dono em 16/12, no lugar de um gráfico de posição x rAAting que ficou parecido demais com o 1; 1260 px, desenhado a 560 px): eixo x = nota média dos adversários no ranking UNIVLR na semana de cada jogo (0 a 100, eixo de 35 a 85); eixo y = rAAting no ano (0,6 a 1,5). O Top 20 em azul `#2370cd`, com escudo da época e nome; os demais jogadores de 2024 com 15 mapas ou mais (o mínimo do Top 20, spMM) em cinza `#4d505d`, sem nome, como fundo. Rótulo colado ao ponto só na horizontal; qualquer outro lugar ganha um fio até o ponto. Linha tracejada na média do ano. Dois pares caem no mesmo lugar (sobrunin e leo; luu e kyouko), porque colegas de equipe enfrentam os mesmos adversários: um ponto com dois nomes.
3. **Tabela em imagem** (pedido do dono em 16/12: imagem, logo do clube da época, o máximo de colunas sem estragar a imagem). 19 colunas em 5 grupos:
   - Nº, Jogador (escudo, nome e equipe da época), Total;
   - Prêmios e títulos: MVP, EVP, Títulos, Pts;
   - Contra o top 10: rAAting, Mapas, Pts;
   - Contra o top 5: rAAting, Mapas, Pts;
   - Mapas decisivos: rAAting, Mapas, Pts da nota, Pts dos mapas;
   - No ano: rAAting, Mapas.
   Desenhada a 780 px (a largura da coluna da matéria no computador) e gravada a 3x (2340 px): no computador aparece no tamanho natural, com número de 12,5 px. Rodapé com a definição de mapa decisivo e o aviso de que o rAAting deles usa só os mapas com estatística. Total = soma das cinco colunas Pts (conferido).

Cores validadas no fundo `#11131a`. Nada de vermelho (vermelho é marca).

## Escudo da época

Nas três imagens, o escudo é o da equipe em que o jogador mais jogou em 2024, medido mapa a mapa na prévia. Só dois mudam em relação ao cadastro: Dagn1 (22 mapas como CAASO Hogs, 9 como USP Stars) e Pagode (22 e 14) saem com o escudo e o nome da CAASO Hogs, a fase de 2024 da USP Stars. Burrito (USP Cronos 17, USP Stars 7), leo (Mauá Esports Black 20, Mauá Esports 10) e spMM (UFRJ Canis B 13, UFRJ Minerva 2) já estavam certos.

Nos links do texto, a proposta continua: o link do jogador leva a equipe de 2024 no endereço (`#/players/leo?equipe=maua_esports_black`), e o `news.js` usa o escudo dessa equipe quando ela vem; sem ela, segue como hoje. Hoje leo, spMM, Halt, luu, daguin e kyouko saem sem escudo, porque não têm equipe atual. É uma mudança pequena no site e sobe junto com a matéria.

## Como é feito

- As cinco imagens saem das fichas e da conta do Top 20 (a linha do tempo refaz a conta em cada corte) por um script em `materia-2024/` (Playwright, como as artes). O script confere as fontes do site e que nada passa da largura antes de gravar.
- A seção sai de `textos/` pelo `montar_docx.js`, como o resto. Novo Word em `rascunho/top-20-jogadores-de-2024-sexta-versao.docx`; o Word do dono não é tocado. `MUDANCAS-sexta-versao.md` ganha a seção nova e as imagens para ele colar.
- Conferência: `conferir.py` (números e links), varredura de spoiler, prévia no computador e no celular.

## Limites conhecidos

- No celular (347 px), a tabela encolhe para 45% e o número fica com cerca de 5,6 px: só dá para ler ampliando com dois dedos. A página permite ampliar, e a imagem a 3x fica nítida ampliada. O gráfico de intervalo, as barras e a linha do tempo encolhem para 72%; a dispersão, para 62% (nome com cerca de 7,4 px, no limite).
- Imagem não tem link. Todos os nomes da tabela já têm link no texto acima.
- O texto de Dagn1 e Pagode diz "USP Stars", enquanto a tabela diz CAASO Hogs. Fica para o dono decidir se o texto muda.

## Fora

Menção a quem ficou abaixo do 20º fora da linha do tempo (decisão do dono: a lista é o top 20; quem passou pelo top 20 durante o ano aparece só na linha do tempo, sem número da lista final); lista maior que 20 (medido em `outputs/top20-univlr-2026/v8/PRECISAO.md`: aumentar só leva o corte para o pelotão e aumenta os nomes em dúvida); foto de jogador; tabela em HTML; os números de 2025 e 2026 (cada ano entra com a própria matéria).

## Abordagens consideradas

- Tabela de 5 colunas em HTML: escolhida antes, com link e legível no celular. Trocada pelo dono por imagem com todas as colunas.
- **Tabela em imagem com 19 colunas, na largura da coluna da matéria: pedida pelo dono.** É legível no computador; no celular, só ampliando.
- Tabela em imagem mais larga (1120 px): mais folgada, mas encolhe para 70% no computador. Descartada.
- Posição x rAAting no ano, um ponto por jogador: feito e trocado pelo dono por ser parecido com o gráfico de intervalo.
- Cada mapa um ponto, numa faixa por jogador, colorido pela força do adversário: mostra a regularidade, mas volta às 20 linhas por posição.
- Tabela de 9 colunas em HTML: rola de lado no celular, contra a regra de nada escondido.
- Linha do tempo por etapa (classificatórias, grupos, playoffs): mais pontos no tempo, mas umas dez colunas não cabem no celular, e as listas do começo do ano saem com poucos mapas. Ficou o fim de cada campeonato.
- Colunas ligadas por linhas (gráfico de rampa), com entrada e saída em tracejado: feito e recusado pelo dono. Trocado pela seta de mudança em cada casa.
