"""社会の「読んで解く」プリントの型（中1＝表：本文と問題・うら：答え／復習＝両面＋答え）。使い方は README.md"""
import re,sys
from playwright.sync_api import sync_playwright
import os
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
S=HERE+'figs/'
FONT=os.environ.get('SHAKAI_FONTS','/home/claude/work/src/')
def rb(t):
    t=re.sub(r'｜([^《]+)《([^》]+)》',r'<ruby>\1<rt>\2</rt></ruby>',t)
    t=re.sub(r'([一-龥々]+)《([^》]+)》',r'<ruby>\1<rt>\2</rt></ruby>',t)
    return re.sub(r'\[\[(.+?)\]\]',r'<span class="gl">（\1）</span>',t)
def svg(name,fs=None,two=False,eq=None):
    s=open(S+name+'.svg',encoding='utf8').read()
    if fs:
        s=re.sub(r'font-size="(17|19)"',f'font-size="{fs}"',s)
        s=s.replace('font-size="13"',f'font-size="{fs-3}"').replace('font-size="15"',f'font-size="{fs}"')
    s=re.sub(r'(<text )x="302.2" y="194"',r'\1x="408" y="220"',s)
    if name.endswith('Q'):
        s=re.sub(r'<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"',lambda m:(lambda x,y,w,h:f'<rect x="{x-7:.1f}" y="{y-7:.1f}" width="{w+14:.1f}" height="{h+14:.1f}"')(*map(float,m.groups())) if float(m[3])<60 else m[0],s)
        s=re.sub(r'(<circle[^>]* r=")([\d.]+)"',lambda m:m[1]+str(float(m[2])+7)+'"' if 6<float(m[2])<30 else m[0],s)
    if two:
        def f(m):
            x=re.search(r'x="([\d.]+)"',m[1])[1]
            return f'<text{m[1]}><tspan x="{x}" dy="-0.5em">{m[2]}</tspan><tspan x="{x}" dy="1.05em">大陸</tspan></text>'
        s=re.sub(r'<text([^>]*)>(北アメリカ|南アメリカ|オーストラリア|アフリカ)大陸</text>',f,s)
    return s
CSS='''
@font-face{font-family:U;src:url(file:///home/claude/work/src/BIZUDPGothic-Regular.ttf);font-weight:400}
@font-face{font-family:U;src:url(file:///home/claude/work/src/BIZUDPGothic-Bold.ttf);font-weight:700}
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:U;color:#111;font-size:11.5pt}
.pg{width:210mm;height:297mm;padding:9mm 13mm 8mm;position:relative;page-break-after:always;overflow:hidden}
.pg:last-child{page-break-after:auto}
.hd{display:flex;align-items:flex-end;border-bottom:.7mm solid #111;padding-bottom:1.2mm;height:14mm}
.hd .s{font-size:8pt;font-weight:700;margin-bottom:.8mm}.hd .t{font-size:14pt;font-weight:700;line-height:1.2}
.hd .n{margin-left:auto;font-size:9pt;white-space:nowrap}.hd .n i{display:inline-block;width:42mm;border-bottom:.25mm solid #111;margin-left:1mm}
.top{position:absolute;left:13mm;right:13mm;top:24mm;height:120mm}
.p{margin:0;line-height:2.0;text-align:justify}.p b.no{margin-right:1mm}
.A .p{line-height:1.98}.B .top .p{font-size:12pt;line-height:2.02}.B .gl{font-size:9.5pt}
rt{font-size:5.6pt;font-weight:400}.gl{color:#4a5a66;font-size:9pt}
.map{text-align:center;margin-top:1mm}.map svg{display:inline-block}
.cap{font-size:8pt;text-align:left}
.fold{position:absolute;left:8mm;right:8mm;top:148.5mm;border-top:.25mm dashed #777;text-align:center;height:0}
.fold span{position:relative;top:-2.2mm;background:#fff;padding:0 3mm;font-size:7.5pt;color:#444}
.bot{position:absolute;left:13mm;right:13mm;top:152.5mm;bottom:13mm}
h2{font-size:11pt;margin:0 0 1mm;border-left:1.6mm solid #111;padding-left:2mm;line-height:1.3}h2 small{font-weight:400;font-size:9pt;margin-left:2mm}
.q{display:flex;align-items:center;border-bottom:.2mm solid #aaa;min-height:12.6mm;padding:1.1mm 0;gap:2.5mm}
.q .k{flex:none;width:6.4mm;height:6.4mm;border:.3mm solid #111;border-radius:1.2mm;text-align:center;font-size:9pt;font-weight:700;line-height:5.9mm;align-self:flex-start;margin-top:1.4mm}
.q .b{flex:1;line-height:1.6}.q .a{flex:none;width:56mm;height:9.4mm;border:.35mm solid #111;border-radius:1mm}
.h{display:inline-block;border:.2mm solid #666;border-radius:3mm;font-size:7.5pt;padding:0 1.6mm;margin-left:1.2mm;color:#333;line-height:1.5;white-space:nowrap}
.tag{background:#111;color:#fff;font-size:8pt;font-weight:700;border-radius:1mm;padding:.3mm 1.6mm;margin-right:1.5mm;white-space:nowrap}
.bl{display:inline-block;width:20mm;height:8mm;border:.35mm solid #111;border-radius:1mm;vertical-align:middle;margin:0 1.2mm}
.w{border:.35mm solid #111;border-radius:1mm;margin-top:1.2mm}.w div{height:9mm;border-bottom:.2mm solid #999}.w div:last-child{border:0}
.bar{background:#e9ebed;font-size:9pt;font-weight:700;padding:1mm 2.5mm;margin-top:1.5mm;border-radius:1mm}
.ft{position:absolute;left:13mm;right:13mm;bottom:6mm;font-size:7pt;color:#555;display:flex;justify-content:space-between}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:1.2mm 4mm;font-size:10pt}.grid div{display:flex;align-items:flex-end;height:8.2mm}.grid b{width:5mm}.grid i{flex:1;border-bottom:.3mm solid #111}
.ans{font-size:12pt;line-height:1.7;border-bottom:.2mm solid #bbb;padding:2.2mm 0;display:flex;gap:3mm}.ans b{width:8mm;flex:none}.ans span{font-size:9pt;color:#333}
.note{border:.3mm solid #555;border-radius:2mm;padding:3mm 4mm;margin-top:6mm;font-size:10pt;line-height:1.8}
'''
def hd(s,t,name=True):
    return f'<div class="hd"><div><div class="s">{s}</div><div class="t">{t}</div></div>'+('<div class="n">　　月　　日　　名前<i></i></div>' if name else '')+'</div>'
