"""scripts/pdoc.html(PDF 버전 문서)을 index.html의 pdoc 블록에 반영한다."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
t = (root / 'scripts/pdoc.html').read_text(encoding='utf-8').split('\n', 1)[1]
block = '<!-- pdoc:start (scripts/pdoc.html에서 생성) -->\n' + t + '<!-- pdoc:end -->\n'
idx = root / 'index.html'
s = idx.read_text(encoding='utf-8')
s = re.sub(r'<!-- pdoc:start.*?<!-- pdoc:end -->\n', lambda m: block, s, flags=re.S)
idx.write_text(s, encoding='utf-8')
print('pdoc injected')
