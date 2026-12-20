-- UNIVLR - votacao dos melhores de 2026 (19/12/2026)
--
-- Cada conta vota em todas as categorias, misto e inclusivo, e envia tudo de
-- uma vez por enviar_votos(). Enviar de novo troca os votos, ate o prazo. A
-- parcial nao sai pela API: cada um le so os proprios votos, e a apuracao e
-- consulta no painel (supabase/README.md, "Votacao").
--
-- Os candidatos daqui e os do votacao/cedula.json sao os mesmos; o
-- scripts/test_votacao.js confere. Adiar o prazo:
--   update public.votacao set fecha = '2026-12-25 00:00:00-03';
--
-- shortcut: feita para 2026; repetir em outro ano pede tabela nova ou uma
-- coluna de ano.

create table public.votacao (
  id    int primary key default 1 check (id = 1),
  fecha timestamptz not null
);

create table public.votacao_opcoes (
  categoria text not null,
  opcao     text not null,
  primary key (categoria, opcao)
);

create table public.votos (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  categoria  text not null,
  opcao      text not null,
  enviado_em timestamptz not null default now(),
  primary key (user_id, categoria),
  foreign key (categoria, opcao) references public.votacao_opcoes (categoria, opcao)
);

-- ------------------------------------------------------------ leitura (RLS)

alter table public.votacao        enable row level security;
alter table public.votacao_opcoes enable row level security;
alter table public.votos          enable row level security;

-- O Supabase da todos os grants a anon e authenticated por padrao.
revoke all on public.votacao, public.votacao_opcoes, public.votos from anon, authenticated;
grant select on public.votacao to anon, authenticated;
grant select on public.votos to authenticated;

create policy votacao_leitura on public.votacao for select using (true);
create policy votos_proprios on public.votos for select using (user_id = auth.uid());

-- ------------------------------------------------------------ enviar_votos
-- p_votos: {"misto-duelista": "<id>", "misto-flex": "nulo", ...}, com todas as
-- categorias. Ou entra tudo, ou nao entra nada.

create or replace function public.enviar_votos(p_votos jsonb)
returns void
language plpgsql security definer set search_path = public as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'nao autenticado' using errcode = 'P0001';
  end if;
  if public.is_banned() then
    raise exception 'conta suspensa' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.votacao where now() < fecha) then
    raise exception 'votacao encerrada' using errcode = 'P0001';
  end if;
  if p_votos is null or jsonb_typeof(p_votos) <> 'object' then
    raise exception 'votos invalidos' using errcode = 'P0001';
  end if;

  -- A mesma trava por conta da 0014: dois envios da mesma conta ao mesmo tempo
  -- entram um depois do outro, e nao misturados.
  perform pg_advisory_xact_lock(hashtextextended('univlr-escrita:' || v_uid::text, 0));

  if exists (select distinct categoria from public.votacao_opcoes
             except select jsonb_object_keys(p_votos)) then
    raise exception 'faltam categorias' using errcode = 'P0001';
  end if;
  if exists (select key, value from jsonb_each_text(p_votos)
             except select categoria, opcao from public.votacao_opcoes) then
    raise exception 'opcao invalida' using errcode = 'P0001';
  end if;

  insert into public.votos (user_id, categoria, opcao)
  select v_uid, key, value from jsonb_each_text(p_votos)
  on conflict (user_id, categoria)
  do update set opcao = excluded.opcao, enviado_em = now();
end;
$fn$;

revoke execute on function public.enviar_votos(jsonb) from public, anon;
grant execute on function public.enviar_votos(jsonb) to authenticated;

-- ------------------------------------------------------------------- dados

insert into public.votacao (fecha) values ('2026-12-24 00:00:00-03');

