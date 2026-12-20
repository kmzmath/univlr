-- UNIVLR - cadastro confirmado por codigo de e-mail (19/12/2026)
--
-- O site passa a pedir, na criacao da conta, o codigo que o Supabase manda por
-- e-mail ("Confirm email" ligado no painel). O perfil, e com ele o nome de
-- usuario, so nasce quando o e-mail e confirmado: cadastro abandonado nao
-- prende o nome de ninguem, e nao e preciso apagar nada para recomecar.
--
-- O Supabase guarda a senha e o nome da PRIMEIRA tentativa de um e-mail, que
-- pode nem ter sido da dona dele. Por isso, depois do codigo, o site grava de
-- novo os dois com o que ela digitou (assumeConta, no community-core.js).
--
-- Compativel com o site de hoje e com a opcao do painel ligada ou desligada.

-- -------------------------------------------------------- 1. contas de hoje
-- Antes do gatilho novo. Sem isto, uma conta do comeco do site que nunca
-- confirmou ficaria sem entrar quando a opcao fosse ligada.

update auth.users set email_confirmed_at = now() where email_confirmed_at is null;

-- ------------------------------------------ 2. perfil nasce na confirmacao

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $fn$
declare
  v_nome citext := new.raw_user_meta_data->>'username';
begin
  -- Recusa aqui, e nao na confirmacao: nome invalido gravado por terceiro faria
  -- o codigo da dona do e-mail falhar sempre.
  if tg_op = 'INSERT' and (v_nome is null or v_nome !~ '^[A-Za-z0-9_]{3,20}$') then
    raise exception 'username invalido ou ja usado' using errcode = 'P0001';
  end if;
  if new.email_confirmed_at is null then
    return new;
  end if;

  begin
    insert into public.profiles (id, username) values (new.id, v_nome)
    on conflict (id) do nothing;
  exception when unique_violation then
    -- Duas pessoas escolheram o mesmo nome e a outra confirmou antes.
    insert into public.profiles (id, username)
    values (new.id, left(v_nome::text, 15) || '_' || substr(md5(random()::text), 1, 4));
  end;
  return new;
end;
$fn$;

create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------- 3. acertar o nome

create or replace function public.set_username(p_username citext)
returns void
language plpgsql security definer set search_path = public as $fn$
declare
  v_uid uuid := auth.uid();
  v_changed timestamptz;
  v_created timestamptz;
begin
  if v_uid is null then
    raise exception 'nao autenticado' using errcode = 'P0001';
  end if;
  -- 0014: trocar de nome durante a suspensao despistava a moderacao, que acha
  -- a conta pelo username.
  if public.is_banned() then
    raise exception 'conta suspensa' using errcode = 'P0001';
  end if;
  if not public.username_available(p_username) then
    raise exception 'username invalido ou ja usado' using errcode = 'P0001';
  end if;

  select username_changed_at, created_at into v_changed, v_created
    from public.profiles where id = v_uid;

  -- Trocar de nome quebra mencao e dificulta moderacao, entao a conta segura o
  -- primeiro username por 30 dias e depois so muda a cada 30 dias. 0015: menos
  -- uma vez nos 10 primeiros minutos, para o nome ser o que a dona do e-mail
  -- escreveu, e nao o de uma tentativa anterior.
  if coalesce(v_changed, v_created) > now() - interval '30 days'
     and not (v_changed is null and v_created > now() - interval '10 minutes') then
    raise exception 'username so pode mudar a cada 30 dias' using errcode = 'P0001';
  end if;

  update public.profiles
     set username = p_username, username_changed_at = now()
   where id = v_uid;
end;
$fn$;
