# Backend do UNIVLR (Supabase)

Ciclo 1: contas, perfil público e comentários em partidas e eventos.
Notícias é ciclo 2 - o schema já tem o encaixe (`subject_kind = 'article'`),
mas nenhuma tela.

## Modelo de segurança, em uma frase

Não existe servidor nosso. O navegador fala direto com o Postgres, usando uma
chave que está visível para qualquer visitante. Então **toda regra de negócio
mora no banco**: leitura por RLS, escrita por RPC `security definer`.

Consequência prática: esconder um botão não protege nada. Se `0002_policies.sql`
tiver uma linha frouxa, a porta está aberta - por isso `tests/rls_test.sql`
existe e precisa passar antes de qualquer tela.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `migrations/0001_community.sql` | Tabelas, índices, triggers |
| `migrations/0002_policies.sql` | RLS e grants por coluna |
| `migrations/0003_functions.sql` | RPCs de escrita (o caminho único) |
| `migrations/0004_favorito_unico_e_perfis.sql` | Favorito único e comentário em perfil |
| `migrations/0005_contagens.sql` | View `thread_counts`, para o selo nas listas |
| `migrations/0006_voto_com_sinal.sql` | Voto para cima e para baixo |
| `migrations/0007_cartinhas.sql` | Conversas das cartinhas (`card`), com formato conferido |
| `migrations/0008_threads_livres.sql` | Threads livres (`topics`, tipo `topic`), aviso `topic_reply`, view `topic_list` |
| `migrations/0009_limite_de_assunto_e_mencoes.sql` | Formato e tamanho do `subject_id` (até 120 caracteres, letras, números, `-` e `_`) e no máximo 5 avisos de menção por comentário |
| `migrations/0010_conta_apagada_preserva_respostas.sql` | Apagar a conta não apaga mais as respostas dos outros: o comentário com resposta embaixo vira "Comentário removido." sem autor |
| `migrations/0011_patch_notes.sql` | Seção `patch` do Fórum: só admin publica, texto até 8.000 caracteres e correção sem a janela de 15 minutos; `topic_list` ganha `secao`. Aplicar antes de subir o front |
| `migrations/0012_patch_notes_so_admin_edita.sql` | Editar patch notes exige ser admin na hora da edição (a 0011 só conferia a autoria, e quem perdesse o papel continuaria editando) |
| `migrations/0013_fotos_do_patch_notes.sql` | Pasta pública `patch-notes` do Storage (até 5 MB, WebP, PNG e JPEG): só admin envia, lista e apaga; as fotos aparecem só em patch notes, por `[img]` |
| `migrations/0014_limite_em_paralelo_e_suspensao.sql` | O limite de comentários e de threads passa a valer com chamadas em paralelo (trava por conta até o fim da transação), e a conta suspensa deixa de trocar bio, favoritos e nome e de editar o próprio comentário. Escrita em 23/11/2026 e aplicada no projeto em 24/11/2026 (conferido no catálogo: trava no `post_comment` e no `create_topic`, suspensão no `edit_comment`, no `set_username` e no `with check` da política da bio). A corrida em si não foi reproduzida: o PGlite dos testes tem uma conexão só |
| `migrations/0015_cadastro_com_codigo.sql` | Cadastro confirmado por código no e-mail: confirma as contas que já existiam, o perfil só nasce quando o e-mail é confirmado (tentativa abandonada não prende nome) e o nome pode ser acertado uma vez nos 10 primeiros minutos. Aplicar **antes** de ligar "Confirm email" |
| `migrations/0016_votacao.sql` | Votação dos melhores de 2026 (`/votacao/`): prazo, opções, votos e `enviar_votos()`. Aplicadas, ela e a `0015`, em 19/12/2026, com os dois testes passando no projeto (70 e 64 linhas) |
| `migrations/0017_votacao_candidatos.sql` | Mais 15 candidatos no misto, pedidos pelo dono em 19/12/2026. Aplicada em 19/12/2026, antes do `votacao/cedula.json` com eles |
| `migrations/0018_votacao_melhor_do_ano.sql` | Quem concorre em alguma categoria concorre também a melhor do ano (28 nomes). Aplicada em 19/12/2026, antes do `votacao/cedula.json` com eles |
| `email-redefinir-senha.html`, `email-confirmar-conta.html` | Modelos de e-mail para colar no painel |
| `tests/rls_test.sql` | Ataques que precisam falhar |
| `tests/positive_test.sql` | Operações legítimas que precisam passar |

