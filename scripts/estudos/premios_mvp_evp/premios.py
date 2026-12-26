"""MVP e EVP de cada campeonato do UNIVLR (2a versao, aprovada pelo dono em 15/12/2026).

Regras em docs/premios-individuais.md.
Uso: python -I premios.py [pasta com base.json e chaves.json] [--soma30] [--grava]
Sem pasta, usa a desta pasta (gerada por extrair.js). --soma30 e so para controle:
refaz a nota com o rAAting 3.0 com limites, pela soma dos rounds, como as materias
de antes de 16/11 (a base precisa das colunas de soma, ver converte.js no historico).
--grava escreve mvp e evps no TOURNAMENT_OVERRIDES do app.js, na etapa que decide,
e nunca reescreve um campeonato que ja tem evps: premio aprovado nao muda.
"""
import sys, json, re, collections, bisect, datetime as dt
from pathlib import Path

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
PASTA = Path(ARGS[0]) if ARGS else Path(__file__).resolve().parent
SOMA30 = '--soma30' in sys.argv
B = json.loads((PASTA / 'base.json').read_text(encoding='utf-8'))
CH = json.loads((PASTA / 'chaves.json').read_text(encoding='utf-8'))
EV = {e['id']: e for e in B['eventos']}; J = B['jogadores']; EQ = B['equipes']
M = sorted(B['mapas'], key=lambda m: m['t'])
quando = lambda t: dt.datetime.fromtimestamp(t / 1000, dt.timezone(dt.timedelta(hours=-3)))
nick = lambda p: J[p]['nick'] if p in J else p[:8]
SEM = sorted(B['semanas'], key=lambda s: s['t']); TS = [s['t'] for s in SEM]

# ---------- nota de um conjunto de linhas ----------
_BL = [(0.69080751, 0.1786497375), (1.01149739, 0.23446389), (0.2241625, 0.11087375),
       (-0.3482385, 4.0305735), (0.285871175, 0.08546929), (0.71465847, 0.0765002825)]
def _sub(x, b): return max(.3, min(1.8, 1 + .28 * max(-3, min(3, (x - b[0]) / b[1]))))
def core30(c):
    """calculateRaating3 do raating-core.js de 15/11/2026 (3.0 com limites), sobre colunas somadas."""
    r = c[0]
    if not r: return None
    ekpr, edpr, eadr, ekast, sw, mk, fk, fd, td, trd, ftd, sl, sv = (x / r for x in (c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], c[9], c[10], c[11], c[12], c[13]))
    met = [ekpr + .025 * fk + .015 * td, eadr / 100, mk, sw, (1 - edpr) + .04 * trd - .04 * ftd - .03 * fd - .02 * sl + .015 * sv, ekast]
    u = sum(w * _sub(x, b) for w, x, b in zip((.25, .15, .04, .33, .15, .08), met, _BL)) - 0.008426
    return max(.3, min(1.8, u))
def agrega(linhas):
    """(mapas, rounds, rAAting). Sem limites (3.1) a media por round e a nota da soma (scripts/test_nota_pela_soma.js)."""
    r = sum(l[2] for l in linhas)
    if SOMA30:
        return len(linhas), r, core30([sum(l[12][i] for l in linhas) for i in range(14)])
    return len(linhas), r, (sum(l[2] * l[3] for l in linhas) / r if r else None)
if SOMA30:  # controle de linha unica: o porte do nucleo devolve a nota gravada
    _d = max(abs(core30(l[12]) - l[3]) for m in M for l in m['l'] if l[2])
    assert _d < 1e-9, _d

# ---------- rodada de cada serie (mesma leitura da chave do estudo do Top 20) ----------
SER = collections.OrderedDict()
for m in M: SER.setdefault((m['ev'], m['serie']), []).append(m)
def percorre(x, reg='', out=None):
    out = [] if out is None else out
    if isinstance(x, dict):
        if ('columns' in x or 'stage' in x) and x.get('name'): reg = x['name']
        if isinstance(x.get('matches'), list): out += [(reg, x.get('title') or '', k) for k in x['matches'] if isinstance(k, dict)]
        for k, v in x.items():
            if k != 'matches': percorre(v, reg, out)
    elif isinstance(x, list):
        for v in x: percorre(v, reg, out)
    return out
