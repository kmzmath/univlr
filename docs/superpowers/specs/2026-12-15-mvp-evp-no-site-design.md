# MVP e EVP no site (desenho curto, 15/12/2026)

## Intenção

Levar ao site os prêmios individuais da 2ª versão aprovada pelo dono: 31 campeonatos, 31 MVPs (29 novos, mais kzr e chadu) e 133 EVPs. A lista e as regras estão em `outputs/mvp-evp-2026-12-15/COMPARACAO.md`. O MVP vai para o melhor da equipe campeã, e as etapas paralelas não premiam.

## Abordagens

- **A, escolhida pelo dono:** o MVP tem medalha. O EVP aparece em texto: na Colocação do campeonato, num selo em Campanhas e no quadro de Troféus. Não precisa de arte nova e não incha a capa do perfil.
- B: EVP com medalha própria em todo lugar. Precisaria de uma arte `evp.png`, e greinzera ficaria com 10 medalhas na capa.
- C: EVP só na página do campeonato. O prêmio ficaria invisível no perfil.

## O que o dono decidiu

1. O MVP tem medalha, como hoje.
2. Página do campeonato: na Colocação, entra um grupo "EVP" logo abaixo do MVP.
3. Na capa de títulos do perfil, só o MVP. O EVP não entra.
4. Campanhas, no perfil: um selo "EVP" ao lado do troféu. O filtro de colocação ganha a opção "EVP".
5. A aba Troféus vira "Hall da Fama" e ganha as colunas MVP e EVP.

## Hall da Fama (confirmado em 15/12)

- A aba Troféus de Estatísticas > Jogadores passa a se chamar **Hall da Fama**. O endereço da aba não muda, para os links antigos continuarem valendo.
- Ela ganha duas colunas depois de Total, **MVP** e **EVP**. Ficam depois de Total, e não entre Bronze e Total, para o Total não parecer a soma delas (minha escolha). As colunas ordenam pelo cabeçalho, como as outras.
- **Só o número** em MVP e EVP (escolha do dono em 15/12, entre essa e medalha mais ícone do campeonato). Com medalha e ícone, ouro, prata e bronze estreitavam e a linha passava de 68px para até 172px em 1440px. Só com o número, as 311 linhas ficam em 68px.
- Para caberem as colunas de 48px, a coluna do jogador cai de 280px para 220px em 1440px. O nick e a equipe quebram linha em vez de cortar (65 nomes vão a duas linhas, nenhum cortado, nenhuma linha passa de 68px).
- A posição olímpica e o Total continuam contando só as taças. Quem tem só MVP ou EVP também entra na lista.

## Dados

- O campo novo é `evps: [id, ...]`, ao lado do `mvp`, no `TOURNAMENT_OVERRIDES` da etapa que decide, na ordem da conta. O id é o do jogador no site (o PUUID da conta principal), o mesmo que o `mvp` usa e que `playerMvpKeys` já reconhece.
- Os 29 `mvp` novos entram do mesmo jeito.
- As 31 etapas que decidem já têm override.
- A página Geral do campeonato com etapas repassa `evps` como já repassa `mvp` (`mvp: decide.mvp`).
- O banco é gerado no deploy. No `database.json`, só podem mudar os campos `mvp` e `evps` dos 31 eventos.

## Conserto junto

A linha do MVP na Colocação mostra a equipe atual do jogador (`player.teamId`). Com prêmios desde 2023, quem trocou de equipe apareceria errado. O MVP e os EVPs passam a mostrar a equipe com que o jogador jogou aquele campeonato.

## Método versionado

- O cálculo (`premios.py` e o `extrair.js` dele) vai para `scripts/estudos/premios_mvp_evp/`.
- As três regras (JUBS, Univavá e a própria) vão para `docs/premios-individuais.md`.
- Assim, um campeonato novo recebe MVP e EVP pela mesma conta.

## Fora do escopo

Arte de EVP, EVP na capa do perfil, matéria, Top 20 e push (o deploy é decisão do dono).

## Verificação

- Gerar o banco local antes e depois e comparar: só `mvp` e `evps` mudam.
- No navegador, conferir:
  - a Colocação da Univavá (Geral), do JUBS 2024 e da Maricá;
  - o perfil do greinzera: 3 MVPs na capa, 7 selos de EVP e o filtro EVP com 7;
  - a aba Troféus;
  - o celular a 380px;
  - o tema claro.
