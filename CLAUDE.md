# kiroku — Claude への引き継ぎメモ

このリポジトリには、塾の先生用のページがいくつか入っている（GitHub Pages：https://morihayashi-juku.github.io/kiroku/）。くわしくは README.md。

| フォルダ | 中身 |
|---|---|
| `shindo/` | プリント進度ボード（数学 sugaku・英語 eigo の教材棚のデータを読む） |
| `tana/` | 生徒の棚（教材棚のデータを生徒ごとに並べなおす） |
| `kanri/` | **学習管理システム**（12/15〜。教材棚・進度ボードとはつながっていない単独のアプリ） |

## 学習管理システム（kanri/）の決まり（12/15 先生と決めた）
- 画面（`kanri/index.html`）は先生が iPad で使う。**生徒の追加・教材（プリント）の追加は、画面からではなく Claude がする**（先生がチャットで頼む）。
- 授業中に先生が画面から入れる「進捗の記録」「指導メモ」は、画面が鍵（`shindo-gh-token`）を使って `kanri/data/records.json` に直接書く。Claude も読んで、次のプリントを決めるのに使う。
- **公開サイトなので、ファイルに本名を書かない。** 生徒の id は呼び名（K・U・Y・A など）。本名は先生の端末の中だけ（画面の「名前」設定）。

### 画面（12/15 の形）
- 生徒管理のいちばん上に **学年ごとのプリント**（まだ済んでいないプリントの「まとめて印刷」「こたえを見る」。同じプリントは1つにまとめ、部数＝使う生徒の数）。生徒の画面にも「やるプリントを印刷」「こたえを見る」、カードに「見る・印刷・こたえ・全部済」。最後のページまで記録（または「全部済」）すると「済のプリント」にしまわれ、こたえにも出なくなる。
- **教材管理＝数学・英語の教材棚にあるプリントの一覧**（sugaku の `data/common.json`・`library*.json`、eigo の `common.json` の `tracks`（なければ `futari`・`hitori`）の組の JSON を読むだけ。見る・印刷・こたえ）。**数学も英語も学年で分ける**（英語は組の JSON の `grade`、なければ中1。同じ学年の組の回は新しい順にかわるがわる並べ、回の横に組の名前を小さく出す）。生徒への割り当ては materials.json（Claude）。
- PDF は pdf.js（`/sugaku/lib/pdfjs/`）で画面に出す・画像にして印刷する。materials の `pdf`・`ans` は `https://morihayashi-juku.github.io/…` で書いてよい（画面で `/sugaku/pdf/…` に直して読む）。

### ファイル
- `kanri/data/students.json`：`{updated, students:[{id, grade, status, note}]}`
  - `id`＝呼び名（かぶらないように）。`grade`＝`中1`〜`中3`・`高1`〜`高3`・`その他`（**小学生は入れない**）。`status`＝`在籍中`・`休塾`・`退塾`。`note`＝ひとこと（曜日など。本名・家庭のことは書かない）。
  - 生徒をやめさせるときは消さずに `status: "退塾"`（記録が残る）。
- `kanri/data/materials.json`：`{updated, materials:[{id, sid, subject, title, start, end, base, pdf, ans, status, note}]}`
  - **教材は基本はプリント**。1件＝1つのプリント。`sid`＝生徒の id。`start`〜`end`＝ページ（プリントなら `1`〜ページ数）。`base`＝登録したときにもう終わっていたページ（ふつうは `0`＝まだ）。
  - `id` は `{sid}-{日付}-{短い英数字}` のように、ほかとかぶらないもの（例 `K-1217-yougo2`）。
  - `pdf`・`ans`：プリントとこたえの URL（教材棚にあるなら `https://morihayashi-juku.github.io/sugaku/pdf/…` など。なくてもよい）。画面のカードに「プリント」「こたえ」のボタンが出る。
  - `status`：`学習中`（ふつう）・`中断`。**完了は記録から自動**（最後のページまで記録されたら「完了」になり、カードは「終わったプリント」にしまわれる）。
  - 同じプリントを何人かでやるときは、生徒ごとに1件ずつ足す（記録は生徒ごと）。
- `kanri/data/records.json`：`{updated, records:[{id, sid, mid, date, from, to, memo, at}], memos:[{id, sid, date, text, at}]}`
  - 先生の画面が書く。Claude が直すのは先生に頼まれたときだけ。作業の前に必ず `git pull --rebase`（画面からの書きこみと重ならないように）。

### よくある作業
- 「中2の○○を追加して」→ 呼び名を決めて（先生が言わなければ聞く）`students.json` に1行足す。本名は先生の端末の「名前」で入れてもらう。
- 「K に○○のプリントを追加して」→ `materials.json` に1件足す（ページ数・教科・あれば pdf/ans）。
- 「K の進み具合は？」→ `records.json` の K の記録と `materials.json` を見て答える。
- どれも `updated` を今日にして、JSON が正しいか確かめてから commit・push（push のあと1〜2分で画面に出る。画面の ⚙ →「最新にする」）。
