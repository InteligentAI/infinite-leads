# Prueba: qué trae Overture Maps (tema «places») en Granada y Baleares, comparado con OpenStreetMap.
# Solo lee datos abiertos. Deja un resumen en salida/ (la rama «datos»).
import duckdb, json, os, re, time, urllib.parse, urllib.request, traceback
os.makedirs('salida', exist_ok=True)
log = open('salida/registro.txt', 'w')
def di(*a): print(*a); print(*a, file=log, flush=True)
def baja(u, data=None, t=120):
    r = urllib.request.Request(u, data=data, headers={'User-Agent': 'InfiniteLeads/1.0 (+https://infiniteleads.es/)'})
    return urllib.request.urlopen(r, timeout=t).read().decode()
try:
    x = baja('https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/?list-type=2&prefix=release/&delimiter=/')
    rel = sorted(re.findall(r'<Prefix>release/(\d{4}-\d\d-\d\d\.\d+)/</Prefix>', x))[-1]; di('version', rel)
    c = duckdb.connect('/tmp/d.db'); c.execute("install httpfs; load httpfs; set s3_region='us-west-2'; set preserve_insertion_order=false")
    src = f"read_parquet('s3://overturemaps-us-west-2/release/{rel}/theme=places/type=place/*')"
    di('columnas', [(r[0], str(r[1])[:160]) for r in c.execute(f'describe select * from {src}').fetchall()])
    t = time.time()
    c.execute(f"""create table p as select id, names.primary as nombre, taxonomy.primary as cat, taxonomy.hierarchy as jer, basic_category as bas, confidence as conf, operating_status as estado,
      phones[1] as tel, websites[1] as web, emails[1] as mail, addresses[1].freeform as dir, addresses[1].locality as loc, addresses[1].postcode as cp, addresses[1].country as pais, sources[1].dataset as fuente,
      (bbox.xmin+bbox.xmax)/2 as lon, (bbox.ymin+bbox.ymax)/2 as lat,
      case when bbox.xmin < 0 then 'Granada' else 'Baleares' end as zona
      from {src} where ((bbox.xmin between -4.35 and -2.2 and bbox.ymin between 36.65 and 38.1) or (bbox.xmin between 1.1 and 4.4 and bbox.ymin between 38.6 and 40.15))""")
    di('descarga', round(time.time()-t), 's')
    c.execute("delete from p where (pais is not null and pais <> 'ES') or nombre is null")
    for q in ("select zona, count(*) n, count(tel) tel, count(web) web, count(mail) mail, count(dir) dir, count(*) filter (conf>=0.5) c50, count(tel) filter (conf>=0.5) tel50, count(*) filter (conf>=0.7) c70, count(tel) filter (conf>=0.7) tel70, count(*) filter (conf>=0.9) c90 from p group by 1",
              "select estado, count(*) from p group by 1", "select fuente, count(*), count(tel) from p group by 1 order by 2 desc",
              "select round(conf,1) c, count(*) from p group by 1 order by 1"):
        r = c.execute(q); di([d[0] for d in r.description]); [di(z) for z in r.fetchall()]
    c.execute("copy (select cat, any_value(array_to_string(jer,' > ')) jer, any_value(bas) bas, count(*) n, count(tel) tel, any_value(nombre) ej from p group by 1 order by n desc) to 'salida/categorias.csv' (header)")
    c.execute("copy (select nombre, cat, conf, tel, web, mail, dir, loc, cp, fuente, zona from p using sample 300) to 'salida/muestra.csv' (header)")
    # --- OpenStreetMap en los mismos círculos ---
    html = open('app/index.html').read(); tags = sorted({tuple(s.split('=')) for g in re.findall(r"'([a-z_]+=[a-z_|=]+)'\]", html) for s in g.split('|')})
    by = {}
    for k, v in tags: by.setdefault(k, set()).add(v)
    res = []
    for nom, la, lo, r in (('Granada centro', 37.1765, -3.5979, 3000), ('Motril', 36.7507, -3.5179, 3000), ('Palma centro', 39.5696, 2.6502, 3000), ('Ibiza', 38.9067, 1.4206, 3000), ('Inca', 39.7211, 2.9109, 3000), ('Santa Fe', 37.1899, -3.7189, 3000)):
        q = '[out:json][timeout:90];(' + ''.join(f'nwr["{k}"~"^({"|".join(sorted(v))})$"]["name"](around:{r},{la},{lo});' for k, v in by.items()) + ');out tags center;'
        els = None
        for u in ('https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'):
            try: els = json.loads(baja(u, ('data=' + urllib.parse.quote(q)).encode(), 120))['elements']; break
            except Exception as e: di('osm', u, repr(e)[:120])
        d = f"6371000*2*asin(sqrt(pow(sin(radians(lat-{la})/2),2)+cos(radians({la}))*cos(radians(lat))*pow(sin(radians(lon-({lo}))/2),2)))"
        ov = c.execute(f"select count(*), count(tel), count(*) filter (conf>=0.5), count(tel) filter (conf>=0.5), count(*) filter (conf>=0.7), count(tel) filter (conf>=0.7), count(mail) filter (conf>=0.5), count(web) filter (conf>=0.5) from p where {d} <= {r}").fetchone()
        tel = lambda e: any(k in e.get('tags', {}) for k in ('phone', 'contact:phone', 'contact:mobile'))
        res.append({'zona': nom, 'osm': len(els) if els is not None else None, 'osm_tel': sum(map(tel, els)) if els is not None else None, 'ov': ov[0], 'ov_tel': ov[1], 'ov50': ov[2], 'ov50_tel': ov[3], 'ov70': ov[4], 'ov70_tel': ov[5], 'ov50_mail': ov[6], 'ov50_web': ov[7]}); di(res[-1])
    json.dump({'version': rel, 'zonas': res}, open('salida/resumen.json', 'w'), ensure_ascii=False, indent=1)
except Exception: di(traceback.format_exc())
