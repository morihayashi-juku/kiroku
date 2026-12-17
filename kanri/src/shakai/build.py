"""python3 build.py [出力フォルダ]　… 全部のプリントを PDF にする（プリント＝{名前}.pdf、こたえ＝{名前}_ans.pdf）"""
import sys,glob,importlib,os
from lib import *
out=sys.argv[1] if len(sys.argv)>1 else HERE+'../../pdf/shakai/'
only=sys.argv[2:] 
for f in sorted(glob.glob(HERE+'*u[0-9][0-9]*.py')):importlib.import_module(os.path.basename(f)[:-3])
JS='''()=>[...document.querySelectorAll('.top,.bot')].map(e=>{const r=e.getBoundingClientRect();let m=0;e.querySelectorAll('*').forEach(c=>{m=Math.max(m,c.getBoundingClientRect().bottom)});return ((r.bottom-m)/3.7795).toFixed(1)}).join(' ')'''
with sync_playwright() as p:
    br=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'));pg=br.new_page()
    for k,(f,b,t) in OUT.items():
        if only and not any(o in k for o in only):continue
        for suf,h in(('',f+b if k.startswith('c1_') and '_r1_' in k else f),('_ans',b)):
            tmp='/tmp/_s.html';open(tmp,'w',encoding='utf8').write(doc(h));pg.goto('file://'+tmp);pg.evaluate('document.fonts.ready')
            if not suf:print(k,t,pg.evaluate(JS))
            pg.pdf(path=os.path.join(out,k+suf+'.pdf'),prefer_css_page_size=True,print_background=True)
    br.close()
