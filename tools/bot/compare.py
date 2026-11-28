"""Compara dos ejecuciones de la suite: métricas y diferencia visual de capturas.
Uso: python3 tools/bot/compare.py ANTES DESPUES SALIDA.json"""
import json, sys, os, glob
from PIL import Image, ImageChops
import numpy as np
a, b, out = sys.argv[1:4]
sa = json.load(open(os.path.join(a, 'summary.json'))); sb = json.load(open(os.path.join(b, 'summary.json')))
res = {'antes': sa['totals'], 'despues': sb['totals'], 'metricas': {}, 'visual': [], 'veredicto': ''}
better, worse = 0, 0
rules = {'crashed': -1, 'stuck': -1, 'uniqueErrors': -1, 'avgPctContinuar': -1, 'avgPctDecision': 1, 'avgScenes': 1}
for k, sign in rules.items():
    d = round(sb['totals'][k] - sa['totals'][k], 3); res['metricas'][k] = d
    if d * sign > 0: better += 1
    elif d * sign < 0: worse += 1
for name in ['00_menu.png', 'final.png']:
    pa = glob.glob(os.path.join(a, '*', name)); pb = glob.glob(os.path.join(b, '*', name))
    if pa and pb:
        ia, ib = Image.open(pa[0]).convert('RGB'), Image.open(pb[0]).convert('RGB')
        if ia.size != ib.size: ib = ib.resize(ia.size)
        diff = np.asarray(ImageChops.difference(ia, ib)).astype(float).mean() / 255
        res['visual'].append({'captura': name, 'cambio_medio_pct': round(diff * 100, 2)})
        ImageChops.difference(ia, ib).point(lambda v: min(255, v * 4)).save(out.replace('.json', f'_diff_{name}'))
res['veredicto'] = 'mejora' if better > worse else 'empeora' if worse > better else 'sin cambio claro'
json.dump(res, open(out, 'w'), indent=2, ensure_ascii=False); print(res['veredicto'], res['metricas'])