def decisiva(reg, tit):
    s = (reg + ' ' + tit).lower()
    if 'grupo' in s or 'suíço' in s: return False
    return bool(re.search(r'quartas|semi|final|finais|lugar|rodada de 4 inf|lb 5|lb 6', s)) and not re.search(r'oitavas|rodada de (8|16|32|64)', s)
ROD = {}
for e in dict.fromkeys(k[0] for k in SER):
    par = collections.defaultdict(list)
    for r, t, k in percorre((CH.get(e) or {}).get('bracket') or {}):
        if k.get('a') and k.get('b'): par[frozenset((k['a'], k['b']))].append((r, t))
    ordem = lambda x: 3 if 'grande final' in (x[0] + ' ' + x[1]).lower() or (x[0] + ' ' + x[1]).lower().strip().startswith('final') else 2 if 'inferior' in (x[0] + ' ' + x[1]).lower() else 1
    S = [(k, L) for k, L in SER.items() if k[0] == e]
    for k, L in S:
        c = par.get(frozenset((L[0]['a'], L[0]['b'])), [])
        if c: c.sort(key=ordem); ROD[k] = c.pop(0)
    if e == 'rivvalsgg':
        for i, (k, L) in enumerate(S): ROD[k] = ('', 'Quartas de final' if i < 4 else 'Semifinais' if i < 6 else 'Final')
DECISIVAS_EXTRA = {'alianca-2023-2-playoffs': r'inferior.*rodada [34]', 'alianca-2024-2-playoffs': r'inferior.*rodada [123]', 'cpue-2025': r'lower.*rodada 5',
                   'lbeu-2025-1-split-off-season': r'seguinte|posteriores', 'lbeu-2025-1-split-practice': r'confronto'}
NEQ_EV = {e: len({t for m in M if m['ev'] == e for t in (m['a'], m['b'])}) for e in EV}
def decisivo(m):
    """Quartas em diante; semis em diante em evento de ate 10 equipes."""
    k = (m['ev'], m['serie']); reg, tit = ROD.get(k, ('', '')); rod = (reg + ' ' + tit).lower()
    if m['ev'] in DECISIVAS_EXTRA and re.search(DECISIVAS_EXTRA[m['ev']], rod): return True
    return decisiva(reg, tit) and (NEQ_EV[m['ev']] > 10 or 'quartas' not in rod)