def P(n,t):return f'<p class="p"><b class="no">{n}</b>{rb(t)}</p>'
def Q(k,b,a=True,h='',tag=''):
    return f'<div class="q"><div class="k">{k}</div><div class="b">{f"<span class=tag>{tag}</span>" if tag else ""}{b}{f"<span class=h>{h}</span>" if h else ""}</div>{"<div class=a></div>" if a else ""}</div>'
def W(k,b,h,n=2):
    return f'<div class="q" style="align-items:flex-start"><div class="k">{k}</div><div class="b"><span class="tag">書こう</span>{b}<span class="h">{h}</span><div class="w">{"<div></div>"*n}</div></div></div>'
FOLD='<div class="fold"><span>✂ ここで折ると上の文がかくれます</span></div>'
LAST='<div class="bar">✂ 最後の問題は、点線で折って上の文をかくしてから答えよう。</div>'
def ans(rows):return ''.join(f'<div class="ans"><b>{k}</b><div>{a}<br><span>{h}</span></div></div>' for k,a,h in rows)

CSS=CSS.replace('/home/claude/work/src/',FONT)
CSS+='''.A .p{line-height:1.92}.tb{border-collapse:collapse;width:100%;font-size:10.5pt;margin-top:3mm}.tb th,.tb td{border:.3mm solid #444;padding:1.3mm 2mm;text-align:center;line-height:1.35}.tb th{background:#e6eaed}.q .b{font-size:11.5pt}'''
def mp(s,w,cap,tag='地図'):return f'<div class="map" style="margin-top:2mm"><div style="width:{w}mm;margin:0 auto">{s}</div></div><div class="cap" style="text-align:center">{tag}　{cap}</div>'
def tb(head,rows,cap):
    return f'<table class="tb"><tr><th></th>'+''.join(f'<th>{h}</th>' for h in head)+'</tr>'+''.join(f'<tr><th>{r[0]}</th>'+''.join(f'<td>{rb(c)}</td>' for c in r[1:])+'</tr>' for r in rows)+f'</table><div class="cap" style="text-align:center;margin-top:1mm">表　{cap}</div>'
# 図
st=svg('statesLabel',25).replace('</svg>','<text x="490" y="200" font-size="25" font-weight="700" text-anchor="middle" fill="#24557a">太平洋</text></svg>')
bn=open(S+'bunmeiLabel.svg',encoding='utf8').read();bn=re.sub(r'<text.*?</text>','',bn)
def T(x,y,t,fs=16,c='#7a1410',a='middle'):return f'<text x="{x}" y="{y}" font-size="{fs}" font-weight="700" text-anchor="{a}" fill="{c}" paint-order="stroke" stroke="#fff" stroke-width="3.4" stroke-linejoin="round">{t}</text>'
B='#1b4f86'
bn=bn.replace('viewBox="0 0 760 330"','viewBox="150 92 600 180"').replace('</svg>',T(228,164,'エジプト文明')+T(305,122,'メソポタミア文明')+T(440,234,'インダス文明')+T(677,110,'中国文明')+T(222,252,'ナイル川',13,B,'end')+T(338,142,'チグリス川・',13,B,'start')+T(338,157,'ユーフラテス川',13,B,'start')+T(472,200,'インダス川',13,B,'start')+T(632,186,'黄河・長江',13,B)+'</svg>')
ji=open(S+'jinruiLabel.svg',encoding='utf8').read().replace('viewBox="0 0 760 250"','viewBox="10 10 566 142"')
data=[('ロシア',1709),('カナダ',998),('アメリカ',983),('中国',960),('ブラジル',851),('オーストラリア',769),('日本',38)]
bars=''
for i,(n,v) in enumerate(data):
    y=2+i*15;w=v/1709*300
    bars+=f'<text x="96" y="{y+9.5}" font-size="11" text-anchor="end">{n}</text><rect x="101" y="{y}" width="{w:.1f}" height="11" fill="{"#333" if n=="日本" else "#9fb3c2"}" stroke="#333" stroke-width=".5"/><text x="{105+w:.1f}" y="{y+9.5}" font-size="11" font-weight="700">{v}</text>'
