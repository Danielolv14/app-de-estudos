# Monta capa.html com fontes e imagens embutidas (data URI). Uso: python montar.py <raiz do app> <pasta prints> <saida>
import base64, sys, pathlib
raiz, prints, saida = map(pathlib.Path, sys.argv[1:4])
def uri(p, mime):
    return f"data:{mime};base64," + base64.b64encode(p.read_bytes()).decode()
fonte = uri(raiz/'node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2', 'font/woff2')
mono = uri(raiz/'node_modules/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2', 'font/woff2')
icone = uri(raiz/'resources/icone.png', 'image/png')
foco = uri(prints/'foco.png', 'image/png')
mini = uri(prints/'mini.png', 'image/png')
html = pathlib.Path(__file__).with_name('modelo.html').read_text(encoding='utf-8')
for k, v in {'{{FONTE}}': fonte, '{{MONO}}': mono, '{{ICONE}}': icone, '{{FOCO}}': foco, '{{MINI}}': mini}.items():
    html = html.replace(k, v)
saida.write_text(html, encoding='utf-8')
print('ok', len(html))