insert into public.votacao_opcoes (categoria, opcao) values
  -- Melhor duelista (misto)
  ('misto-duelista', 'nulo'),
  ('misto-duelista', 'H9nhURrR2gDN2Ghe_WAJVEL6'),
  ('misto-duelista', 'Q87L0X2L2tuqfTZvknWwY9_0'),
  ('misto-duelista', 'BocJJl38nmMIV5WkkNHV1eKy'),
  ('misto-duelista', 'n3COjILgyLe7YZclY7krI-eQ'),
  ('misto-duelista', 'D1U4-SjdnNJyKNadAnYWeGEV'),
  ('misto-duelista', 'H12pckbkNnpJiUS5h9AhhHRT'),
  ('misto-duelista', '6Ny-jKzYdIG6NNcruXAnjCT3'),
  ('misto-duelista', 'MaRTslbOb5OTgvj39OwEs8RY'),
  ('misto-duelista', 'K5NNsWmEGRsl9ymHhsa_mkZ0'),
  ('misto-duelista', '0O_or2gyq0wKpir_EAA8w-X7'),
  ('misto-duelista', 'f8hEkQ9pP_KxFUebzJa_Z4o1'),
  ('misto-duelista', 'zJrNp3c8nrAcJavdQYlVoTtB'),
  ('misto-duelista', 'hR0K82-UBEAoRU-4Yc7FMR3l'),
  ('misto-duelista', 'Ooyd2fmsuTKNlPuaSst_wj2d'),
  ('misto-duelista', 'ZcRjUIryFTHy7JRaX_FfzupE'),
  -- Melhor controlador (misto)
  ('misto-controlador', 'nulo'),
  ('misto-controlador', 'gKTqyqnZ6udzOD8v_tp48YQX'),
  ('misto-controlador', 'T75ztVI_IBuAJdP71_o1WZmm'),
  ('misto-controlador', 'VxEgvij9C0kIixUxozrfeLBf'),
  ('misto-controlador', '1xhfe21IQ20SHErGQmojZhs9'),
  ('misto-controlador', 'tSaFJT_JLz5jbwCRHVTcFto7'),
  ('misto-controlador', '6xV0apkfkc8FWSRuZ9XmNXH7'),
  ('misto-controlador', 'KImibyRN2NSDFBUdDq5ioj1t'),
  ('misto-controlador', 'khFydt699IQigzJY9zSaAWVE'),
  ('misto-controlador', '1C3PML8GceP1vxyPMgbBRh2h'),
  ('misto-controlador', 'Ht5qri1EhrDZVr-1YZC2OZUq'),
  -- Melhor iniciador (misto)
  ('misto-iniciador', 'nulo'),
  ('misto-iniciador', 'dhZG1J2Fpx_6Q-4RAKkaJUk_'),
  ('misto-iniciador', 'ZSViQUohmL_SYIBeMKxv62F4'),
  ('misto-iniciador', '19kBjjeZO2M90FcIToAFitCr'),
  ('misto-iniciador', 'IYl8GKBrusPmJTn2ygy6KMtk'),
  ('misto-iniciador', 'DkDfO8DUoK3OJEthXMm-Tqyx'),
  ('misto-iniciador', '7ln_8cJFaFtZchxTLcYN_mNe'),
  ('misto-iniciador', 'utlNcp1v2kLIG9L8w4ahS188'),
  ('misto-iniciador', '2GBXtTPcuLF0kfHPz0g0jvMo'),
  ('misto-iniciador', '-GNUIJKkBfJ3mfOYyZycXXMf'),
  ('misto-iniciador', 'E3ivYGaicB2XlnMhnolVgM0w'),
  -- Melhor sentinela (misto)
  ('misto-sentinela', 'nulo'),
  ('misto-sentinela', 'dsUDB7RGqdpVQg2f9bE8kKdE'),
  ('misto-sentinela', 'oWfx3r3mw5c4rwejLvhP4N2t'),
  ('misto-sentinela', 'ua9cSJ_WLHTDUhQhJYjkWcZ2'),
  ('misto-sentinela', 'Luwdzl6If_p6HuMEYJDqoeDj'),
  ('misto-sentinela', 't08VZ3J89mOM5yLqJpgOe_xy'),
  ('misto-sentinela', 'XsryLQXRnmUgs-CS3QqNaF_T'),
  ('misto-sentinela', 'Rdq_GqNPqfdqLbfG31Rm59jF'),
  ('misto-sentinela', 'KJ6FeYnH8RqbZHU-b0PJ3HlI'),
  ('misto-sentinela', '5Y0dngve2GCMgo-TOBpCSBHa'),
  ('misto-sentinela', 'JaI5Y_5_brBBnIfwV_cTgCSB'),
  -- Melhor flex (misto)
  ('misto-flex', 'nulo'),
  ('misto-flex', 'BLRGEQ9NUFJm_uP11o5tVKld'),
  ('misto-flex', '301qhx0vRdUVcofBGyq_VoAh'),
  ('misto-flex', 'iKCYq6N79es9jtrYzAafqop1'),
  ('misto-flex', '6roTE5p_leyMeyKDKEsnTaA7'),
  ('misto-flex', 'VNgMkRXvQxxQD30lzIB34Gz1'),
  ('misto-flex', 'wnvACS4SPr5Ssx3wSUtAxQ9A'),
  ('misto-flex', 'x-y5AYHGUScgFDk26uzoHB9g'),
  ('misto-flex', '9RC7tkp-JebW_pAJ--JgBEnv'),
  ('misto-flex', 'ywr23kl9T8ZgPS0Bqh5Z2SX-'),
  ('misto-flex', 'pdRsfXh651uh4CZQd0fw9odX'),
  -- Revelação (misto)
  ('misto-revelacao', 'nulo'),
  ('misto-revelacao', 'H9nhURrR2gDN2Ghe_WAJVEL6'),
  ('misto-revelacao', 'BocJJl38nmMIV5WkkNHV1eKy'),
  ('misto-revelacao', 'n3COjILgyLe7YZclY7krI-eQ'),
  ('misto-revelacao', 'dsUDB7RGqdpVQg2f9bE8kKdE'),
  ('misto-revelacao', 'NjfE2Ue-oRGGyox6ZVvlX2ph'),
  ('misto-revelacao', 'VxEgvij9C0kIixUxozrfeLBf'),
  ('misto-revelacao', 'Wgb1LZNq3IJVap91nkhic0ru'),
  ('misto-revelacao', 'H12pckbkNnpJiUS5h9AhhHRT'),
  ('misto-revelacao', 'ua9cSJ_WLHTDUhQhJYjkWcZ2'),
  ('misto-revelacao', '-0h9lSRChkJ3im5V7QqoLbKG'),
  ('misto-revelacao', 'f8hEkQ9pP_KxFUebzJa_Z4o1'),
  ('misto-revelacao', '0Hw9Q61FrCM_GWFuQIFZwKr8'),
  ('misto-revelacao', '7ln_8cJFaFtZchxTLcYN_mNe'),
  ('misto-revelacao', 'hLGP5oKZpW9tigd3e42H6o3N'),
  ('misto-revelacao', '1xhfe21IQ20SHErGQmojZhs9'),
  ('misto-revelacao', 'zJrNp3c8nrAcJavdQYlVoTtB'),
  ('misto-revelacao', 'mhUL_Fn0WJcLpLYtjzvnF2zV'),
  ('misto-revelacao', 'hR0K82-UBEAoRU-4Yc7FMR3l'),
  ('misto-revelacao', 'JaI5Y_5_brBBnIfwV_cTgCSB'),
  ('misto-revelacao', 'kVBXufIkM0qh6E2WIN5R_YOh'),
  -- Esse velho ainda joga? (misto)
  ('misto-velho', 'nulo'),
  ('misto-velho', 'd-aD7TK0VaBcNpC3vKoclMHr'),
  ('misto-velho', 'YGfh-g2eH66I0R6KQ9813-g4'),
  ('misto-velho', 'DkDfO8DUoK3OJEthXMm-Tqyx'),
  ('misto-velho', 'VNgMkRXvQxxQD30lzIB34Gz1'),
  ('misto-velho', 'Vr7tDOYuRpnzgDzxUiPi-Zhv'),
  -- Melhor equipe (misto)
  ('misto-equipe', 'nulo'),
  ('misto-equipe', 'axis_anteaters'),
  ('misto-equipe', 'azure_bears_golden'),
  ('misto-equipe', 'caap_hellhounds'),
  ('misto-equipe', 'ceub_octopus'),
  ('misto-equipe', 'macklogic_red'),
  ('misto-equipe', 'minerva_thunders'),
  ('misto-equipe', 'ufmt_turuna'),
  ('misto-equipe', 'ufu_saints'),
  ('misto-equipe', 'uninassau_griffins'),
  ('misto-equipe', 'wolf_gaming'),
  -- Melhor organização (misto)
  ('misto-org', 'nulo'),
  ('misto-org', 'org:a2e_uff'),
  ('misto-org', 'org:axis_anteaters'),
  ('misto-org', 'org:azure_bears_golden'),
  ('misto-org', 'org:caap_hellhounds'),
  ('misto-org', 'org:ceub_octopus'),
  ('misto-org', 'org:macklogic_red'),
  ('misto-org', 'org:minerva_thunders'),
  ('misto-org', 'org:pucc_cardinals'),
  ('misto-org', 'org:ufmt_turuna'),
  ('misto-org', 'org:ufu_saints'),
  ('misto-org', 'org:uninassau_griffins'),
  ('misto-org', 'org:wolf_gaming'),
  -- Melhor jogador (misto)
  ('misto-melhor', 'nulo'),
  ('misto-melhor', 'H9nhURrR2gDN2Ghe_WAJVEL6'),
  ('misto-melhor', 'Q87L0X2L2tuqfTZvknWwY9_0'),
  ('misto-melhor', 'BocJJl38nmMIV5WkkNHV1eKy'),
  ('misto-melhor', 'n3COjILgyLe7YZclY7krI-eQ'),
  ('misto-melhor', 'dhZG1J2Fpx_6Q-4RAKkaJUk_'),
  ('misto-melhor', 'D1U4-SjdnNJyKNadAnYWeGEV'),
  ('misto-melhor', 'BLRGEQ9NUFJm_uP11o5tVKld'),
  ('misto-melhor', 'gKTqyqnZ6udzOD8v_tp48YQX'),
  ('misto-melhor', 'dsUDB7RGqdpVQg2f9bE8kKdE'),
  ('misto-melhor', 'ZSViQUohmL_SYIBeMKxv62F4'),
  ('misto-melhor', 'NjfE2Ue-oRGGyox6ZVvlX2ph'),
  ('misto-melhor', 'T75ztVI_IBuAJdP71_o1WZmm'),
  ('misto-melhor', 'VxEgvij9C0kIixUxozrfeLBf'),
  ('misto-melhor', 'Wgb1LZNq3IJVap91nkhic0ru'),
  ('misto-melhor', 'sUUFPOjuKmXP9PxUz7d5YqJC'),
  ('misto-melhor', 'H12pckbkNnpJiUS5h9AhhHRT'),
  ('misto-melhor', '6Ny-jKzYdIG6NNcruXAnjCT3'),
  ('misto-melhor', 'MaRTslbOb5OTgvj39OwEs8RY'),
  ('misto-melhor', 'ua9cSJ_WLHTDUhQhJYjkWcZ2'),
  ('misto-melhor', 'K5NNsWmEGRsl9ymHhsa_mkZ0'),
  ('misto-melhor', '301qhx0vRdUVcofBGyq_VoAh'),
  ('misto-melhor', '-0h9lSRChkJ3im5V7QqoLbKG'),
  ('misto-melhor', '0O_or2gyq0wKpir_EAA8w-X7'),
  ('misto-melhor', 'f8hEkQ9pP_KxFUebzJa_Z4o1'),
  ('misto-melhor', 'DkDfO8DUoK3OJEthXMm-Tqyx'),
  ('misto-melhor', '7ln_8cJFaFtZchxTLcYN_mNe'),
  ('misto-melhor', 'utlNcp1v2kLIG9L8w4ahS188'),
  ('misto-melhor', 'hLGP5oKZpW9tigd3e42H6o3N'),
  ('misto-melhor', '1xhfe21IQ20SHErGQmojZhs9'),
  ('misto-melhor', 'iKCYq6N79es9jtrYzAafqop1'),
  ('misto-melhor', 'tSaFJT_JLz5jbwCRHVTcFto7'),
  ('misto-melhor', '6xV0apkfkc8FWSRuZ9XmNXH7'),
  ('misto-melhor', '6roTE5p_leyMeyKDKEsnTaA7'),
  ('misto-melhor', 'VNgMkRXvQxxQD30lzIB34Gz1'),
  ('misto-melhor', 'zJrNp3c8nrAcJavdQYlVoTtB'),
  ('misto-melhor', 'Rdq_GqNPqfdqLbfG31Rm59jF'),
  ('misto-melhor', 'KJ6FeYnH8RqbZHU-b0PJ3HlI'),
  ('misto-melhor', '1C3PML8GceP1vxyPMgbBRh2h'),
  ('misto-melhor', 'E3ivYGaicB2XlnMhnolVgM0w'),
  ('misto-melhor', 'mhUL_Fn0WJcLpLYtjzvnF2zV'),
  ('misto-melhor', 'hR0K82-UBEAoRU-4Yc7FMR3l'),
  ('misto-melhor', 'r8N78Cn0w7NWVx8AFN1CFKRs'),
  ('misto-melhor', 'Ooyd2fmsuTKNlPuaSst_wj2d'),
  ('misto-melhor', 'JaI5Y_5_brBBnIfwV_cTgCSB'),
  ('misto-melhor', 'wnvACS4SPr5Ssx3wSUtAxQ9A'),
  ('misto-melhor', 'x-y5AYHGUScgFDk26uzoHB9g'),
  ('misto-melhor', '9RC7tkp-JebW_pAJ--JgBEnv'),
  ('misto-melhor', 'ywr23kl9T8ZgPS0Bqh5Z2SX-'),
  ('misto-melhor', 'ZcRjUIryFTHy7JRaX_FfzupE'),
  ('misto-melhor', 'pdRsfXh651uh4CZQd0fw9odX'),
  -- Melhor duelista (inclusivo)
  ('inclusivo-duelista', 'nulo'),
  ('inclusivo-duelista', 'HXeKfdnyoQwBn2EgpCVGGj_4'),
  ('inclusivo-duelista', 'fAjBF7oLTue71FCE8JQCuvrg'),
  ('inclusivo-duelista', 'rFEJgUoul02DPJmUvpEPZlGn'),
  ('inclusivo-duelista', 'AZkyKO8RQNGF8kDr5wnbbSIF'),
  ('inclusivo-duelista', 'LvSfDZ9rwFLyC4s7SLdS4Qmb'),
  ('inclusivo-duelista', 'jl5TtKsTGUpyFxopl3fwQn9l'),
  ('inclusivo-duelista', 'IQJ_LyqixMEtwZyUdrmmUxJq'),
  ('inclusivo-duelista', 'zcRFQ5ldWqETHkJqN0L6meOn'),
  -- Melhor controlador (inclusivo)
  ('inclusivo-controlador', 'nulo'),
  ('inclusivo-controlador', 'zDbemCvTv5DU0vA9FGT1JSur'),
  ('inclusivo-controlador', 'Y2DXXENVJ1jC3kMt5NlSefj5'),
  ('inclusivo-controlador', 'WDO0qYNg8N94G7C2wCO21XuI'),
  ('inclusivo-controlador', '1lvLDo-Ay3WKr5BQuXVsz-2w'),
  ('inclusivo-controlador', 'atGxZg92YION8fl4z7-Q7jpb'),
  -- Melhor iniciador (inclusivo)
  ('inclusivo-iniciador', 'nulo'),
  ('inclusivo-iniciador', 'tys0cdsFtvvTPnm_UPSZb4Zm'),
  ('inclusivo-iniciador', 'GR8nhUXk3zH6aGo_ExxXsBLT'),
  ('inclusivo-iniciador', 'DpKN_eGJaVSBRddfDE72xX67'),
  ('inclusivo-iniciador', 'nsSbwTUebnQjPyzjeaeoP-1e'),
  ('inclusivo-iniciador', 'xd_aIw-aJY33L7jzNXUAaq7o'),
  -- Melhor sentinela (inclusivo)
  ('inclusivo-sentinela', 'nulo'),
  ('inclusivo-sentinela', 'WWX2yRWDBI3Q7lDTHwfE45jL'),
  ('inclusivo-sentinela', 'pU45o78ES-VUkPxkYpq38X_q'),
  ('inclusivo-sentinela', 'WEL2mP0WybVR5rcsrRGEhxDr'),
  ('inclusivo-sentinela', '92Ej2gzONcUNrMVuzL0V6Q05'),
  ('inclusivo-sentinela', 'WOjQlhXcRrpVELVV7cglLJa2'),
  ('inclusivo-sentinela', '6jBTCJWXhj2d2kq6cTNjE3yk'),
  -- Melhor equipe (inclusivo)
  ('inclusivo-equipe', 'nulo'),
  ('inclusivo-equipe', 'azure_bears_white'),
  ('inclusivo-equipe', 'caap_auroras'),
  ('inclusivo-equipe', 'inatel_gray'),
  ('inclusivo-equipe', 'macklogic_rainbow'),
  ('inclusivo-equipe', 'pucc_canaries'),
  ('inclusivo-equipe', 'ufg_gc_eagles'),
  ('inclusivo-equipe', 'ufpb_sarues'),
  ('inclusivo-equipe', 'ufu_saints_auryn'),
  ('inclusivo-equipe', 'usp_stars_gc'),
  -- Melhor do ano (inclusivo)
  ('inclusivo-melhor', 'nulo'),
  ('inclusivo-melhor', 'b1iAF_g1Zzhu6enwcEkfXkqF'),
  ('inclusivo-melhor', 'zDbemCvTv5DU0vA9FGT1JSur'),
  ('inclusivo-melhor', 'WWX2yRWDBI3Q7lDTHwfE45jL'),
  ('inclusivo-melhor', 'GR8nhUXk3zH6aGo_ExxXsBLT'),
  ('inclusivo-melhor', 'h_o3l9TA7jnt1Ib7lmGjYhWK'),
  ('inclusivo-melhor', 'HXeKfdnyoQwBn2EgpCVGGj_4'),
  ('inclusivo-melhor', 'DpKN_eGJaVSBRddfDE72xX67'),
  ('inclusivo-melhor', 'WEL2mP0WybVR5rcsrRGEhxDr'),
  ('inclusivo-melhor', 'nsSbwTUebnQjPyzjeaeoP-1e'),
  ('inclusivo-melhor', 'fAjBF7oLTue71FCE8JQCuvrg'),
  ('inclusivo-melhor', 'rFEJgUoul02DPJmUvpEPZlGn'),
  ('inclusivo-melhor', 'AZkyKO8RQNGF8kDr5wnbbSIF'),
  ('inclusivo-melhor', '92Ej2gzONcUNrMVuzL0V6Q05'),
  ('inclusivo-melhor', 'LvSfDZ9rwFLyC4s7SLdS4Qmb'),
  ('inclusivo-melhor', 'jl5TtKsTGUpyFxopl3fwQn9l'),
  ('inclusivo-melhor', 'IQJ_LyqixMEtwZyUdrmmUxJq'),
  ('inclusivo-melhor', 'WOjQlhXcRrpVELVV7cglLJa2'),
  ('inclusivo-melhor', 'xd_aIw-aJY33L7jzNXUAaq7o'),
  ('inclusivo-melhor', 'zcRFQ5ldWqETHkJqN0L6meOn'),
  ('inclusivo-melhor', '6jBTCJWXhj2d2kq6cTNjE3yk');
