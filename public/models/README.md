# 3Dモデル（GLB）

`manifest.json` に書いた GLB ファイルを起動時に読み込みます。読み込みに失敗した場合は、コードで作ったモデルが自動で代わりに使われます。

| キー | 内容 |
| --- | --- |
| `characters.<キャラID>` | `file`（GLBのパス）、`colors`（マテリアル名ごとの色の上書き）、`emissive`、`clips`（アニメ名）、`hold`（`bone` / `position` / `rotation`：手に持つ位置）、`headBone` |
| `items.<モデルキー>` | 日用品を GLB に差し替えます（例: `"pan": {"file": "items/pan.glb", "scale": 1, "grip": 0.1}`） |
| `buildings.<キー>` | 街の高精細ビル（`file`＝近景、`lod`＝遠景用の軽量版、`tintMaterial`・`tints`＝外壁の色替え） |
| `monsters.<キー>` | 怪獣（`file`、`height`、`colors`、`clips`）。キーは `src/game/kaiju.ts` の `KAIJU_SPECIES` と対応 |
| `props.<キー>` | 街の小物。今は `tree`（`files`、`height`、`tintMaterial`）だけ使います |

## クレジット
- キャラクター（Smooth Male Casual / LongSleeve / Shirt / Suit）と木（Common Tree 1〜3）：**Quaternius**（CC0 1.0）。<https://quaternius.com>
  入手元：github.com/bstrauss23/quaternius-models
- 街のレンガビル（Building_Large_2 / Medium_2 / Small_1）：**Quaternius** Modular City（CC0 1.0）。meshopt圧縮と遠景用の軽量版（*_lod.glb）を作成して同梱
- 怪獣（TRex・Triceratops・Stegosaurus・Apatosaurus・Parasaurolophus・Velociraptor）：**Quaternius** Dinosaur Animated Pack（CC0 1.0）。怪獣は試合で使う1体だけを読み込みます。入手元：github.com/SGTpepperoni94/quaternius-dinosaur-kit
