-- UNIVLR - mais 15 candidatos na votacao de 2026 (19/12/2026)
--
-- Jogadores com 20 mapas ou mais no ano que tinham ficado de fora. Ninguem saiu,
-- e os votos ja enviados nao mudam.
--
-- Aplicar ANTES de publicar o votacao/cedula.json com eles.

insert into public.votacao_opcoes (categoria, opcao) values
  -- Melhor duelista (misto)
  ('misto-duelista', 'rGVJta6-OkGNaZ4iTHwvxd_3'),
  -- Melhor controlador (misto)
  ('misto-controlador', 'vx92u7mK9OScTknGDP8E-mvB'),
  ('misto-controlador', 'f1fbjoI55sP-FCdlv70nrWiH'),
  -- Melhor iniciador (misto)
  ('misto-iniciador', '18Yp7JjZ2tSg-O1SQyKIPrYK'),
  ('misto-iniciador', 'AWNQ_CNOeyRjpXJEZk3h2mEo'),
  -- Melhor sentinela (misto)
  ('misto-sentinela', '9HSMbVE_UXZHi6Ii7Kzg7IUu'),
  ('misto-sentinela', 'w3jEL5eMXQrUns9lwtSSZ69g'),
  ('misto-sentinela', 'AkDG7eXc6zDmwTqfxjIEXC8O'),
  -- Melhor flex (misto)
  ('misto-flex', 'Abyzg-ryjZq3nuI40Y9TDynj'),
  ('misto-flex', 'Oay2zIMCBj4vVXFtpJubolx1'),
  -- Revelação (misto)
  ('misto-revelacao', 'FoN8evdKDCd14Xbgx1dwKDyz'),
  ('misto-revelacao', 'IF3gQwleUJpLV--QDJz0kK3d'),
  ('misto-revelacao', 'rGVJta6-OkGNaZ4iTHwvxd_3'),
  ('misto-revelacao', 'yKOJaoTc-2NZaO7S-9nascHA'),
  ('misto-revelacao', 'PbHP3ohEFQEMKgUHZFecqpR1'),
  -- Melhor jogador (misto)
  ('misto-melhor', 'FoN8evdKDCd14Xbgx1dwKDyz'),
  ('misto-melhor', 'Abyzg-ryjZq3nuI40Y9TDynj'),
  ('misto-melhor', '9SjVMoViYDrykn-9mAvMXUfF'),
  ('misto-melhor', '18Yp7JjZ2tSg-O1SQyKIPrYK'),
  ('misto-melhor', 'Oay2zIMCBj4vVXFtpJubolx1'),
  ('misto-melhor', 'IF3gQwleUJpLV--QDJz0kK3d'),
  ('misto-melhor', 'f1fbjoI55sP-FCdlv70nrWiH'),
  ('misto-melhor', 'rGVJta6-OkGNaZ4iTHwvxd_3'),
  ('misto-melhor', 'yKOJaoTc-2NZaO7S-9nascHA'),
  ('misto-melhor', 'PbHP3ohEFQEMKgUHZFecqpR1')
on conflict do nothing;
