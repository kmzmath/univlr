-- UNIVLR - teste das policies de seguranca
--
-- >>> RODE SO EM PROJETO DE DESENVOLVIMENTO. <<<
-- O script cria dois usuarios em auth.users e apaga tudo no fim.
--
-- O que ele prova: que cada ataque falha NO BANCO. Um teste que passa porque o
-- botao esta escondido na interface nao vale nada - a chave `anon` esta no
-- navegador de todo mundo e qualquer pessoa pode chamar a API na mao.
--
-- Como rodar: cole inteiro no SQL Editor do Supabase e execute. A ultima
-- consulta devolve uma tabela de resultados; TUDO precisa estar como 'ok'.

begin;

create temp table _r (ordem serial, teste text, esperado text, resultado text) on commit drop;

-- O corpo do teste roda com `set local role authenticated` (senao a RLS nem
-- entraria em jogo, ja que `postgres` tem bypassrls). Esse papel tambem
-- precisa alcancar a tabela de resultados e a sequencia do `serial`.
grant all on _r to authenticated;
grant usage on sequence _r_ordem_seq to authenticated;

-- ------------------------------------------------------------------ arranjo

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at, raw_user_meta_data)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'alice@teste.univlr', '', now(), now(), now(),
   '{"username":"alice_teste"}'),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'bruno@teste.univlr', '', now(), now(), now(),
   '{"username":"bruno_teste"}');

do $teste$
declare
  alice uuid := '11111111-1111-1111-1111-111111111111';
  bruno uuid := '22222222-2222-2222-2222-222222222222';
  c_alice uuid;
  n int;
  restricao text;
