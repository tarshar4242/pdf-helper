# 把 PDF.js、pdf-lib 與畫面打包成單一 HTML（離線可用）
# 用法：npm ci --ignore-scripts && python3 build.py
import pathlib as pl, base64, json, html
P = pl.Path
N = P('node_modules')
b = lambda p: base64.b64encode(p.read_bytes()).decode()
pdf = N / 'pdfjs-dist'
d = {p.name: b(p) for sub in ['cmaps', 'standard_fonts', 'wasm'] for p in (pdf / sub).glob('*')
     if p.suffix in ['.bcmap', '.ttf', '.pfb', '.wasm']}
for name, path in [('pdf', 'pdfjs-dist/legacy/build/pdf.min.mjs'),
                   ('pw', 'pdfjs-dist/legacy/build/pdf.worker.min.mjs'),
                   ('lib', 'pdf-lib/dist/pdf-lib.esm.min.js')]:
    d[name] = b(N / path)
lic = ['PDF.js — Apache License 2.0 (Mozilla)', 'pdf-lib — MIT License (Andrew Dillon)']
for p in sorted(list((pdf).glob('LICENSE*')) + list((pdf / 'wasm').glob('LICENSE*')) + list((N / 'pdf-lib').glob('LICENSE*'))):
    lic.append('==== ' + str(p.relative_to(N)) + '\n' + p.read_text(errors='replace'))
out = P('template.html').read_text().replace('/*DATA*/', json.dumps(d)) \
    .replace('/*APP*/', P('app.js').read_text()).replace('NOTICES', html.escape('\n\n'.join(lic)))
P('PDF小幫手.html').write_text(out)
print('PDF小幫手.html', round(len(out.encode()) / 1e6, 1), 'MB')
