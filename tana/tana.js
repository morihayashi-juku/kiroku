/* ============================================================
   生徒ごとの教材棚（進度ボードの「生徒の棚」タブ）
   ・教材（PDF と回の一覧）は 英語 eigo・数学 sugaku の教材棚に置いたまま。
   ・tana/data/students.json の「生徒 → 学年・来る曜日・英語の組・数学の組」を読んで、生徒ごとに並べなおす。
   ・学年は進度ボードの学年ボタン（今日・全部・中1・中2…）で切りかえる（students.json の grade）。
   ・どの曜日に出すか：グループの day があればそれ。なければ kind で決める
       数学：study/mon＝月、それ以外（lesson/thu/hw/teacher）＝木　※中学のみ。高校（火・金）は day を書いている前提
       英語：mon＝月、teacher（先生用のこたえ）＝ファイル名に _Mon_ があれば月・なければ木、それ以外＝木
   ・その日の回：グループの見出しに日付（12/17 など）がある回をさがす。なければ「今ここ」（cur）の回。
   使い方：TANA.mount(要素, 学年)  学年＝'' 全部／'today' 今日／'中1' など。TANA.invalidate() で読みなおし。
   ============================================================ */
window.TANA = (() => {
"use strict";
const BASE = new URL(".", document.currentScript.src).href;          // …/kiroku/tana/
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store = {get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
               set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }};
/* 生徒の本名：この端末のブラウザの中（localStorage の tana-names）だけに保存し、GitHub には送らない。
   公開サイトに出るのは K・U・Y などの呼び名だけ。 */
const NK = "tana-names";
let NAMES = store.get(NK, {}) || {};
const nm = id => (NAMES[id] || "").trim() || id;
const SUBJ = {
  eigo:   {label: "英語", cls: "en", base: "/eigo/"},
  sugaku: {label: "数学", cls: "ma", base: "/sugaku/"}
};
const ORDER = ["eigo", "sugaku"];
const WD = {sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6};
const WJ = ["日", "月", "火", "水", "木", "金", "土"];
const PRINT_DPI = 200;
const TOUCH = navigator.maxTouchPoints > 1;

let S = null, TR = {}, LIB = new Map(), loading = null;
let EL = null, GRADE = "", VIEW = "day", DATE = null, LASTG = null, REG = [];

const getJ = async u => { const r = await fetch(u, {cache: "no-store"}); if (!r.ok) throw new Error(r.status + " " + u); return r.json(); };
function load() {
  if (loading) return loading;
  loading = (async () => {
    const s = await getJ(BASE + "data/students.json"), tr = {}, lib = new Map();
    const need = new Set();
    for (const st of s.students) for (const k of ORDER) if (st[k]) need.add(k + ":" + st[k]);
    const jobs = [...need].map(async key => { const [k, id] = key.split(":"); tr[key] = await getJ(SUBJ[k].base + "data/" + id + ".json"); });
    jobs.push(getJ("/sugaku/data/common.json").then(c => Promise.all((c.libraries || ["library"]).map(l =>
      getJ("/sugaku/data/" + l + ".json").then(d => { for (const it of d.items || []) lib.set(it.file, it); }).catch(() => {})))));
    await Promise.all(jobs);
    S = s; TR = tr; LIB = lib;
  })();
  loading.catch(() => { loading = null; });
  return loading;
}

/* ---------- データの読みかえ ---------- */
const track = (st, k) => st[k] ? TR[k + ":" + st[k]] : null;
function gDays(k, g) {
  if (g.day) return [].concat(g.day);
  const kd = g.kind;
  if (k === "sugaku") return (kd === "study" || kd === "mon") ? ["mon"] : ["thu"];
  if (kd === "mon") return ["mon"];
  if (kd === "teacher") return ["mon", "thu"];
  return ["thu"];
}
function itemOn(k, g, it, dayKey) {
  if (k !== "eigo" || g.kind !== "teacher" || g.day) return true;
  return (/_Mon_/i.test(it.file) ? "mon" : "thu") === dayKey;
}
function norm(k, g, it) {
  const url = SUBJ[k].base + "pdf/" + it.file;
  if (k === "sugaku") {
    const L = LIB.get(it.file) || {};
    return {k, file: it.file, url, title: it.title || L.title || it.file, note: it.note || L.note || "", pages: L.pages,
            copies: it.copies, kind: g.kind, ans: !!L.ans || /_ans\.pdf$/.test(it.file)};
  }
  return {k, file: it.file, url, title: it.title || it.file, note: it.note || "", pages: it.pages,
          copies: it.copies, kind: g.kind, ans: g.kind === "teacher" || /answers/.test(it.file)};
}
const curIdx = t => { const i = (t.sets || []).findIndex(x => x.cur); return i < 0 ? (t.sets || []).length - 1 : i; };
const mdRe = d => new RegExp("(^|[^0-9])" + (d.getMonth() + 1) + "/" + d.getDate() + "([^0-9]|$)");
function forDay(st, k, dayKey, date) {
  const t = track(st, k); if (!t) return null;
  const sets = t.sets || [], re = mdRe(date);
  let i = sets.findIndex(x => (x.groups || []).some(g => gDays(k, g).includes(dayKey) && re.test(g.label || ""))), fb = false;
  if (i < 0) { i = curIdx(t); fb = true; }
  const set = sets[i]; if (!set) return {t, set: null, groups: [], fb};
  const groups = (set.groups || []).filter(g => gDays(k, g).includes(dayKey))
    .map(g => ({...g, items: (g.items || []).filter(it => itemOn(k, g, it, dayKey))})).filter(g => g.items.length);
  return {t, set, groups, fb};
}

/* ---------- 生徒・日付 ---------- */
const studs = () => (S ? S.students : []).filter(st => !GRADE || GRADE === "today" || st.grade === GRADE);
const gradeOrder = () => (S.grades || []).map(g => g.id);
const classDays = () => [...new Set(studs().flatMap(st => st.days))].map(d => WD[d]).sort();
function today0() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
function nextClass(d, dir) {
  const cd = classDays(), x = new Date(d);
  if (!cd.length) return x;
  for (let i = 0; i < 14; i++) { x.setDate(x.getDate() + dir); if (cd.includes(x.getDay())) return x; }
  return x;
}
function startDay() { const t = today0(); return GRADE === "today" || classDays().includes(t.getDay()) ? t : nextClass(t, 1); }
const dayKeyOf = d => Object.keys(WD).find(k => WD[k] === d.getDay());
const md = d => (d.getMonth() + 1) + "/" + d.getDate();
const daysJ = st => st.days.map(d => WJ[WD[d]]).join("・");

/* ---------- 描く ----------
   見やすさの決まり（12/14 先生の希望「文字が多い」「どこを見るか迷う」）：
   ・プリントは教科ではなく「今日やる／宿題（わたす）／こたえ」の3つに分けて並べる。教科は 英・数 の小さな札で示す。
   ・プリントの説明（note）や回のメモは日ごとの画面に出さない（生徒の画面の「メモ」をひらくと見える）。
   ・こたえは赤い小さなボタンにまとめる（押すと画面で見られる＝丸つけ）。copies 0 の予備はいちばん下に小さく。 */
const role = x => x.ans ? "ans" : x.copies === 0 ? "spare" : x.kind === "hw" ? "hw" : "do";
const ROLE = {do: "今日やる", hw: "宿題（わたす）", ans: "こたえ（丸つけ）", spare: "予備"};
const tag = k => `<span class="t-tag ${SUBJ[k].cls}">${SUBJ[k].label[0]}</span>`;
function reg(x) { REG.push(x); return REG.length - 1; }
/* 表示用に短くする：組の印（（U・N）（K）など）と、こたえの欄の中の「（こたえ）」をはずす */
const short = x => { let t = x.title.replace(/（[UKNY・]+）/g, ""); if (x.ans) t = t.replace(/（こたえ）$/, ""); return t.trim() || x.title; };
function rowHTML(x) {
  return `<div class="t-it k-${esc(x.kind)}"><button type="button" class="t" data-tview="${reg(x)}">${tag(x.k)}<span>${esc(short(x))}</span></button>
    <a class="pdf" href="${esc(x.url)}" target="_blank" rel="noopener" aria-label="PDF">PDF</a></div>`;
}
const chipHTML = x => `<button type="button" class="t-chip${x.ans ? " ans" : ""}" data-tview="${reg(x)}">${tag(x.k)}${esc(short(x))}</button>`;
/* items（norm 済み）を役わりごとに並べる */
function rolesHTML(items, opt = {}) {
  const by = {do: [], hw: [], ans: [], spare: []};
  for (const x of items) by[role(x)].push(x);
  let h = "";
  for (const r of ["do", "hw"]) if (by[r].length) h += `<div class="t-role r-${r}">${ROLE[r]}</div>${by[r].map(rowHTML).join("")}`;
  if (by.ans.length) h += `<div class="t-role r-ans">${ROLE.ans}</div><div class="t-chips">${by.ans.map(chipHTML).join("")}</div>`;
  if (by.spare.length && !opt.noSpare) h += `<div class="t-role r-spare">${ROLE.spare}</div><div class="t-chips">${by.spare.map(chipHTML).join("")}</div>`;
  return h || '<div class="t-none t-small">プリントはありません</div>';
}
const flat = (k, groups) => groups.flatMap(g => (g.items || []).map(it => norm(k, g, it)));
const shortSet = s => s ? `${s.label || ""} ${s.title || ""}`.trim() : "";

function mount(el, grade) {
  EL = el; GRADE = grade || "";
  if (GRADE !== LASTG) { VIEW = "day"; DATE = null; LASTG = GRADE; }
  if (!S) { el.innerHTML = '<p class="hint">生徒の棚を読み込み中…</p>'; load().then(() => { if (EL === el) draw(); }).catch(e => { el.innerHTML = `<p class="hint">生徒の棚を読み込めませんでした（${esc(e.message)}）</p>`; }); return; }
  draw();
}
function draw() {
  if (!EL || !EL.isConnected) return;
  REG = [];
  const list = studs();
  if (!list.length) {
    EL.innerHTML = `<div class="tana"><p class="hint">${esc(GRADE)} はまだ生徒の棚に入っていません。今は「いまどこ」で見てください。</p></div>`;
    return;
  }
  if (VIEW !== "day" && !list.some(s => s.id === VIEW)) VIEW = "day";
  if (!DATE) DATE = startDay();
  const sub = `<div class="t-sub">${[["day", "日ごと"], ...list.map(s => [s.id, nm(s.id)])].map(([v, l]) =>
    `<button type="button" data-tgo="${esc(v)}" aria-pressed="${VIEW === v}">${esc(l)}</button>`).join("")}<button type="button" class="t-nmset" data-tact="names" aria-label="生徒の名前の設定">名前</button></div>`;
  EL.innerHTML = `<div class="tana">${sub}${VIEW === "day" ? dayHTML(list) : studentHTML(list.find(s => s.id === VIEW))}</div>`;
}
function colHTML(st, dk) {
  const av = `<button type="button" class="t-av" data-tgo="${esc(st.id)}" aria-label="${esc(st.id)} のページ">${esc(st.id)}</button>`;
  if (!st.days.includes(dk)) return `<div class="t-col off"><div class="t-who">${av}<div><div class="t-nm">${esc(NAMES[st.id] ? nm(st.id) : "")}</div><span class="t-none">お休みの曜日</span></div></div></div>`;
  const items = [], heads = [];
  let fb = false;
  for (const k of ORDER) {
    if (!st[k]) continue;
    const r = forDay(st, k, dk, DATE); if (!r) continue;
    if (r.fb) fb = true;
    heads.push(`<div class="t-cur">${tag(k)}<span>${esc(shortSet(r.set))}</span></div>`);
    items.push(...flat(k, r.groups));
  }
  return `<div class="t-col"><div class="t-who">${av}<div class="t-curs">${NAMES[st.id] ? `<div class="t-nm">${esc(nm(st.id))}</div>` : ""}${heads.join("")}</div></div>
    ${fb ? '<div class="t-fb">※日付の入った回がないので「今ここ」の回</div>' : ""}${rolesHTML(items)}</div>`;
}
function dayHTML(list) {
  const dk = dayKeyOf(DATE), isToday = +DATE === +today0();
  const shown = GRADE === "today" ? list.filter(st => st.days.includes(dk)) : list;
  const byG = gradeOrder().map(g => [g, shown.filter(s => s.grade === g)]).filter(([, a]) => a.length);
  const other = shown.filter(s => !gradeOrder().includes(s.grade)); if (other.length) byG.push(["", other]);
  const grids = byG.map(([g, a]) => `${byG.length > 1 ? `<h2 class="t-gr">${esc(g)}</h2>` : ""}<div class="t-grid" data-n="${a.length}">${a.map(st => colHTML(st, dk)).join("")}</div>`).join("");
  const nAns = uniqAns().length;
  return `<div class="t-bar">
      <div class="t-step"><button type="button" data-tday="-1" aria-label="前の授業日">◀</button>
        <div class="d">${md(DATE)}<span class="w">（${WJ[DATE.getDay()]}）</span>${isToday ? '<small>今日</small>' : ""}</div>
        <button type="button" data-tday="1" aria-label="次の授業日">▶</button></div>
      <div class="t-acts"><button type="button" class="t-btn main" data-tact="print"${shown.length ? "" : " disabled"}>印刷</button>
      <button type="button" class="t-btn red" data-tact="answers"${nAns ? "" : " disabled"}>丸つけ（こたえ ${nAns}）</button></div>
    </div>${grids || '<p class="hint">この日は授業のある生徒はいません。◀ ▶ で日を変えられます。</p>'}`;
}
function studentHTML(st) {
  const blocks = ORDER.filter(k => track(st, k)).map(k => {
    const t = track(st, k), ci = curIdx(t), sets = t.sets || [];
    const cur = sets[ci], next = sets.slice(ci + 1), before = sets.slice(0, ci).reverse();
    const setItems = s => flat(k, s.groups || []);
    const memo = s => s && s.note ? `<details class="t-memo"><summary>メモ</summary><p>${esc(s.note)}</p></details>` : "";
    const mini = s => `<details class="t-set"><summary>${esc(shortSet(s))}</summary>${rolesHTML(setItems(s))}${memo(s)}</details>`;
    return `<div class="t-col"><div class="t-shead">${tag(k)}<b>${SUBJ[k].label}</b></div>
      ${t.now && t.now.text ? `<div class="t-now">${esc(t.now.text)}</div>` : ""}
      ${cur ? `<div class="t-card"><div class="t-ctitle">${esc(shortSet(cur))}<span class="t-badge">今ここ</span></div>${rolesHTML(setItems(cur))}${memo(cur)}</div>` : ""}
      ${next.length ? `<div class="t-role">次の回</div>${next.map(mini).join("")}` : ""}
      ${before.length ? `<details class="t-set t-old"><summary>これまでの回（${before.length}）</summary>${before.map(mini).join("")}</details>` : ""}
      <a class="t-open" href="${SUBJ[k].base}" target="_blank" rel="noopener">${SUBJ[k].label}の教材棚 →</a></div>`;
  }).join("");
  const all = ORDER.filter(k => track(st, k)).flatMap(k => (track(st, k).log || []).map(l => ({...l, k})))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const li = l => `<li><span class="d">${esc((l.date || "").slice(5).replace("-", "/").replace(/^0/, ""))}</span>${tag(l.k)}<span>${l.issue ? '<b class="t-iss">つまずき</b>' : ""}${l.rate ? esc(l.rate) + " " : ""}${esc(l.text)}</span></li>`;
  return `<div class="t-who t-big"><span class="t-av">${esc(st.id)}</span><div>${NAMES[st.id] ? `<b class="t-bign">${esc(nm(st.id))}</b>　` : ""}<b>${esc(st.grade)}</b>　${esc(daysJ(st))}曜</div></div>
    <div class="t-two">${blocks}</div>
    <h2 class="t-gr">記録</h2>
    <ul class="t-logs">${all.slice(0, 5).map(li).join("") || '<li class="t-muted">まだありません</li>'}</ul>
    ${all.length > 5 ? `<details class="t-set t-old"><summary>もっと見る（${all.length - 5}）</summary><ul class="t-logs">${all.slice(5, 30).map(li).join("")}</ul></details>` : ""}
    <p class="t-small t-muted">休み・記録を書くときは「いまどこ」から。</p>`;
}

/* ---------- その日の生徒・プリント ---------- */
function dayStuds() { const dk = dayKeyOf(DATE); return studs().filter(st => st.days.includes(dk)); }
function uniqAns() {
  const dk = dayKeyOf(DATE), list = [], seen = new Map();
  for (const st of dayStuds()) for (const k of ORDER) {
    const r = forDay(st, k, dk, DATE); if (!r) continue;
    for (const g of r.groups) for (const it of g.items) {
      const x = norm(k, g, it);
      if (!x.ans || x.copies === 0) continue;
      if (seen.has(x.url)) { seen.get(x.url).ids.push(st.id); continue; }
      const o = {...x, ids: [st.id]}; seen.set(x.url, o); list.push(o);
    }
  }
  list.forEach(o => o.who = o.ids.map(nm).join("・") + " " + SUBJ[o.k].label[0]);
  return list;
}
/* まとめて印刷の部数：同じ組（英語の「2人」など）は、その組の copies を1回だけ数える。
   ちがう組が同じプリントを使うとき（数学の U と Y など）は足す。先生用のこたえは1部。 */
function dayJobs() {
  const dk = dayKeyOf(DATE), seen = new Set(), m = new Map();
  for (const st of dayStuds()) for (const k of ORDER) {
    if (!st[k]) continue;
    const key = k + ":" + st[k], r = forDay(st, k, dk, DATE); if (!r) continue;
    const first = !seen.has(key); seen.add(key);
    for (const g of r.groups) for (const it of g.items) {
      const x = norm(k, g, it);
      let e = m.get(x.url); if (!e) { e = {x, copies: 0, who: new Set()}; m.set(x.url, e); }
      e.who.add(st.id);
      if (!first) continue;
      const c = x.copies == null ? 1 : x.copies;
      e.copies = x.kind === "teacher" ? Math.max(e.copies, Math.min(c, 1)) : e.copies + c;
    }
  }
  return [...m.values()].map(e => ({...e, on: e.copies > 0 && (!e.x.ans || e.x.kind === "hw")}));
}

/* ---------- ダイアログ ---------- */
function dlg(id, html) {
  let d = document.getElementById(id);
  if (!d) { d = document.createElement("dialog"); d.id = id; d.className = "tana-dlg"; document.body.append(d); d.innerHTML = html; }
  return d;
}
let pdfjsP = null;
function pdfjs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (!pdfjsP) pdfjsP = new Promise((res, rej) => { const s = document.createElement("script"); s.src = "/sugaku/lib/pdfjs/pdf.min.js";
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "/sugaku/lib/pdfjs/pdf.worker.min.js"; res(window.pdfjsLib); };
    s.onerror = () => { pdfjsP = null; rej(new Error("pdf.js")); }; document.head.append(s); });
  return pdfjsP;
}
const docs = new Map();
async function getDoc(url) {
  const lib = await pdfjs();
  if (!docs.has(url)) { const p = lib.getDocument({url}).promise; p.catch(() => docs.delete(url)); docs.set(url, p); }
  return docs.get(url);
}
async function drawPage(url, n, cssW, ratio) {
  const doc = await getDoc(url), page = await doc.getPage(n);
  const base = page.getViewport({scale: 1}), vp = page.getViewport({scale: cssW * ratio / base.width});
  const c = document.createElement("canvas");
  c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  await page.render({canvasContext: ctx, viewport: vp}).promise;
  return c;
}

