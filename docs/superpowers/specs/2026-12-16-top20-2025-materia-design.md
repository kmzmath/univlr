# Matéria do Top 20 de 2025 (desenho, 16/12/2026)

## Intenção

A segunda matéria da série do Top 20 universitário, no molde da de 2024: o dono pediu "agora que temos a base pronta, vamos montar o de 2025". Tudo o que foi decidido para 2024 vale aqui; este documento registra só o que muda e o que é novo. As bases são:

- `docs/superpowers/specs/2026-12-15-top20-2024-materia-design.md` (a matéria: artes, textos, links, conferências);
- `docs/superpowers/specs/2026-12-16-top20-numeros-design.md` (a seção "Os números do Top 20" e o escudo da época);
- o estado final de 2024 em `outputs/top20-univlr-2026/materia-2024/` e a memória `univlr-top20-anual.md`. Onde o desenho de 2024 ficou desatualizado (capa, seções "Por que"), vale o estado final.

## A lista

A sexta versão, adotada pelo dono em 16/12 ("Adotar a sexta"), sem mudança: `outputs/top20-univlr-2026/top20-2025.csv`, dados do site até 06/12/2025. Do 1º ao 20º: Mendes, Gutoso, Katojin, greinzera, darnubra, André, Fijora, leo, Bielmonster, falcomer, dntDan, cks, Peso, kzr, void, Balalov3, reyblock, Dante, Kick, Pagode. Nunca escolher peso para mudar uma posição.

## O que vem igual a 2024 (decisões do dono)

- Os 20 de 2025 são tratados no masculino (confirmado pelo dono em 16/12 para os 15 que não estavam em 2024). Qualquer outra pessoa citada, sem pronome conhecido, fica em forma neutra.

- Uma matéria com os 20, em contagem regressiva do 20º ao 1º, publicada como notícia do site.
- Uma arte por jogador no molde aprovado (1080x1350, PNG para o Instagram e JPEG para o Word), selo "TOP 20 UNIVLR · 2025".
- Do 1º ao 5º, texto longo (frase de abertura, tabela dos campeonatos do ano, o ano contado campeonato a campeonato). Do 6º ao 20º, a arte e um parágrafo curto. Sem as seções "Por que".
- Sem spoiler: a capa não mostra quem ganhou, e o texto de uma posição só cita posições já lidas (as de número maior).
- Abertura com "Como montamos", critérios em palavras, sem pesos.
- No fim, depois do Nº 1, "Os números do Top 20": linha do tempo, barras, tabela, intervalo e dispersão, nessa ordem, com o escudo da equipe da época.
- Links de jogador com `?equipe=` (e `&evento=` quando a fase muda o escudo) para quem hoje mostraria outro escudo. O `news.js` já sabe ler isso (feito para 2024, sem commit).
- Toda equipe, jogador e partida citados com link; todo número conferido contra o estudo e o banco.
- Rascunho fora de `noticias/`, escrito por mim no tom dele, para ele editar no Word. A versão dele passa a ser a que vale.

## O que muda em 2025

1. **Linha do tempo com 4 colunas (decisão do dono, 16/12: "Os 4 grandes").** 2025 teve 10 campeonatos; uma coluna por campeonato não cabe. As colunas são o fim dos quatro de tier S e A: 17/08 (1º split da LBEU 2025), 04/10 (Copa Aliança 2025), 10/10 (JUBS 2025) e 30/11 (2º split da LBEU 2025, a lista final). Os outros seis (as duas Off Season, as duas Practice, a CPUE e a Copa XV) contam na conta de cada data como sempre, só não viram coluna. Pela conta de hoje, 9 jogadores de fora da lista final aparecem: Dagn1, spMM, fafa, nw, Burrito, menace, Stockão, lule e Docas.
   - A data da Copa Aliança é o fim do evento (04/10), não o último mapa com estatística (31/08): a final ficou sem estatística. Mesma regra da Copa Aliança 2024.2.
   - Os rótulos (minha escolha): "fim do 1º split da LBEU 2025", "fim da Copa Aliança 2025", "fim do JUBS 2025", "fim do 2º split da LBEU 2025, a lista final".
   - 4 colunas na largura em que 2024 tinha 3: o desenho é refeito para caber, com a mesma checagem de nada passar da largura nem cortar nome.