begin
  -- Alice publica um comentario legitimo. Isto roda como superusuario ainda,
  -- mas via RPC, que e o caminho real.
  perform set_config('request.jwt.claims', json_build_object('sub', alice)::text, true);
  set local role authenticated;

  c_alice := public.post_comment('match', 'partida-de-teste', 'comentario da alice');
  insert into _r (teste, esperado, resultado)
  values ('alice publica pela RPC', 'ok', case when c_alice is not null then 'ok' else 'FALHOU' end);

  -- ATAQUE 1 - escrever direto na tabela, forjando autoria.
  -- Deve morrer no grant: `comments` nao tem INSERT para authenticated.
  begin
    insert into public.comments (thread_id, author_id, body)
    select thread_id, bruno, 'forjado' from public.comments where id = c_alice;
    insert into _r (teste, esperado, resultado)
    values ('insert direto em comments', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado)
    values ('insert direto em comments', 'bloqueado', 'ok');
  end;

  -- ATAQUE 2 - Bruno tenta editar o comentario da Alice.
  perform set_config('request.jwt.claims', json_build_object('sub', bruno)::text, true);
  begin
    perform public.edit_comment(c_alice, 'texto trocado pelo bruno');
    insert into _r (teste, esperado, resultado)
    values ('bruno edita comentario da alice', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado)
    values ('bruno edita comentario da alice', 'bloqueado', 'ok');
  end;

  -- ATAQUE 3 - Bruno tenta apagar o comentario da Alice.
  begin
    perform public.delete_comment(c_alice);
    insert into _r (teste, esperado, resultado)
    values ('bruno apaga comentario da alice', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado)
    values ('bruno apaga comentario da alice', 'bloqueado', 'ok');
  end;

  -- ATAQUE 4 - votar duas vezes no mesmo comentario.
  insert into public.comment_votes (comment_id, user_id) values (c_alice, bruno);
  begin
    insert into public.comment_votes (comment_id, user_id) values (c_alice, bruno);
    insert into _r (teste, esperado, resultado)
    values ('votar duas vezes', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado)
    values ('votar duas vezes', 'bloqueado', 'ok');
  end;

  -- O score precisa ter subido para 1 pela trigger, nao por contagem no front.
  select score into n from public.comments where id = c_alice;
  insert into _r (teste, esperado, resultado)
  values ('trigger de score', '1', case when n = 1 then 'ok' else 'FALHOU - score=' || n end);

  -- ATAQUE 5 - votar no lugar de outra pessoa.
  begin
    insert into public.comment_votes (comment_id, user_id) values (c_alice, alice);
    insert into _r (teste, esperado, resultado)
    values ('votar como outro usuario', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado)
    values ('votar como outro usuario', 'bloqueado', 'ok');
  end;

  -- ATAQUE 6 - se promover a admin. O grant e so da coluna `bio`.
  begin
    update public.profiles set role = 'admin' where id = bruno;
    insert into _r (teste, esperado, resultado)
    values ('virar admin sozinho', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado)
    values ('virar admin sozinho', 'bloqueado', 'ok');
  end;

  -- ATAQUE 7 - se desbanir.
  begin
    update public.profiles set banned_until = null where id = bruno;
    insert into _r (teste, esperado, resultado)
    values ('limpar o proprio banimento', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado)
    values ('limpar o proprio banimento', 'bloqueado', 'ok');
  end;

  -- ATAQUE 8 - ler o voto dos outros. Nao levanta erro: a policy simplesmente
  -- nao devolve linha. Por isso aqui a checagem e por contagem.
  select count(*) into n from public.comment_votes where user_id = alice;
  insert into _r (teste, esperado, resultado)
  values ('ler voto alheio', '0 linhas', case when n = 0 then 'ok' else 'FALHOU - viu ' || n end);

  -- ATAQUE 9 - ler a fila de denuncias sem ser admin.
  insert into public.reports (comment_id, reporter_id, reason) values (c_alice, bruno, 'teste');
  select count(*) into n from public.reports;
  insert into _r (teste, esperado, resultado)
  values ('ler denuncias sem ser admin', '0 linhas', case when n = 0 then 'ok' else 'FALHOU - viu ' || n end);

  -- ATAQUE 10 - responder um comentario de OUTRA thread.
  begin
    perform public.post_comment('match', 'outra-partida', 'resposta cruzada', c_alice);
    insert into _r (teste, esperado, resultado)
    values ('responder atravessando thread', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado)
    values ('responder atravessando thread', 'bloqueado', 'ok');
  end;

  -- ATAQUE 11 - rate limit. Bruno ja postou 0; dispara 6 seguidos.
  begin
    for n in 1..6 loop
      perform public.post_comment('match', 'partida-de-teste', 'spam ' || n);
    end loop;
    insert into _r (teste, esperado, resultado)
    values ('rate limit de 5 por minuto', 'corta no 6o', 'FALHOU - passaram 6');
  exception when others then
    insert into _r (teste, esperado, resultado)
    values ('rate limit de 5 por minuto', 'corta no 6o', 'ok');
  end;

  -- ATAQUE 12 - usuario banido comentando.
  reset role;
  update public.profiles set banned_until = now() + interval '1 day' where id = bruno;
  set local role authenticated;
  begin
    perform public.post_comment('match', 'partida-de-teste', 'comentario de banido');
    insert into _r (teste, esperado, resultado)
    values ('banido comenta', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado)
    values ('banido comenta', 'bloqueado', 'ok');
  end;

  -- ATAQUE 13 - e-mail de terceiro. auth.users nao pode ser legivel pela anon.
  begin
    select count(*) into n from auth.users;
    insert into _r (teste, esperado, resultado)
    values ('ler e-mail em auth.users', 'bloqueado', 'FALHOU - viu ' || n);
  exception when others then
    insert into _r (teste, esperado, resultado)
    values ('ler e-mail em auth.users', 'bloqueado', 'ok');
  end;

  -- ATAQUE 14 - conversa de cartinha com assunto inventado (0007). Como Alice,
  -- que nao esta banida nem no limite, e conferindo o NOME da restricao: sem a
  -- 0007 o tipo `card` tambem cairia numa checagem, a do tipo, e o teste
  -- passaria pelo motivo errado.
  perform set_config('request.jwt.claims', json_build_object('sub', alice)::text, true);
  begin
    perform public.post_comment('card', 'qualquer coisa', 'assunto inventado');
    insert into _r (teste, esperado, resultado)
    values ('cartinha com assunto fora do formato', 'bloqueado', 'FALHOU - passou');
  exception
    when check_violation then
      get stacked diagnostics restricao = constraint_name;
      insert into _r (teste, esperado, resultado)
      values ('cartinha com assunto fora do formato', 'bloqueado',
              case when restricao = 'threads_card_subject_format' then 'ok' else 'FALHOU - ' || restricao end);
    when others then
      insert into _r (teste, esperado, resultado)
      values ('cartinha com assunto fora do formato', 'bloqueado', 'FALHOU - ' || SQLERRM);
  end;

  -- COMPORTAMENTO - apagar zera o texto mas mantem a linha, senao as respostas
  -- penduradas nela ficariam orfas na arvore.
  perform set_config('request.jwt.claims', json_build_object('sub', alice)::text, true);
  perform public.delete_comment(c_alice);
  select count(*) into n from public.comments where id = c_alice and body = '' and deleted_at is not null;
  insert into _r (teste, esperado, resultado)
  values ('apagar zera texto e mantem linha', '1', case when n = 1 then 'ok' else 'FALHOU' end);

  reset role;