gr=f'<svg viewBox="0 0 440 106" width="100%" font-family="U"><line x1="101" y1="0" x2="101" y2="105" stroke="#333"/>{bars}</svg>'
def K(w,opts,h):
    return f'<div class="q"><div class="k">4</div><div class="b"><span class="tag">ことば</span>「{w}」の意味はどれか。記号で答えよう。<span class="h">{h}</span><br>'+''.join(f'<span style="display:inline-block;margin-right:7mm">{a}　{o}</span>' for a,o in zip('アイウ',opts))+'</div><div class="a" style="width:18mm"></div></div>'
def fill(t):return t.replace('＿','<span class="bl"></span>')

def raw(n):return open(S+n+'.svg',encoding='utf8').read()
def big(s,k):return re.sub(r'font-size="([\d.]+)"',lambda m:f'font-size="{float(m[1])*k:.1f}"',s)
def bare(s):return re.sub(r'<text.*?</text>','',s,flags=re.S)
def vb(s,v):return re.sub(r'viewBox="[^"]+"',f'viewBox="{v}"',s,1)
def add(s,*t):return s.replace('</svg>',''.join(t)+'</svg>')
def fl(s,w,cap,tag='図'):return ('float',f'<div style="float:right;width:{w}mm;margin:1.5mm 0 0 5mm">{s}<div class="cap" style="text-align:center">{tag}　{cap}</div></div>')
CSS+='.step{display:flex;gap:3mm;margin-top:3mm;align-items:stretch}.step div{flex:1;border:.35mm solid #444;border-radius:1.5mm;padding:1.6mm 2.4mm;font-size:10.5pt;line-height:1.55;background:#f3f5f7}.step b{display:block}.row3{display:flex;gap:4mm;justify-content:center;align-items:flex-end;margin-top:2mm}.row3 div{text-align:center;font-size:8.5pt;line-height:1.4}'
FOOT='中学社会 解いて覚えるプリント'
OUT={}
def sheet(uid,sub,unit,n,title,ps,fig,tag,q1,q2,q3,q4,q5,q6,total=7,q3tag=None):
    """uid＝単元番号（年間予定の順）、n＝何枚目。q＝(問題, 答え, 段落)。q4＝(言葉,[ア,イ,ウ],答え,段落)"""
    h=f'{sub}　{unit}　1周目　{n}枚目／{total}枚'
    assert q4[2] in 'アイウ'
    if uid not in (1,5): # 答えの記号がかたよらないように並べかえる（1・5は授業で使ったのでそのまま）
        import random
        r=random.Random(uid*37+n);o=list(q4[1]);c=o['アイウ'.index(q4[2])];r.shuffle(o);q4=(q4[0],o,'アイウ'[o.index(c)],q4[3])
    body=[P(a,t) for a,t in zip('①②③',ps)]
    if isinstance(fig,tuple): body.insert(1,fig[1])
    else: body.append(fig)
    f=f"""<div class="pg A">{hd(h,title)}<div class="top">{''.join(body)}</div>{FOLD}
<div class="bot"><h2>問題<small>上の文と{tag}を見て答えよう</small></h2>
{Q(1,fill(q1[0]),False,q1[2]+'の段落')}{Q(2,q2[0],True,q2[2]+'の段落')}{Q(3,q3[0],True,tag,tag=q3tag or tag)}{K(q4[0],q4[1],q4[3]+'の段落')}{W(5,q5[0]+'本文の言葉を使って書こう。',q5[2]+'の段落')}{LAST}{Q(6,q6[0],True,q6[2]+'の段落')}
</div><div class="ft"><span>{sub}　{unit}　1周目　{n}枚目　{title}</span><span>{FOOT}</span></div></div>"""
    b=f"""<div class="pg">{hd(h,title+'　答え',False)}<div style="height:4mm"></div>
{ans([(1,q1[1],q1[2]+'の段落'),(2,q2[1],q2[2]+'の段落'),(3,q3[1],q3[2]),(4,q4[2]+'　'+q4[1]['アイウ'.index(q4[2])],q4[3]+'の段落の（　）の中に、意味が書いてある'),(5,'（例）'+q5[1],q5[2]+'の段落　同じような内容が書けていれば正解'),(6,q6[1],q6[2]+'の段落')])}
<div class="note"><b>丸つけのしかた</b><br>まちがえた問題は、書いてある段落をもう一度読んで、赤で書き直そう。<br>書き直したら、紙を折って上の文をかくし、もう一度答えられるかためそう。</div>
<div class="ft"><span>{sub}　{unit}　1周目　{n}枚目　答え</span><span>{FOOT}</span></div></div>"""
    OUT[f'c1_u{uid:02d}_r1_{n}']=(f,b,title)
