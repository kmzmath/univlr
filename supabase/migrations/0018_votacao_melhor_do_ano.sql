-- UNIVLR - quem concorre em alguma categoria concorre a melhor do ano (19/12/2026)
--
-- Regra do dono, nas duas votacoes. Ninguem saiu, e os votos ja enviados nao
-- mudam. Aplicar ANTES de publicar o votacao/cedula.json com eles.

insert into public.votacao_opcoes (categoria, opcao) values
  -- Melhor jogador (misto)
  ('misto-melhor', 'KImibyRN2NSDFBUdDq5ioj1t'),
  ('misto-melhor', 'vx92u7mK9OScTknGDP8E-mvB'),
  ('misto-melhor', 'khFydt699IQigzJY9zSaAWVE'),
  ('misto-melhor', 'Ht5qri1EhrDZVr-1YZC2OZUq'),
  ('misto-melhor', '19kBjjeZO2M90FcIToAFitCr'),
  ('misto-melhor', 'IYl8GKBrusPmJTn2ygy6KMtk'),
  ('misto-melhor', '2GBXtTPcuLF0kfHPz0g0jvMo'),
  ('misto-melhor', '-GNUIJKkBfJ3mfOYyZycXXMf'),
  ('misto-melhor', 'AWNQ_CNOeyRjpXJEZk3h2mEo'),
  ('misto-melhor', 'oWfx3r3mw5c4rwejLvhP4N2t'),
  ('misto-melhor', 'AkDG7eXc6zDmwTqfxjIEXC8O'),
  ('misto-melhor', 'Luwdzl6If_p6HuMEYJDqoeDj'),
  ('misto-melhor', 't08VZ3J89mOM5yLqJpgOe_xy'),
  ('misto-melhor', 'XsryLQXRnmUgs-CS3QqNaF_T'),
  ('misto-melhor', '9HSMbVE_UXZHi6Ii7Kzg7IUu'),
  ('misto-melhor', '5Y0dngve2GCMgo-TOBpCSBHa'),
  ('misto-melhor', 'w3jEL5eMXQrUns9lwtSSZ69g'),
  ('misto-melhor', '0Hw9Q61FrCM_GWFuQIFZwKr8'),
  ('misto-melhor', 'kVBXufIkM0qh6E2WIN5R_YOh'),
  ('misto-melhor', 'd-aD7TK0VaBcNpC3vKoclMHr'),
  ('misto-melhor', 'YGfh-g2eH66I0R6KQ9813-g4'),
  ('misto-melhor', 'Vr7tDOYuRpnzgDzxUiPi-Zhv'),
  -- Melhor do ano (inclusivo)
  ('inclusivo-melhor', 'Y2DXXENVJ1jC3kMt5NlSefj5'),
  ('inclusivo-melhor', 'WDO0qYNg8N94G7C2wCO21XuI'),
  ('inclusivo-melhor', '1lvLDo-Ay3WKr5BQuXVsz-2w'),
  ('inclusivo-melhor', 'atGxZg92YION8fl4z7-Q7jpb'),
  ('inclusivo-melhor', 'tys0cdsFtvvTPnm_UPSZb4Zm'),
  ('inclusivo-melhor', 'pU45o78ES-VUkPxkYpq38X_q')
on conflict do nothing;
