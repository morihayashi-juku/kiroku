/* ============================================================
   生徒ごとの教材棚（進度ボードの「生徒の棚」タブ）
   ・教材（PDF と回の一覧）は 英語 eigo・数学 sugaku の教材棚に置いたまま。
   ・tana/data/students.json の「生徒 → 学年・来る曜日・英語の組・数学の組」を読んで、生徒ごとに並べなおす。
   ・学年は進度ボードの学年ボタン（今日・全部・中1・中2…）で切りかえる（students.json の grade）。
   ・どの曜日に出すか：グループの day があればそれ。なければ kind で決める
       数学：study/mon＝月、それ以外（lesson/thu/hw/teacher）＝木　※中学のみ。高校（火・金）は day を書いている前提
       英語：mon＝月、teacher（先生用のこたえ）＝ファイル名に _Mon_ があれば月・なければ木、それ以外＝木
   ・その日の回：グループの見出しに日付（12/17 など）がある回をさがす。なければ「今ここ」（cur）の回。
   使い方：TANA.mount(要素, 学年, {app})  学年＝'' 全部／'today' 今日／'中1' など。app＝true でアプリの形（下にタブ）。TANA.invalidate() で読みなおし。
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

let S = null, TR = {}, LIB = new Map(), STEP = new Map(), EUNIT = new Map(), loading = null;
let EL = null, GRADE = "", VIEW = "home", DATE = null, LASTG = null, REG = [];

const getJ = async u => { const r = await fetch(u, {cache: "no-store"}); if (!r.ok) throw new Error(r.status + " " + u); return r.json(); };
function load() {
  if (loading) return loading;
  loading = (async () => {
    const s = await getJ(BASE + "data/students.json"), tr = {}, lib = new Map();
    const need = new Set();
    for (const st of s.students) for (const k of ORDER) if (st[k]) need.add(k + ":" + st[k]);
    const jobs = [...need].map(async key => { const [k, id] = key.split(":"); tr[key] = await getJ(SUBJ[k].base + "data/" + id + ".json"); });
    const step = new Map(), eu = new Map();
    jobs.push(getJ("/sugaku/data/common.json").then(c => {
      for (const u of c.units || []) (u.steps || []).forEach((x, i, a) => step.set(x.id, {unit: u.name, step: x.name, i, n: a.length}));
      return Promise.all((c.libraries || ["library"]).map(l =>
        getJ("/sugaku/data/" + l + ".json").then(d => { for (const it of d.items || []) lib.set(it.file, it); }).catch(() => {})));
    }));
    jobs.push(getJ("/eigo/data/common.json").then(c => (c.units || []).forEach((u, i, a) => eu.set(u.id, {name: u.name, i, n: a.length}))).catch(() => {}));
    await Promise.all(jobs);
    /* 進度ボードで書きこんだばかりの記録（サイトに出るまで1〜2分）を重ねる */
    try { for (const p of JSON.parse(localStorage.getItem("shindo-pending") || "[]")) {
      if (p.op !== "add" || Date.now() - p.at > 15 * 60e3) continue;
      const t = tr[p.src + ":" + p.id]; if (!t) continue; t.log = Array.isArray(t.log) ? t.log : [];
      if (!t.log.some(l => l.date === p.e.date && l.text === p.e.text)) t.log.unshift({...p.e});
    } } catch (e) {}
    S = s; TR = tr; LIB = lib; STEP = step; EUNIT = eu;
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

/* ---------- 生徒のようす（一覧・カルテ用） ----------
   英語の「2人」のように1つの組を何人かで使うときは、記録の who（または「休み（1人：K）」「K：…」）で、その子の記録だけをえらぶ。 */