## Setup (o que precisa ser feito no painel)

1. **Criar o projeto** em supabase.com. Região `South America (São Paulo)` -
   é a mais perto do público e corta uns 150 ms de latência por requisição.
   Guardar a senha do banco no gerenciador de senhas.

2. **Rodar as migrações**, em ordem, no SQL Editor: `0001`, `0002`, `0003`.
   Se alguma reclamar, parar e trazer o erro - não seguir para a seguinte.

3. **Rodar os dois testes** (`tests/rls_test.sql` e `tests/positive_test.sql`).
   Cada um devolve uma tabela e **toda linha precisa estar `ok`**. Os dois
   fazem `rollback` no fim e não deixam rastro.
   O painel avisa de "potential issues": escolher **Run without RLS**. Com "Run
   and enable RLS" ele acrescenta um comando depois do `rollback`, e o teste
   termina em `relation "_r" does not exist` sem mostrar a tabela.

   Rodar os dois não é zelo excessivo: `rls_test` prova que o ataque falha,
   `positive_test` prova que o uso legítimo passa. Sozinho, o primeiro daria
   verde num banco com permissão quebrada por inteiro - tudo bloqueado é tudo
   "seguro". É o par que diz que a permissão está certa, não só fechada.

4. **Authentication → Providers:** deixar só `Email` ligado. "Confirm email"
   ligado, com código de 6 dígitos (desde a votação de 19/12/2026, para uma
   pessoa não votar com várias contas). Só ligar depois da `0015`, do SMTP
   (passo 6) e do modelo `email-confirmar-conta.html` em **Authentication →
   Emails → Confirm sign up**. O site funciona com a opção ligada ou desligada:
   se o e-mail parar de sair, desligar resolve na hora.

5. **Authentication → URL Configuration.** O site é servido como Static Site
   no Render, em `https://univlr.onrender.com`. Preencher assim:

   - **Site URL:** `https://univlr.onrender.com`
   - **Redirect URLs:** `https://univlr.onrender.com/**` e
     `http://localhost:8000/**` (a porta do `local-static-server.cjs`; se ela
     estiver ocupada o servidor escolhe outra, e aí some a porta usada).

   O `/**` importa: o retorno vai para `origin + pathname`, que pode ser `/`
   ou `/index.html`. Sem o curinga, um dos dois é recusado.

6. **SMTP.** Usado por "esqueci a senha" e pelo código do cadastro. Em
   novembro de 2026 o Gmail já estava configurado e entregando.

   **Ligar "Enable custom SMTP" sem preencher os campos é pior que deixar
   desligado**: o SMTP customizado substitui o embutido, e com host inválido
   nenhum e-mail sai. Os valores que aparecem no formulário
   (`noreply@yourdomain.com`, `your.smtp.host.com`, `SMTP Username`) são
   placeholders do Supabase, não configuração.

   Provedor exige domínio verificado para enviar, e `univlr.onrender.com` é
   subdomínio do Render - não dá para provar o DNS dele. As saídas reais:

   | Opção | O que dá |
   |---|---|
   | **Gmail com App Password** | `smtp.gmail.com`, porta `465`, usuário = o Gmail, senha = App Password (exige 2FA na conta Google). ~500/dia. Sem domínio, sem custo. |
   | **Domínio próprio + Resend** | `smtp.resend.com`, porta `465`, usuário `resend`, senha = a API key. Precisa comprar domínio. |
   | **Deixar desligado** | Reset por interface não funciona; troca-se a senha por SQL (ver abaixo). |

   Desde 11/11/2026 o site pede o link pelo Supabase (`RESET_POR_EMAIL = true`
   no `auth.js`). Sem SMTP próprio o servidor embutido só entrega para os
   membros da equipe do projeto, então os outros usuários não recebem nada.
   Depois de configurar o SMTP, colar o modelo em português de
   `supabase/email-redefinir-senha.html` em **Authentication → Emails →
   Reset Password** e, se der, subir o limite de envio em **Authentication →
   Rate Limits** (o padrão com SMTP próprio é 30 e-mails por hora; com o código
   do cadastro, deixar em 100 ou mais).

7. **Anotar as duas chaves** de Settings → API:
   - `Project URL` e `anon public` → vão para o front, são públicas por design.
   - `service_role` → **nunca** entra no repositório nem no navegador. Ela
     ignora toda a RLS; vazá-la entrega o banco inteiro.