# ---------- campeonatos ----------
# Espelho de CAMPEONATOS_COM_ETAPAS (app.js): etapa que decide, grupos/suico, classificatorias em ordem, paralelas.
# O Pre-JUBS SP virou a primeira etapa do JUBS em 26/12/2026; aqui segue fora da conta, como nos premios aprovados.
COM_ETAPAS = [
 ('alianca-2023-2', 'Copa Aliança 2023.2', 'univava', 'alianca-2023-2-playoffs', ['alianca-2023-2-fase-de-grupos'], ['alianca-2023-2-classificatoria'], []),
 ('alianca-2024-1', 'Copa Aliança 2024.1', 'univava', 'alianca-2024-playoffs', ['alianca-2024-grupos'], ['alianca-2024-classificatoria-1', 'alianca-2024-classificatoria-2'], []),
 ('jubs-2024', 'JUBS 2024 - Brasília', 'jubs', 'jubs-2024-presencial', ['jubs-2024-playoffs-online'], ['jubs-2024-qualify-1', 'jubs-2024-qualify-2'], []),
 ('alianca-2024-2', 'Copa Aliança 2024.2', 'univava', 'alianca-2024-2-playoffs', ['alianca-2024-2-fase-de-grupos'], ['alianca-2024-2-classificatoria'], []),
 ('lbeu-2025-1-split', 'LBEU 2025 - 1º Split', 'univava', 'lbeu-2025-1-split-championship', ['lbeu-2025-1-split-fase-suica'], [], ['lbeu-2025-1-split-off-season', 'lbeu-2025-1-split-practice']),
 ('copa-alianca-2025', 'Copa Aliança 2025', 'univava', 'copa-alianca-2025-playoffs', ['copa-alianca-2025-fase-de-grupos'], [f'copa-alianca-2025-classificatoria-{i}' for i in range(1, 5)], []),
 ('lbeu-2025-2-split', 'LBEU 2025 - 2º Split', 'univava', 'lbeu-2025-2-split-championship', ['lbeu-2025-2-split-fase-suica'], [], ['lbeu-2025-2-split-off-season', 'lbeu-2025-2-split-practice']),
 ('jubs-2025', 'JUBS 2025 - Natal', 'jubs', 'jubs-2025-etapa-presencial', ['jubs-2025-fase-inicial'], [], []),
 ('jubs-2026', 'JUBS 2026 - Goiás', 'jubs', 'jubs-etapa-presencial', ['jubs-fase-inicial'], [], ['jubs-pre-jubs-sp']),
 ('univava', 'UNIVAVÁ 2026', 'univava', 'univava-playoffs', ['univava-fase-de-grupos'], [f'univava-classificatoria-{i}' for i in range(1, 5)], []),
]
EM_ETAPAS = {e for c in COM_ETAPAS for e in [c[3], *c[4], *c[5], *c[6]]}
PARALELAS = {e: c[1] for c in COM_ETAPAS for e in c[6]}
CAMPEAO = {e: next((t for a, t in EV[e]['colocacoes'] if a == '1'), None) for e in EV}
COM_MAPAS = set(SER and {k[0] for k in SER})
SEM_CAMPEAO = sorted(e for e in COM_MAPAS - EM_ETAPAS if not CAMPEAO[e])
CAMPS = [dict(id=c[0], nome=c[1], regra=c[2], decide=c[3], grupos=c[4], classif=c[5], paralela=False) for c in COM_ETAPAS if c[3] in COM_MAPAS]
CAMPS += [dict(id=e, nome=EV[e]['nome'], regra='unica', decide=e, grupos=[], classif=[], paralela=e in PARALELAS)
          for e in COM_MAPAS if (e not in EM_ETAPAS or e in PARALELAS) and CAMPEAO[e]]
CAMPS.sort(key=lambda c: min(m['t'] for m in M if m['ev'] == c['decide']))
for c in CAMPS: c['etapas'] = [c['decide'], *c['grupos'], *c['classif']]

def lb(rng):
    n = re.findall(r'\d+', rng or ''); return int(n[0]) if n else None
def col(e): return {t: a for a, t in EV[e]['colocacoes']}

# ---------- regra Univava (formula aprovada em 14/11/2026, generalizada) ----------
WB = {'Top 4': 1.0, 'Quartas': .85, 'Grupos': .7, 'Class. perto': .5, 'Class. resto': .3}
def faixas_univava(c):
    """Faixa de cada equipe pela colocacao final do campeonato inteiro."""
    f = {}
    for t, a in col(c['decide']).items():
        n = lb(a)
        if n: f[t] = 'Top 4' if n <= 4 else 'Quartas' if n <= 8 else 'Grupos'
    for e in c['grupos']:
        for m in M:
            if m['ev'] == e:
                for t in (m['a'], m['b']): f.setdefault(t, 'Grupos')
    perto = set()
    for e in c['classif']:
        cl = col(e); nq = sum(a == 'Classificado' for a in cl.values())
        perto |= {t for t, a in cl.items() if lb(a) and lb(a) <= 2 * nq}
    for e in c['classif']:
        for m in M:
            if m['ev'] == e:
                for t in (m['a'], m['b']): f.setdefault(t, 'Class. perto' if t in perto else 'Class. resto')
    return f
