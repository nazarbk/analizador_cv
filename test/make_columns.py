# Genera CV en PDF con maquetaciones a columnas (y dos de control a una columna) para test/columns.mjs.
# Cada caso guarda también el orden de lectura esperado en test/files/columns/<caso>.json.
import json, os
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

D = 'test/files/columns'
os.makedirs(D, exist_ok=True)
W, H = A4

SIDE = ['CONTACTO', 'ana.ruiz.lopez@email.com', '+34 611 222 333', 'Sevilla, España', 'HABILIDADES', 'Python y SQL', 'Power BI', 'Excel avanzado',
        'Git y GitHub', 'IDIOMAS', 'Inglés C1', 'Francés B1', 'CERTIFICADOS', 'PL-300 Power BI Data Analyst']
MAIN = ['PERFIL', 'Analista de datos con 6 años de experiencia en retail y logística.', 'Automatizo informes y reduzco tiempos de cierre.',
        'EXPERIENCIA', 'Analista de Datos Senior, Grupo Logístico Sur', '03/2022 - Actualidad', '• Automaticé 40 informes semanales y ahorré 15 horas al mes.',
        '• Diseñé el cuadro de mando de ventas para 120 tiendas.', 'Analista de Datos, Retail Andalucía S.A.', '01/2019 - 02/2022',
        '• Limpié y unifiqué datos de 3 ERP en un único almacén.', '• Reduje un 30 % los errores de inventario con alertas en SQL.',
        'FORMACIÓN', 'Grado en Estadística, Universidad de Sevilla', '2014 - 2018']
HEAD = ['Ana Ruiz López', 'Analista de Datos']


def draw(name, side_x, main_x, header_x=None, size=9.5, lead=14, side_first=True, header=True, gutter_note=''):
    c = canvas.Canvas(f'{D}/{name}.pdf', pagesize=A4)
    y = H - 50
    expected = []
    if header:
        c.setFont('Helvetica-Bold', 18); c.drawString(header_x if header_x is not None else 40, y, HEAD[0]); y -= 22
        c.setFont('Helvetica', 11); c.drawString(header_x if header_x is not None else 40, y, HEAD[1]); y -= 30
        expected.append(HEAD)
    top = y
    for col, x in ((SIDE, side_x), (MAIN, main_x)):
        yy = top
        for l in col:
            c.setFont('Helvetica-Bold' if l.isupper() else 'Helvetica', size); c.drawString(x, yy, l); yy -= lead
    c.save()
    cols = [SIDE, MAIN] if side_first else [MAIN, SIDE]
    expected += cols
    json.dump({'columns': True, 'blocks': expected, 'note': gutter_note}, open(f'{D}/{name}.json', 'w'), ensure_ascii=False)


# 1) Canva: cabecera a todo el ancho y barra lateral izquierda con separación estrecha (~14 pt)
draw('canva-estrecha', 40, 200, gutter_note='barra de 160 pt, la columna principal empieza a 200')
# 2) Barra lateral a la derecha
draw('barra-derecha', 410, 40, side_first=False)
# 2b) Separación mínima: la línea más larga de la barra queda a ~12 pt de la columna principal
draw('muy-estrecha', 40, 180)
# 3) Dos columnas iguales muy juntas
draw('dos-iguales', 40, 300)
# 4) Sin cabecera a todo el ancho (el nombre va en la columna principal)
c = canvas.Canvas(f'{D}/sin-cabecera.pdf', pagesize=A4)
for col, x, first in ((SIDE, 40, None), (HEAD + MAIN, 210, True)):
    y = H - 60
    for l in col:
        big = l == HEAD[0]
        c.setFont('Helvetica-Bold' if big or l.isupper() else 'Helvetica', 18 if big else 9.5); c.drawString(x, y, l); y -= 24 if big else 14
c.save()
json.dump({'columns': True, 'blocks': [HEAD + MAIN, SIDE]}, open(f'{D}/sin-cabecera.json', 'w'), ensure_ascii=False)

# Controles a una columna: no deben detectarse columnas
# 5) Fechas a la derecha en la misma línea que el puesto
c = canvas.Canvas(f'{D}/una-columna-fechas.pdf', pagesize=A4); y = H - 50
for l in HEAD + MAIN + SIDE:
    c.setFont('Helvetica', 10)
    if ' - ' in l and l[:2].isdigit():
        c.drawRightString(W - 40, y + 14, l); continue
    c.drawString(40, y, l); y -= 14
c.save()
json.dump({'columns': False}, open(f'{D}/una-columna-fechas.json', 'w'))
# 6) Línea de tiempo: fechas en una columna estrecha a la izquierda y el texto a la derecha
c = canvas.Canvas(f'{D}/linea-tiempo.pdf', pagesize=A4); y = H - 50
for l in HEAD + MAIN:
    c.setFont('Helvetica', 10)
    if ' - ' in l and l[:2].isdigit(): c.drawString(40, y, l)
    else: c.drawString(150, y, l); y -= 14
c.save()
json.dump({'columns': False}, open(f'{D}/linea-tiempo.json', 'w'))
print('ok', sorted(os.listdir(D)))