/* まとめて印刷 */
let JOBS = [], lastSel = [];
function openPrint() {
  JOBS = dayJobs();
  const d = dlg("tana-print-dlg", `<div class="dh"><span class="pt"></span><button type="button" class="t-btn" data-tclose>閉じる</button></div><div class="db"></div><div class="df"></div>`);
  d.querySelector(".pt").textContent = `${WJ[DATE.getDay()]}曜 ${md(DATE)} をまとめて印刷`;
  d.querySelector(".db").innerHTML = `<div style="font-size:12px;opacity:.7;margin-bottom:4px">こたえ（赤）は最初チェックなし（宿題のこたえはあり）。部数は変えられます。</div>` +
    JOBS.map((j, i) => `<label class="pl${j.x.ans ? " ans" : ""}"><input type="checkbox" data-pi="${i}"${j.on ? " checked" : ""}>
      <span class="nm">${esc(j.x.title)}<small>${SUBJ[j.x.k].label}・${esc([...j.who].map(nm).join("・"))}${j.x.pages ? "・" + j.x.pages + "ページ" : ""}</small></span>
      <input type="number" min="1" max="9" value="${Math.max(1, j.copies)}" data-pc="${i}"> 部</label>`).join("");
  d.querySelector(".df").innerHTML = `<button type="button" class="t-btn" data-tclose>やめる</button><button type="button" class="t-btn main" data-tact="pgo">印刷する</button>`;
  d.showModal();
}
async function doPrint(sel) {
  lastSel = sel;
  const d = document.getElementById("tana-print-dlg"), body = d.querySelector(".db"), foot = d.querySelector(".df");
  body.innerHTML = `<div class="pgt">準備しています…</div><div class="pgbar"><i></i></div>`; foot.innerHTML = "";
  let root = document.getElementById("tana-print");
  if (!root) { root = document.createElement("div"); root.id = "tana-print"; document.body.append(root); }
  root.querySelectorAll("img").forEach(im => URL.revokeObjectURL(im.src)); root.innerHTML = "";
  try {
    const ns = await Promise.all(sel.map(j => getDoc(j.x.url).then(dd => dd.numPages)));
    const total = ns.reduce((a, b) => a + b, 0), sheets = ns.reduce((a, n, i) => a + n * sel[i].copies, 0);
    let done = 0;
    for (let j = 0; j < sel.length; j++) {
      const list = [];
      for (let n = 1; n <= ns[j]; n++) {
        const doc = await getDoc(sel[j].x.url), pg = await doc.getPage(n), w = pg.getViewport({scale: 1}).width;
        const c = await drawPage(sel[j].x.url, n, w, PRINT_DPI / 72);
        list.push(await new Promise(r => c.toBlob(b => r(URL.createObjectURL(b)), "image/png")));
        c.width = c.height = 0; done++;
        body.querySelector(".pgbar i").style.width = (100 * done / total) + "%";
        body.querySelector(".pgt").textContent = `${done} / ${total} ページ（印刷するのは全部で ${sheets} ページ）`;
      }
      for (let c = 0; c < sel[j].copies; c++) for (const u of list) { const s = document.createElement("div"); s.className = "sheet"; const im = new Image(); im.src = u; s.append(im); root.append(s); }
    }
    await Promise.all([...root.querySelectorAll("img")].map(im => im.decode ? im.decode().catch(() => {}) : null));
    body.querySelector(".pgt").textContent = `用意ができました（全部で ${sheets} ページ）。印刷画面が出ないとき（iPad など）は「印刷画面を開く」${TOUCH ? "か「PDFで印刷」" : ""}を押してください。`;
    foot.innerHTML = `<button type="button" class="t-btn" data-tclose>閉じる</button>${TOUCH ? '<button type="button" class="t-btn" data-tact="pshare">PDFで印刷（共有）</button>' : ""}<button type="button" class="t-btn main" data-tact="pagain">印刷画面を開く</button>`;
    printNow();
  } catch (e) {
    body.querySelector(".pgt").textContent = "PDF が読めませんでした。ページを読みこみなおして、もう一度ためしてください。";
    foot.innerHTML = `<button type="button" class="t-btn" data-tclose>閉じる</button>`;
  }
}
function printNow() { document.body.classList.add("tana-printing"); setTimeout(() => window.print(), 50); }
async function sharePdfs() {
  try {
    const files = [];
    for (const j of lastSel) { const b = await (await fetch(j.x.url)).blob(); for (let c = 0; c < j.copies; c++) files.push(new File([b], (c ? c + "_" : "") + j.x.file, {type: "application/pdf"})); }
    if (navigator.canShare && navigator.canShare({files})) await navigator.share({files});
    else if (lastSel[0]) window.open(lastSel[0].x.url, "_blank");
  } catch (e) {}
}

