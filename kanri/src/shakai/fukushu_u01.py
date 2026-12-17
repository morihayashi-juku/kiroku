from lib import *
# ---------- 中2・中3 復習
GL='<svg style="float:right;margin:2mm 0 0 5mm" width="56mm" viewBox="0 0 168 108" font-family="U" font-size="12" font-weight="700"><circle cx="54" cy="54" r="50" fill="#eef4f8" stroke="#333"/><path d="M4,54A50,50 0 0 0 104,54Z" fill="#d5dee5" stroke="none"/><ellipse cx="54" cy="54" rx="50" ry="0.1" stroke="#111" stroke-width="2"/><circle cx="54" cy="54" r="50" fill="none" stroke="#333"/><text x="54" y="34" text-anchor="middle">北半球</text><text x="54" y="82" text-anchor="middle">南半球</text><text x="109" y="51">赤道</text><text x="109" y="65" font-size="10" font-weight="400">（緯度0度）</text></svg>'
mq=svg('continentsQ',26)
data=[('ロシア',1709),('カナダ',998),('アメリカ',983),('中国',960),('ブラジル',851),('オーストラリア',769),('日本',38)]
bars=''
for i,(n,v) in enumerate(data):
    y=4+i*15; w=v/1709*330
    bars+=f'<text x="96" y="{y+9}" font-size="10.5" text-anchor="end">{n}</text><rect x="101" y="{y}" width="{w:.1f}" height="11" fill="{"#333" if n=="日本" else "#9fb3c2"}" stroke="#333" stroke-width=".5"/><text x="{101+w+4:.1f}" y="{y+9}" font-size="10.5" font-weight="700">{v}</text>'