def queda(rows, faixas):
    """Efeito da faixa do adversario na nota, mesmo time (modelo nota = nivel da equipe + faixa), relativo ao Top 4."""
    teams = {r[0] for r in rows}; a = {t: 1.0 for t in teams}; bb = {b: 0.0 for b in faixas}
    for _ in range(500):
        for t in teams:
            s = n = 0
            for r in rows:
                if r[0] == t: s += (r[2] - bb[r[1]]) * r[3]; n += r[3]
            a[t] = s / n
        for b in faixas:
            s = n = 0
            for r in rows:
                if r[1] == b: s += (r[2] - a[r[0]]) * r[3]; n += r[3]
            bb[b] = s / n if n else 0.0
        z = bb[faixas[0]]
        for b in bb: bb[b] -= z
    return bb
def regra_univava(c):
    f = faixas_univava(c)
    PH = {c['decide']: 1.5, **{e: 1.0 for e in c['grupos']}, **{e: round(.8 - .1 * i, 1) for i, e in enumerate(c['classif'])}}
    mapas = [m for m in M if m['ev'] in PH]
    rows = [(l[1], f[m['b'] if l[1] == m['a'] else m['a']], l[3], l[2]) for m in mapas for l in m['l'] if l[2]]
    Q = queda(rows, [b for b in WB if any(r[1] == b for r in rows)])
    G = collections.defaultdict(lambda: collections.defaultdict(list))
    for m in mapas:
        for l in m['l']: G[l[0]][(m['ev'], f[m['b'] if l[1] == m['a'] else m['a']])].append(l)
    pop = {l[0] for m in mapas if m['ev'] == c['decide'] for l in m['l']}
    D = {}
    for p in pop:
        s = w = 0
        for (e, b), ls in G[p].items():
            n, r, nota = agrega(ls); ww = r * PH[e] * WB[b]; s += ww * (nota - Q[b]); w += ww
        D[p] = s / w
    cl = col(c['decide']); R = lambda t: {1: 100, 2: 80, 3: 60, 4: 60}.get(lb(cl.get(t)), 40 if (lb(cl.get(t)) or 99) <= 8 else 20 if (lb(cl.get(t)) or 99) <= 16 else 0)
    asc = sorted(pop, key=lambda p: D[p]); out = {}
    for i, p in enumerate(asc):
        P = 100 * i / (len(asc) - 1); t = time_na(p, c['decide'])
        out[p] = dict(S=.85 * P + .15 * R(t), P=P, D=D[p], R=R(t), time=t)
    return out, {'Q': Q}

# ---------- regra JUBS (materia de 09/09/2026) ----------
RES_JUBS = {'1': 100, '2': 85, '3': 70, '3-4': 65, '4': 60, '5': 40, '6': 40, '5-6': 40, '5-8': 35, '7': 25, '8': 25, '7-8': 25}
def nota_no_dia(time, t): return SEM[max(0, bisect.bisect_right(TS, t) - 1)]['s'].get(time)
def calendario(evs):
    T = collections.defaultdict(list)
    for m in M:
        if m['ev'] in evs:
            for a, b in ((m['a'], m['b']), (m['b'], m['a'])):
                s = nota_no_dia(b, m['t'])
                if s is not None: T[a].append(s)
    return {t: sum(v) / len(v) for t, v in T.items()}
def percentil(evs, minr):
    P = collections.defaultdict(list)
    for m in M:
        if m['ev'] in evs:
            for l in m['l']: P[l[0]].append(l)
    R = {p: agrega(v) for p, v in P.items()}; q = sorted(r[2] for r in R.values() if r[1] >= minr); n = len(q)
    return {p: 100 * bisect.bisect_left(q, r[2]) / (n - 1) for p, r in R.items() if r[1] >= minr}
def regra_jubs(c):
    fin = [c['decide']]; ini = c['grupos'] + c['classif']
    pf = percentil(fin, min_rounds(fin)); pi = percentil(ini, 50)
    cf, ci = calendario(fin), calendario(ini); cl = col(c['decide']); out = {}
    for p in pf:
        t = time_na(p, c['decide']); F = .7 * cf.get(t, 50) + .3 * ci.get(t, cf.get(t, 50))
        Pi = pi.get(p, pf[p])  # sem amostra na fase inicial: conta o presencial no lugar (a 1a versao dava 0)
        out[p] = dict(S=.60 * pf[p] + .25 * Pi + .10 * F + .05 * RES_JUBS.get(cl.get(t), 10), P=pf[p], Pi=Pi, F=F, time=t)
    return out, {}

