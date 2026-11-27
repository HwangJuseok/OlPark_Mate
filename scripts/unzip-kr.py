# zip 압축 해제 — CP437로 저장된 한글(CP949) 파일명과 "#Uc0dd" 형태 유니코드 이스케이프를 복원한다.
# 사용: python scripts/unzip-kr.py <zip> <대상폴더> <목록파일>
import sys, zipfile, os, re
src, dst, listing = sys.argv[1], sys.argv[2], sys.argv[3]
def fix(i):
    n = i.filename
    if not (i.flag_bits & 0x800):
        try: n = n.encode('cp437').decode('cp949')
        except Exception: pass
    # "#Uc0dd#Ud0dc" 형태 유니코드 이스케이프 복원
    n = re.sub(r'#U([0-9a-fA-F]{4})', lambda m: chr(int(m.group(1), 16)), n)
    return n
z = zipfile.ZipFile(src)
out = []
for i in z.infolist():
    n = fix(i)
    p = os.path.join(dst, n)
    if i.is_dir(): os.makedirs(p, exist_ok=True); continue
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with z.open(i) as f, open(p, 'wb') as g: g.write(f.read())
    out.append(f"{n}\t{i.file_size}")
open(listing, 'w', encoding='utf-8').write("\n".join(out))
print(len(out), "files")
