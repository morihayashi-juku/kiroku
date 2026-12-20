"""プリントの右上に番号を入れる（2026-12-20 先生の希望）。
形：「中1　2周目　第18週　3日目」。週は、その学年の宿題の週（data/shakai.json の plan にある渡す日）だけを数える。
日目は 教材管理の画面（index.html の loadCat）と同じ数え方。こたえのPDFには「こたえ」を足す。

使い方：登録（plan を書きかえ）のあとに  python3 bango.py  を実行する。
- 番号はPDFの最後のコンテンツ（%KANRINO で始まる）として入れるので、何回実行しても二重にならない（古い番号は消してから入れ直す）。
- 同じプリントを、ちがう学年・週で使っているとき（中1の復習など）は、2つ目からは「元の名前__c3w05.pdf」のようなコピーを作り、plan のファイル名も書きかえる。
- PDF を作り直した（build.py）ときも、もう一度これを実行すれば番号が入る。
"""
import json, re, os, sys, io, shutil
from collections import defaultdict
from pypdf import PdfReader, PdfWriter
from pypdf.generic import NameObject, StreamObject, DictionaryObject, ArrayObject, FloatObject, NumberObject, ContentStream
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

H = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(H, '../../pdf/shakai/')
J = os.path.join(H, '../../data/shakai.json')
pdfmetrics.registerFont(TTFont('UB', '/home/claude/work/src/BIZUDPGothic-Bold.ttf'))
GC = {'中1': 'c1', '中2': 'c2', '中3': 'c3'}
MARK = b'%KANRINO'


def lap_of(name):
    m = re.match(r'^(中\dの復習)', name)
    if '入試形式' in name: return '入試形式'
    if '実力対策' in name: return '実力対策'
    n = re.search(r'([123])周目', name)
    s = f'{n[1]}周目' if n else ''
    return (m[1] + s) if m else s


def days(entries):
    """index.html と同じ：復習でない分（a）と復習（b）。7枚より多い週は1日2枚（a[i], b[i]）"""
    a, b, frm = [], [], 1
    for p in entries:
        if p.get('from'): frm = p['from']
        for it in p['items']:
            (b if re.match(r'^中\dの復習', p['name']) else a).append((p, it))
    n = len(a) + len(b); out = []
    if n > 7:
        for i in range(max(len(a), len(b))):
            for x in (a[i] if i < len(a) else None, b[i] if i < len(b) else None):
                if x: out.append((x, frm + i))
    else:
        for i, x in enumerate(a + b): out.append((x, frm + i))
    return out


def stamp_pdf(src, dst, label):
    buf = io.BytesIO()
    W, Hh = 595, 842
    c = canvas.Canvas(buf, pagesize=(W, Hh))
    fs = 9.5; tw = pdfmetrics.stringWidth(label, 'UB', fs)
    x1 = 558; x0 = x1 - tw - 12; y0 = Hh - 30; h = 14
    c.setLineWidth(0.8); c.setStrokeColorRGB(.25, .25, .25); c.setFillColorRGB(1, 1, 1)
    c.roundRect(x0, y0, x1 - x0, h, 3, stroke=1, fill=1)
    c.setFillColorRGB(.1, .1, .1); c.setFont('UB', fs); c.drawString(x0 + 6, y0 + 3.6, label)
    c.save(); buf.seek(0)
    sp = PdfReader(buf).pages[0]
    r = PdfReader(src); w = PdfWriter(clone_from=r)
    for pg in w.pages:
        ph = float(pg.mediabox.height)
        # 前の番号を消す
        cont = pg.get('/Contents')
        arr = cont.get_object() if cont is not None else None
        arr = list(arr) if isinstance(arr, ArrayObject) else ([cont] if cont is not None else [])
        keep = [s for s in arr if not s.get_object().get_data().startswith(MARK)]
        res = pg['/Resources'].get_object() if '/Resources' in pg else DictionaryObject()
        xo = res.get('/XObject')
        if xo is not None and '/KanriNo' in xo.get_object(): del xo.get_object()['/KanriNo']
        # 新しい番号（フォームXObject）
        fx = StreamObject()
        fx.set_data(sp.get_contents().get_data())
        fx.update({NameObject('/Type'): NameObject('/XObject'), NameObject('/Subtype'): NameObject('/Form'),
                   NameObject('/BBox'): ArrayObject([FloatObject(0), FloatObject(0), FloatObject(W), FloatObject(Hh)]),
                   NameObject('/Resources'): sp['/Resources'].get_object().clone(w)})
        ref = w._add_object(fx)
        if xo is None:
            res[NameObject('/XObject')] = DictionaryObject(); xo = res['/XObject']
        xo.get_object()[NameObject('/KanriNo')] = ref
        pg[NameObject('/Resources')] = res
        dy = ph - Hh
        # 元の内容を q…Q で囲んでから、番号を重ねる（どちらも %KANRINO 付きなので、次に入れ直すときに消える）
        q0 = StreamObject(); q0.set_data(MARK + b'\nq\n')
        cs = StreamObject(); cs.set_data(MARK + f'\nQ q 1 0 0 1 0 {dy:.2f} cm /KanriNo Do Q\n'.encode())
        pg[NameObject('/Contents')] = ArrayObject([w._add_object(q0)] + keep + [w._add_object(cs)])
    tmp = dst + '.tmp'
    with open(tmp, 'wb') as f: w.write(f)
    os.replace(tmp, dst)


def main(only=None):
    d = json.load(open(J, encoding='utf8'))
    plan = d['plan']
    byg = defaultdict(list)
    for p in plan: byg[p['grade']].append(p)
    uses = []  # (p, it, label)
    for g, ps in byg.items():
        dates = sorted({p['date'] for p in ps})
        for wi, dt in enumerate(dates, 1):
            ent = [p for p in ps if p['date'] == dt]
            for (p, it), day in days(ent):
                uses.append((p, it, f'{g}　{lap_of(p["name"])}　第{wi}週　{day}日目', g, wi))
    base = lambda f: re.sub(r'__c\dw\d+(?=(_ans)?\.pdf$)', '', f)
    seen = {}; changed = 0; done = 0
    for p, it, label, g, wi in sorted(uses, key=lambda u: (u[0]['date'], u[3])):
        f0 = base(it['file'])
        if f0 in seen and seen[f0] != (g, wi):
            nf = f0[:-4] + f'__{GC[g]}w{wi:02d}.pdf'
        else:
            seen.setdefault(f0, (g, wi)); nf = f0
        pairs = [(f0, nf, label)]
        if it.get('ans'):
            a0 = base(it['ans']); na = a0 if nf == f0 else a0[:-8] + nf[len(f0) - 4:-4] + '_ans.pdf'
            pairs.append((a0, na, label + '　こたえ'))
            if it['ans'] != na: it['ans'] = na; changed += 1
        if it['file'] != nf: it['file'] = nf; changed += 1
        for s, t, lb in pairs:
            if only and not any(o in s for o in only): continue
            if s != t: shutil.copyfile(P + s, P + t)
            stamp_pdf(P + t, P + t, lb); done += 1
    if changed:
        with open(J, 'w', encoding='utf8') as fo: fo.write(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
    print('番号を入れた', done, '／ plan のファイル名を変えた', changed)


if __name__ == '__main__':
    main(sys.argv[1:] or None)