# ---------- regra propria: etapa unica (Univava de uma etapa) ----------
WB1 = {'Top 4': 1.0, 'Quartas': .85, 'Resto': .7}
def faixa1(e, t):
    n = lb(col(e).get(t)); return 'Top 4' if n and n <= 4 else 'Quartas' if n and n <= 8 else 'Resto'
UNICAS = [c['decide'] for c in CAMPS if c['regra'] == 'unica']
_rows1 = [((m['ev'], l[1]), faixa1(m['ev'], m['b'] if l[1] == m['a'] else m['a']), l[3], l[2]) for m in M if m['ev'] in UNICAS for l in m['l'] if l[2]]
Q1 = queda(_rows1, list(WB1))  # medida uma vez, com todos os campeonatos de etapa unica juntos
def regra_unica(c):
    e = c['decide']; mapas = [m for m in M if m['ev'] == e]
    G = collections.defaultdict(lambda: collections.defaultdict(list))
    for m in mapas:
        for l in m['l']: G[l[0]][(decisivo(m), faixa1(e, m['b'] if l[1] == m['a'] else m['a']))].append(l)
    pop = [p for p in G if p in elegiveis(c)]
    D = {}
    for p in pop:
        s = w = 0
        for (dec, b), ls in G[p].items():
            n, r, nota = agrega(ls); ww = r * (1.5 if dec else 1.0) * WB1[b]; s += ww * (nota - Q1[b]); w += ww
        D[p] = s / w
    cl = col(e); R = lambda t: {1: 100, 2: 80, 3: 60, 4: 60}.get(lb(cl.get(t)), 40 if (lb(cl.get(t)) or 99) <= 8 else 20 if (lb(cl.get(t)) or 99) <= 16 else 0)
    asc = sorted(pop, key=lambda p: D[p]); out = {}
    for i, p in enumerate(asc):
        P = 100 * i / (len(asc) - 1) if len(asc) > 1 else 100; t = time_na(p, e)
        out[p] = dict(S=.85 * P + .15 * R(t), P=P, D=D[p], R=R(t), time=t)
    return out, {}

# ---------- elegibilidade, quantidade e premios ----------
def time_na(p, e):
    return collections.Counter(l[1] for m in M if m['ev'] == e for l in m['l'] if l[0] == p).most_common(1)[0][0]
def min_rounds(evs):
    """50 rounds, ou um terco de quem mais jogou quando o campeonato e curto (Marica: ninguem chega a 50)."""
    r = collections.Counter()
    for m in M:
        if m['ev'] in evs:
            for l in m['l']: r[l[0]] += l[2]
    return min(50, max(r.values()) / 3)
def elegiveis(c):
    """Fez ao menos metade dos mapas da propria equipe na etapa que decide e tem a amostra minima no campeonato."""
    e = c['decide']; mt = collections.Counter(); mp = collections.Counter(); r = collections.Counter()
    for m in M:
        if m['ev'] == e:
            for t in (m['a'], m['b']): mt[t] += 1
            for l in m['l']: mp[(l[0], l[1])] += 1
        if m['ev'] in c['etapas']:
            for l in m['l']: r[l[0]] += l[2]
    minr = min_rounds(c['etapas'])
    return {p for (p, t), n in mp.items() if 2 * n >= mt[t] and r[p] >= minr}