/* こたえを見る（丸つけ） */
const ZOOMS = [0.6, 0.8, 1, 1.25, 1.5, 1.75, 2];
let zoom = store.get("tana-zoom", 1); if (!ZOOMS.includes(zoom)) zoom = 1;
let VL = [], VI = 0, vTok = 0;
function viewer() {
  let d = document.getElementById("tana-viewer");
  if (!d) {
    d = document.createElement("dialog"); d.id = "tana-viewer"; document.body.append(d);
    d.innerHTML = `<div class="vh"><div class="vtabs"></div><button type="button" class="z" data-tz="-1">−</button><button type="button" class="z" data-tz="1">＋</button><button type="button" class="z" data-tvclose style="min-width:60px">閉じる</button></div><div class="vbody"></div>`;
  }
  return d;
}
function openViewer(list, i) {
  VL = list; VI = i || 0;
  const d = viewer();
  d.querySelector(".vtabs").innerHTML = list.map((x, n) => `<button type="button" data-tvt="${n}">${esc((x.who ? x.who + "・" : "") + x.title)}</button>`).join("");
  d.showModal(); drawViewer();
}
async function drawViewer() {
  const tok = ++vTok, d = viewer(), body = d.querySelector(".vbody"), x = VL[VI];
  d.querySelectorAll(".vtabs button").forEach((b, n) => b.classList.toggle("on", n === VI));
  const on = d.querySelector(".vtabs .on"); if (on) on.scrollIntoView({inline: "nearest", block: "nearest"});
  body.innerHTML = ""; body.scrollTop = 0;
  const w = Math.floor(Math.min(820, Math.max(240, body.clientWidth - 24)) * zoom), ratio = Math.min(window.devicePixelRatio || 1, 2);
  try {
    const doc = await getDoc(x.url);
    for (let n = 1; n <= doc.numPages; n++) {
      if (tok !== vTok) return;
      const c = await drawPage(x.url, n, w, ratio);
      if (tok !== vTok) return;
      c.style.width = w + "px"; body.append(c);
    }
  } catch (e) { if (tok === vTok) body.innerHTML = '<p style="color:#fff">PDF が読めませんでした</p>'; }
}