def doc(b):return f'<!doctype html><html lang="ja"><meta charset="utf-8"><style>{CSS}</style><body>{b}</body></html>'
# ---------- 中2・中3（両面2ページ・答えは別の紙） ----------
def steps(xs,cap,tag='図'):return '<div class="step">'+''.join(f'<div><b>{a}</b>{b}</div>' for a,b in xs)+f'</div><div class="cap" style="text-align:center;margin-top:1mm">{tag}　{cap}</div>'
def box(t,cap):return f'<div style="border:.35mm solid #444;border-radius:1.5mm;background:#f6f7f8;padding:1.5mm 4mm;margin-top:3mm;font-size:11pt;line-height:1.75">{rb(t)}</div><div class="cap" style="text-align:center;margin-top:1mm">資料　{cap}</div>'
FACES={}
def sheet2(g,uid,sub,unit,n,total,front,back,key=None,sfx=''):
    """g＝学年、uid＝年間予定の単元番号。front/back＝(題, [段落3つ], 図, [問題…])
    問題：('穴',文＿,答,段落) ('答',文,答,段落) ('図',札,文,答,解説) ('語',言葉,[3つ],答え記号,段落) ('書',文,答,段落) ('並',札,文,[ラベル],答,解説,幅mm) ('選',文,[3つ],答え記号,段落) ('折',文,答,段落) ('折並',文,[ラベル],答,解説,幅mm)"""
    import random
    if not key:FACES[(g,uid,n)]=(front,back) # 復習で同じ面を使い回すため
    A=[];k=0;pages=[];unit+=sfx
    for si,(title,ps,fig,qs) in enumerate((front,back)):
        sn=('おもて','うら')[si];no='①②③④⑤⑥'[si*3:]
        body=[P(a,t) for a,t in zip(no,ps)]
        if isinstance(fig,tuple):body.insert(fig[2] if len(fig)>2 else 1,fig[1])
        else:body.append(fig)
        out=[]
        for q in qs:
            k+=1;t=q[0]
            fx=lambda r:re.sub('[①-⑥]',lambda m:no[('①②③④⑤⑥'.index(m[0]))%3],r) # 面を入れかえて使い回しても、段落番号が合うように
            D=lambda r:fx(r)+'の段落'
            if t=='穴':out.append(Q(k,fill(q[1]),False,D(q[3])));A.append((k,q[2],D(q[3])))
            elif t=='答':out.append(Q(k,q[1],True,D(q[3])));A.append((k,q[2],D(q[3])))
            elif t=='図':out.append(Q(k,q[2],True,'',tag=q[1]));A.append((k,q[3],fx(q[4])))
            elif t=='語':
                kana=all(x in list('アイウエ') for x in q[3])
                r=random.Random(int(g)*1000+uid*37+n+si);o=list(q[2]);c=o['アイウ'.index(q[3])];r.shuffle(o);m='アイウ'[o.index(c)]
                out.append(K(q[1],o,D(q[4])).replace('<div class="k">4</div>',f'<div class="k">{k}</div>'));A.append((k,m+'　'+c,D(q[4])+'の（　）の中に、意味が書いてある'))
            elif t=='選':
                kana=all(x in list('アイウエ') for x in q[3])
                r=random.Random(int(g)*1000+uid*37+n*7+si+k);o=list(q[2]);c=o['アイウ'.index(q[3])];r.shuffle(o);m='アイウ'[o.index(c)]
                out.append(f'<div class="q"><div class="k">{k}</div><div class="b"><span class="tag">選ぼう</span>{q[1]}<span class="h">{D(q[4])}</span><br>'+''.join(f'<span style="display:inline-block;margin-right:7mm">{a}　{x}</span>' for a,x in zip('アイウ',o))+'</div><div class="a" style="width:18mm"></div></div>');A.append((k,m+'　'+c,D(q[4])))
            elif t=='書':out.append(W(k,q[1].replace('という言葉を使おう。','という言葉を使って書こう。') if 'という言葉を使おう。' in q[1] else q[1]+'本文の言葉を使って書こう。',D(q[3])));A.append((k,'（例）'+q[2],D(q[3])+'　同じような内容が書けていれば正解'))
            elif t in('並','折並'):
                if t=='折並':q=(t,'',)+q[1:];out.append(LAST)
                out.append(Q(k,q[2]+'<br>'+'　'.join(f'{l}<span class="bl" style="width:{q[6]}mm"></span>' for l in q[3]),False,'',tag=q[1]));A.append((k,q[4],q[5]))
            elif t=='折':out+=[LAST,Q(k,q[1],True)];A.append((k,q[2],D(q[3])))
        fig_tag='図や資料'
        pages.append(f"""<div class="pg A">{hd(f'{sub}　{unit}　1周目　{n}枚目／{total}枚（{sn}）',title,si==0)}<div class="top">{''.join(body)}</div>{FOLD}
<div class="bot"><h2>問題<small>上の文と{fig_tag}を見て答えよう</small></h2>{''.join(out)}</div><div class="ft"><span>{sub}　{unit}　1周目　{n}枚目・{sn}</span><span>{FOOT}</span></div></div>""")
    b=f"""<div class="pg">{hd(f'{sub}　{unit}　1周目　{n}枚目','答え（別の紙で渡す）',False)}<div style="height:2mm"></div><style>.sm .ans{{font-size:11pt;line-height:1.5;padding:1.5mm 0}}</style><div class="sm">{ans(A)}</div>
<div class="note" style="margin-top:4mm;padding:2mm 4mm">まちがえた問題は、書いてある段落をもう一度読んで、赤で書き直そう。</div>
<div class="ft"><span>{sub}　{unit}　1周目　{n}枚目　答え</span><span>{FOOT}</span></div></div>"""
    OUT[key or f'c{g}_u{uid:02d}_r1_{n}']=(pages[0]+pages[1],b,front[0]+'・'+back[0])