const keyOf = (st, k) => k + ":" + st[k];
const shared = (st, k) => S.students.filter(o => o[k] && o[k] === st[k]).length > 1;
const isAbs = l => /^休み/.test(l.text || "");
function myLogs(st, k) {
  const t = track(st, k); if (!t) return [];
  const others = S.students.filter(o => o.id !== st.id && o[k] === st[k]).map(o => o.id);
  return (t.log || []).filter(l => {
    if (l.who) return l.who === st.id;
    const m = (l.text || "").match(/^休み（1人：([^）]+)）/); if (m) return m[1] === st.id;
    return !others.some(o => (l.text || "").startsWith(o + "："));
  });
}
function status(st) {
  const out = [];
  if (st.days.includes(dayKeyOf(today0()))) out.push(["today", "今日"]);
  const ks = ORDER.filter(k => track(st, k));
  if (ks.some(k => { const l = myLogs(st, k); return l.length > 1 && isAbs(l[0]) && isAbs(l[1]); })) out.push(["abs", "休みが続く"]);
  const iss = ks.reduce((n, k) => n + myLogs(st, k).filter(l => l.issue && !l.solved).length, 0);
  if (iss) out.push(["iss", "つまずき " + iss]);
  if (!out.some(o => o[0] !== "today")) out.push(["ok", "学習中"]);
  return out;
}
const badges = st => status(st).map(([c, l]) => `<span class="t-st s-${c}">${esc(l)}</span>`).join("");
const lastRate = (st, k) => (myLogs(st, k).find(l => l.rate) || {}).rate || "";
/* 単元の中の位置（数学＝単元のステップ、英語＝単元の順番） */
function where(k, set) {
  if (!set) return null;
  if (k === "sugaku") { const p = (set.steps || []).map(id => STEP.get(id)).find(Boolean); return p ? {unit: p.unit, step: p.step, i: p.i, n: p.n} : null; }
  const u = (set.units || []).map(id => EUNIT.get(id)).find(Boolean); return u ? {unit: u.name, step: "", i: u.i, n: u.n} : null;
}

/* ---------- 画面の切りかえ（12/15 先生の希望「ホーム画面がほしい・使いやすく」） ----------
   画面は ホーム／授業（印刷・丸つけ）／生徒（一覧→カルテ）／履歴 の4つ。
   アプリとして開いたとき（tana/index.html・ホーム画面に追加して使う）は下に大きなタブ、進度ボードの中では上にタブ。 */
let APP = false;
const NAV = [["home", "ホーム", "⌂"], ["day", "授業", "▤"], ["list", "生徒", "☺"], ["log", "履歴", "≡"]];
function mount(el, grade, opt = {}) {
  EL = el; APP = !!opt.app; GRADE = grade || "";
  if (GRADE !== LASTG) { if (!APP) VIEW = "home"; DATE = null; LASTG = GRADE; }
  if (!S) { el.innerHTML = '<p class="hint t-loading">読み込み中…</p>'; load().then(() => { if (EL === el) draw(); }).catch(e => { el.innerHTML = `<p class="hint">読み込めませんでした（${esc(e.message)}）。電波を確かめて、もう一度開いてください。</p>`; }); return; }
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
  const st = list.find(s => s.id === VIEW);
  if (!st && !NAV.some(n => n[0] === VIEW)) VIEW = "home";
  if (!DATE) DATE = startDay();
  const cur = st ? "list" : VIEW;
  const nav = `<nav class="${APP ? "t-bnav" : "t-sub"}">${NAV.map(([v, l, ic]) =>
    `<button type="button" data-tgo="${v}" aria-pressed="${cur === v}">${APP ? `<i>${ic}</i>` : ""}<span>${l}</span></button>`).join("")}${APP ? "" : '<button type="button" class="t-nmset" data-tact="names" aria-label="生徒の名前の設定">名前</button>'}</nav>`;
  const body = VIEW === "home" ? homeHTML(list) : VIEW === "day" ? dayHTML(list) : VIEW === "log" ? allLogHTML(list) : st ? karteHTML(st) : listHTML(list);
  EL.innerHTML = `<div class="tana${APP ? " app" : ""}">${APP ? "" : nav}${st ? '<button type="button" class="t-back" data-tgo="list">‹ 生徒一覧</button>' : ""}${body}${APP ? nav : ""}</div>`;
}

