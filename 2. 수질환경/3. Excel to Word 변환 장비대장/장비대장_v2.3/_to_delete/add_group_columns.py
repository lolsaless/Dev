# 원본은 두고, 장비대장 끝(AG·AH)에 '분류용번호'·'분류메모' 칸만 더한 새 파일을 만든다 (2026-12-03 1회용)
# 사용: 통합본이 있는 폴더에서  python "장비대장_v2.2/tools/add_group_columns.py"
import zipfile, re, openpyxl
src = '20261203_장비관리대장 통합.xlsx'
dst = '20261203_장비관리대장 통합_분류추가.xlsx'
fix = {'04-장비-102': 41115603, '04-장비-103': 41115406, '04-장비-104': 41103202}   # 추정값
memo = '최초 등록 번호가 품명과 다름(등록번호 수정 불가). 분류용번호는 추정값 - 확인 필요'
z = zipfile.ZipFile(src)
wb = z.read('xl/workbook.xml').decode()
rels = z.read('xl/_rels/workbook.xml.rels').decode()
rid = re.search(r'<sheet name="장비대장"[^>]*r:id="([^"]+)"', wb)[1]
tag = [t for t in re.findall(r'<Relationship [^>]*>', rels) if f'Id="{rid}"' in t][0]
path = 'xl/' + re.search(r'Target="/?(?:xl/)?([^"]+)"', tag)[1]
x = z.read(path).decode()
ws = openpyxl.load_workbook(src, data_only=True)['장비대장']
assert ws.max_column == 32, '열 구성이 달라졌습니다. 직접 확인하세요.'
hs = re.search(r'<c r="AF1" s="(\d+)"', x)[1]


def cell(ref, v, s=''):
    if isinstance(v, int):
        return f'<c r="{ref}"{s}><v>{v}</v></c>'
    return f'<c r="{ref}"{s} t="inlineStr"><is><t>{v}</t></is></c>'


def add(m):
    n, no, e = int(m[2]), ws[f'B{m[2]}'].value, ''
    if n == 1:
        e = cell('AG1', '분류용번호', f' s="{hs}"') + cell('AH1', '분류메모', f' s="{hs}"')
    elif no in fix:
        e = cell(f'AG{n}', fix[no]) + cell(f'AH{n}', memo)
    return m[1] + m[3] + e + '</row>'


x = re.sub(r'(<row r="(\d+)"[^>]*(?<!/)>)(.*?)</row>', add, x, flags=re.S)
x = x.replace('<dimension ref="A1:AF48"/>', '<dimension ref="A1:AH48"/>').replace('spans="1:32"', 'spans="1:34"')
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as o:
    for i in z.infolist():
        o.writestr(i, x.encode() if i.filename == path else z.read(i.filename))
a, b = openpyxl.load_workbook(src), openpyxl.load_workbook(dst)
print('기존 칸 차이:', sum(c.value != b[s.title][c.coordinate].value for s in a for row in s.iter_rows() for c in row))
