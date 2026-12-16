# Matéria do Top 20 de 2024 (desenho, 15/12/2026)

## Intenção

O dono quer contar o Top 20 universitário de 2024 do jeito que a HLTV conta o dela: uma matéria com texto e arte para cada jogador. A lista é a 7ª versão do estudo em `outputs/top20-univlr-2026/` (ver `COMPARACAO.md` e `decisoes.json`). É a primeira de uma série: 2025 e 2026 vêm depois, no mesmo molde.

Publicar a matéria torna oficial uma lista que até hoje era só estudo. O dono sabe disso e aprovou o plano.

## Metas

- Uma matéria só, com os 20, em contagem regressiva (do 20º ao 1º), publicada como notícia do site.
- Uma arte por jogador, no molde aprovado, que serve também para o Instagram.
- Do 1º ao 5º, texto no estilo HLTV. Do 6º ao 20º, texto curto.
- Todo número do texto confere com o banco. Toda equipe, jogador e partida citados levam link.

## Fora do escopo

- 2025 e 2026 (vêm depois, reaproveitando o que for feito aqui).
- Mudar o código do site. A matéria usa só o que `noticias/README.md` já aceita.
- Mudar a lista ou a fórmula do estudo.
- Postar no Instagram. As imagens ficam prontas, mas quem posta é o dono.
- Falas de jogador. Não há entrevistas.

## O que faria isto dar errado, mesmo funcionando

- Texto com enchimento: frases genéricas que serviriam para qualquer jogador. Do 15º ao 20º quase ninguém tem prêmio; o texto curto existe para não inventar assunto.
- Um número no texto ou na arte que não bate com o banco ou com o estudo.
- Explicar a fórmula com números. A abertura diz os critérios em palavras, não pesos nem pontos.
- Mencionar fonte, planilha, arquivo, tracker ou banco no texto publicado (regra do dono: nada de bastidor no site).
- Travessão em qualquer lugar. Sempre hífen.
- A marca escrita de outro jeito que não **UNIVLR**.

## Restrições

- PT-BR. Os 20 jogadores de 2024 são tratados no masculino (confirmado pelo dono em 15/12). Qualquer outra pessoa citada, sem pronome conhecido, fica em forma neutra.
- Formato de notícia de `noticias/README.md`: `.docx` com "Título 1" para o título, o primeiro parágrafo é o resumo, aceita Título 2/3, negrito, listas, links, imagens, tabelas e Citação. Capa num arquivo de imagem com o mesmo nome, ao lado do `.docx`.
- Capa: serve 21:9 na matéria e 16:10 na home. O assunto cabe nos 68% centrais da largura e acima de 62% da altura. Texto de capa em Barlow Condensed (o dono recusou a Bahnschrift).
- Links: `https://univlr.onrender.com/#/teams/<id>`, `#/players/<routeSlug ou id>` (o mesmo que `news.js` monta) e `#/matches/<id>`.
- **Não existe rascunho em `noticias/`**: o arquivo existir ali é a publicação. O rascunho fica fora até o dono aprovar o texto.
- `outputs/` não é versionado. Nada é commitado nem enviado sem o dono pedir.
- Imagens no corpo da notícia ocupam a coluna inteira (`.news-corpo img`, `max-width: 100%`, coluna de 780px).
- Fotos de jogador têm 320px. 11 dos 20 de 2024 têm foto (André, sobrunin, greinzera, JV, taek, Suflah, Mendes, Dagn1, Metal, Pagode, Burrito). Os outros 9 não têm.

## Abordagens

- **A, escolhida pelo dono:** as artes são imagens. Um script preenche o molde aprovado com os dados do estudo e um navegador sem janela (Playwright do Python, já instalado) fotografa cada uma. As imagens vão coladas no Word. As mesmas imagens servem para o Instagram. O site não muda. Se um número mudar depois, a imagem precisa ser gerada de novo.
- B: um bloco novo no site, `{{top20: <jogador> | 2024}}`, desenhando a arte na hora a partir do banco. Nunca diverge do banco e fica nítido em qualquer tela, mas é código novo no site, precisa caber em 380px, e o Instagram ainda pediria as imagens.

## O que o dono decidiu

