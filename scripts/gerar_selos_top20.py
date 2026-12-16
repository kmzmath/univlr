"""Gera os selos do Top 25 do ano: um PNG por posição em assets/trofeus-top20/<ano>-<NN>.png.

Uso: python scripts/gerar_selos_top20.py 2024

O selo é uma moeda preenchida: borda e fita no vermelho da marca, centro de metal com
o número em relevo, "TOP 25 · UNIVLR" na borda e o ano na fita. O metal sai da
posição: ouro para o 1º, prata do 2º ao 5º, bronze do 6º ao 25º. Desenho aprovado
pelo dono em 16/12/2026 (docs/superpowers/specs/2026-12-16-insignia-top20-design.md).
Cada ano só entra no site junto com a matéria dele; o script pode rodar antes.
"""

import base64
import math
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
SAIDA = RAIZ / "assets" / "trofeus-top20"
LARGURA, ALTURA = 288, 322  # viewBox 120x134 vezes 2,4; cabe na caixa 72x80 do troféu

METAIS = {
    "ouro": dict(c1="#fbe39a", c2="#d4a22a", c3="#8f6512", borda="#5c3f07"),
    "prata": dict(c1="#f7f8fa", c2="#bfc4cc", c3="#7a7f89", borda="#474b53"),
    "bronze": dict(c1="#f3c196", c2="#c47b44", c3="#7a4321", borda="#4a2711"),
}


def metal(pos):
    if not 1 <= pos <= 25:
        raise ValueError(f"posição fora do Top 25: {pos}")
    return "ouro" if pos == 1 else "prata" if pos <= 5 else "bronze"


def _ponto(r, graus):
    a = math.radians(graus)
    return 60 + r * math.cos(a), 60 + r * math.sin(a)


def _estrela(graus, r, cor):
    cx, cy = _ponto(43, graus)
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        rr = r if i % 2 == 0 else r * 0.45
        pts.append(f"{cx + rr * math.cos(a):.2f},{cy + rr * math.sin(a):.2f}")
    return f'<polygon points="{" ".join(pts)}" fill="{cor}"/>'


def _louro(de, ate):
    """Ramo de louro pela borda, crescendo da fita para cima. Ângulos do SVG (0 = direita, 90 = baixo)."""
    passo = 7 if ate > de else -7
    angulos = list(range(de, ate, passo))
    inicio, fim = _ponto(43, de), _ponto(43, ate - passo)
    varredura = 1 if passo > 0 else 0
    partes = [f'<path d="M{inicio[0]:.2f} {inicio[1]:.2f}A43 43 0 0 {varredura} {fim[0]:.2f} {fim[1]:.2f}" '
              f'fill="none" stroke="url(#metal)" stroke-width=".9" stroke-linecap="round"/>']
    for i, t in enumerate(angulos):
        tamanho = 1 - i / (len(angulos) + 2)  # as folhas afinam para a ponta
        rumo = t + 90 if passo > 0 else t - 90  # direção em que o ramo cresce
        for lado, r in ((1, 45.6), (-1, 40.4)):
            x, y = _ponto(r, t + passo * 0.35)
            giro = rumo + lado * (28 if passo > 0 else -28)
            partes.append(f'<ellipse cx="{x:.2f}" cy="{y:.2f}" rx="{3.4 * tamanho + .6:.2f}" ry="{1.35 * tamanho + .35:.2f}" '
                          f'transform="rotate({giro:.1f} {x:.2f} {y:.2f})" fill="url(#metal)" stroke="#4a050c" stroke-width=".35"/>')
    return "".join(partes)