/* ---------- ホーム ---------- */
function homeHTML(list) {
  const t = today0(), dk = dayKeyOf(t), come = list.filter(s => s.days.includes(dk));
  const next = come.length ? t : nextClass(t, 1), nc = list.filter(s => s.days.includes(dayKeyOf(next)));
  const isT = +next === +t;
  const lesson = `<div class="t-hero">
      <div class="h1">${isT ? "今日の授業" : "今日は授業がありません"}</div>
      ${isT ? "" : '<div class="h2">次の授業</div>'}
      <div class="hd">${md(next)}<small>（${WJ[next.getDay()]}）</small></div>
      <div class="hs">${nc.map(s => `<span class="t-av sm">${esc(s.id)}</span><span class="hn">${esc(nm(s.id))}</span>`).join("")}</div>
      <div class="hb"><button type="button" class="t-btn big" data-tgo="day" data-tdate="${+next}">プリントを見る・印刷</button>
        <button type="button" class="t-btn big red" data-tgo="day" data-tdate="${+next}" data-tthen="answers">丸つけ</button></div></div>`;
  const care = [];
  for (const s of list) for (const [c, l] of status(s)) if (c === "abs" || c === "iss") care.push(`<button type="button" class="t-care" data-tgo="${esc(s.id)}"><span class="t-av sm">${esc(s.id)}</span><span class="n">${esc(nm(s.id))}</span><span class="t-st s-${c}">${esc(l)}</span><span class="ch">›</span></button>`);
  const tiles = [["day", "授業", "今日の分を印刷・丸つけ", "▤"], ["list", "生徒", "一覧・カルテ・記録する", "☺"], ["log", "履歴", "日付ごとの学習のようす", "≡"], ["board", "進度ボード", "見える化・カレンダー", "▦"]];
  const recent = list.flatMap(s => ORDER.filter(k => track(s, k)).flatMap(k => myLogs(s, k).slice(0, 6).map(l => ({...l, k, s}))))
    .sort((a, b) => (b.date || "").localeCompare(a.date || "")).filter((l, i, a) => a.findIndex(o => o.date === l.date && o.text === l.text && o.k === l.k) === i).slice(0, 5);
  return `${lesson}
    <div class="t-tiles">${tiles.map(([v, l, d, ic]) => v === "board"
      ? `<a class="t-tile" href="/kiroku/shindo/"><i>${ic}</i><b>${l}</b><span>${d}</span></a>`
      : `<button type="button" class="t-tile" data-tgo="${v}"><i>${ic}</i><b>${l}</b><span>${d}</span></button>`).join("")}</div>
    <h2 class="t-gr">気になる子</h2>
    ${care.length ? `<div class="t-cares">${care.join("")}</div>` : '<p class="t-muted t-small">いまはいません（休みが続く子・つまずきが残っている子がここに出ます）</p>'}
    <h2 class="t-gr">最近の記録</h2>
    <ul class="t-logs">${recent.map(l => `<li><span class="d">${esc((l.date || "").slice(5).replace("-", "/").replace(/^0/, ""))}</span>${tag(l.k)}<b class="t-who2">${esc(nm(l.s.id))}</b><span>${esc((l.text || "").replace(new RegExp("^" + l.s.id + "："), ""))}</span></li>`).join("") || '<li class="t-muted">まだありません</li>'}</ul>
    ${APP ? '<div class="t-appfoot"><button type="button" class="t-btn" data-tact="names">名前の設定</button><button type="button" class="t-btn" data-tact="reload">最新にする</button></div>' : ""}`;
}

