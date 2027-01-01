# Prepara los datos abiertos de empresas de España (Overture Maps, tema «places») para el buscador de la app.
# Salida (rama «datos»): e/<lat*10>_<lon*10>_<grupo>.json con filas
#   [nombre, lat, lon, [sectores], teléfono, web, email, dirección, fiable(1/0)]  e indice.json
import duckdb, json, math, os, re, time, unicodedata, urllib.request, subprocess, sys
from collections import Counter, defaultdict
sys.path.insert(0, 'datos'); from sectores import SECTORES, FUERA
OUT = 'salida'; os.makedirs(OUT + '/e', exist_ok=True); T0 = time.time()
def di(*a): print(f'[{time.time()-T0:6.0f}s]', *a, flush=True)
# Sectores y grupos, en el mismo orden que la app
G = json.loads(subprocess.check_output(['node', '-e', r"const h=require('fs').readFileSync('app/index.html','utf8');const a=h.indexOf('const G = {');const b=h.indexOf('\n};',a);const G=eval('('+h.slice(a+10,b+2)+')');console.log(JSON.stringify(Object.entries(G).map(([g,l])=>[g,l.map(x=>x[0])])))"]))
NOM = [n for _, l in G for n in l]; GRUPO = [i for i, (_, l) in enumerate(G) for _ in l]; ID = {n: i for i, n in enumerate(NOM)}
mal = [s for s in SECTORES if s not in ID]; assert not mal, mal
di('sectores sin datos ampliados:', [n for n in NOM if n not in SECTORES])
CAT = defaultdict(list)
for s, cs in SECTORES.items():
    for c in cs.split(): CAT[c].append(ID[s])
def sectores(jer):
    for c in reversed(jer or []):
        if c in FUERA: return []
        if c in CAT: return CAT[c]
    return []
x = urllib.request.urlopen('https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/?list-type=2&prefix=release/&delimiter=/', timeout=60).read().decode()
rel = sorted(re.findall(r'<Prefix>release/(\d{4}-\d\d-\d\d\.\d+)/</Prefix>', x))[-1]; di('versión', rel)
c = duckdb.connect('/tmp/d.db'); c.execute("install httpfs; load httpfs; set s3_region='us-west-2'; set preserve_insertion_order=false")
c.execute(f"""create table p as select names.primary nombre, taxonomy.hierarchy jer, confidence conf, phones[1] tel, websites[1] web, emails[1] mail,
  addresses[1].freeform dir, addresses[1].locality loc, addresses[1].postcode cp, (bbox.xmin+bbox.xmax)/2 lon, (bbox.ymin+bbox.ymax)/2 lat
  from read_parquet('s3://overturemaps-us-west-2/release/{rel}/theme=places/type=place/*')
  where bbox.xmin between -18.4 and 4.6 and bbox.ymin between 27.4 and 44.0 and addresses[1].country = 'ES' and names.primary is not null and taxonomy.primary is not null
    and confidence >= 0.45 and coalesce(operating_status, 'open') = 'open'""")
di('empresas de España', c.execute('select count(*) from p').fetchone()[0])
jers = {tuple(j[0]): sectores(j[0]) for j in c.execute('select distinct jer from p').fetchall() if j[0]}

def norm(s): return ''.join(ch for ch in unicodedata.normalize('NFD', (s or '').lower()) if unicodedata.category(ch) != 'Mn')
GEN = set('de del la el los las y e i en a s sl slu sa sll sc cb l u the and restaurante restaurant bar cafeteria cafe hotel hostal clinica dental farmacia taller talleres panaderia peluqueria peluqueros ferreteria asesoria abogados abogado gimnasio supermercado inmobiliaria centro grupo tienda pub pizzeria optica autoescuela academia colegio sociedad limitada empresa servicios ca can es sa els'.split())
def toks(n): return frozenset(t for t in re.split(r'[^a-z0-9ñ]+', norm(n)) if len(t) > 1 and t not in GEN)
def metros(a, b): return math.hypot((a[1]-b[1])*111320, (a[2]-b[2])*111320*math.cos(math.radians(a[1])))
def telefono(t):
    d = re.sub(r'\D', '', t or ''); d = d[4:] if d.startswith('0034') else d[2:] if d.startswith('34') and len(d) == 11 else d
    return d if len(d) == 9 and d[0] in '6789' else ('+' + d if t and t.startswith('+') and not t.startswith('+34') and len(d) > 8 else '')
def web(w):
    w = re.sub(r'^https?://(www\.)?', '', (w or '').strip()); w = re.split(r'[?#]', w)[0].rstrip('/')
    return w if '.' in w and len(w) < 90 and ' ' not in w else ''
