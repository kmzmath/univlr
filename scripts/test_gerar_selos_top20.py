"""Selos do Top 20 do ano: metal por faixa, desenho com ano e posição, e os 20 PNGs transparentes.

Desenho em docs/superpowers/specs/2026-12-16-insignia-top20-design.md.
"""

import pytest
from PIL import Image

from gerar_selos_top20 import gerar, metal, selo_svg


def test_metal_por_faixa():
    assert [metal(p) for p in (1, 2, 5, 6, 13, 25)] == ['ouro', 'prata', 'prata', 'bronze', 'bronze', 'bronze']
    for fora in (0, 26):
        with pytest.raises(ValueError):
            metal(fora)


def test_svg_traz_ano_posicao_e_borda():
    s = selo_svg(2024, 13)
    assert '>13<' in s and '>2024<' in s and 'TOP 25 · UNIVLR' in s and 'viewBox="0 0 120 134"' in s
    assert '\u2014' not in s and '\u2013' not in s


def test_gerar_grava_25_pngs_transparentes(tmp_path):
    arqs = gerar(2024, tmp_path)
    assert [a.name for a in arqs] == [f'2024-{p:02d}.png' for p in range(1, 26)]
    im = Image.open(arqs[0]).convert('RGBA')
    # A paleta junta o fundo com a borda da sombra: o canto fica com alfa 1 de 255, invisível.
    assert im.size == (288, 322) and im.getpixel((0, 0))[3] <= 2
    # Paleta como a dos outros troféus (10 a 26 KB): sem ela cada selo pesava 95 KB.
    assert max(a.stat().st_size for a in arqs) < 40_000