/* ---------- 履歴（全員） ---------- */
let LOGF = "";
function allLogHTML(list) {
  const ids = list.map(s => s.id); if (LOGF && !ids.includes(LOGF)) LOGF = "";
  const rows = list.filter(s => !LOGF || s.id === LOGF).flatMap(s => ORDER.filter(k => track(s, k)).flatMap(k => myLogs(s, k).map(l => ({...l, k, s}))))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const seen = new Set(), out = [];
  for (const l of rows) { const key = l.k + l.date + l.text; const o = out.find(x => x.key === key); if (o) { o.ids.push(l.s.id); continue; } out.push({...l, key, ids: [l.s.id]}); }
  const chips = `<div class="t-fchips">${[["", "全員"], ...list.map(s => [s.id, nm(s.id)])].map(([v, l]) => `<button type="button" data-tlogf="${esc(v)}" aria-pressed="${LOGF === v}">${esc(l)}</button>`).join("")}</div>`;
  const row = l => `<tr class="${isAbs(l) ? "abs" : ""}"><td class="d">${esc((l.date || "").slice(5).replace("-", "/").replace(/^0/, ""))}</td>
    <td class="w">${esc(l.ids.map(nm).join("・"))}</td><td>${tag(l.k)}</td>
    <td class="c">${l.issue ? `<b class="t-iss">${l.solved ? "解消" : "つまずき"}</b>` : ""}${esc((l.text || "").replace(/^[A-Z]：/, ""))}</td><td class="rt">${esc(l.rate || "")}</td></tr>`;
  return `<h2 class="t-gr" style="margin-top:4px">学習履歴</h2>${chips}
    <table class="t-tbl t-tbl5"><thead><tr><th>日付</th><th>生徒</th><th>教科</th><th>内容</th><th>でき</th></tr></thead><tbody>${out.slice(0, 60).map(row).join("") || '<tr><td colspan="5" class="t-muted">まだありません</td></tr>'}</tbody></table>`;
}

/* ---------- 生徒一覧 ---------- */
function listHTML(list) {
  const card = s => {
    const cur = ORDER.filter(k => track(s, k)).map(k => { const t2 = track(s, k), x = (t2.sets || [])[curIdx(t2)];
      return `<div class="t-cur">${tag(k)}<span>${esc(shortSet(x))}</span></div>`; }).join("");
    return `<button type="button" class="t-card2" data-tgo="${esc(s.id)}">
      <span class="t-av">${esc(s.id)}</span>
      <span class="b"><span class="n">${esc(nm(s.id))}</span><span class="m">${esc(s.grade)}・${esc(daysJ(s))}曜</span>${cur}</span>
      <span class="r">${badges(s)}<span class="ch">›</span></span></button>`;
  };
  return `<div class="t-lhead"><b>生徒一覧</b><span>${list.length}名</span></div><div class="t-list">${list.map(card).join("")}</div>
    <p class="t-small t-muted">生徒を足す・外すときはチャットで伝えてください（呼び名・学年・曜日・英語と数学の組）。</p>`;
}