8. **Virar admin:** depois de criar sua conta pelo site, rodar
   `update public.profiles set role = 'admin' where username = 'seu_nome';`

## Estado

Migrações aplicadas e os dois testes passando no projeto `univlr`
(`sa-east-1`), em 30/08/2026: 16 ataques bloqueados, 16 operações legítimas
funcionando.

A `0007` (cartinhas) foi escrita em 24/10/2026 e **ainda não foi aplicada** no
projeto: quem administra o banco roda o SQL. Até lá, a página das cartinhas lê
as conversas normalmente (vazias), mas publicar devolve erro de restrição. Ela
e os dois testes foram conferidos num Postgres 16 local, com uma imitação do
`auth` do Supabase: as migrações `0001` a `0007` aplicam sem erro, o
`rls_test` dá 17 linhas `ok` e o `positive_test` 20. Sem a `0007`, os dois
casos de cartinha acusam a falta pelo motivo certo. Depois de aplicar no
projeto, rodar os dois testes de novo.

Cada bloqueio foi conferido pelo motivo, não só pelo fato de falhar:
`42501` de grant ou RLS, `23505` da chave primária, `P0001` das validações das
RPCs. Um teste que passa porque o SQL tem erro de digitação não vale nada.

### Conectar pelo terminal

A conexão direta (`db.<ref>.supabase.co`) é **IPv6-only** - numa rede sem IPv6
o `psql` falha com "could not translate host name". O caminho IPv4 é o pooler,
em modo sessão:

```
psql -h aws-0-sa-east-1.pooler.supabase.com -p 5432 -U postgres.ruqomwmdmhwivooqdlcf -d postgres
```

Modo sessão (5432), não transação (6543): os testes usam tabela temporária e
`set local role`, que o modo transação não preserva.

## Trocar a senha de alguém por SQL

Enquanto o SMTP não estiver de pé, é assim que se resolve um "esqueci a senha":

```sql
update auth.users
   set encrypted_password = extensions.crypt('SenhaProvisoria123', extensions.gen_salt('bf'))
 where email = 'pessoa@exemplo.com';
```

Combine a senha provisória por fora e peça para a pessoa trocar depois.

## Favorito é UM de cada, como na HLTV

Cada pessoa tem no máximo **um time** e **um jogador** favoritos. Escolher outro
troca o atual; clicar no que já é favorito desmarca.

Por isso não existe tabela `favorites`: são duas colunas em `profiles`
(`fav_team`, `fav_player`), adicionadas em `0004`. Com "no máximo um", a
unicidade fica estrutural em vez de virar regra que alguém precisa fiscalizar -
e o favorito passa a chegar **no mesmo embed do autor do comentário**, sem
segunda consulta por lista.

Os dois aparecem ao lado do nome em cada comentário, no formato da HLTV:

```
♥ jogador | [escudo do time] usuario
```

O escudo ocupa o lugar da bandeira de país que a HLTV usa - mesmo papel, o
vínculo declarado colado no nome.

## Comentário de partida é por SÉRIE

`subject_id` de uma thread `match` é o **`seriesKey`**, não o id da partida.

Uma série de três mapas tem três ids, e as abas de mapa trocam o id da rota -
com `match.id` a conversa se espalharia por três threads e sumiria ao trocar de
aba. Corrigido em 30/08/2026, antes de existir qualquer comentário, então não
houve migração de dados. Se um dia isso mudar de novo, os dados existentes
precisam ser remapeados.

## Onde se pode comentar

`threads.subject_kind` aceita `match`, `event`, `player`, `team`, `article` e
`card`, e desde a `0008` também `topic` - os sete têm tela. `article` é a notícia, e o `subject_id` é o slug do
arquivo em `noticias/` (ver `noticias/README.md`).

`card` são as cartinhas, em `/cartas/` (a partir da `0007`): `2026` é a
conversa da coleção da temporada e `2026:<puuid>` a de uma cartinha. O puuid,
e não a posição, porque a posição pode mudar se os overalls forem recalculados.
O banco recusa qualquer outro formato (`threads_card_subject_format`), já que
`post_comment()` cria a thread com o que receber.