/* 生徒の名前の設定（この端末だけ） */
function openNames() {
  const d = dlg("tana-names-dlg", `<div class="dh"><span>生徒の名前（この端末だけ）</span><button type="button" class="t-btn" data-tclose>閉じる</button></div><div class="db"></div><div class="df"></div>`);
  const all = S ? S.students : [];
  d.querySelector(".db").innerHTML = `<p class="tn-lead">入力した名前は、<b>この端末のこのブラウザの中だけ</b>に保存されます。GitHub やサイトには送らないので、ほかの人が開いても K・U・Y のままです。空にすると呼び名にもどります。</p>
    ${all.map(st => `<label class="tn-row"><span class="tn-id">${esc(st.id)}</span><span class="tn-g">${esc(st.grade || "")}</span><input type="text" data-nid="${esc(st.id)}" value="${esc(NAMES[st.id] || "")}" placeholder="名前（例：さくら）" autocomplete="off"></label>`).join("")}
    <details class="tn-move"><summary>ほかの端末に名前を移す</summary>
      <p>① この端末で「コピー」→ メモやAirDropで送る　② ほかの端末で生徒の棚の「名前」を開き、下の欄にはりつけて「読みこむ」</p>
      <div class="tn-btns"><button type="button" class="t-btn" data-tact="ncopy">名前をコピー</button></div>
      <textarea class="tn-in" rows="3" placeholder="ここにはりつける"></textarea>
      <div class="tn-btns"><button type="button" class="t-btn" data-tact="nimport">読みこむ</button><span class="tn-msg"></span></div>
    </details>`;
  d.querySelector(".df").innerHTML = `<button type="button" class="t-btn" data-tclose>やめる</button><button type="button" class="t-btn main" data-tact="nsave">保存</button>`;
  d.showModal();
}
function saveNames(obj) {
  const o = {};
  for (const [k, v] of Object.entries(obj || {})) { const t = String(v || "").trim().slice(0, 20); if (t) o[k] = t; }
  NAMES = o; store.set(NK, o);
}
const nameCode = () => "生徒の棚の名前:" + btoa(unescape(encodeURIComponent(JSON.stringify(NAMES))));
function readCode(txt) {
  const m = String(txt || "").match(/生徒の棚の名前:([A-Za-z0-9+/=]+)/);
  if (!m) return null;
  try { const o = JSON.parse(decodeURIComponent(escape(atob(m[1])))); return o && typeof o === "object" ? o : null; } catch (e) { return null; }
}