def fk(uid,sub,unit,n,f,b,total=2):
    """中1の復習（中2・中3用・1周目）"""
    sheet2(1,uid,sub,unit,n,total,f,b,key=f'c1_u{uid:02d}_fukushu1_{n}',sfx='　中1の復習')
DK='#1a2430'
def nosrc(s):
    """図の中の「おおよその値」などの小さい注を消す（出典は図の題に書く）"""
    return re.sub(r'<text[^>]*>[^<]*(?:おおよそ|をもとにした|国勢調査）)[^<]*</text>','',s)
FK2={}
def fk2(uid,sub,unit,n,f,b,total=2):
    """中2の復習（中3用・1周目）"""
    FK2[(uid,n)]=(f,b)
    sheet2(1,uid,sub,unit,n,total,f,b,key=f'c2_u{uid:02d}_fukushu1_{n}',sfx='　中2の復習')
# ---------- 2周目（中2・中3、両面2ページ・短い解説＋資料と問題・答えは別の紙） ----------
CSS+='''.R .flow{position:absolute;left:13mm;right:13mm;top:24.5mm;height:259mm}.R .kai{border:.35mm solid #555;border-radius:1.5mm;background:#f5f6f7;padding:2mm 4mm;font-size:11.5pt;line-height:1.95}.R .kai b.h0{font-size:9.5pt;display:inline-block;background:#111;color:#fff;border-radius:1mm;padding:0 2mm;line-height:1.55}
.R .kai div{padding-left:2em;text-indent:-2em}.R .kai rt,.R .kai .gl{text-indent:0}.R .sr{display:flex;gap:5mm;margin:4mm 0 3mm;align-items:flex-start;justify-content:center}.R .sr .cp{font-size:9pt;font-weight:700;margin-bottom:.8mm}.R .memo{border:.3mm solid #666;border-radius:1.5mm;padding:2mm 3.5mm;font-size:10.3pt;line-height:1.75}
.R .q{min-height:14.5mm;padding:1.6mm 0}.R .q .a{height:10mm}.R .tb{margin-top:0}.R .tb+.cap{display:none}'''
def src(w,cap,html):return f'<div style="width:{w}mm"><div class="cp">{cap}</div>{html}</div>'
def memo(t):return f'<div class="memo">{rb(t)}</div>'
def r2(g,uid,sub,unit,n,total,front,back,lap=2,hint=True):
    """front/back＝(題, [解説の行…], [中身…])
    中身：('資',[src(…)…]) ／ ('答',札,文,答,解説) ／ ('並',札,文,[ラベル],答,解説,幅mm) ／ ('選',札,文,[選択肢],答え記号,解説) ／ ('書',札,文,答,解説,行数) 。札は '' でもよい（例 '資料1'）。解説の行は「どこを見るか」も書く"""
    import random
    A=[];k=0;pages=[]
    for si,(title,kai,items) in enumerate((front,back)):
        sn=('おもて','うら')[si];out=[]
        for q in items:
            if q[0]=='資':out.append('<div class="sr">'+''.join(q[1])+'</div>');continue
            k+=1
            ex=q[5] if q[0] in('並','選') else q[4];hm=re.match(r'[①②③④]',ex);H=f'{hm[0]}を見る' if hm else ''
            hs=f'<span class="h">{H}</span>' if H else ''
            if q[0]=='穴':out.append(Q(k,fill(rb(q[2])),False,H,tag=q[1]));A.append((k,q[3],q[4]))
            elif q[0]=='答':out.append(Q(k,rb(q[2]),True,H,tag=q[1]));A.append((k,q[3],q[4]))
            elif q[0]=='並':out.append(Q(k,rb(q[2])+'<br>'+'　'.join(f'{l}<span class="bl" style="width:{q[6]}mm"></span>' for l in q[3]),False,'',tag=q[1]));A.append((k,q[4],q[5]))
            elif q[0]=='選':
                kana=all(x in list('アイウエ') for x in q[3])
                r=random.Random(int(g)*1000+uid*37+n*7+k+lap*100);o=list(q[3]);c=o['アイウエ'.index(q[4])];r.shuffle(o);o=sorted(o) if all(len(x)==1 for x in o) else o;m='アイウエ'[o.index(c)]
                out.append(f'<div class="q"><div class="k">{k}</div><div class="b">{f"<span class=tag>{q[1]}</span>" if q[1] else ""}{rb(q[2])}{hs}'+('' if kana else '<br>'+''.join(f'<span style="display:inline-block;margin-right:6mm">{a}　{x}</span>' for a,x in zip('アイウエ',o)))+'</div><div class="a" style="width:18mm"></div></div>');A.append((k,c if kana else m+'　'+c,q[5]))
            elif q[0]=='書':
                out.append(f'<div class="q" style="align-items:flex-start"><div class="k">{k}</div><div class="b"><span class="tag">書こう</span>{rb(q[2])}{hs}<div class="w">{"<div></div>"*q[5]}</div></div></div>');A.append((k,'（例）'+q[3],q[4]+'　同じような内容が書けていれば正解'))
        kb='<div class="kai"><b class="h0">'+('思い出そう' if g==2 else 'ポイント')+'</b>'+''.join(f'<div>{m}　{rb(x)}</div>' for m,x in zip('①②③④⑤',kai))+'</div>'
        if lap==3:
            w=list(kai);random.Random(uid*7+n*3+si).shuffle(w)
            kb='<div class="kai" style="line-height:1.75"><b class="h0">ことばの箱</b>　まず、箱を見ないで答えよう。わからないときは、箱の中から選ぼう。<br><span style="font-weight:700;font-size:11.5pt">'+'　'.join(f'<span style="display:inline-block">{rb(x)}</span>' for x in w)+'</span></div>'
        pages.append(f'''<div class="pg R">{hd(f'{sub}　{unit}　{lap}周目　{n}枚目／{total}枚（{sn}）',title,si==0)}<div class="flow"><div class="top" style="position:static;height:auto">{kb}{''.join(out)}</div></div>
<div class="ft"><span>{sub}　{unit}　{lap}周目　{n}枚目・{sn}</span><span>{FOOT}</span></div></div>''')
    b=f"""<div class="pg">{hd(f'{sub}　{unit}　{lap}周目　{n}枚目','答え（別の紙で渡す）',False)}<div style="height:1mm"></div><style>.sm .ans{{font-size:10.5pt;line-height:1.45;padding:1.1mm 0}}</style><div class="sm">{ans([(x,y,re.sub(r'^([①-⑤])　?',lambda m:f"「{'思い出そう' if g==2 else 'ポイント'}」の{m[1]}　",z)) for x,y,z in A])}</div>
<div class="note" style="margin-top:3mm;padding:1.5mm 4mm">{'まちがえた問題は、答えの下の説明を読んで、赤で書き直そう。' if lap==3 else f"まちがえた問題は、「{'思い出そう' if g==2 else 'ポイント'}」と資料をもう一度見て、赤で書き直そう。"}</div>
<div class="ft"><span>{sub}　{unit}　{lap}周目　{n}枚目　答え</span><span>{FOOT}</span></div></div>"""
    OUT[f'c{g}_u{uid:02d}_r{lap}_{n}']=(pages[0]+pages[1],b,front[0]+'・'+back[0])
