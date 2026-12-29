# 3Dモデル（GLB）

`manifest.json` に書いた GLB ファイルを起動時に読み込みます。読み込みに失敗した場合は、コードで作ったモデルが自動で代わりに使われます。

| キー | 内容 |
| --- | --- |
| `characters.<キャラID>` | `file`（GLBのパス）、`colors`（マテリアル名ごとの色の上書き）、`emissive`、`clips`（アニメ名）、`hold`（`bone` / `position` / `rotation`：手に持つ位置）、`headBone` |
| `items.<モデルキー>` | 日用品を GLB に差し替えます（例: `"pan": {"file": "items/pan.glb", "scale": 1, "grip": 0.1}`） |
| `props.<キー>` | 街の小物。今は `tree`（`files`、`height`、`tintMaterial`）だけ使います |

## クレジット
- キャラクター（Smooth Male Casual / LongSleeve / Shirt / Suit）と木（Common Tree 1〜3）：**Quaternius**（CC0 1.0）。<https://quaternius.com>
  入手元：github.com/bstrauss23/quaternius-models
