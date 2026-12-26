# Prêmios individuais: MVP e EVP

Cada campeonato encerrado tem um MVP e alguns EVPs, à maneira da HLTV:

- **MVP:** o melhor jogador da equipe campeã.
- **EVP:** os jogadores que se destacaram no campeonato inteiro, de qualquer equipe.

Os prêmios de 2023 a 2026 foram calculados de uma vez em 15/12/2026 e aprovados pelo dono. Os MVPs do JUBS 2026 (kzr) e da Univavá 2026 (chadu) já existiam e continuam os mesmos.

## Onde ficam

No `TOURNAMENT_OVERRIDES` do `app.js`, na etapa que decide o campeonato (a final, ou o campeonato inteiro quando ele tem uma etapa só):

```js
mvp: "<id do jogador>",
evps: [
  "<id do jogador>", // nick
],
```

- O id é o `id` do jogador no banco (o mesmo das linhas das partidas), não necessariamente o PUUID de hoje.
- Os EVPs ficam na ordem da conta.
- O site mostra os prêmios em três lugares:
  - na Colocação do campeonato, com a equipe com que o jogador jogou ali;
  - em Campanhas, no perfil (o MVP também na capa);
  - no Hall da Fama, em Estatísticas > Jogadores.

## As três regras

| Regra | Campeonatos | Conta |
|---|---|---|
| **JUBS** (matéria de 09/09/2026) | JUBS 2024, 2025 e 2026 | 60% percentil do rAAting no presencial, 25% percentil na fase inicial, 10% força dos adversários e 5% resultado |
| **Univavá** (aprovada em 14/11/2026) | Copa Aliança 2023.2, 2024.1, 2024.2 e 2025, Univavá 2026, LBEU 1º e 2º Split | 85% percentil do desempenho ajustado e 15% resultado |
| **Própria** | Campeonatos de uma etapa só | A conta da Univavá, com o peso de fase trocado pelo peso do jogo decisivo |

### JUBS

- Os percentis são tirados dentro de cada etapa, entre quem jogou 50 rounds ou mais.
- Quem não jogou a fase inicial usa o percentil do presencial no lugar.
- A força dos adversários é a nota deles no ranking no dia do jogo, com peso 0,7 para o presencial e 0,3 para a fase inicial.
- O resultado vale pela colocação: 1º 100, 2º 85, 3º 70, 3º-4º 65, 4º 60, 5º ou 6º 40, 5º-8º 35, 7º ou 8º 25 e o resto 10.

### Univavá

- O desempenho de cada mapa é o rAAting menos o ajuste da faixa do adversário.
- O ajuste é medido em cada campeonato pelo ajuste alternado: a nota é o nível da equipe mais o efeito da faixa do adversário.
- As faixas saem da colocação final do adversário: Top 4, 5º a 8º, chegou aos grupos (ou 9º a 16º dos playoffs), caiu perto na classificatória (até o dobro das vagas) e o resto.
- A média é pesada por rounds × fase × adversário.
  - **Peso de fase:** playoffs 1,5, grupos ou suíço 1,0, e as classificatórias 0,8, 0,7, 0,6 e 0,5, em ordem.
  - **Peso de adversário:** Top 4 1,0, 5º a 8º 0,85, grupos 0,7, perto na classificatória 0,5 e o resto 0,3.
- O percentil é tirado entre quem jogou a etapa que decide.
- **Resultado:** 1º 100, 2º 80, 3º e 4º 60, 5º a 8º 40, 9º a 16º 20 e o resto 0.

### Própria (uma etapa)

- O jogo de quartas em diante pesa 1,5, e os outros 1,0. Com até 10 equipes, vale das semis em diante.
- Há três faixas de adversário:
  - Top 4: peso 1,0.
  - 5º a 8º: peso 0,85, ajuste 0,26.
  - O resto: peso 0,7, ajuste 0,39.
- Os ajustes foram medidos uma vez, com todos os campeonatos de uma etapa e as etapas paralelas juntos.

## Quem pode ganhar

- **MVP:** o melhor da equipe campeã na conta, entre os elegíveis.
- **EVP:** os próximos da conta, de qualquer equipe, se cumprirem todas estas condições:
  - um terço dos mapas de quem mais jogou o campeonato;
  - metade dos mapas da própria equipe na etapa que decide;
  - 50 rounds, ou um terço de quem mais jogou em campeonato curto;
  - rAAting 1,00 no campeonato.
- **Quantos EVPs:** 6 no tier S, 5 no A, 4 no B, 3 no C e 2 no D, e no máximo metade das equipes (as classificatórias não contam).
  - Na HLTV, a mediana é 4 em eventos de até 8 equipes, 6 com 16 e 9 com 32.

## Decisões do dono (15/12/2026)

- **Etapas paralelas** (Off Season e Practice do LBEU) não premiam. O Pré-JUBS SP também não: é a primeira etapa do JUBS 2026 (26/12/2026) e não dá troféu.
- **Campeonato sem campeão no site** (Pré-JUBS, LPE) fica sem prêmio.
- **Quando o 1º da conta não é da campeã, o MVP vai para o melhor da campeã.** Foi o caso de 5 campeonatos:

  | Campeonato | MVP | 1º da conta |
  |---|---|---|
  | Copa Aliança 2025 | darnubra | greinzera |
  | JUBS 2025 | Mendes | Bielmonster |
  | CIA 2026 | Burrito | Gutoso |
  | JUBS 2026 | kzr | Mendes |
  | Rush Series Inclusivo 2 | trix | lule |

- **Inclusivos premiam normalmente** (Astra Cup e Copa LUCE incluídos).

## Premiar um campeonato novo

1. Se o campeonato tem etapas, ele precisa estar em `COM_ETAPAS` no `premios.py`, um espelho de `CAMPEONATOS_COM_ETAPAS`. Um campeonato de etapa única entra sozinho.
2. Na raiz do projeto, extraia a base: `node --max-old-space-size=9000 scripts/estudos/premios_mvp_evp/extrair.js`.
3. Rode `python -I scripts/estudos/premios_mvp_evp/premios.py --grava`. Ele grava só os campeonatos que ainda não têm `evps`. Um prêmio gravado não muda, mesmo que a nota dos jogos antigos mude um pouco com partidas novas.
4. Confira a lista que ele imprime e faça o build do banco.