/* ---------- カルテ（生徒1人） ---------- */
let KTAB = "kyozai";
function karteHTML(st) {
  const tabs = [["kyozai", "教材"], ["rireki", "学習履歴"], ["memo", "指導メモ"]];
  const head = `<div class="t-khead"><span class="t-av">${esc(st.id)}</span><div class="b"><div class="n">${esc(nm(st.id))}</div><div class="m">${esc(st.grade)}・${esc(daysJ(st))}曜</div></div><div class="r">${badges(st)}</div></div>
    <div class="t-ktabs">${tabs.map(([v, l]) => `<button type="button" data-tktab="${v}" aria-pressed="${KTAB === v}">${l}</button>`).join("")}
      <button type="button" class="t-absbtn" data-tact="abs" data-tst="${esc(st.id)}">休み</button></div>`;
  return head + (KTAB === "rireki" ? rirekiHTML(st) : KTAB === "memo" ? memoHTML(st) : kyozaiHTML(st));
}
function kyozaiHTML(st) {
  const ks = ORDER.filter(k => track(st, k));
  return `<div class="t-two">${ks.map(k => {
    const t = track(st, k), ci = curIdx(t), sets = t.sets || [], cur = sets[ci], nx = sets[ci + 1], w = where(k, cur), r = lastRate(st, k);
    const items = cur ? flat(k, cur.groups || []) : [];
    return `<div class="t-mat ${SUBJ[k].cls}">
      <div class="t-mtop"><span class="t-chipsub">${SUBJ[k].label}</span>${r ? `<span class="t-rate">前回 ${esc(r)}</span>` : ""}</div>
      <div class="t-mttl">${esc(shortSet(cur)) || "まだ回がありません"}</div>
      ${w ? `<div class="t-mpos"><span>${esc(w.unit)}${w.step ? "　" + esc(w.step) : ""}</span><span>${w.i + 1} / ${w.n}</span></div><div class="t-mbar"><i style="width:${Math.round(100 * (w.i + 1) / w.n)}%"></i></div>` : ""}
      <div class="t-mnx">次：${nx ? esc(shortSet(nx)) : '<span class="t-muted">まだ作っていません</span>'}</div>
      <div class="t-mrec"><span>今日のできぐあい</span>${["◎", "○", "△"].map(x => `<button type="button" data-trec="${x}" data-tst="${esc(st.id)}" data-tk="${k}">${x}</button>`).join("")}</div>
      <details class="t-set"><summary>この回のプリント（${items.length}）</summary>${rolesHTML(items)}</details>
      ${ci > 0 ? `<details class="t-set t-old"><summary>これまでの回（${ci}）</summary>${sets.slice(0, ci).reverse().map(x => `<div class="t-oldrow">${esc(shortSet(x))}</div>`).join("")}</details>` : ""}
      <a class="t-open" href="${SUBJ[k].base}" target="_blank" rel="noopener">${SUBJ[k].label}の教材棚 →</a></div>`;
  }).join("")}</div>`;
}
function rirekiHTML(st) {
  const all = ORDER.filter(k => track(st, k)).flatMap(k => myLogs(st, k).map(l => ({...l, k})))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const setName = (k, id) => { const t = track(st, k); const x = id && (t.sets || []).find(s => s.id === id); return x ? x.label || "" : ""; };
  const row = l => `<tr class="${isAbs(l) ? "abs" : ""}"><td class="d">${esc((l.date || "").slice(5).replace("-", "/").replace(/^0/, ""))}</td>
    <td>${tag(l.k)}</td><td class="c">${l.issue ? `<b class="t-iss">${l.solved ? "解消" : "つまずき"}</b>` : ""}${(() => { const tx = (l.text || "").replace(new RegExp("^" + st.id + "："), ""), sn = setName(l.k, l.set); return esc(sn && !tx.includes(sn) ? sn + " " + tx : tx); })()}</td><td class="rt">${esc(l.rate || "")}</td></tr>`;
  return `<table class="t-tbl"><thead><tr><th>日付</th><th>教科</th><th>内容</th><th>でき</th></tr></thead><tbody>${all.slice(0, 40).map(row).join("") || '<tr><td colspan="4" class="t-muted">まだありません</td></tr>'}</tbody></table>
    ${all.length > 40 ? `<p class="t-small t-muted">ほかに ${all.length - 40} 件（教材棚の記録で見られます）</p>` : ""}`;
}
function memoHTML(st) {
  const ks = ORDER.filter(k => track(st, k));
  const iss = ks.flatMap(k => myLogs(st, k).filter(l => l.issue && !l.solved).map(l => ({...l, k})));
  return `<div class="t-memo2"><h3>つまずき（まだ解消していない）</h3>
    ${iss.length ? `<ul class="t-logs">${iss.map(l => `<li><span class="d">${esc((l.date || "").slice(5).replace("-", "/").replace(/^0/, ""))}</span>${tag(l.k)}<span>${esc(l.text)}</span></li>`).join("")}</ul>` : '<p class="t-muted t-small">ありません</p>'}
    <h3>今ここのひとこと</h3>
    ${ks.map(k => { const t = track(st, k); return `<p class="t-nowp">${tag(k)} ${esc(t.now && t.now.text || "（なし）")}</p>`; }).join("")}
    <div class="t-memobtns">${ks.map(k => `<button type="button" class="t-btn" data-trec="" data-tst="${esc(st.id)}" data-tk="${k}">${SUBJ[k].label}のメモを書く</button>`).join("")}</div>
    <p class="t-small t-muted">メモは英語・数学の教材棚の「記録」に1行足されます（公開サイトなので本名は書かないでください）。</p></div>`;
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
/* ---------- 授業中に数タップで記録する（進度ボードの書きこみを使う） ----------
   書くのは教材棚の組の JSON の log の先頭に1行だけ（進度ボードと同じ決まり）。回（cur）は動かさない（回を進めるのは教材を作るチャット）。 */
const API = () => window.SHINDO_API || OWN;
/* アプリとして開いたとき（進度ボードの外）の書きこみ。鍵（shindo-gh-token）と「書きこんだばかりの記録」（shindo-pending）は進度ボードと同じものを使う */
const OWN = (() => {
  const TK = "shindo-gh-token", PK = "shindo-pending";
  const tok = () => { try { return localStorage.getItem(TK) || ""; } catch (e) { return ""; } };
  const b64d = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), c => c.charCodeAt(0)));
  const b64e = s => { const b = new TextEncoder().encode(s); let x = ""; for (let i = 0; i < b.length; i += 0x8000) x += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(x); };
  const gh = (p, o = {}) => fetch("https://api.github.com" + p, {...o, cache: "no-store", headers: {Accept: "application/vnd.github+json", Authorization: "Bearer " + tok(), "X-GitHub-Api-Version": "2022-11-28", ...(o.body ? {"Content-Type": "application/json"} : {})}});
  async function addLog(key, e) {
    const [repo, id] = key.split("/"), path = `/repos/morihayashi-juku/${repo}/contents/data/${id}.json`;
    for (let k = 0; k < 3; k++) {
      const r = await gh(path + "?ref=main");
      if (r.status === 401) throw new Error("鍵が使えません（まちがい・期限切れ）。「名前の設定」の下の「鍵」から入れ直してください。");
      if (!r.ok) throw new Error("教材棚のデータを読めませんでした（" + r.status + "）");
      const j = await r.json(), raw = b64d(j.content), d = JSON.parse(raw);
      d.log = Array.isArray(d.log) ? d.log : []; d.log.unshift(e); d.updated = new Date().toLocaleDateString("sv-SE");
      const out = JSON.stringify(d, null, 1) + (raw.endsWith("\n") ? "\n" : "");
      const w = await gh(path, {method: "PUT", body: JSON.stringify({message: `記録（生徒の棚）：${d.name || id} ${e.date} ${e.text.slice(0, 30)}`, content: b64e(out), sha: j.sha, branch: "main"})});
      if (w.ok) { try { const p = JSON.parse(localStorage.getItem(PK) || "[]"); p.push({op: "add", src: repo, id, e, upd: d.updated, at: Date.now()}); localStorage.setItem(PK, JSON.stringify(p)); } catch (x) {} return; }
      if (w.status === 409 || w.status === 422) { await new Promise(z => setTimeout(z, 800)); continue; }
      if (w.status === 401 || w.status === 403 || w.status === 404) throw new Error("この鍵では " + repo + " に書きこめません。鍵の Repository access と Contents（Read and write）を確かめてください。");
      throw new Error("書きこめませんでした（" + w.status + "）");
    }
    throw new Error("ほかの書きこみと重なりました。少し待ってもう一度押してください。");
  }
  function askTok(after) {
    if (tok()) return false;
    const d = dlg("tana-key-dlg", `<div class="dh"><span>書きこみの鍵</span><button type="button" class="t-btn" data-tclose>閉じる</button></div><div class="db"></div><div class="df"></div>`);
    d.querySelector(".db").innerHTML = `<p class="tn-lead">記録を書くには、最初に1回だけ「鍵」を入れます。進度ボードで鍵を入れたことがある端末なら、同じブラウザで開けばそのまま使えます。</p>
      <p class="tn-lead">鍵の作り方は <a href="/kiroku/shindo/" target="_blank" rel="noopener">進度ボード</a> の「設定」に書いてあります（github_pat_ で始まる文字）。</p>
      <label class="tr-row col"><span>鍵</span><input type="password" name="tk" autocomplete="off" placeholder="github_pat_…"></label><p class="err" hidden></p>`;
    d.querySelector(".df").innerHTML = `<button type="button" class="t-btn" data-tclose>やめる</button><button type="button" class="t-btn main" data-tact="keygo">保存</button>`;
    d._after = after; d.showModal(); return true;
  }
  async function keyGo() {
    const d = document.getElementById("tana-key-dlg"), v = d.querySelector('[name="tk"]').value.trim(), err = d.querySelector(".err");
    if (!/^(github_pat_|ghp_)/.test(v)) { err.textContent = "github_pat_ で始まる文字を貼ってください"; err.hidden = false; return; }
    try { localStorage.setItem(TK, v); } catch (e) {}
    const r = await gh("/repos/morihayashi-juku/sugaku/contents/data/common.json?ref=main");
    if (r.status === 401) { try { localStorage.removeItem(TK); } catch (e) {} err.textContent = "この鍵は使えませんでした。コピーし直して貼ってください。"; err.hidden = false; return; }
    d.close(); toast("鍵を保存しました"); if (d._after) setTimeout(d._after, 50);
  }
  return {hasTok: () => !!tok(), askTok, addLog, note: x => toast(x), keyGo};
})();
function toast(x) {
  let n = document.getElementById("tana-toast");
  if (!n) { n = document.createElement("div"); n.id = "tana-toast"; document.body.append(n); }
  n.textContent = x; n.className = "on"; clearTimeout(n._t); n._t = setTimeout(() => { n.className = ""; }, 3500);
}
function lastClass(st) { const x = today0(); for (let i = 0; i < 8; i++) { const y = new Date(x); y.setDate(x.getDate() - i); if (st.days.includes(dayKeyOf(y))) return y; } return x; }
const isoD = d => d.toLocaleDateString("sv-SE");
function needKey(after) { const a = API(); if (!a) throw new Error("書きこみの準備ができていません"); return a.askTok(after); }
function openRec(stId, k, rate) {
  const st = S.students.find(s => s.id === stId), t = track(st, k), cur = (t.sets || [])[curIdx(t)];
  if (needKey(() => openRec(stId, k, rate))) return;
  const d = dlg("tana-rec-dlg", `<div class="dh"><span class="rt"></span><button type="button" class="t-btn" data-tclose>閉じる</button></div><div class="db"></div><div class="df"></div>`);
  d.dataset.st = stId; d.dataset.k = k;
  d.querySelector(".rt").textContent = `${nm(stId)}・${SUBJ[k].label}　${rate ? "できぐあい" : "メモ"}を記録`;
  d.querySelector(".db").innerHTML = `<div class="tr-set">${esc(shortSet(cur))}</div>
    <label class="tr-row"><span>日付</span><input type="date" name="date" value="${isoD(lastClass(st))}"></label>
    <div class="tr-rates">${["◎", "○", "△"].map(x => `<label><input type="radio" name="rate" value="${x}"${x === rate ? " checked" : ""}><span>${x}</span></label>`).join("")}<label><input type="radio" name="rate" value=""${rate ? "" : " checked"}><span class="no">なし</span></label></div>
    <label class="tr-row col"><span>ひとこと（なくてもよい）</span><input type="text" name="text" placeholder="例：比例の式はできた・符号でまちがえる" autocomplete="off"></label>
    <label class="tr-chk"><input type="checkbox" name="issue"> つまずきとして残す（解消するまで「指導メモ」に出ます）</label>
    <p class="err" hidden></p>`;
  d.querySelector(".df").innerHTML = `<button type="button" class="t-btn" data-tclose>やめる</button><button type="button" class="t-btn main" data-tact="recgo">記録する</button>`;
  d.showModal();
}
function openAbsT(stId) {
  const st = S.students.find(s => s.id === stId);
  if (needKey(() => openAbsT(stId))) return;
  const d = dlg("tana-abs-dlg", `<div class="dh"><span class="rt"></span><button type="button" class="t-btn" data-tclose>閉じる</button></div><div class="db"></div><div class="df"></div>`);
  d.dataset.st = stId;
  d.querySelector(".rt").textContent = `${nm(stId)} の休み`;
  d.querySelector(".db").innerHTML = `<label class="tr-row"><span>日付</span><input type="date" name="date" value="${isoD(lastClass(st))}"></label>
    <div class="tr-subs">${ORDER.filter(k => track(st, k)).map(k => `<label class="tr-chk"><input type="checkbox" name="k" value="${k}" checked> ${SUBJ[k].label}${shared(st, k) ? "（組の中の1人として書きます）" : ""}</label>`).join("")}</div>
    <label class="tr-row col"><span>理由・どうするか（なくてもよい）</span><input type="text" name="why" placeholder="例：体調不良。プリントは次の木曜に" autocomplete="off"></label>
    <p class="err" hidden></p>`;
  d.querySelector(".df").innerHTML = `<button type="button" class="t-btn" data-tclose>やめる</button><button type="button" class="t-btn main" data-tact="absgo">休みを記録</button>`;
  d.showModal();
}
async function write(d, jobs, msg) {
  const btn = d.querySelector('[data-tact$="go"]'), err = d.querySelector(".err");
  err.hidden = true; btn.disabled = true; const o = btn.textContent; btn.textContent = "書きこみ中…";
  try {
    for (const [st, k, e] of jobs) {
      await API().addLog(k + "/" + st[k], e);
      const t = track(st, k); t.log = Array.isArray(t.log) ? t.log : []; t.log.unshift(e);
    }
    d.close(); draw(); if (API().note) API().note(msg);
  } catch (e) { err.textContent = e.message || String(e); err.hidden = false; }
  finally { btn.disabled = false; btn.textContent = o; }
}
function recGo() {
  const d = document.getElementById("tana-rec-dlg"), st = S.students.find(s => s.id === d.dataset.st), k = d.dataset.k;
  const t = track(st, k), cur = (t.sets || [])[curIdx(t)];
  const date = d.querySelector('[name="date"]').value || isoD(today0());
  const rate = (d.querySelector('[name="rate"]:checked') || {}).value || "";
  const memo = d.querySelector('[name="text"]').value.trim(), issue = d.querySelector('[name="issue"]').checked;
  const err = d.querySelector(".err");
  if (!rate && !memo) { err.textContent = "できぐあいか、ひとことを入れてください"; err.hidden = false; return; }
  const body = memo || `${shortSet(cur)}${rate ? "：" + rate : ""}`;
  const e = {date, text: (shared(st, k) ? st.id + "：" : "") + body};
  if (cur && cur.id) e.set = cur.id;
  if (rate) e.rate = rate;
  if (issue) { e.issue = true; if (k === "sugaku" && cur && (cur.steps || [])[0]) e.step = cur.steps[0]; }
  if (shared(st, k)) e.who = st.id;
  write(d, [[st, k, e]], "記録しました");
}
function absGo() {
  const d = document.getElementById("tana-abs-dlg"), st = S.students.find(s => s.id === d.dataset.st);
  const date = d.querySelector('[name="date"]').value || isoD(today0()), why = d.querySelector('[name="why"]').value.trim();
  const ks = [...d.querySelectorAll('[name="k"]:checked')].map(i => i.value);
  if (!ks.length) { const err = d.querySelector(".err"); err.textContent = "教科をえらんでください"; err.hidden = false; return; }
  write(d, ks.map(k => {
    const sh = shared(st, k), e = {date, text: sh ? `休み（1人：${st.id}）${why ? "。" + why : ""}` : `休み${why ? "（" + why + "）" : ""}`};
    if (sh) e.who = st.id; return [st, k, e];
  }), "休みを記録しました");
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
  const go = t.closest("[data-tgo]"); if (go) { VIEW = go.dataset.tgo; if (go.dataset.tdate) DATE = new Date(+go.dataset.tdate); if (!NAV.some(n => n[0] === VIEW)) KTAB = "kyozai"; if (APP) store.set("tana-view", VIEW); draw(); window.scrollTo(0, 0);
    if (go.dataset.tthen === "answers") { const l = uniqAns(); if (l.length) openViewer(l, 0); } return; }
  const lf = t.closest("[data-tlogf]"); if (lf) { LOGF = lf.dataset.tlogf; draw(); return; }
  const kt = t.closest("[data-tktab]"); if (kt) { KTAB = kt.dataset.tktab; draw(); return; }
  const rc = t.closest("[data-trec]"); if (rc) { openRec(rc.dataset.tst, rc.dataset.tk, rc.dataset.trec); return; }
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
  else if (act === "reload") { loading = null; S = null; mount(EL, GRADE, {app: APP}); }
  else if (act === "abs") openAbsT(a.dataset.tst);
  else if (act === "keygo") OWN.keyGo();
  else if (act === "recgo") recGo();
  else if (act === "absgo") absGo();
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
  setView(v) { VIEW = v || "home"; },
  invalidate() { loading = null; S = null; },
  _state: () => ({S, TR, GRADE, VIEW, DATE})
};
})();
