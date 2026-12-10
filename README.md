# TiktokLite-gofile

Gofile.io のシェアページを完全再現で表示するミラーサーバー。
`https://gofile.io/d/<code>` と同じ見た目で、動画/サムネイルは自サーバー経由で配信する。

## 動かし方

```
npm install
node src/server.js
```

デフォルトは `http://localhost:3000`。環境変数 `PORT` で変更可。

`/d/<code>` にアクセスすると gofile.io と同一の DOM を SSR で返す。
CSS・フォント・ロゴ・lucide アイコン JS は `/mirror/*` から gofile.io をプロキシ。
ファイルダウンロード/ストリーミングは `/dl/<code>/<fileId>/<name>` から
`accountToken` クッキーを付けて gofile のストレージへ中継する（Range 対応）。

## 構造

- `src/server.js` — Express。ルーティングと中継。
- `src/layout.js` — サイドバー / ヘッダー / フッター / `<head>`。gofile.io と同じマークアップ。
- `src/templates.js` — ファイル/フォルダページ本体のマークアップ。gofile 本家 `files/templates.js` 準拠。
- `src/gofile.js` — ゲストアカウント取得、`X-Website-Token` 付き `/contents` 取得、ダウンロード中継。
- `src/wt-loader.js` — gofile の `wt.obf.js` を Node の `vm` で読み込み `generateWT()` を露出。1 時間ごとに再取得して secret ローテーションに追従。
- `src/util.js` — `icon()` `formatBytes` などユーティリティ。

## 設計メモ

- 見た目は本家 `/assets/css/app.css` を `/mirror/assets/css/app.css` にパススルーして使うので、Tailwind のクラス名を本家と完全に一致させれば自動でピクセルパーフェクト。
- `wt.obf.js` に埋め込まれたシークレットは定期ローテーション + 古い tab への拒否があるので、長時間稼働プロセスは `wt-loader` の再取得に任せる。
- 動画ストリーミング時は gofile のストレージが `accountToken` クッキーを要求する。ゲストトークンをサーバー側で持ち、クライアントには露出しない。
- 現状はパブリック共有のみ想定。パスワード付きは `/d/<code>?p=<password>` で透過。