g=f'<svg viewBox="0 0 470 112" width="150mm" font-family="U"><line x1="101" y1="0" x2="101" y2="110" stroke="#333"/>{bars}</svg>'
B1=f'''<div class="pg B">{hd('地理　世界のすがた　中1の復習　1周目　1枚目／2枚（おもて）','大陸と海')}
<div class="top">
{P('①','地球の表面は、陸地が約3割、海が約7割である。海のほうが広いので、地球は「水の惑星」とよばれる。')}
{P('②','陸地には、六大陸と多くの島々がある。最も大きいのはユーラシア大陸で、日本はその東にある。ユーラシア大陸の南西にはアフリカ大陸、太平洋をはさんだ東には、北に北アメリカ大陸、南に南アメリカ大陸がある。最も小さいのはオーストラリア大陸で、日本の南にある。地球のいちばん南には、厚い氷におおわれた南極《なんきょく》大陸がある。')}
{P('③','海のうち、特に広い3つを三大洋という。広い順に、太平洋・大西洋・インド洋である。太平洋は、日本の東に広がる。大西洋は、ヨーロッパ・アフリカとアメリカの間にある。インド洋は、アフリカ大陸の東、インドの南にある。')}
{GL}{P('④','赤道《せきどう》は、地球を南北の半分に分ける線で、緯度《いど》0度である。赤道より北を北半球、南を南半球といい、陸地は北半球に多い。')}
</div>{FOLD}
<div class="bot"><h2>問題<small>地図の点線は赤道</small></h2>
<div style="display:flex;gap:4mm;align-items:flex-start"><div style="width:104mm;flex:none">{mq}</div>
<div style="flex:1"><div style="font-size:10pt;line-height:1.5"><b>1</b>　A〜Fの大陸、ア〜ウの海洋の名前を書こう。</div>
<div class="grid" style="grid-template-columns:1fr;gap:0">{''.join(f'<div style="height:7.1mm"><b>{x}</b><i></i></div>' for x in 'ABCDEF')}</div></div></div>
<div class="grid" style="margin:0 0 1.5mm">{''.join(f'<div><b>{x}</b><i></i></div>' for x in 'アイウ')}</div>
{Q(2,'地球の表面の、陸地と海の面積の割合は、約何対何か。',True,'①')}
{Q(3,'赤道が通っている大陸を、地図のA〜Fから2つ選ぼう。',True,'地図')}
{LAST}
{Q(4,'三大洋を、広い順に答えよう。',True).replace('class=a','class=a style="width:88mm"')}
</div><div class="ft"><span>地理　世界のすがた（中1の復習）1周目　1枚目・おもて</span><span>中学社会 解いて覚えるプリント</span></div></div>'''
B2=f'''<div class="pg B">{hd('地理　世界のすがた　中1の復習　1周目　1枚目／2枚（うら）','州と国々',False)}
<div class="top">
{P('⑤','世界は、アジア・ヨーロッパ・アフリカ・北アメリカ・南アメリカ・オセアニアの6つの州《しゅう》に分けられる。日本はアジア州の国である。ユーラシア大陸は、アジア州とヨーロッパ州に分かれる。オーストラリア大陸と太平洋の島々は、オセアニア州である。')}
{P('⑥','世界には190あまりの国がある。面積が最も大きい国はロシア連邦、最も小さい国はイタリアのローマの中にあるバチカン市国である。南アメリカ州で最も大きい国はブラジルである。人口が最も多い国はインドで、2023年に中国をぬいた。')}
{P('⑦','日本のように、まわりを海に囲まれた国を島国《しまぐに》（海洋国《かいようこく》）、モンゴルのように、海に面していない国を内陸国《ないりくこく》という。')}
{P('⑧','国境《こっきょう》には、山脈や川を利用したものと、緯線《いせん》や経線《けいせん》を利用したまっすぐなものがある。アフリカ州にまっすぐな国境が多いのは、ヨーロッパの国々が植民地《しょくみんち》[[ほかの国に支配された土地]]にしたとき、緯線や経線を使って境界を引いたからである。')}
</div>{FOLD}
<div class="bot"><h2>問題</h2>
<div style="font-size:9.5pt;font-weight:700">資料　面積の大きい国と日本（万km²）<span style="font-weight:400;font-size:8pt">　外務省の資料より作成</span></div><div style="text-align:center;height:35.5mm">{g}</div>
{Q(5,'ロシアの面積は、日本の約何倍か（整数で）。',True,'資料')}
{Q(6,'資料の国のうち、南アメリカ州の国と、オセアニア州の国を答えよう。<br>南アメリカ州<span class="bl" style="width:45mm"></span>　オセアニア州<span class="bl" style="width:45mm"></span>',False,'資料・⑤⑥')}
{W(7,'アフリカ州にまっすぐな国境が多い理由を、「植民地」「緯線や経線」を使って書こう。','⑧')}
{LAST}
{Q(8,'モンゴルのように、海に面していない国を何というか。')}
</div><div class="ft"><span>地理　世界のすがた（中1の復習）1周目　1枚目・うら</span><span>中学社会 解いて覚えるプリント</span></div></div>'''
B3=f'''<div class="pg">{hd('地理　世界のすがた　中1の復習　1周目　1枚目','答え（別の紙で渡す）',False)}<div style="height:3mm"></div>
{ans([(1,'A 北アメリカ大陸　B 南極大陸　C ユーラシア大陸<br>D 南アメリカ大陸　E アフリカ大陸　F オーストラリア大陸<br>ア インド洋　イ 太平洋　ウ 大西洋','②・③の段落'),(2,'（約）3：7','①の段落'),(3,'D・E（順番はどちらでもよい）','地図の点線（赤道）が通っている大陸をさがす'),(4,'太平洋・大西洋・インド洋','③の段落'),(5,'（約）45倍','1709÷38＝44.9…　小数第1位を四捨五入して45'),(6,'南アメリカ州…ブラジル　　オセアニア州…オーストラリア','資料と⑤・⑥の段落'),(7,'（例）ヨーロッパの国々が植民地にしたとき、緯線や経線を使って境界を引いたから。','⑧の段落　2つの言葉を使い、同じ内容が書けていれば正解'),(8,'内陸国','⑦の段落')])}
<div class="ft"><span>地理　世界のすがた（中1の復習）1周目　1枚目　答え</span><span>中学社会 解いて覚えるプリント</span></div></div>'''
OUT['c1_u01_fukushu1_1']=(B1+B2,B3,'大陸と海・州と国々')
