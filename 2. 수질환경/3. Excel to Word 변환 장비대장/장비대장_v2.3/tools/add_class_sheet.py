# 검토 파일의 대·중·소분류를 통합본의 새 '장비분류' 시트로 옮긴 새 파일을 만든다(원본 보존).
# 사용(통합본 폴더에서): python "장비대장_v2.3/tools/add_class_sheet.py"
import zipfile, re, openpyxl
from xml.sax.saxutils import escape
SRC = '20261203_장비관리대장 통합.xlsx'
REVIEW = '장비분류_검토용_2026-12-03.xlsx'
DST = '20261203_장비관리대장 통합_v2.3.xlsx'
MEMO = {'04-장비-102': '등록 분류번호가 품명과 다름(냉난방기). 등록번호는 그대로 사용',
        '04-장비-103': '등록 분류번호가 품명과 다름(열펌프). 등록번호는 그대로 사용',
        '04-장비-104': '등록 분류번호가 품명과 다름(pH측정기). 등록번호는 그대로 사용'}
ws = openpyxl.load_workbook(REVIEW, data_only=True)['분류검토']
H = [c.value for c in ws[1]]
rows, seen = [['관리번호', '장비명(참고)', '대분류', '중분류', '소분류', '확인메모']], {}
for r in ws.iter_rows(min_row=2, values_only=True):
    d = dict(zip(H, r))
    no = d.get('관리번호')
    if not no:
        continue
    v = [d['대분류'], d['중분류'], d['소분류']]
    if no in seen:
        assert seen[no] == v, f'같은 관리번호의 분류가 다릅니다: {no}'
        continue
    seen[no] = v
    rows.append([no, d['물품명'], *v, MEMO.get(no, '')])
z = zipfile.ZipFile(SRC)
wb = z.read('xl/workbook.xml').decode()
rels = z.read('xl/_rels/workbook.xml.rels').decode()
ct = z.read('[Content_Types].xml').decode()
assert 'name="장비분류"' not in wb
n = 1
while f'xl/worksheets/sheet{n}.xml' in z.namelist():
    n += 1
rn = 1
while f'Id="rId{rn}"' in rels:
    rn += 1
sid = max(map(int, re.findall(r'sheetId="(\d+)"', wb))) + 1
body = ''.join(f'<row r="{i}">' + ''.join(f'<c r="{"ABCDEF"[j]}{i}" t="inlineStr"><is><t>{escape(str(v or ""))}</t></is></c>' for j, v in enumerate(r)) + '</row>'
               for i, r in enumerate(rows, 1))
cols = ''.join(f'<col min="{i}" max="{i}" width="{w}" customWidth="1"/>' for i, w in enumerate([15, 34, 15, 22, 36, 60], 1))
sheet = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
         f'<dimension ref="A1:F{len(rows)}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
         f'<sheetFormatPr defaultRowHeight="16.5"/><cols>{cols}</cols><sheetData>{body}</sheetData><autoFilter ref="A1:F{len(rows)}"/></worksheet>')
wb = wb.replace('</sheets>', f'<sheet name="장비분류" sheetId="{sid}" r:id="rId{rn}"/></sheets>')
rels = rels.replace('</Relationships>', f'<Relationship Id="rId{rn}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{n}.xml"/></Relationships>')
ct = ct.replace('</Types>', f'<Override PartName="/xl/worksheets/sheet{n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
new = {'xl/workbook.xml': wb, 'xl/_rels/workbook.xml.rels': rels, '[Content_Types].xml': ct}
with zipfile.ZipFile(DST, 'w', zipfile.ZIP_DEFLATED) as o:
    for i in z.infolist():
        o.writestr(i, new[i.filename].encode() if i.filename in new else z.read(i.filename))
    o.writestr(f'xl/worksheets/sheet{n}.xml', sheet.encode())
openpyxl.load_workbook(DST)
print('장비분류', len(rows) - 1, '건 →', DST)
