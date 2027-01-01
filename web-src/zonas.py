"""Mapa de zonas para calcular desplazamientos: app/zonas.json.
Uso: python3 web-src/zonas.py CARPETA   (una copia de la rama «datos»)
Cuenta los negocios de calle (hostelería, comercio, belleza y salud) en celdas de 0,005° y su entorno 3x3 (unos 1,7 x 1,3 km).
2 = centro (900 o más), 1 = ciudad (400 o más); lo demás no se guarda. Los polígonos quedan fuera porque casi no tienen negocio de calle."""
import json, math, sys
from collections import Counter, defaultdict
from pathlib import Path
c = Counter(); vistos = set()
for g in '0123':
    for f in Path(sys.argv[1], 'e').glob(f'*_{g}.json'):
        for x in json.loads(f.read_text()):
            k = (x[0], x[1], x[2])
            if k not in vistos: vistos.add(k); c[math.floor(x[1] * 200), math.floor(x[2] * 200)] += 1
celdas = {(i + a, j + b) for i, j in c for a in (-1, 0, 1) for b in (-1, 0, 1)}; filas = defaultdict(dict); tot = Counter()
for i, j in celdas:
    n = sum(c[i + a, j + b] for a in (-1, 0, 1) for b in (-1, 0, 1)); z = 2 if n >= 900 else 1 if n >= 400 else 0
    if z: filas[i][j] = z; tot[z] += 1
# por fila: tramos seguidos [columna, cuántas, zona]
out = {}
for i in sorted(filas):
    r = []
    for j in sorted(filas[i]):
        if r and r[-1][0] + r[-1][1] == j and r[-1][2] == filas[i][j]: r[-1][1] += 1
        else: r.append([j, 1, filas[i][j]])
    out[i] = r
p = Path(__file__).resolve().parent.parent / 'app/zonas.json'; p.write_text(json.dumps(out, separators=(',', ':'))); print(tot, p.stat().st_size)
