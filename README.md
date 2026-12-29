# ティッシュ - 3D日用品バトルロイヤル

React + Vite + Three.js製のブラウザゲーム。

## 開発

```bash
npm ci
npm run dev
```

## デプロイ (GitHub Pages)

```bash
npm run build
cp dist/index.html docs/index.html
cp -r dist/models docs/
```

`docs/` がGitHub Pagesで公開されます。

## 3Dモデル

キャラクターと木は GLB ファイル（`public/models/`）を読み込んで表示します。読み込めないときは、コードで作ったモデルが代わりに使われます。差し替え方は [`public/models/README.md`](public/models/README.md) を見てください。

日用品は全部で 416 種類あります（今回 40 種類 × 5 バリエーション = 200 種類を追加）。

## クレジット

- キャラクターと木の3Dモデル：Models by **Quaternius**（CC0 1.0）— https://quaternius.com