def plain(h,r):
    """題（cap）のない表（2周目の資料用）"""
    return re.sub(r'</table>.*',r'</table>',tb(h,r,''),flags=re.S)
# ---------- 中1の2周目（表＝短い説明と図＋問題5問、うら＝答え。1周目より短く・文を書く問題なし） ----------
CSS+='''.Y .kai{border:.35mm solid #555;border-radius:1.5mm;background:#f5f6f7;padding:2mm 4mm;font-size:11.8pt;line-height:1.95}.Y .kai b.h0{font-size:9.5pt;display:inline-block;background:#111;color:#fff;border-radius:1mm;padding:0 2mm;line-height:1.55}.Y .kai div{padding-left:2em;text-indent:-2em}.Y .kai rt,.Y .kai .gl{text-indent:0}
.Y .hako{display:inline-block;border:.35mm solid #111;border-radius:1.2mm;padding:.3mm 4mm;margin:1mm 0 1.2mm;font-weight:700;line-height:1.7}.Y .hl{display:block;line-height:2.25}.Y .hl .bl{width:30mm}'''
def r21(uid,sub,unit,n,title,kai,fig,qs,total=4):
    """kai＝説明3つ（短い文）。qs＝5問：('箱',[(文＿,答)…],解説) ('選',札,文,[3つ],答え記号,解説) ('語',言葉,[3つ],答え記号,段落) ('答',札,文,答,解説) ('折',文,答,段落)。「箱」の言葉と選択肢は自動で並べかわる"""
    import random
    r=random.Random(uid*53+n*11);h=f'{sub}　{unit}　2周目　{n}枚目／{total}枚';out=[];A=[]
    hint=lambda x:(lambda m:f'<span class="h">{m[0]}を見る</span>' if m else '')(re.match('[①②③](?:[〜・][①②③])*',x))
    ex=lambda x:re.sub('^([①②③](?:[〜・][①②③])*)　?',r'「思い出そう」の\1　',x)
    def ch(o,a):
        o=list(o);c=o['アイウ'.index(a)]
        if all(len(x)==1 for x in o):return o,c
        r.shuffle(o);return o,c
    sel=lambda o:''.join(f'<span style="display:inline-block;margin-right:7mm">{a}　{rb(x)}</span>' for a,x in zip('アイウ',o))
    for k,q in enumerate(qs,1):
        if q[0]=='箱':
            w=[a for _,a in q[1]];o=w[:]
            while o==w:r.shuffle(o)
            out.append(f'<div class="q" style="align-items:flex-start"><div class="k">{k}</div><div class="b">箱の中の言葉を選んで、□に書こう。{hint(q[2])}<br><span class="hako">{"　　".join(o)}</span>'+''.join(f'<span class="hl">・{fill(rb(t))}</span>' for t,_ in q[1])+'</div></div>');A.append((k,'・'.join(w)+'（上から順に）',ex(q[2])))
        elif q[0] in '選語':
            if q[0]=='語':t=f'「{q[1]}」の意味はどれか。記号で答えよう。';tag='ことば';x=q[4]+'　（　）の中に、意味が書いてある';o,a=q[2],q[3]
            else:t=rb(q[2]);tag=q[1] or '選ぼう';x=q[5];o,a=q[3],q[4]
            o,c=ch(o,a);m='アイウ'[o.index(c)];same=all(len(x)==1 for x in o)
            out.append(f'<div class="q"><div class="k">{k}</div><div class="b"><span class="tag">{tag}</span>{t}{hint(x)}{"" if same else "<br>"+sel(o)}</div><div class="a" style="width:18mm"></div></div>');A.append((k,c if same else m+'　'+c,ex(x)))
        elif q[0]=='答':out.append(Q(k,rb(q[2]),True,'',tag=q[1]).replace('</div><div class=a>',hint(q[4])+'</div><div class=a>'));A.append((k,q[3],ex(q[4])))
        else:out.append(LAST+Q(k,rb(q[1]),True,''));A.append((k,q[2],ex(q[3])))
    f=f"""<div class="pg A Y">{hd(h,title)}<div class="top"><div class="kai"><b class="h0">思い出そう</b>{''.join(f'<div>{m}　{rb(x)}</div>' for m,x in zip('①②③',kai))}</div>{fig}</div>{FOLD}
<div class="bot"><h2>問題<small>上の「思い出そう」と図を見て答えよう</small></h2>{''.join(out)}</div><div class="ft"><span>{sub}　{unit}　2周目　{n}枚目　{title}</span><span>{FOOT}</span></div></div>"""
    b=f"""<div class="pg">{hd(h,title+'　答え',False)}<div style="height:4mm"></div>{ans(A)}
<div class="note"><b>丸つけのしかた</b><br>まちがえた問題は、「思い出そう」と図をもう一度見て、赤で書き直そう。<br>書き直したら、紙を折って上をかくし、もう一度答えられるかためそう。</div>
<div class="ft"><span>{sub}　{unit}　2周目　{n}枚目　答え</span><span>{FOOT}</span></div></div>"""
    OUT[f'c1_u{uid:02d}_r2_{n}']=(f,b,title)