EVPS_TIER = {'S': 6, 'A': 5, 'B': 4, 'C': 3, 'D': 2, '': 3}
def quantos_evps(c):
    evs = [c['decide'], *c['grupos']]; n = len({t for m in M if m['ev'] in evs for t in (m['a'], m['b'])})
    return min(EVPS_TIER[EV[c['decide']]['tier']], n // 2), n
def nota_campeonato(p, c):
    return agrega([l for m in M if m['ev'] in c['etapas'] for l in m['l'] if l[0] == p])
def premios(c):
    S, extra = {'univava': regra_univava, 'jubs': regra_jubs, 'unica': regra_unica}[c['regra']](c)
    el = elegiveis(c); ordem = sorted((p for p in S if p in el), key=lambda p: -S[p]['S'])
    oficial = EV[c['decide']].get('mvp') or None
    camp = CAMPEAO[c['decide']]
    mvp = oficial or next((p for p in ordem if S[p]['time'] == camp), None)
    n, neq = quantos_evps(c)
    # EVP pede constancia: um terco dos mapas de quem mais jogou (regra da 1a versao) e rAAting 1,00 no campeonato
    notas = {p: nota_campeonato(p, c) for p in ordem}; mmin = max(v[0] for v in notas.values()) / 3
    evps = [p for p in ordem if p != mvp and notas[p][0] >= mmin and notas[p][2] >= 1.0][:n]
    if c['paralela']: mvp, evps = None, []  # decisao do dono em 15/12/2026: etapa paralela nao premia
    return dict(c=c, S=S, ordem=ordem, mvp=mvp, oficial=bool(oficial), evps=evps, n_evps=n, n_equipes=neq, extra=extra)

# ---------- gravacao no app.js ----------
def _bloco(txt, e):
    m = re.search(r'^  "?' + re.escape(e) + r'"?: \{(?=\r?$)', txt, re.M)
    assert m, f'sem override para {e}'
    fim = txt.index('\n  }', m.end())
    return m, fim

def grava(resultados, app_js, nick=nick):
    """Escreve mvp e evps de cada resultado no override da etapa que decide. Devolve quantas gravou."""
    bruto = Path(app_js).read_bytes().decode('utf-8'); nl = '\r\n' if '\r\n' in bruto else '\n'
    gravadas = 0
    for r in resultados:
        e = r['c']['decide']; m, fim = _bloco(bruto, e); corpo = bruto[m.end():fim]
        if '\n    evps:' in corpo: continue
        evps = nl.join(f'      "{p}", // {nick(p)}' for p in r['evps'])
        novo = f'{nl}    evps: [{nl}{evps}{nl}    ],'
        mv = re.search(r'\n    mvp: "([^"]*)",', corpo)
        if mv:
            assert mv.group(1) == r['mvp'], f'{e}: mvp gravado difere da conta'
            pos = m.end() + mv.end()
        else:
            pos = m.end(); novo = f'{nl}    mvp: "{r["mvp"]}",' + novo
        bruto = bruto[:pos] + novo + bruto[pos:]; gravadas += 1
    Path(app_js).write_bytes(bruto.encode('utf-8'))
    # Autoconferencia: todo premiado tem mvp e evps no bloco, e o MVP nao e EVP do mesmo campeonato.
    for r in resultados:
        m, fim = _bloco(bruto, r['c']['decide']); corpo = bruto[m.end():fim]
        mv = re.search(r'\n    mvp: "([^"]*)",', corpo); ev = re.search(r'\n    evps: \[(.*?)\n    \],', corpo, re.S)
        assert mv and ev, f"{r['c']['decide']}: sem mvp ou evps depois de gravar"
        assert mv.group(1) not in re.findall(r'"([^"]+)"', ev.group(1)), f"{r['c']['decide']}: MVP tambem e EVP"
    return gravadas

if __name__ == '__main__':
    print('Q das etapas unicas:', {b: round(v, 3) for b, v in Q1.items()}, '| sem campeao no site:', SEM_CAMPEAO)
    for c in CAMPS:
        x = premios(c)
        print(f"{c['nome'][:30]:30} {c['regra']:7} MVP {nick(x['mvp']) if x['mvp'] else '-':14} EVPs({x['n_evps']}) " + ', '.join(nick(p) for p in x['evps']))
    if '--grava' in sys.argv:
        premiados = [x for x in map(premios, CAMPS) if x['mvp']]
        app = Path(__file__).resolve().parents[3] / 'app.js'
        print(f"{grava(premiados, app)} etapas gravadas; {len(premiados)} campeonatos premiados, {sum(len(x['evps']) for x in premiados)} EVPs")