`topic` é a thread livre (a partir da `0008`): o assunto mora em
`public.topics` (título, texto, autor) e o `subject_id` é o id do tópico. Só
`create_topic()` cria a thread; `post_comment()` recusa `topic` com id que não
é uuid, que não existe ou que foi apagado. Quem apaga a conta leva os próprios
comentários, mas a thread que abriu fica, com `author_id` nulo ("conta
apagada" na tela). Quem abriu recebe o aviso `topic_reply` a cada comentário.

Desde a `0010`, apagar a conta (pelo site ou pelo painel do Supabase) leva só
os comentários dela que não têm resposta de ninguém embaixo. O que tem resposta
de outra pessoa vira "Comentário removido.", com o texto apagado e o autor nulo,
e as respostas, votos e denúncias dos outros ficam. Antes o `on delete cascade`
do `parent_id` apagava tudo isso junto. A regra mora no gatilho
`antes_de_apagar_perfil`; comentário vivo sem autor é recusado
(`comments_autor_ou_apagado`). Aplicada no projeto em 11/11/2026.

Desde a `0009` os outros cinco tipos (`match`, `event`, `team`, `player`,
`article`) também têm formato: até 120 caracteres, só letras, números, `-` e
`_` (`threads_subject_id_formato`; o maior id real, uma chave de série, tem 91; aplicada no projeto em 11/11/2026).
`post_comment()` recusa o resto com "assunto invalido". Antes um id de qualquer
tamanho virava thread e engordava a `thread_counts` que todo visitante baixa.
Se a migração encontrar threads antigas fora do formato, ela não falha: avisa
quantas são, a regra passa a valer só para as novas, e a consulta para
listá-las está na mensagem.

Menção: cada comentário avisa no máximo as 5 primeiras pessoas distintas, na
ordem do texto, e `@Fulano` e `@fulano` contam como uma (antes eram dois
avisos para a mesma pessoa, e não havia teto).

Consequência de o conteúdo da notícia viver no repositório e o comentário no
banco: apagar o `.docx` **não** apaga a thread. Ela fica órfã e invisível. Se a
remoção for definitiva:

```sql
delete from public.threads where subject_kind = 'article' and subject_id = '<slug>';
```

## Moderar por SQL

Fila de denúncias abertas, da mais recente para a mais antiga:

```sql
select r.id, r.reason, r.created_at, p.username as autor, c.body
  from public.reports r
  join public.comments c on c.id = r.comment_id
  join public.profiles p on p.id = c.author_id
 where r.resolved_at is null
 order by r.created_at desc;
```

Apagar um comentário (zera o texto, mantém as respostas):

```sql
update public.comments set body = '', deleted_at = now() where id = 'UUID-AQUI';
```

Banir por 7 dias, e desbanir:

```sql
update public.profiles set banned_until = now() + interval '7 days' where username = 'NOME';
update public.profiles set banned_until = null where username = 'NOME';
```

Últimas 50 threads livres, com autor e número de respostas:

```sql
select id, title, author_username, respostas, ultima_atividade
  from public.topic_list
 order by ultima_atividade desc
 limit 50;
```

Apagar uma thread livre (zera título e texto; some das listas e a conversa
deixa de aparecer). `delete_topic()` não serve aqui, porque no SQL Editor não
há `auth.uid()`:

```sql
update public.topics set title = '', body = '', deleted_at = now() where id = 'UUID-AQUI';
```

Comentários de uma thread livre:

```sql
select c.id, p.username, c.body, c.created_at
  from public.comments c
  join public.threads t on t.id = c.thread_id
  left join public.profiles p on p.id = c.author_id
 where t.subject_kind = 'topic' and t.subject_id = 'UUID-AQUI'
 order by c.created_at;
```

Marcar a denúncia como resolvida:

```sql
update public.reports set resolved_at = now() where id = 'UUID-AQUI';
```

## Votação

A página é `/votacao/`; os candidatos estão no `votacao/cedula.json` e, iguais,
na `0016` (`node scripts/test_votacao.js` confere). Ninguém vê a parcial pela
API, nem admin: a apuração é aqui no painel.

Quem votou, das contas mais novas para as mais antigas (é onde aparece quem
criou várias):

```sql
select p.username, u.email, u.created_at as conta_criada, max(v.enviado_em) as enviou
  from public.votos v
  join public.profiles p on p.id = v.user_id
  join auth.users u on u.id = v.user_id
 group by p.username, u.email, u.created_at
 order by u.created_at desc;
```

Os vencedores, sem as contas escritas em `fora`. Empate devolve mais de uma
linha na categoria, e nulo nunca vence:

```sql
with fora (nome) as (values ('conta_falsa_1'), ('conta_falsa_2')),
contagem as (
  select v.categoria, v.opcao, count(*) as votos
    from public.votos v
    join public.profiles p on p.id = v.user_id
   where v.opcao <> 'nulo'
     and lower(p.username::text) not in (select lower(nome) from fora)
   group by v.categoria, v.opcao
)
select categoria, opcao, votos
  from (select *, rank() over (partition by categoria order by votos desc) as lugar from contagem) c
 where lugar = 1
 order by categoria, opcao;
```

Para publicar, acrescentar ao `cedula.json` a chave `vencedores`, com uma lista
de `opcao` por categoria (`"misto-duelista": ["..."]`), e subir o `?v=` dele no
`votacao/app.js`. A página passa a mostrar "Os escolhidos do público".

Mudar o prazo (a página lê daqui):

```sql
update public.votacao set fecha = '2026-12-24 00:00:00-03';
```

## Armadilhas descobertas (custaram tempo, ficam registradas)

**1. `comments` não embute `profiles` sem desambiguar.** Pedir
`profiles(username)` devolve *"more than one relationship was found"*. Existe só
uma FK direta (`comments.author_id`), mas `comment_votes` e `reports` têm chave
para `comments` **e** para `profiles`, então o PostgREST as lê como tabelas de
junção e enxerga três caminhos. A forma correta nomeia a constraint:

```
profiles!comments_author_id_fkey(username)
```

Vale para qualquer tabela que ganhe FK para as duas pontas no futuro.

**2. Inserir em `auth.users` na mão exige token vazio, não nulo.** Deixar
`confirmation_token`, `recovery_token`, `email_change` e companhia como `NULL`
faz o login falhar com *"Database error querying schema"* - o scanner do GoTrue
é Go e não aceita nulo em campo de texto. Preencher com `''`.

**3. "Confirm email" ligado muda o `signUp`.** Ele deixa de devolver sessão, e
para um e-mail que já tem conta devolve um usuário falso, sem `identities`, em
vez de erro. O `community-core.js` trata os dois. Para saber como está o painel:
`mailer_autoconfirm` em `GET /auth/v1/settings` (`true` = confirmação desligada).

**4. O `/auth/v1/verify` responde NO FRAGMENTO, mesmo com PKCE.** Um link de
recuperação vencido volta como
`#error=access_denied&error_code=otp_expired&...` - no fragmento, não na query.
Como o UNIVLR roteia por hash, `route()` leria isso como nome de seção e cairia
na home calada, sem nunca dizer o motivo. O `community-core.js` resgata e limpa
o fragmento **na carga do script**, de forma síncrona: o `init()` é async e o
`app.js` chama `render()` antes de ele terminar.

**5. O Supabase recusa domínios de teste** (`.invalid`, `example.com`) com
*"Email address is invalid"*. Não afeta usuário real; afeta script de teste.

## Front-end

| Arquivo | Papel |
|---|---|
| `supabase-js.js` | SDK oficial 2.112.4, versionado (não CDN) |
| `community-core.js` | Única camada que fala com o Supabase |
| `auth.js` | Espaço da conta no cabeçalho + janelas |
| `comments.js` | Árvore de comentários |
| `profile.js` | Perfil público em `#/u/<username>` |
| `favorites.js` | Botão "ser fã" em equipe e jogador |

Carregam **antes** do `app.js`, como os outros `*-core`. Nenhum deles toca
`state` na carga: `state` é `const` no `app.js` e ler antes de ele executar
cairia na zona morta temporal.

## Pendente / não feito

**Bloqueia o lançamento:**
- Termos de uso e política de privacidade não existem. O site passa a guardar
  e-mail e a hospedar texto de terceiros - não é opcional.

**Descopado por decisão do usuário (30/08/2026):**
- Painel de moderação. Modera-se por SQL. As consultas prontas estão em
  "Moderar por SQL", abaixo.

**Aceito como está:**
- Selo de contagem de comentários não aparece nas tabelas de jogadores e de
  ranking. São tabelas densas de número e o selo competiria com o dado;
  comentário em perfil é raro comparado a partida, e a atividade recente da
  home já os expõe.

**Decisões conscientes, registradas para não virarem surpresa:**
- Sem upload de foto: o avatar é a inicial sobre cor derivada do username.
- Sem voto negativo, só `+1`.
- Editar comentário só nos primeiros 15 minutos.
- Apagar zera o texto para sempre; não guardamos cópia.