def maru(x,y,t,r=17):return f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff" stroke="#111" stroke-width="2"/><text x="{x}" y="{y+r*.47:.1f}" font-size="{r*1.35:.0f}" font-weight="700" text-anchor="middle" fill="#111">{t}</text>'
def cutT(s,t):
    """図から、書いてある文字（正規表現・全体が一致）を消す"""
    return re.sub(rf'<text[^>]*>(?:{t})</text>','',s)
def gz(n,box,drop='',k=1.15):
    """グラフの図：題と出典の文字を消し、字を大きくして、範囲を切り取る"""
    return vb(big(cutT(raw(n),r'[^<]*(?:をもとにした|おおよその|おおまかな)[^<]*'+('|'+drop if drop else '')),k),box)
def r3(g,uid,sub,unit,n,front,back,total=2):
    """中2・中3の3周目（解説なし・「ことばの箱」と資料だけ・1面7問くらい・書く問題は1枚に1つ）。front/back＝(題,[箱の言葉…],[中身…])。中身は r2 と同じ"""
    r2(g,uid,sub,unit,n,total,front,back,lap=3)
def stp(*xs):
    """題のない steps（2・3周目の資料用）"""
    return re.sub(r'<div class="cap".*','',steps(list(xs),''),flags=re.S)