def mismo(a, b, ta, tb):
    if metros(a, b) > 150: return False
    sec = bool(set(a[3]) & set(b[3])); tel = a[4] and a[4] == b[4]
    nom = (ta == tb and ta) or (not ta and not tb and norm(a[0]) == norm(b[0])) or (ta and tb and (ta <= tb or tb <= ta))
    if tel: return bool(sec or nom)
    if not (sec and nom): return False
    return not (a[4] and b[4]) or ta == tb
tot = Counter(); celdas = defaultdict(set); tam = 0; porsec = Counter()
def cierra(cel, filas):
    global tam
    filas.sort(key=lambda f: (-f[8], -bool(f[4]), -bool(f[5]))); buenas = []; idx = defaultdict(list)
    for f in filas:
        t = toks(f[0]); ks = [('t', f[4])] if f[4] else []
        ks += [(w, int(f[1]*400)+i, int(f[2]*400)+j) for w in (t or [norm(f[0])]) for i in (-1, 0, 1) for j in (-1, 0, 1)]
        dup = next((g for k in ks for g in idx.get(k if k[0] == 't' and len(k) == 2 else k, ()) if mismo(f, g[0], t, g[1])), None)
        if dup:
            g = dup[0]; tot['repetidas'] += 1
            for i in (4, 5, 6, 7): g[i] = g[i] or f[i]
            g[3] = sorted(set(g[3]) | set(f[3])) if len(g[3]) < 3 else g[3]; g[8] = max(g[8], f[8]); continue
        r = (f, t); buenas.append(f)
        if f[4]: idx[('t', f[4])].append(r)
        for w in (t or [norm(f[0])]): idx[(w, int(f[1]*400), int(f[2]*400))].append(r)
    gr = defaultdict(list)
    for f in buenas:
        f[8] = 1 if f[8] >= .6 else 0; tot['n'] += 1; tot['tel'] += bool(f[4]); tot['web'] += bool(f[5]); tot['mail'] += bool(f[6]); tot['fiables'] += f[8]
        for s in f[3]: porsec[s] += 1
        for g in {GRUPO[s] for s in f[3]}: gr[g].append(f)
    for g, l in gr.items():
        n = f'{cel[0]}_{cel[1]}_{g}'; celdas[g].add(f'{cel[0]}_{cel[1]}')
        d = json.dumps(l, ensure_ascii=False, separators=(',', ':')); tam += len(d); open(f'{OUT}/e/{n}.json', 'w').write(d)
q = c.execute("select floor(lat*10)::int a, floor(lon*10)::int b, nombre, lat, lon, jer, conf, tel, web, mail, dir, loc, cp from p order by a, b"); cel, filas = None, []
while True:
    bl = q.fetchmany(50000)
    if not bl: break
    for a, b, nombre, lat, lon, jer, conf, tel, w, mail, dr, loc, cp in bl:
        s = jers.get(tuple(jer or ()), [])
        if not s: tot['sin sector'] += 1; continue
        if (a, b) != cel:
            if filas: cierra(cel, filas)
            cel, filas = (a, b), []
        dr = re.sub(r'\s+', ' ', dr or '').strip(' ,'); lugar = ' '.join(z for z in (cp, loc) if z)
        mail = (mail or '').strip().lower(); mail = mail if re.fullmatch(r'[^@\s]+@[^@\s]+\.[a-z]{2,}', mail) else ''
        filas.append([re.sub(r'\s+', ' ', nombre).strip()[:90], round(lat, 5), round(lon, 5), list(s), telefono(tel), web(w), mail, ', '.join(z for z in (dr, lugar) if z)[:120], conf])
if filas: cierra(cel, filas)
di(dict(tot)); di('tamaño', round(tam/1e6), 'MB,', sum(map(len, celdas.values())), 'archivos')
assert tot['n'] > 500000, 'Salen muy pocas empresas: no se publica'
json.dump({'version': rel, 'sectores': NOM, 'grupos': GRUPO, 'total': tot['n'], 'tel': tot['tel'], 'celdas': {g: sorted(v) for g, v in celdas.items()}}, open(OUT + '/indice.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump({'version': rel, 'totales': dict(tot), 'MB': round(tam/1e6), 'por_sector': {NOM[i]: n for i, n in porsec.most_common()}}, open(OUT + '/resumen.json', 'w'), ensure_ascii=False, indent=1)
open(OUT + '/README.md', 'w').write(f'''# Datos abiertos de empresas de España

Preparados por Infinite Leads a partir de **Overture Maps**, tema «places», versión {rel}. Se han elegido las empresas de España, unido repetidas y resumido campos.

Overture Maps Foundation, overturemaps.org. Datos de Meta, BrightQuery, Microsoft, Uberall, PinMeTo, DAC, OpenTravel y Krick, con licencia [CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/); AllThePlaces, CC0 1.0; y Foursquare Open Source Places, Copyright 2024 Foursquare Labs, Inc., con licencia [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0).

¿Es tu negocio y quieres corregirlo o que no aparezca? Escribe a info@infiniteleads.es.
''')