1. Uma matéria com os 20, e não uma por jogador.
2. **Arte ("Fechado"):** o molde está em `.superpowers/brainstorm/489-1797387736/content/arte-top20-v2.html`, com André (#1, com foto) e leo (#7, sem foto). 440x550 na tela, 4:5.
   - Topo (0 a 300px) no estilo Camisa: fundo na cor 2 da equipe, faixa diagonal da cor 1 à direita atrás da foto, escudo apagado (20%) na faixa, nome na cor 1, `#N` na cor 2 sobre a faixa. Linha embaixo do nome: equipe e mapas no ano.
   - À esquerda da foto, em blocos com etiqueta: MVP, EVP e Campanhas. Bloco sem conteúdo some e os outros sobem.
   - Sem foto, o escudo inteiro fica no lugar dela, com a mesma sombra dura.
   - Embaixo, no escuro: seis barras (KPR, Sobrevivência, ADR, KAST, Swing, rAAting, esta em vermelho) e 8 destaques em duas colunas. Selo "TOP 20 UNIVLR · 2024" no canto.
3. Do 1º ao 5º, umas 400 palavras cada: uma frase de abertura, a tabela dos campeonatos do ano, o ano contado campeonato a campeonato e uma seção "Por que <nick> é o Nº" (com o nick, sem pronome no título).
4. Do 6º ao 20º, a arte e um parágrafo de umas 120 palavras.
5. Ordem de contagem regressiva, abertura com um bloco curto "Como montamos", arte antes do texto de cada jogador, publicação como notícia do site e rascunho escrito por mim no tom dele, conferido no banco, para ele editar. Ele aprovou esse plano ("Está certo").

## Regras fixadas por mim (o dono viu e não contestou)

- **Barras:** o traço do meio é a média dos elegíveis do ano (137 em 2024), ponderada por rounds. A barra vai de 0% (pior elegível) a 50% (média) e daí a 100% (melhor elegível), em dois trechos lineares.
- **Destaques:** as 8 melhores posições do jogador entre os elegíveis, em ordem de posição, nos 10 números: as 6 barras e o rAAting contra o top 20, top 10, top 5 e em mapas decisivos. Os quatro recortes só valem para quem tem pelo menos 100 rounds neles.
- **Campanhas:** colocação na fase final de cada campeonato (1º, 5º-6º...). Quem caiu antes da fase final não tem linha.
- **Equipe da arte:** a equipe com mais mapas do jogador no ano.

## Minhas escolhas para o que ninguém decidiu

- Ficam as 6 barras aprovadas. A de multi-kills, que a HLTV tem, não entra.
- Contraste: o nome usa a cor 1 sobre a cor 2 só se o contraste passar de 3:1. Se não passar, o nome vai em tinta escura (sobre cor 2 clara) ou clara (sobre cor 2 escura). A mesma regra vale para o `#N` sobre a cor 1, e para a etiqueta e o marcador dos blocos.
- Tabela do top 5, uma linha por campeonato de 2024 em que ele jogou, incluindo os que caiu antes da fase final: Campeonato, Equipe (colocação ou fase em que caiu), rAAting (posição na equipe), ADR, KAST, Prêmio. A posição na equipe conta só quem jogou pelo menos 40% dos mapas da equipe naquele campeonato, a mesma regra do bloco `{{elenco}}`.
- "Por que ele é o Nº" compara prêmios e notas com o de cima e o de baixo. Não mostra a pontuação do estudo.
- "Como montamos" cita os critérios em palavras: prêmios (MVP, EVP e títulos, valendo mais nos campeonatos maiores), rAAting contra o top 10 e o top 5, e quanto e como jogou nos mapas que decidiram campeonatos. Diz o mínimo para entrar (12 mapas e 200 rounds no ano). Em 2024 só houve três campeonatos (Copa Aliança 2024.1, Copa Aliança 2024.2 e JUBS 2024), então a regra de Pré-JUBS, LPE e inclusivos não aparece nesta matéria.
- Arte exportada em 1080x1350 (PNG, para o Instagram) e em JPEG de 1080x1350 com qualidade 85 para o Word, para a página não pesar 20 PNGs.
- Capa: os três primeiros (André no meio, sobrunin e greinzera dos lados) no estilo do topo das artes, em 21:9, com "TOP 20 · 2024" em Barlow Condensed, dentro da área segura.
- Nome do arquivo: `top-20-jogadores-de-2024`. A data no nome é a da publicação.
- Fotos: as do site (recortadas, 320px), mesmo ficando um pouco moles em 1080x1350. As originais grandes de `trabalho/fotos-jubs-presencial/` são de 2026 e não estão recortadas, então não entram.
- Burrito fica com o escudo da USP Cronos. A única foto dele está com a camisa da CAAP Hellhounds, e a arte é da Cronos. Os outros 10 com foto estão com a camisa da equipe da arte.
- Ordem de trabalho: primeiro as 20 artes, conferidas. Depois o `.docx` com os textos. O dono edita o texto no Word, e a versão dele passa a ser a que vale. Antes de ir para `noticias/`, as conferências (números, links, travessão, bastidor, UNIVLR) rodam de novo na versão editada por ele. Se uma arte precisar mudar depois disso, ela é trocada dentro do arquivo dele.
- Séries com mapa sem estatística (`SEM_DADOS` em `top20.py`: um mapa de Uninassau x Azure no JUBS 2024 e cinco séries dos playoffs da Copa Aliança 2024.2): o placar da série sai da chave. Link para os mapas que têm página. Série sem nenhum mapa com página leva link para a página do campeonato. Números de uma série só quando todos os mapas dela têm estatística. Os números do campeonato inteiro são os do estudo.

## Fica para o dono

- A data de publicação. Até lá, o rascunho fica fora de `noticias/`.

## Fica para quem construir

- Onde ficam os scripts e o rascunho, desde que fora de `noticias/` e fora do que é versionado (sugestão: `outputs/top20-univlr-2026/materia-2024/`).
- Como guardar os textos (sugestão: um arquivo de texto por jogador, para regenerar arte e Word sem perder texto).
- Como montar o `.docx` (sugestão: a skill de docx).
- A ficha de dados de cada jogador, de onde sai o texto: equipe, campeonatos e colocações, séries com placar e ids dos mapas, números por campeonato, prêmios, posições nos 10 números e os vizinhos de lista. Os números saem do estudo (`top20.py`, `decisoes.json`) e do banco local, decodificado com `db-codec.js`.

## Como saber que ficou certo

- Cada número do texto aparece na ficha do jogador, e a ficha bate com os CSVs da 7ª versão.
- Cada link aponta para um id que existe no banco.
- Nenhum travessão nem meia-risca no texto (U+2014 e U+2013). Nenhuma menção a planilha, arquivo, tracker ou banco. A marca sempre em UNIVLR.
- Nas 20 artes, medido no navegador: nenhum bloco sai da arte, barras e destaques não se sobrepõem, o texto dos blocos não invade a faixa diagonal, e nome e `#N` passam do contraste de 3:1. E um olhar em cada uma.
- Depois da aprovação do texto: o `.docx` em `noticias/` passa pelo `node scripts/build_news.js` e a matéria aparece certa no site local. Sem commit até o dono pedir.