/* ---------- 操作 ---------- */
document.addEventListener("click", e => {
  const t = e.target;
  if (!t.closest || !(t.closest(".tana") || t.closest(".tana-dlg") || t.closest("#tana-viewer"))) return;
  const go = t.closest("[data-tgo]"); if (go) { VIEW = go.dataset.tgo; draw(); window.scrollTo(0, 0); return; }
  const dd = t.closest("[data-tday]"); if (dd) { DATE = nextClass(DATE, +dd.dataset.tday); draw(); return; }
  const v = t.closest("[data-tview]"); if (v) {
    const x = REG[+v.dataset.tview];
    if (x.ans && VIEW === "day") { const l = uniqAns(), i = l.findIndex(o => o.url === x.url); if (i >= 0) { openViewer(l, i); return; } }
    openViewer([x], 0); return; }
  const vt = t.closest("[data-tvt]"); if (vt) { VI = +vt.dataset.tvt; drawViewer(); return; }
  const z = t.closest("[data-tz]"); if (z) { zoom = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + +z.dataset.tz))]; store.set("tana-zoom", zoom); drawViewer(); return; }
  if (t.closest("[data-tvclose]")) { vTok++; viewer().close(); viewer().querySelector(".vbody").innerHTML = ""; return; }
  if (t.closest("[data-tclose]")) { const d = t.closest("dialog"); d.close(); document.body.classList.remove("tana-printing"); return; }
  const a = t.closest("[data-tact]"); if (!a) return;
  const act = a.dataset.tact;
  if (act === "print") openPrint();
  else if (act === "answers") { const l = uniqAns(); if (l.length) openViewer(l, 0); }
  else if (act === "pgo") {
    const d = document.getElementById("tana-print-dlg");
    const sel = JOBS.map((j, i) => ({...j, copies: Math.max(1, +d.querySelector(`[data-pc="${i}"]`).value || 1)})).filter((j, i) => d.querySelector(`[data-pi="${i}"]`).checked);
    if (sel.length) doPrint(sel);
  }
  else if (act === "pagain") printNow();
  else if (act === "names") openNames();
  else if (act === "nsave") {
    const d = document.getElementById("tana-names-dlg"), o = {};
    d.querySelectorAll("[data-nid]").forEach(i => { o[i.dataset.nid] = i.value; });
    saveNames(o); d.close(); draw();
  }
  else if (act === "ncopy") {
    const d = document.getElementById("tana-names-dlg"), o = {};
    d.querySelectorAll("[data-nid]").forEach(i => { o[i.dataset.nid] = i.value; });
    saveNames(o);
    const code = nameCode(), msg = d.querySelector(".tn-msg");
    (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => { msg.textContent = "コピーしました"; })
      .catch(() => { const ta = d.querySelector(".tn-in"); ta.value = code; ta.select(); msg.textContent = "上の欄の文字をコピーしてください"; });
  }
  else if (act === "nimport") {
    const d = document.getElementById("tana-names-dlg"), o = readCode(d.querySelector(".tn-in").value), msg = d.querySelector(".tn-msg");
    if (!o) { msg.textContent = "読みこめませんでした。コピーした文字をそのままはりつけてください"; return; }
    d.querySelectorAll("[data-nid]").forEach(i => { if (o[i.dataset.nid] != null) i.value = o[i.dataset.nid]; });
    msg.textContent = "読みこみました。「保存」を押すと決まります";
  }
  else if (act === "pshare") sharePdfs();
});

return {
  mount,
  invalidate() { loading = null; S = null; },
  _state: () => ({S, TR, GRADE, VIEW, DATE})
};
})();