def selo_svg(ano, pos):
    c = METAIS[metal(pos)]
    num = 44 if pos < 10 else 38
    base = 60 + num * 0.36
    raios = "".join(f'<line x1="60" y1="60" x2="{_ponto(40, a)[0]:.1f}" y2="{_ponto(40, a)[1]:.1f}"/>' for a in range(0, 360, 10))
    return f'''<svg viewBox="0 0 120 134" xmlns="http://www.w3.org/2000/svg" width="{LARGURA}" height="{ALTURA}"><defs>
<linearGradient id="metal" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="{c["c1"]}"/><stop offset=".45" stop-color="{c["c2"]}"/><stop offset="1" stop-color="{c["c3"]}"/></linearGradient>
<linearGradient id="bisel" x1=".85" y1="1" x2=".15" y2="0"><stop offset="0" stop-color="{c["c1"]}"/><stop offset=".5" stop-color="{c["c2"]}"/><stop offset="1" stop-color="{c["c3"]}"/></linearGradient>
<radialGradient id="centro" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="{c["c1"]}"/><stop offset=".55" stop-color="{c["c2"]}"/><stop offset="1" stop-color="{c["c3"]}"/></radialGradient>
<radialGradient id="vermelho" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#c8162e"/><stop offset="1" stop-color="#5e0610"/></radialGradient>
<linearGradient id="numero" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{c["c3"]}"/><stop offset="1" stop-color="{c["borda"]}"/></linearGradient>
<linearGradient id="fita" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff3a52"/><stop offset=".45" stop-color="#c8102a"/><stop offset="1" stop-color="#7d0817"/></linearGradient>
<filter id="sombra" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
<clipPath id="disco"><circle cx="60" cy="60" r="33.5"/></clipPath>
<path id="arco" d="M20.5 60A39.5 39.5 0 0 1 99.5 60"/>
</defs>
<ellipse cx="60" cy="126" rx="36" ry="4.5" fill="#000" opacity=".45" filter="url(#sombra)"/>
<circle cx="60" cy="60" r="57" fill="url(#metal)" stroke="{c["borda"]}" stroke-width="1"/>
<circle cx="60" cy="60" r="55.3" fill="none" stroke="{c["c3"]}" stroke-width="2.4" stroke-dasharray="1.3 1.5" opacity=".75"/>
<path d="M14 38A51 51 0 0 1 60 6" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round"/>
<circle cx="60" cy="60" r="52.6" fill="url(#bisel)"/>
<circle cx="60" cy="60" r="50" fill="url(#vermelho)"/>
<circle cx="60" cy="60" r="50" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.2"/>
{_louro(140, 194)}{_louro(40, -14)}
<text font-family="Barlow Condensed" font-weight="700" font-size="10.5" letter-spacing="1.6" fill="{c["c1"]}"><textPath href="#arco" startOffset="50%" text-anchor="middle">TOP 25 · UNIVLR</textPath></text>
{_estrela(203, 2.9, c["c1"])}{_estrela(337, 2.9, c["c1"])}
<circle cx="60" cy="60" r="36.5" fill="url(#bisel)"/>
<circle cx="60" cy="60" r="34" fill="url(#centro)"/>
<g clip-path="url(#disco)" stroke="{c["c3"]}" stroke-width=".55" opacity=".28">{raios}</g>
<circle cx="60" cy="60" r="29" fill="none" stroke="{c["c3"]}" stroke-width=".5" opacity=".35"/>
<ellipse cx="50" cy="42" rx="18" ry="9" fill="#fff" opacity=".18" transform="rotate(-25 50 42)"/>
<text x="61" y="{base + 1.2:.1f}" text-anchor="middle" font-family="Oswald" font-weight="600" font-size="{num}" fill="{c["c1"]}" opacity=".9">{pos}</text>
<text x="60" y="{base:.1f}" text-anchor="middle" font-family="Oswald" font-weight="600" font-size="{num}" fill="url(#numero)">{pos}</text>
<path d="M4 99L20 96V117L4 119L10 108Z" fill="#7d0817"/>
<path d="M116 99L100 96V117L116 119L110 108Z" fill="#7d0817"/>
<path d="M14 94Q60 101 106 94V113Q60 120 14 113Z" fill="url(#fita)" stroke="{c["c3"]}" stroke-width=".8"/>
<path d="M14 113L20 117V113Z M106 113L100 117V113Z" fill="#000" opacity=".5"/>
<path d="M16 96.5Q60 103.3 104 96.5" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width=".8"/>
<text x="60" y="112.2" text-anchor="middle" font-family="Oswald" font-weight="600" font-size="16" letter-spacing="1.2" fill="#fff4dc">{ano}</text>
</svg>'''


def _fonte(familia, arquivo):
    dados = base64.b64encode((RAIZ / "assets" / "fonts" / arquivo).read_bytes()).decode()
    return f"@font-face{{font-family:'{familia}';font-weight:{'600' if familia == 'Oswald' else '700'};src:url(data:font/woff2;base64,{dados}) format('woff2')}}"


def gerar(ano, saida=SAIDA):
    from playwright.sync_api import sync_playwright

    from optimize_images import optimize_file

    saida = Path(saida)
    saida.mkdir(parents=True, exist_ok=True)
    estilo = _fonte("Oswald", "oswald-600-latin.woff2") + _fonte("Barlow Condensed", "barlow-condensed-700-latin.woff2")
    arquivos = []
    with sync_playwright() as p:
        navegador = p.chromium.launch()
        pagina = navegador.new_page(viewport={"width": LARGURA, "height": ALTURA}, device_scale_factor=1)
        for pos in range(1, 26):
            pagina.set_content(f"<style>{estilo}html,body{{margin:0;background:transparent}}svg{{display:block}}</style>{selo_svg(ano, pos)}")
            pagina.evaluate("document.fonts.ready")
            # Sem a fonte o número sai em outra letra e o selo passa sem ninguém notar.
            if not pagina.evaluate("document.fonts.check('600 20px Oswald') && document.fonts.check(\"700 10px 'Barlow Condensed'\")"):
                raise RuntimeError("fontes do selo não carregaram")
            arquivo = saida / f"{ano}-{pos:02d}.png"
            pagina.locator("svg").screenshot(path=str(arquivo), omit_background=True)
            optimize_file(arquivo, ALTURA, 256)  # paleta, como a pasta dos outros troféus
            arquivos.append(arquivo)
        navegador.close()
    return arquivos


if __name__ == "__main__":
    if len(sys.argv) != 2 or not sys.argv[1].isdigit():
        sys.exit("uso: python scripts/gerar_selos_top20.py <ano>")
    feitos = gerar(int(sys.argv[1]))
    print(f"{len(feitos)} selos em {SAIDA.relative_to(RAIZ).as_posix()}")