def sanken(hide=()):
    """三権分立の図（矢印＝はたらきかける向き）。hide に入れた言葉は、かわりの文字に置きかえる {もと:かわり}"""
    h=dict(hide);L=[]
    def ar(x1,y1,x2,y2,c='#444'):L.append(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{c}" stroke-width="2.2" marker-end="url(#sk{c[1:]})"/>')
    def t(x,y,s,z=17,c='#1d2a33',a='middle'):L.append(T(x,y,h.get(s,s),z,c,a))
    for x,y,f,n,k in((460,66,'#cfe3d2','国会','立法権'),(110,300,'#f3ead0','内閣','行政権'),(810,300,'#dde6f2','裁判所','司法権')):
        L.append(f'<circle cx="{x}" cy="{y}" r="60" fill="{f}" stroke="#1d2a33" stroke-width="1.6"/>');t(x,y-2,n,25);t(x,y+26,k,19)
    ar(400,86,130,238);ar(166,262,412,110);ar(520,86,790,238);ar(754,262,508,110);ar(746,284,176,284);ar(174,318,744,318)
    t(244,140,'内閣不信任の決議',20,a='end');t(306,214,'衆議院の解散',20,a='start');t(676,140,'弾劾裁判',20,a='start');t(614,214,'法律の違憲審査',20,a='end')
    t(460,274,'命令や処分の違憲審査',20);t(460,345,'最高裁判所長官の指名',20)
    L.append('<rect x="380" y="384" width="160" height="42" rx="8" fill="#fff" stroke="#2c5f86" stroke-width="1.8"/>');t(460,413,'国民',24)
    ar(380,404,158,350,'#2c5f86');ar(540,404,762,350,'#2c5f86');t(246,408,'世論',20,B,'end');t(676,408,'国民審査',20,B,'start')
    d=''.join(f'<marker id="sk{c}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#{c}"/></marker>' for c in('444','2c5f86'))
    return f'<svg viewBox="0 0 920 432" xmlns="http://www.w3.org/2000/svg" font-family="inherit"><defs>{d}</defs><line x1="460" y1="382" x2="460" y2="130" stroke="#2c5f86" stroke-width="2.2" marker-end="url(#sk2c5f86)"/>'+''.join(L)+T(470,168,'選挙',20,B,'start')+'</svg>'
def obi(xs,w=900,h=74,z=20):
    """1本の帯グラフ。xs＝[(名前,％,色)]"""
    x=0;o=[]
    for n,p,c in xs:
        d=w*p/100;o.append(f'<rect x="{x+1:.1f}" y="1" width="{d:.1f}" height="{h}" fill="{c}" stroke="#333" stroke-width="1.4"/>'+T(x+d/2,32,n,z,DK)+T(x+d/2,59,f'{p}％',z,DK));x+=d
    return f'<svg viewBox="0 0 {w+2} {h+2}" xmlns="http://www.w3.org/2000/svg" font-family="inherit">'+''.join(o)+'</svg>'
def f2(gr,uid,sub,unit,front,back):
    """復習の2周目（1枚・両面）。gr＝どの学年の範囲か。中身の書き方は r2 と同じ（やさしく・選ぶ問題を多めに・書く問題なし）"""
    k0=f'c2_u{uid:02d}_r2_1';old=OUT.get(k0)
    r2(2,uid,sub,unit,1,1,front,back)
    f,b,t=OUT.pop(k0)
    if old:OUT[k0]=old
    h=f'{sub}　{unit}　2周目　1枚目';n=f'中{gr}の復習　{sub}　{unit}　2周目'
    OUT[f'c{gr}_u{uid:02d}_fukushu2_1']=(f.replace(h+'／1枚',n).replace(h,n),b.replace(h,n),t)
def r31(uid,sub,unit,n,title,words,fig,qs,total=3):
    """中1の3周目（表＝ことばの箱＋図・問題6問、うら＝答え）。qs は r21 と同じ（'選' '語' '答'）。解説を①で始めない"""
    import random
    k2=f'c1_u{uid:02d}_r2_{n}';old=OUT.get(k2)
    r21(uid,sub,unit,n,title,[],fig,qs,total)
    f,b,t=OUT.pop(k2)
    if old:OUT[k2]=old
    w=list(words);random.Random(uid*13+n).shuffle(w)
    bx='<div class="kai"><b class="h0">ことばの箱</b>　まず、箱を見ないで答えよう。わからないときは、箱から選ぼう。<div style="padding-left:0;text-indent:0;margin-top:.5mm;font-weight:700">'+'　'.join(f'<span style="display:inline-block">{rb(x)}</span>' for x in w)+'</div></div>'
    f=f.replace('<div class="kai"><b class="h0">思い出そう</b></div>',bx)
    for x,y in(('2周目','3周目'),('上の「思い出そう」と図を見て答えよう','上の図を見て答えよう。わからないときは、ことばの箱から選ぼう'),('「思い出そう」と図をもう一度見て','答えの下の説明を読んで')):f=f.replace(x,y);b=b.replace(x,y)
    OUT[f'c1_u{uid:02d}_r3_{n}']=(f,b,t)
def ny(cat,no,sub,front,back):
    """中3の入試形式（入試組だけ・1枚両面・答えは別の紙）。cat＝geo/his/civ、no＝番号。front/back＝(題,[中身…])。中身は r2 と同じ（解説を①で始めない）。
    ヒントもことばの箱もなし。出力は c3_nyushi_{cat}_{no:02d}"""
    k=f'c3_u{90:02d}_r3_1';old=OUT.pop(k,None)
    r2(3,90,sub,'入試形式',1,1,(front[0],[],front[1]),(back[0],[],back[1]),lap=3)
    f,b,t=OUT.pop(k)
    if old:OUT[k]=old
    cut=lambda s:re.sub(r'<div class="kai" style="line-height:1.75">.*?11.5pt"></span></div>','<div class="kai" style="line-height:1.75"><b class="h0">入試形式</b>　何も見ないで解こう。資料は、すみずみまでよく読もう。</div>',s,flags=re.S)
    rp=lambda s:s.replace('　3周目　1枚目／1枚',f'　No.{no}').replace('　3周目　1枚目',f'　No.{no}').replace('まちがえた問題は、答えの下の説明を読んで、赤で書き直そう。','まちがえた問題は、答えの下の説明を読んで、赤で書き直そう。わからなかった言葉は、講座やプリントで確かめよう。')
    OUT[f'c3_nyushi_{cat}_{no:02d}']=(rp(cut(f)),rp(b),t)