2. **Correção na conta da linha do tempo.** Os mapas decisivos sem estatística (`EXTRA_VOL` em `top20.py`) entram na conta de um corte mesmo quando foram jogados depois dele. Em 2024 isso não mudava nada; em 2025 muda, porque a fase final da Copa Aliança vai até 04/10. O corte passa a valer para eles também, com teste. Medido na revisão: a correção não muda nenhuma das 4 colunas, só o corte da CPUE (28/09), que não é coluna; o teste que tem que falhar antes da correção usa esse corte. Os cortes de 2024 não mudam. A coluna de 30/11 dá exatamente a lista final, na mesma ordem.
3. **Capa.** O mesmo desenho aprovado em 2024 (pódio de silhuetas com as moedas na frente, palco desfocado), com 2025. Duas das três silhuetas de 2024 foram recortadas das fotos do Kick e do Bielmonster, que estão no top 20 de 2025: ninguém reconhece, mas as três são trocadas por recortes de jogadores fora da lista de 2025.
4. **Eixos dos gráficos.** O gráfico de intervalo tem o eixo fixo de 0,95 a 1,50; em 2025 o kzr tem 1,53 no ano e 1,51 é o maior contra o top 10. O eixo passa a sair dos dados, arredondado a 0,05 (em 2024 isso dá os mesmos 0,95 a 1,50, então a imagem de 2024 não muda), com a checagem de que nenhum ponto passa da borda, dos dois lados.
5. **Copa Aliança 2025 sem estatística na final e nas quartas entre UFU Saints e UFRJ Canis B.** Mesma regra de 2024: o placar da série sai da chave, número de série só quando todos os mapas dela têm estatística, e o texto não cita número desses jogos.
6. **MVP da Copa Aliança e do JUBS 2025.** O 1º da conta do MVP não era da equipe campeã, e o MVP ficou com o melhor da campeã (decisão do dono, 15/12). O texto segue os prêmios de `premios-2025.csv`.
7. **Equipe com outro nome em 2025: o nome de 2025 em tudo (decisão do dono, 16/12).** kzr, reyblock e Dante jogaram o ano inteiro como Black Cyber (hoje CEUB Octopus) e void como UFRJ Canis (hoje Minerva Thunders). Na arte, no texto e nos gráficos eles aparecem com o nome, o escudo e as cores daquela fase (`team-profiles.json`, `nomes`: Black Cyber `#051518`/`#864aad`, UFRJ Canis `#2b2de3`/`#ffffff`). É o nome que a página do campeonato mostra. Vale para toda equipe citada num contexto de 2025, não só para esses 4.
   - Links de equipe no texto mostram o escudo da fase. O site já abre a fase pelo id antigo (`#/teams/black_cyber`); se a menção no `news.js` ainda mostrar o escudo de hoje, é uma mudança pequena, com teste, que sobe junto com a matéria.
   - A matéria de 2024 (Dagn1 e Pagode com o texto em USP Stars e as imagens em CAASO Hogs) não muda agora; a regra de 2025 serve de referência para quando o dono decidir.
8. **"Como montamos"** cita os campeonatos de 2025 (os quatro grandes e os menores que contam) e, se algum evento de 2025 ficou de fora da conta (Pré-JUBS, LPE, inclusivos), diz isso em palavras.

## Abordagens para o código

- **A, minha escolha:** os scripts de `materia-2024/` passam a receber o ano (`ano=2025`) e gravam em `materia-2025/`; o código continua onde está, para não mudar os caminhos que o dono lê no `MUDANCAS-sexta-versao.md`. Uma correção vale para os dois anos e para 2026. Controle: rodados com `ano=2024`, os scripts têm que gerar as mesmas fichas, a mesma linha do tempo e as mesmas imagens de hoje (comparação de bytes; no Word, o texto e as imagens dentro dele), menos a arte do Burrito, que muda pela regra nova de foto. O Word do dono continua intacto (`sha256sum -c v7/rascunho.sha256`).
- B: copiar a pasta para `materia-2025/` e trocar as constantes. Mais rápido e não encosta em 2024, mas toda correção vai duas vezes (a do item 2 já iria) e 2026 seria uma terceira cópia.