end;
$teste$;

-- ----------------------------------------------------------- threads livres
-- Cada caso confere a MENSAGEM do erro, e nao so que houve erro: antes da
-- migracao 0008 as funcoes nem existem, e "deu erro" passaria sozinho.

do $topicos$
declare
  alice uuid := '11111111-1111-1111-1111-111111111111';
  bruno uuid := '22222222-2222-2222-2222-222222222222';
  t_alice uuid;
  t_apagada uuid;
  n int;
begin
  -- O Bruno saiu do bloco anterior suspenso; aqui ele volta a ser conta comum,
  -- para os ataques dele baterem na regra de autoria e nao na suspensao.
  update public.profiles set banned_until = null where id = bruno;

  perform set_config('request.jwt.claims', json_build_object('sub', alice)::text, true);
  set local role authenticated;

  t_alice := public.create_topic('Quem leva a Univava?', '');

  -- ATAQUE - comentar numa thread com assunto que nao e uuid.
  begin
    perform public.post_comment('topic', 'nao-e-uuid', 'x');
    insert into _r (teste, esperado, resultado) values ('thread com id que nao e uuid', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('thread com id que nao e uuid', 'bloqueado',
      case when SQLERRM like '%thread nao existe%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;
  select count(*) into n from public.threads where subject_kind = 'topic' and subject_id = 'nao-e-uuid';
  insert into _r (teste, esperado, resultado) values ('id invalido nao cria thread', '0', case when n = 0 then 'ok' else 'FALHOU' end);

  -- ATAQUE - comentar numa thread que nunca existiu.
  begin
    perform public.post_comment('topic', '00000000-0000-4000-8000-000000000000', 'x');
    insert into _r (teste, esperado, resultado) values ('thread inexistente', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('thread inexistente', 'bloqueado',
      case when SQLERRM like '%thread nao existe%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - comentar numa thread apagada.
  t_apagada := public.create_topic('Thread que vai sumir', '');
  perform public.delete_topic(t_apagada);
  begin
    perform public.post_comment('topic', t_apagada::text, 'x');
    insert into _r (teste, esperado, resultado) values ('comentar em thread apagada', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('comentar em thread apagada', 'bloqueado',
      case when SQLERRM like '%thread nao existe%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - titulo curto, so de espacos e longo demais.
  begin
    perform public.create_topic('    ', '');
    insert into _r (teste, esperado, resultado) values ('titulo so de espacos', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('titulo so de espacos', 'bloqueado',
      case when SQLERRM like '%entre 5 e 120%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;
  begin
    perform public.create_topic('  abcd  ', '');
    insert into _r (teste, esperado, resultado) values ('titulo de 4 letras', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('titulo de 4 letras', 'bloqueado',
      case when SQLERRM like '%entre 5 e 120%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;
  -- Invisiveis: tab, quebra de linha, espaco sem quebra e espaco de largura
  -- zero. O btrim padrao so tira o espaco ASCII, e cinco destes virariam uma
  -- linha em branco no painel da home.
  begin
    perform public.create_topic(E'\t\t\n\t\t', '');
    insert into _r (teste, esperado, resultado) values ('titulo so de tab e quebra', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('titulo so de tab e quebra', 'bloqueado',
      case when SQLERRM like '%entre 5 e 120%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;
  begin
    perform public.create_topic(repeat(U&'\00A0', 3) || repeat(U&'\200B', 3), '');
    insert into _r (teste, esperado, resultado) values ('titulo so de espaco invisivel', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('titulo so de espaco invisivel', 'bloqueado',
      case when SQLERRM like '%entre 5 e 120%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;
  begin
    perform public.create_topic(repeat('a', 121), '');
    insert into _r (teste, esperado, resultado) values ('titulo de 121 letras', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('titulo de 121 letras', 'bloqueado',
      case when SQLERRM like '%entre 5 e 120%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - quarta thread na mesma hora (ja abriu duas: t_alice e t_apagada,
  -- e a apagada conta).
  perform public.create_topic('Terceira thread da hora', '');
  begin
    perform public.create_topic('Quarta thread da hora', '');
    insert into _r (teste, esperado, resultado) values ('limite de 3 threads por hora', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('limite de 3 threads por hora', 'bloqueado',
      case when SQLERRM like '%muitas threads seguidas%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - escrever direto na tabela, sem a RPC.
  begin
    insert into public.topics (author_id, title) values (alice, 'por fora da RPC');
    insert into _r (teste, esperado, resultado) values ('insert direto em topics', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('insert direto em topics', 'bloqueado',
      case when SQLERRM like '%permission denied%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - Bruno edita e apaga a thread da Alice.
  perform set_config('request.jwt.claims', json_build_object('sub', bruno)::text, true);
  begin
    perform public.edit_topic(t_alice, 'Trocado pelo bruno', '');
    insert into _r (teste, esperado, resultado) values ('bruno edita thread da alice', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('bruno edita thread da alice', 'bloqueado',
      case when SQLERRM like '%so da para editar thread propria%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;
  begin
    perform public.delete_topic(t_alice);
    insert into _r (teste, esperado, resultado) values ('bruno apaga thread da alice', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('bruno apaga thread da alice', 'bloqueado',
      case when SQLERRM like '%sem permissao%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - editar depois dos 15 minutos.
  reset role;
  update public.topics set created_at = now() - interval '16 minutes' where id = t_alice;
  perform set_config('request.jwt.claims', json_build_object('sub', alice)::text, true);
  set local role authenticated;
  begin
    perform public.edit_topic(t_alice, 'Editada tarde demais', '');
    insert into _r (teste, esperado, resultado) values ('editar thread depois de 15 min', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('editar thread depois de 15 min', 'bloqueado',
      case when SQLERRM like '%so da para editar thread propria%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - conta suspensa abre ou edita thread (dentro da janela de edicao).
  reset role;
  update public.topics set created_at = now() where id = t_alice;
  update public.profiles set banned_until = now() + interval '1 day' where id = alice;
  set local role authenticated;
  begin
    perform public.edit_topic(t_alice, 'Editada por conta suspensa', '');
    insert into _r (teste, esperado, resultado) values ('suspensa edita thread', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('suspensa edita thread', 'bloqueado',
      case when SQLERRM like '%conta suspensa%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;
  begin
    perform public.create_topic('Aberta por conta suspensa', '');
    insert into _r (teste, esperado, resultado) values ('suspensa abre thread', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('suspensa abre thread', 'bloqueado',
      case when SQLERRM like '%conta suspensa%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  reset role;
end;
$topicos$;

-- ------------------------------------------- assunto e mencoes (0009)
-- Uma conta nova (eva), longe do limite por minuto que as outras ja gastaram,
-- e sete contas so para serem mencionadas.

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at, raw_user_meta_data)
select ('55555555-5555-5555-5555-55555555555' || i)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'mencao' || i || '@teste.univlr', '', now(), now(), now(),
       json_build_object('username', 'mencao_teste_' || i)::jsonb
  from generate_series(0, 7) as i;

do $assunto$
declare
  eva uuid := '55555555-5555-5555-5555-555555555550';
  c uuid;
  n int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', eva)::text, true);
  set local role authenticated;

  -- ATAQUE - subject_id gigante. Antes virava uma linha da thread_counts, que
  -- todo visitante baixa antes do primeiro desenho.
  begin
    perform public.post_comment('match', repeat('a', 5000), 'assunto gigante');
    insert into _r (teste, esperado, resultado) values ('subject_id de 5000 caracteres', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('subject_id de 5000 caracteres', 'bloqueado',
      case when SQLERRM like '%assunto invalido%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - subject_id com caractere que nenhum id do site tem.
  begin
    perform public.post_comment('team', 'equipe <script>', 'assunto com espaco e sinal');
    insert into _r (teste, esperado, resultado) values ('subject_id fora do formato', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('subject_id fora do formato', 'bloqueado',
      case when SQLERRM like '%assunto invalido%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - a restricao da tabela segura mesmo quem contorna a RPC. Como
  -- dono (o caminho do security definer), um insert direto fora do formato.
  reset role;
  begin
    insert into public.threads (subject_kind, subject_id) values ('event', repeat('b', 121));
    insert into _r (teste, esperado, resultado) values ('restricao da tabela barra id de 121', 'bloqueado', 'FALHOU - passou');
  exception when check_violation then
    insert into _r (teste, esperado, resultado) values ('restricao da tabela barra id de 121', 'bloqueado', 'ok');
  end;
  set local role authenticated;

  -- Controle: o maior id real do site (chave de serie de 91 caracteres) passa.
  c := public.post_comment('match', 'copa-alianca-2025-classificatoria-1-001-azure_bears_golden-unifacens_fodens-' || repeat('x', 15), 'id longo de verdade');
  insert into _r (teste, esperado, resultado) values ('id de 91 caracteres passa', 'ok', case when c is not null then 'ok' else 'FALHOU' end);

  -- ATAQUE - mencoes sem teto. Sete pessoas distintas (uma repetida em
  -- maiusculas): avisa so as 5 primeiras, na ordem do texto.
  c := public.post_comment('match', 'partida-de-teste',
    '@mencao_teste_1 @MENCAO_TESTE_1 @mencao_teste_2 @mencao_teste_3 @mencao_teste_4 @mencao_teste_5 @mencao_teste_6 @mencao_teste_7');
  reset role;
  select count(*) into n from public.notifications where comment_id = c and kind = 'mention';
  insert into _r (teste, esperado, resultado) values ('7 mencoes avisam 5', '5', case when n = 5 then 'ok' else 'FALHOU - ' || n end);
  select count(*) into n from public.notifications nt join public.profiles p on p.id = nt.user_id
   where nt.comment_id = c and p.username in ('mencao_teste_6', 'mencao_teste_7');
  insert into _r (teste, esperado, resultado) values ('a 6a e a 7a ficam sem aviso', '0', case when n = 0 then 'ok' else 'FALHOU - ' || n end);
end;
$assunto$;

-- ----------------------------------------------------------- patch notes (0011)
-- Secao `patch` do Forum: so admin publica. Cada caso confere a MENSAGEM do erro,
-- para o teste nao passar so porque a funcao de tres argumentos ainda nao existe.

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at, raw_user_meta_data)
values
  ('77777777-7777-7777-7777-777777777771', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'adm_patch@teste.univlr', '', now(), now(), now(),
   '{"username":"adm_patch_teste"}'),
  ('77777777-7777-7777-7777-777777777772', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'eva_patch@teste.univlr', '', now(), now(), now(),
   '{"username":"eva_patch_teste"}');
update public.profiles set role = 'admin' where id = '77777777-7777-7777-7777-777777777771';
-- Uma pasta qualquer, sem regra nenhuma, para o admin tentar escrever fora da dele.
insert into storage.buckets (id, name) values ('outra-pasta-teste', 'outra-pasta-teste') on conflict (id) do nothing;

do $patch$
declare
  adm uuid := '77777777-7777-7777-7777-777777777771';
  eva uuid := '77777777-7777-7777-7777-777777777772';
  t_patch uuid;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', adm)::text, true);
  set local role authenticated;
  t_patch := public.create_topic('Patch notes do teste', 'texto', 'patch');

  perform set_config('request.jwt.claims', json_build_object('sub', eva)::text, true);

  -- ATAQUE - conta comum publica patch notes chamando a RPC direto.
  begin
    perform public.create_topic('Patch notes falso', 'texto', 'patch');
    insert into _r (teste, esperado, resultado) values ('conta comum publica patch notes', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('conta comum publica patch notes', 'bloqueado',
      case when SQLERRM like '%so admin publica patch notes%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - secao inventada.
  begin
    perform public.create_topic('Secao inventada aqui', '', 'anuncios');
    insert into _r (teste, esperado, resultado) values ('secao inventada', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('secao inventada', 'bloqueado',
      case when SQLERRM like '%secao desconhecida%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - thread geral com o limite do patch notes.
  begin
    perform public.create_topic('Thread geral comprida', repeat('a', 2001), 'geral');
    insert into _r (teste, esperado, resultado) values ('thread geral com 2001 caracteres', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('thread geral com 2001 caracteres', 'bloqueado',
      case when SQLERRM like '%no maximo 2000 caracteres%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - trocar a secao direto na tabela.
  begin
    update public.topics set secao = 'patch' where author_id = eva;
    insert into _r (teste, esperado, resultado) values ('trocar secao direto na tabela', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('trocar secao direto na tabela', 'bloqueado',
      case when SQLERRM like '%permission denied%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - editar o patch notes de outra pessoa.
  begin
    perform public.edit_topic(t_patch, 'Patch notes trocado', 'texto da eva');
    insert into _r (teste, esperado, resultado) values ('conta comum edita patch notes do admin', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('conta comum edita patch notes do admin', 'bloqueado',
      case when SQLERRM like '%so da para editar thread propria%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - conta comum envia foto para a pasta dos patch notes (0013). O
  -- Storage grava em storage.objects com o papel de quem envia, entao a regra
  -- e esta mesma.
  begin
    insert into storage.objects (bucket_id, name) values ('patch-notes', 'teste/eva.webp');
    insert into _r (teste, esperado, resultado) values ('conta comum envia foto de patch notes', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('conta comum envia foto de patch notes', 'bloqueado',
      case when SQLERRM like '%row-level security%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - admin envia arquivo para outra pasta: a regra e so da pasta dos patch notes.
  perform set_config('request.jwt.claims', json_build_object('sub', adm)::text, true);
  begin
    insert into storage.objects (bucket_id, name) values ('outra-pasta-teste', 'teste/adm.webp');
    insert into _r (teste, esperado, resultado) values ('admin envia arquivo para outra pasta', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('admin envia arquivo para outra pasta', 'bloqueado',
      case when SQLERRM like '%row-level security%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - quem deixou de ser admin reescreve o proprio patch notes (0012).
  reset role;
  update public.profiles set role = 'user' where id = adm;
  perform set_config('request.jwt.claims', json_build_object('sub', adm)::text, true);
  set local role authenticated;
  begin
    perform public.edit_topic(t_patch, 'Patch notes reescrito', 'texto de ex-admin');
    insert into _r (teste, esperado, resultado) values ('ex-admin edita o proprio patch notes', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('ex-admin edita o proprio patch notes', 'bloqueado',
      case when SQLERRM like '%so admin edita patch notes%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;
  reset role;
end;
$patch$;

-- ------------------------------------------------- suspensao cala a conta (0014)
-- Conta propria, para nao herdar suspensao nem limite dos blocos de cima. Cada
-- caso confere a MENSAGEM: sem a 0014 o nome cairia na regra dos 30 dias e a
-- bio passaria, e "deu erro" sozinho nao provaria nada.

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at, raw_user_meta_data)
values
  ('14141414-1414-1414-1414-141414141414', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'susp@teste.univlr', '', now(), now(), now(),
   '{"username":"susp_teste"}');

do $suspensa$
declare
  sus uuid := '14141414-1414-1414-1414-141414141414';
  c_sus uuid;
  n int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', sus)::text, true);
  set local role authenticated;
  c_sus := public.post_comment('match', 'partida-de-teste', 'antes da suspensao');
  reset role;
  update public.profiles set banned_until = now() + interval '1 day' where id = sus;
  set local role authenticated;

  -- ATAQUE - suspensa reescreve o proprio comentario dentro dos 15 minutos.
  begin
    perform public.edit_comment(c_sus, 'reescrito durante a suspensao');
    insert into _r (teste, esperado, resultado) values ('suspensa edita comentario', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('suspensa edita comentario', 'bloqueado',
      case when SQLERRM like '%conta suspensa%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - suspensa troca a bio (e, pelo mesmo caminho, os favoritos).
  begin
    update public.profiles set bio = 'texto da suspensa' where id = sus;
    get diagnostics n = row_count;
    insert into _r (teste, esperado, resultado) values ('suspensa troca a bio', 'bloqueado', 'FALHOU - passou em ' || n || ' linha');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('suspensa troca a bio', 'bloqueado',
      case when SQLERRM like '%row-level security%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - suspensa troca o nome para despistar a moderacao.
  begin
    perform public.set_username('outro_nome_susp');
    insert into _r (teste, esperado, resultado) values ('suspensa troca o nome', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('suspensa troca o nome', 'bloqueado',
      case when SQLERRM like '%conta suspensa%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;
  reset role;
end;
$suspensa$;

-- ------------------------------------------------------------------ votacao
-- Votacao dos melhores de 2026 (0016) e cadastro com codigo (0015).

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at, raw_user_meta_data)
values
  ('a1600000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'vota_a@teste.univlr', '', now(), now(), now(), '{"username":"vota_a"}'),
  ('a1600000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'vota_b@teste.univlr', '', now(), now(), now(), '{"username":"vota_b"}'),
  ('a1600000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'vota_susp@teste.univlr', '', now(), now(), now(), '{"username":"vota_susp"}');
update public.profiles set banned_until = now() + interval '1 day' where username = 'vota_susp';
update public.votacao set fecha = now() + interval '1 day';

do $votacao$
declare
  a    uuid := 'a1600000-0000-4000-8000-000000000001';
  b    uuid := 'a1600000-0000-4000-8000-000000000002';
  susp uuid := 'a1600000-0000-4000-8000-000000000003';
  cheia jsonb;
  de_outra text;
  n int;
  caso record;
begin
  select jsonb_object_agg(categoria, 'nulo') into cheia from public.votacao_opcoes where opcao = 'nulo';
  -- Um duelista que nao esta entre os "velhos": opcao real, categoria errada.
  select opcao into de_outra from public.votacao_opcoes where categoria = 'misto-duelista' and opcao <> 'nulo'
     and opcao not in (select opcao from public.votacao_opcoes where categoria = 'misto-velho') limit 1;

  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  set local role authenticated;

  for caso in
    select * from (values
      ('voto sem uma categoria',        cheia - 'misto-flex',                                        'faltam categorias'),
      ('voto so do misto',              (select jsonb_object_agg(key, value) from jsonb_each(cheia) where key like 'misto-%'), 'faltam categorias'),
      ('voto em categoria inventada',   cheia || '{"misto-xyz":"nulo"}',                             'opcao invalida'),
      ('voto em opcao inexistente',     cheia || '{"misto-flex":"ninguem"}',                         'opcao invalida'),
      ('voto em opcao de outra lista',  cheia || jsonb_build_object('misto-velho', de_outra),        'opcao invalida'),
      ('voto com dois nomes',           cheia || '{"misto-flex":["nulo","nulo"]}',                   'opcao invalida'),
      ('voto que nao e objeto',         '[]'::jsonb,                                                 'votos invalidos'),
      ('voto nulo de verdade',          null::jsonb,                                                 'votos invalidos')
    ) x(nome, votos, motivo)
  loop
    begin
      perform public.enviar_votos(caso.votos);
      insert into _r (teste, esperado, resultado) values (caso.nome, 'bloqueado', 'FALHOU - passou');
    exception when others then
      insert into _r (teste, esperado, resultado) values (caso.nome, 'bloqueado',
        case when SQLERRM like '%' || caso.motivo || '%' then 'ok' else 'FALHOU - ' || SQLERRM end);
    end;
  end loop;
  select count(*) into n from public.votos;
  insert into _r (teste, esperado, resultado) values ('envio recusado nao grava nada', '0', case when n = 0 then 'ok' else 'FALHOU - ' || n end);

  perform public.enviar_votos(cheia);

  -- ATAQUE - gravar ou mudar voto sem passar pela funcao.
  begin
    insert into public.votos (user_id, categoria, opcao) values (b, 'misto-flex', 'nulo');
    insert into _r (teste, esperado, resultado) values ('insert direto em votos', 'bloqueado', 'FALHOU - passou');
  exception when insufficient_privilege then
    insert into _r (teste, esperado, resultado) values ('insert direto em votos', 'bloqueado', 'ok');
  end;
  begin
    update public.votos set opcao = 'nulo';
    insert into _r (teste, esperado, resultado) values ('update direto em votos', 'bloqueado', 'FALHOU - passou');
  exception when insufficient_privilege then
    insert into _r (teste, esperado, resultado) values ('update direto em votos', 'bloqueado', 'ok');
  end;
  begin
    update public.votacao set fecha = now() + interval '1 year';
    insert into _r (teste, esperado, resultado) values ('mudar o prazo', 'bloqueado', 'FALHOU - passou');
  exception when insufficient_privilege then
    insert into _r (teste, esperado, resultado) values ('mudar o prazo', 'bloqueado', 'ok');
  end;
  -- Antes da abertura, ler as opcoes entregaria as categorias.
  begin
    perform 1 from public.votacao_opcoes;
    insert into _r (teste, esperado, resultado) values ('ler as opcoes pela API', 'bloqueado', 'FALHOU - passou');
  exception when insufficient_privilege then
    insert into _r (teste, esperado, resultado) values ('ler as opcoes pela API', 'bloqueado', 'ok');
  end;

  -- ATAQUE - ver a parcial: outra conta nao enxerga voto nenhum.
  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  select count(*) into n from public.votos;
  insert into _r (teste, esperado, resultado) values ('ver voto alheio', '0', case when n = 0 then 'ok' else 'FALHOU - ' || n end);

  perform set_config('request.jwt.claims', json_build_object('sub', susp)::text, true);
  begin
    perform public.enviar_votos(cheia);
    insert into _r (teste, esperado, resultado) values ('suspensa vota', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('suspensa vota', 'bloqueado',
      case when SQLERRM like '%conta suspensa%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- Sem conta: nem executar, nem ler.
  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  begin
    perform public.enviar_votos(cheia);
    n := 1;
  exception when insufficient_privilege then n := 0;
  end;
  reset role;
  insert into _r (teste, esperado, resultado) values ('visitante vota', 'bloqueado', case when n = 0 then 'ok' else 'FALHOU - passou' end);
  set local role anon;
  begin
    perform 1 from public.votos;
    n := 1;
  exception when insufficient_privilege then n := 0;
  end;
  reset role;
  insert into _r (teste, esperado, resultado) values ('visitante le votos', 'bloqueado', case when n = 0 then 'ok' else 'FALHOU - passou' end);

  -- Prazo vencido, um instante depois do fim.
  update public.votacao set fecha = now();
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  set local role authenticated;
  begin
    perform public.enviar_votos(cheia);
    insert into _r (teste, esperado, resultado) values ('votar depois do prazo', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('votar depois do prazo', 'bloqueado',
      case when SQLERRM like '%votacao encerrada%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - comecar cadastro com nome invalido: a confirmacao falharia sempre, e
  -- quem e dono do e-mail nunca conseguiria criar a conta.
  reset role;
  begin
    insert into auth.users (id, email, raw_user_meta_data)
    values ('a1600000-0000-4000-8000-000000000009', 'vota_mau@teste.univlr', '{"username":"x y"}');
    insert into _r (teste, esperado, resultado) values ('cadastro com nome invalido', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('cadastro com nome invalido', 'bloqueado',
      case when SQLERRM like '%username invalido%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;

  -- ATAQUE - trocar de nome fora dos 10 primeiros minutos da conta.
  update public.profiles set created_at = now() - interval '11 minutes' where id = b;
  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  set local role authenticated;
  begin
    perform public.set_username('vota_b2');
    insert into _r (teste, esperado, resultado) values ('trocar de nome depois de 10 minutos', 'bloqueado', 'FALHOU - passou');
  exception when others then
    insert into _r (teste, esperado, resultado) values ('trocar de nome depois de 10 minutos', 'bloqueado',
      case when SQLERRM like '%a cada 30 dias%' then 'ok' else 'FALHOU - ' || SQLERRM end);
  end;
  reset role;
end;
$votacao$;

-- ------------------------------------------------------------------ limpeza
delete from auth.users where email like 'vota\_%@teste.univlr';
delete from auth.users where email = 'susp@teste.univlr';
delete from auth.users where email in ('adm_patch@teste.univlr', 'eva_patch@teste.univlr');
delete from auth.users where email in ('alice@teste.univlr', 'bruno@teste.univlr');
delete from auth.users where email like 'mencao_@teste.univlr';
delete from public.threads where subject_id in ('partida-de-teste', 'outra-partida');
delete from public.threads where subject_id like 'copa-alianca-2025-classificatoria-1-001-%';

select ordem, teste, esperado, resultado from _r order by ordem;

-- Trocar por `commit` so se quiser inspecionar o estado depois. Como esta,
-- o teste nao deixa rastro no banco.
rollback;