Os pontos presos a 2024 hoje: `render_artes.py` (ANO), `montar_docx.js` (título, slug, etapas que decidem cada campeonato, nome do Word de saída), `conferir.py` (números permitidos e arquivos), `graficos.py` (títulos, rótulos e arquivos), `linha_do_tempo.py` (padrão do ano), `ligar_epoca.py` e `previa/medir_epoca.js` (ano e arquivos), `previa/artigo_previa.js` e `previa/servidor-materia.cjs` (slug, capa e `TOP20_DO_ANO`).

## Minhas escolhas para o que ninguém decidiu

- **Ligação com 2024.** Cinco dos 20 de 2025 estavam no top 20 de 2024 (Mendes, greinzera, André, leo e Pagode). O texto deles cita a posição de 2024 com link para a matéria de 2024. Por isso a matéria de 2025 só é publicada depois da de 2024.
- Título "Os 20 melhores jogadores do cenário universitário em 2025", arquivo `top-20-jogadores-de-2025`.
- O escudo da época é a equipe em que o jogador mais jogou em 2025, medida mapa a mapa na prévia, como em 2024.
- O Word sai em `materia-2025/rascunho/top-20-jogadores-de-2025.docx`. Não existe Word dele de 2025 ainda, então não há lista de mudanças: ele recebe o Word inteiro, com o aviso de desligar a compressão de imagens antes de salvar.
- **Fotos (decisão do dono, 16/12): a foto atual do jogador no site entra sempre, mesmo com a camisa de outra equipe** ("melhor que deixar sem foto"). A regra de 2024 (só com a camisa da equipe da arte) sai, nos dois anos. Em 2025 ficam 15 dos 20 com foto; darnubra, leo, falcomer, dntDan e void não têm foto no site e saem com o escudo no lugar. Em 2024 muda só o Burrito (Nº 18), que ganha a foto com a camisa da CAAP Hellhounds: a arte dele é refeita, o Word da sexta versão é remontado e o `MUDANCAS-sexta-versao.md` avisa que a arte 18 mudou também pela foto (ela já está na lista de artes a trocar). O Word do dono continua intacto.
- A arte de Gutoso e greinzera tem 4 EVPs e 4 campanhas, mais do que qualquer arte de 2024: o bloco da esquerda tem que caber (a medição da arte acusa se não couber).
- O link para a matéria de 2024 (`#/news/top-20-jogadores-de-2024`) não tem data, então não quebra quando ela for publicada.
- Na publicação (não agora): `TOP20_DO_ANO[2025]` e os selos de 2025 entram no `app.js` junto com a matéria, nunca antes.

## Fica para o dono

- A data de publicação.

## Fica para quem construir

- Como cada script recebe o ano (argumento ou constante lida de um lugar só).
- `fichas.py` quebra em 2025 numa partida da chave sem o lado `b` (um bye): tratar.
- O novo desenho das 4 colunas, dentro das regras aprovadas: sem linhas entre colunas, seta de mudança, "novo" e "voltou", quem saiu da lista final em cinza.
- Quais jogadores fornecem as silhuetas novas, desde que fora do top 20 de 2025 e dos recortes do commit 4c5b779.

## Fora

Mudar a lista ou a fórmula; os números de 2026; postar no Instagram; publicar (copiar para `noticias/`, mexer no `app.js`) antes do dono devolver o Word com a data; commit sem o dono pedir.

## Como saber que ficou certo

- Os testes da pasta passam para 2024 e para 2025, e 2024 sai idêntico ao de hoje, menos a arte do Burrito (Nº 18), que ganha a foto.
- Na linha do tempo de 2025, o corte depois do último mapa devolve a lista do ano (o mesmo controle de 2024), e um prêmio de campeonato não encerrado não conta num corte (teste com controle negativo). O teste novo do item 2 falha antes da correção.
- `conferir.py` dá 0 problemas nos textos e no Word de 2025; nenhum U+2014 nem U+2013; nenhuma menção a fonte ou arquivo; a marca sempre UNIVLR.
- Varredura de spoiler: nenhum texto cita uma posição menor que a sua; a capa não tem nenhum dos 20.
- As 20 artes e as 5 imagens medidas no navegador (nada passa da borda, nenhum nome cortado, contraste do nome e do `#N`) e olhadas uma a uma.
- A prévia da matéria no computador (1024) e no celular (375): sem rolagem lateral, nenhuma imagem quebrada, as menções com o escudo da época.
