import { RNG } from './util';

export type Attr = '硬' | '柔' | '液';
export type ItemType = '消耗型' | '一発型' | '強固型';
export type SpecialKind = 'smash' | 'combo' | 'splash' | 'barrage';

/** 遠距離型の弾の見た目 */
export type ProjKind = 'band' | 'pebble' | 'dart' | 'bean' | 'disc' | 'boomerang' | 'paper' | 'balloon' | 'water' | 'ring' | 'box';
/** 遠距離型日用品の性能 */
export interface RangedDef {
  /** shot=まっすぐ撃つ / throw=投げる / lob=山なりに投げる / spread=散弾 / boomerang=戻ってくる / stream=水流 */
  kind: 'shot' | 'throw' | 'lob' | 'spread' | 'boomerang' | 'stream';
  proj: ProjKind;
  /** 弾速 (m/s) */
  speed: number;
  /** 射程 (m) */
  range: number;
  /** 重力 (m/s²) */
  grav: number;
  /** 1発の間隔 (秒) */
  rate: number;
  /** 近接基準の攻撃力に掛ける倍率 */
  dmgK: number;
  /** 弾数（耐久）に掛ける倍率 */
  ammo: number;
  pellets?: number;
  spread?: number;
  /** 着弾時の範囲ダメージ半径 */
  splash?: number;
  /** 命中時の鈍足秒数 */
  slow?: number;
  /** 貫通する */
  pierce?: boolean;
  /** 攻撃力や会心に関係なく必ずこのダメージ */
  fixedDmg?: number;
  /** 命中した相手の移動速度に掛ける倍率と秒数 */
  slowK?: number;
  slowDur?: number;
  /** 外れたら落ちた場所に置かれて、また拾える */
  drop?: boolean;
  /** v=縦にカーブ / h=横にカーブ */
  curve?: 'v' | 'h';
}

export interface ItemDef {
  id: number;
  name: string;
  model: string;
  attr: Attr;
  type: ItemType;
  maxDur: number;
  atk: number;
  color: number;
  scale: number;
  weapon: boolean;
  special: { name: string; kind: SpecialKind; power: number };
  heal?: number;
  price?: number;
  heal_desc?: string;
  /** 図鑑用の分類名（フライパン、歯ブラシなど） */
  group?: string;
  /** 今回追加した新日用品 */
  isNew?: boolean;
  /** 遠距離型（弾を撃つ・投げる） */
  ranged?: RangedDef;
  /** 食べると移動速度アップ: k=上がる割合 0.5で+50%、dur=秒数 */
  speedBuff?: { k: number; dur: number };
  /** 当てた相手の防御力ダウン: k=割合、dur=秒数 */
  defDown?: { k: number; dur: number };
  /** 固有モーション: shake=思い切り振って中身を噴き出す */
  motion?: 'shake';
  /** エリアで拾う限定。ショップでは売っていない */
  fieldOnly?: boolean;
  /** 図鑑の説明文 */
  desc?: string;
}

type V = [string, number, number?, Attr?, ('消' | '一' | '強')?];
type G = [string, string, Attr, '消' | '一' | '強', string, V[]];

// [model, 短縮名, 属性, 型, 型記号, バリエーション[名前, 色, 倍率, 属性上書き, 型上書き]]
const GROUPS: G[] = [
  ['pan', 'フライパン', '硬', '強', '強', [['鉄のフライパン', 0x2b2b2e], ['テフロンフライパン', 0x1c1c1e, 1.05], ['卵焼き器', 0x3a3a3d, 0.7, '硬', '消'], ['ミニスキレット', 0x222226, 0.6], ['中華鍋', 0x333336, 1.3], ['銅のフライパン', 0xb87333, 1, '硬', '消']]],
  ['pot', '鍋', '硬', '強', '強', [['ステンレス鍋', 0xc6cacd], ['ホーロー鍋', 0xd94a3a, 1.1], ['土鍋', 0x7a5a3c, 1, '硬', '消'], ['片手鍋', 0x9ea3a6, 0.8, '硬', '消'], ['圧力鍋', 0xb8bcc0, 1.1]]],
  ['kettle', 'やかん', '液', '消', '消', [['やかん', 0xc9ced1], ['笛吹きケトル', 0xd4a017, 1.05], ['ホーローやかん', 0x2b5fa8], ['麦茶ポット', 0x6e4a2a, 0.9, '液', '強']]],
  ['teapot', 'ティーポット', '液', '消', '消', [['急須', 0x3f5f4a], ['洋風ティーポット', 0xf0ece4], ['南部鉄瓶', 0x232326, 1, '硬', '強']]],
  ['mug', 'マグカップ', '硬', '消', '消', [['白いマグカップ', 0xf2f2ef], ['青いマグカップ', 0x3a68b0], ['湯のみ', 0x5a7a5a, 0.85], ['ビールジョッキ', 0xdfe8ec, 1.25, '硬', '強'], ['ステンレスタンブラー', 0xb9bec2, 1.1, '硬', '強']]],
  ['plate', '皿', '硬', '一', '一', [['白い大皿', 0xf4f4f0, 1.2], ['絵皿', 0x2f5f9f], ['カレー皿', 0xe9e4d6, 1.1], ['木の皿', 0x9a6a3c, 1, '硬', '強']]],
  ['bowl', 'ボウル', '硬', '消', '消', [['ステンレスボウル', 0xc4c8cb, 1.2], ['茶碗', 0xe9e5da, 0.7, '硬', '一'], ['どんぶり', 0xc44b3a, 0.9], ['サラダボウル', 0x7ab0c0, 1.1, '硬', '消'], ['すり鉢', 0x8a6a4a, 1, '硬', '強']]],
  ['ladle', 'おたま', '硬', '消', '消', [['ステンレスおたま', 0xbfc3c6], ['木のしゃもじ', 0xc79a62, 1, '柔'], ['玉じゃくし', 0x5a5a5e]]],
  ['rollpin', '麺棒', '硬', '強', '強', [['木の麺棒', 0xc79a62], ['白い麺棒', 0xeeeeee, 1, '硬', '消'], ['すりこぎ', 0x8a6a42, 0.8, '硬', '消']]],
  ['cutboard', 'まな板', '硬', '強', '強', [['木のまな板', 0xc8a070], ['プラまな板', 0xf4f4f0, 1, '硬', '消'], ['大きなまな板', 0xb88a58, 1.3]]],
  ['lid', '鍋のフタ', '硬', '消', '消', [['ガラスのフタ', 0xbfe0ea], ['ステンレスのフタ', 0xc6cacd, 1.1], ['落としブタ', 0x9a6a3c, 0.9, '硬', '一']]],
  ['spatula', 'フライ返し', '柔', '消', '消', [['シリコンヘラ', 0xe0503c], ['木のヘラ', 0xc79a62, 1, '硬'], ['ターナー', 0x303034, 1, '硬']]],
  ['thermos', '水筒', '液', '強', '強', [['ステンレス水筒', 0xb9bec2], ['魔法瓶', 0x2b4a8a, 1.15], ['ピンクの水筒', 0xe88aa8, 0.85, '液', '消'], ['大型ジャグ', 0xe8e8e8, 1.3, '液', '消']]],
  ['petbottle', 'ペットボトル', '液', '一', '一', [['ミネラルウォーター', 0x9fd4ee], ['お茶のペットボトル', 0x6a8a3a], ['炭酸飲料', 0x2a1a14], ['2Lボトル', 0xb9e0f0, 1.5, '液', '消'], ['スポーツドリンク', 0xf2f2f2], ['空きペットボトル', 0xd8eef7, 1, '柔', '消']]],
  ['winebottle', 'ビン', '硬', '一', '一', [['ワインボトル', 0x2a4a2a], ['ビール瓶', 0x6a4318], ['一升瓶', 0x3f6a3a, 1.3, '硬', '消'], ['ウイスキー瓶', 0x8a5a2a, 0.95], ['ジャム瓶', 0xc84a3a, 0.5, '硬', '一']]],
  ['carton', '牛乳パック', '液', '一', '一', [['牛乳パック', 0xf4f4f6], ['ジュースパック', 0xe8903a], ['コーヒー牛乳', 0x7a4a2a], ['豆乳パック', 0xd6d09a]]],
  ['can', '缶', '硬', '一', '一', [['缶コーヒー', 0x3a2a22], ['缶ビール', 0xd8b020], ['ツナ缶', 0x4a7ab0, 0.8], ['トマト缶', 0xc83a2a, 1.1], ['お菓子の缶', 0xd9594a, 1.3, '硬', '消']]],
  ['ricecooker', '炊飯器', '硬', '強', '強', [['炊飯器', 0xf0f0ee], ['黒い炊飯器', 0x222226, 1.05], ['ホットプレート', 0x2a2a2e, 1.2, '硬', '消']]],
  ['broom', 'ほうき', '柔', '消', '消', [['竹ぼうき', 0xb89a5a, 1.3], ['室内ほうき', 0xd8b04a], ['長柄ほうき', 0x4a7ac0, 1.1, '柔', '強']]],
  ['mop', 'モップ', '液', '消', '消', [['糸モップ', 0xf0eee4], ['青いモップ', 0x3a78c8], ['フロアモップ', 0xe8d44a, 1, '柔'], ['雑巾がけモップ', 0xd8d8d0, 1.1, '柔', '強']]],
  ['plunger', 'ラバーカップ', '柔', '消', '消', [['ラバーカップ', 0xc83a2a], ['青いラバーカップ', 0x3a68c8], ['強力吸盤', 0x2a2a2e, 0.9]]],
  ['bucket', 'バケツ', '液', '強', '強', [['青いバケツ', 0x2f6fc8], ['ブリキのバケツ', 0xb9bec2, 1, '硬'], ['赤いバケツ', 0xd2382c], ['折りたたみバケツ', 0x3aa86a, 0.9, '液', '消']]],
  ['dustpan', 'ちりとり', '硬', '消', '消', [['ちりとり', 0x3a8ac8], ['ブリキのちりとり', 0xb9bec2, 1.1], ['ミニちりとり', 0xe8903a, 0.7]]],
  ['duster', 'ハタキ', '柔', '消', '消', [['羽ハタキ', 0xf0d870], ['ほこり取り', 0x6a8ad0], ['フワフワダスター', 0xe88aa8]]],
  ['spray', 'スプレーボトル', '液', '消', '消', [['霧吹き', 0xc8e0ee], ['除菌スプレー', 0x7ac8a8], ['窓用クリーナー', 0x58a8e8], ['花の水やりスプレー', 0xf0b0c8, 0.85]]],
  ['detergent', '洗剤', '液', '消', '消', [['食器用洗剤', 0x7ac84a], ['洗濯洗剤', 0x3a78d8, 1.25], ['柔軟剤', 0xe8a0d0, 1.1, '液', '強'], ['漂白剤', 0xf0f0f0, 1.1]]],
  ['spraycan', 'スプレー缶', '液', '一', '一', [['殺虫スプレー', 0xd8382c], ['制汗スプレー', 0x58b8e8], ['ヘアスプレー', 0xe0b0d0], ['塗料スプレー', 0x2a9a5a], ['防水スプレー', 0xe8c82a]]],
  ['sponge', 'スポンジ', '柔', '消', '消', [['キッチンスポンジ', 0xf0d838], ['お風呂スポンジ', 0x58b8d8, 1.3], ['メラミンスポンジ', 0xf2f2f0, 0.8]]],
  ['glove', 'ゴム手袋', '柔', '消', '消', [['黄色いゴム手袋', 0xf0d020], ['ピンクのゴム手袋', 0xe880a0], ['軍手', 0xe8e4d8, 1, '柔', '強']]],
  ['tissuebox', 'ティッシュ箱', '柔', '消', '消', [['ティッシュ箱', 0xf0f0f4], ['ボックスティッシュ(花柄)', 0xf0b8c8], ['ポケットティッシュ', 0xe8f0f8, 0.45, '柔', '一'], ['ウェットティッシュ', 0x58b8c8, 0.7, '液', '消']]],
  ['toiletroll', 'トイレットペーパー', '柔', '消', '消', [['トイレットペーパー', 0xf8f8f8], ['ダブルロール', 0xe8f0f8, 1.1], ['ペーパータオル', 0xf0e8d0, 1.2], ['業務用ペーパー', 0xffffff, 1.7, '柔', '強']]],
  ['towel', 'タオル', '柔', '消', '消', [['バスタオル', 0x4a88c8], ['フェイスタオル', 0xf0d8e0, 0.8], ['手ぬぐい', 0x2a4a8a, 0.8], ['ふわふわタオル', 0xf0f0e8, 1, '柔', '強']]],
  ['hanger', 'ハンガー', '硬', '消', '消', [['針金ハンガー', 0xb9bec2], ['木のハンガー', 0xb88a58, 1, '硬', '強'], ['プラハンガー', 0x4a88c8]]],
  ['shovel', 'スコップ', '硬', '強', '強', [['園芸スコップ', 0x4a8a3a, 0.5, '硬', '消'], ['大型シャベル', 0x8a8e92, 1.2], ['雪かきスコップ', 0xd8382c, 1.1, '硬', '消']]],
  ['rake', '熊手', '硬', '強', '強', [['竹の熊手', 0xb89a5a], ['鉄の熊手', 0x6a6e72, 1, '硬', '強'], ['ガーデンレーキ', 0x4a8a3a, 1.1, '硬', '消']]],
  ['hose', 'ホース', '液', '消', '消', [['ガーデンホース', 0x3aa86a], ['散水ホース', 0xe8903a, 1.1], ['シャワーホース', 0xc8ccd0, 0.8]]],
  ['wateringcan', 'じょうろ', '液', '強', '強', [['ブリキのじょうろ', 0x8a9ea8], ['緑のじょうろ', 0x3aa86a, 1.1], ['ミニじょうろ', 0xf0a0b8, 0.7, '液', '消']]],
  ['pump', '空気入れ', '硬', '消', '消', [['自転車の空気入れ', 0xd8382c], ['フロアポンプ', 0x2a2a2e, 1.1], ['ボール用ポンプ', 0x58b8e8, 0.7]]],
  ['paintcan', 'ペンキ缶', '液', '一', '一', [['白いペンキ缶', 0xf0f0f0], ['赤いペンキ缶', 0xd8382c], ['青いペンキ缶', 0x2f6fc8], ['一斗缶', 0xc8ccd0, 1.5, '硬', '強']]],
  ['extinguisher', '消火器', '液', '強', '強', [['消火器', 0xd8201c], ['小型消火器', 0xd8382c, 0.65, '液', '消'], ['車載消火器', 0xe05040, 0.8]]],
  ['flashlight', '懐中電灯', '硬', '消', '消', [['懐中電灯', 0x2a2a2e], ['大型ライト', 0x3a3a40, 1.3, '硬', '強'], ['黄色いライト', 0xe8c82a], ['ペンライト', 0xb9bec2, 0.6]]],
  ['battery', '乾電池', '硬', '一', '一', [['単一電池', 0xd89a20], ['単三電池', 0x2a5ab0, 0.6], ['モバイルバッテリー', 0x2a2a30, 1, '硬', '消']]],
  ['stool', '踏み台', '硬', '強', '強', [['踏み台', 0xd8d8d0], ['木の丸椅子', 0xb88a58, 1.1], ['脚立', 0x9aa0a6, 1.3]]],
  ['umbrella', '傘', '硬', '消', '消', [['ビニール傘', 0xe8f0f4], ['黒い傘', 0x1c1c20], ['赤い傘', 0xc8302a], ['日傘', 0xf0c8d8, 0.9], ['長傘', 0x1c3a6a, 1.15, '硬', '強']]],
  ['clock', '時計', '硬', '消', '消', [['壁掛け時計', 0xf0f0ee, 1.2], ['目覚まし時計', 0xd8382c, 0.7], ['置き時計', 0x3a2a1a, 0.9, '硬', '強']]],
  ['vase', '花瓶', '硬', '一', '一', [['青い花瓶', 0x2f5fa8], ['白い花瓶', 0xf0eee8], ['陶器の壺', 0x8a4a2a, 1.2], ['ガラスの花瓶', 0xbfe0ea, 1.1]]],
  ['pillow', '枕', '柔', '強', '強', [['そば殻枕', 0xe8e0d0], ['低反発枕', 0x8aa8d0, 1.05], ['抱き枕', 0xf0c8d8, 1.8], ['旅行用ネックピロー', 0x4a6aa8, 0.7, '柔', '消']]],
  ['cushion', 'クッション', '柔', '強', '強', [['ソファクッション', 0xc8604a], ['座布団', 0x6a2a8a, 1.1, '柔', '消'], ['ビーズクッション', 0x4a8aa8, 1.3, '柔', '強'], ['チェックのクッション', 0x3a6a4a]]],
  ['plush', 'ぬいぐるみ', '柔', '消', '消', [['クマのぬいぐるみ', 0xb88a58], ['白いクマ', 0xf0eee8, 1.2, '柔', '強'], ['ピンクのクマ', 0xe8a0b8, 0.85], ['茶色の大クマ', 0x7a4a2a, 1.6, '柔', '強']]],
  ['slipper', 'スリッパ', '柔', '消', '消', [['ルームスリッパ', 0xd8c8a8], ['ふわふわスリッパ', 0xe8a0c8], ['ビーチサンダル', 0x3aa8d8, 1, '柔', '一']]],
  ['boot', '長靴', '柔', '強', '強', [['黄色い長靴', 0xf0c820], ['黒い長靴', 0x1c1c20], ['ガーデンブーツ', 0x3a7a4a, 1.0]]],
  ['fan', '扇風機', '硬', '強', '強', [['卓上扇風機', 0xe0e4e8, 0.8, '硬', '消'], ['白い扇風機', 0xf0f0ee], ['サーキュレーター', 0x2a2a30, 0.9]]],
  ['dryer', 'ドライヤー', '硬', '消', '消', [['ドライヤー', 0xf0f0ee], ['黒いドライヤー', 0x1c1c20], ['ピンクのドライヤー', 0xe880a8]]],
  ['iron', 'アイロン', '硬', '強', '強', [['スチームアイロン', 0x4a78c0], ['コードレスアイロン', 0xf0f0ee], ['トラベルアイロン', 0x2a2a30, 0.7, '硬', '消']]],
  ['remote', 'リモコン', '硬', '一', '一', [['テレビのリモコン', 0x1c1c20], ['エアコンのリモコン', 0xf0f0ee], ['ゲームコントローラー', 0x2a2a34, 0.9, '硬', '消']]],
  ['book', '本', '硬', '消', '消', [['国語辞典', 0x8a2a2a, 1.2], ['分厚い百科事典', 0x2a3a6a, 1.5, '硬', '強'], ['文庫本', 0x4a7a5a, 0.6, '硬', '一'], ['写真集', 0xe8e0d0, 1.3]]],
  ['magazine', '丸めた雑誌', '柔', '消', '消', [['丸めた週刊誌', 0xe8c040], ['丸めた新聞', 0xd8d4c8, 1.2], ['丸めた漫画雑誌', 0xd84a5a]]],
  ['lamp', 'ライト', '硬', '強', '強', [['デスクライト', 0x2a2a30], ['白いスタンド', 0xf0f0ee, 1.2], ['レトロランプ', 0xc89a2a]]],
  ['trashcan', 'ゴミ箱', '硬', '強', '強', [['フタ付きゴミ箱', 0xd8d8d4], ['メッシュゴミ箱', 0x2a2a30, 0.8, '硬', '消'], ['ペダル式ゴミ箱', 0xc8ccd0, 1.1]]],
  ['pole', '物干し竿', '硬', '強', '強', [['物干し竿', 0xc8ccd0], ['竹竿', 0x9aa85a, 1, '硬', '消'], ['伸縮ポール', 0x2a2a30, 0.9]]],
  ['beater', '布団叩き', '硬', '消', '消', [['籐の布団叩き', 0xc89a58], ['プラの布団叩き', 0xd8382c], ['孫の手', 0x9a6a3c, 0.6, '硬', '一']]],
  ['racket', 'ラケット', '硬', '強', '強', [['バドミントンラケット', 0x2a2a30], ['テニスラケット', 0x3a8ac8, 1.2], ['卓球ラケット', 0xd8382c, 0.6, '硬', '消'], ['羽子板', 0xd89a2a, 0.8, '硬', '一']]],
  ['ring', '輪', '柔', '強', '強', [['フラフープ', 0xe85a8a, 1.6], ['浮き輪', 0xf0d020, 1.3], ['ドーナツ浮き輪', 0xe8a0c8, 1.3], ['縄跳びの輪', 0x3a8ac8, 0.8, '柔', '消']]],
  ['beachball', 'ボール', '柔', '消', '消', [['ビーチボール', 0xf0d020], ['ドッジボール', 0xd8382c, 0.9], ['サッカーボール', 0xf0f0ee, 0.9, '柔', '強'], ['バランスボール', 0x3aa8d8, 2.0, '柔', '強']]],
  ['dumbbell', 'ダンベル', '硬', '強', '強', [['ダンベル', 0x2a2a30], ['ピンクのダンベル', 0xe88aa8, 0.7], ['鉄アレイ', 0x4a4e52, 1.1, '硬', '強']]],
  ['kettlebell', 'ケトルベル', '硬', '強', '強', [['ケトルベル', 0x2a2a30], ['赤いケトルベル', 0xc8302a, 1.1], ['ミニケトルベル', 0x3a68c8, 0.75]]],
  ['yogamat', 'ヨガマット', '柔', '強', '強', [['ヨガマット', 0x7a58a8], ['緑のヨガマット', 0x3aa86a], ['丸めたレジャーシート', 0xe8c82a, 1, '柔', '消']]],
  ['watergun', '水鉄砲', '液', '消', '消', [['水鉄砲', 0x3ab8e8], ['ピンクの水鉄砲', 0xf080b0], ['大型ウォーターガン', 0xe8903a, 1.3]]],
  ['ricebag', '米袋', '柔', '強', '強', [['米袋5kg', 0xe8e0c8], ['小麦粉の袋', 0xf8f8f4, 0.7, '柔', '消'], ['砂糖の袋', 0xf0f0f0, 0.7, '柔', '消']]],
  ['jug', 'ポリタンク', '液', '強', '強', [['灯油ポリタンク', 0xd8382c], ['白いポリタンク', 0xf0f0ee, 1.1], ['水のタンク', 0x3a78c8, 1.2]]],
  ['ketchup', 'チューブ容器', '液', '一', '一', [['ケチャップ', 0xd8382c], ['マヨネーズ', 0xf4ecd0], ['醤油ボトル', 0x2a1a14], ['ソース', 0x6a3a1a]]],
  ['cushionbat', 'ハリセン', '柔', '消', '消', [['ハリセン', 0xe8e0c8], ['紙のハンマー', 0xe8c82a], ['ピコピコハンマー', 0xe85a5a, 1, '柔', '消']]],
];

// ===== 新日用品（40種類 × 5バリエーション = 200個） =====
const NEW_GROUPS: G[] = [
  ['whisk', '泡立て器', '硬', '消', '消', [['ステンレス泡立て器', 0x2a2a2e], ['赤い泡立て器', 0xd8382c], ['ミニ泡立て器', 0x3a78c8, 0.7], ['シリコン泡立て器', 0x58b85a, 1, '柔'], ['業務用泡立て器', 0x1c1c1e, 1.4, '硬', '強']]],
  ['tongs', 'トング', '硬', '消', '消', [['キッチントング', 0x2a2a2e], ['シリコントング', 0xe8603a, 1, '柔'], ['焼肉トング', 0x1c1c1e, 1.1], ['パントング', 0xe8c82a, 0.85], ['ロングトング', 0x3a3a40, 1.35, '硬', '強']]],
  ['grater', 'おろし金', '硬', '消', '消', [['おろし金', 0x2f6fc8], ['銅のおろし金', 0xb87333, 1, '硬', '強'], ['チーズおろし', 0xd8382c], ['生姜おろし', 0xf0d040, 0.7, '硬', '一'], ['大根おろし器', 0x58a83a, 1.2]]],
  ['colander', 'ざる', '硬', '消', '消', [['ステンレスざる', 0xc4c8cb], ['プラざる', 0x3a9ad8, 1, '柔'], ['竹ざる', 0xc8a060, 1.1, '柔'], ['片手ざる', 0xe85a5a, 0.85], ['大きなざる', 0xb9bec2, 1.3, '硬', '強']]],
  ['toaster', 'トースター', '硬', '強', '強', [['ポップアップトースター', 0xd8382c], ['白いトースター', 0xf0f0ee], ['ステンレストースター', 0xb9bec2, 1, '硬', '強'], ['レトロトースター', 0x6ab8a8], ['ミニトースター', 0x2a2a30, 0.75, '硬', '消']]],
  ['blender', 'ミキサー', '硬', '強', '強', [['ジューサーミキサー', 0x2a2a30], ['白いミキサー', 0xf0f0ee], ['赤いミキサー', 0xd8382c], ['スムージーメーカー', 0x58b85a, 0.85, '液', '消'], ['業務用ブレンダー', 0x1c1c1e, 1.2]]],
  ['ekettle', '電気ケトル', '液', '消', '消', [['電気ケトル', 0xf0f0ee], ['黒い電気ケトル', 0x1c1c20], ['ステンレスケトル', 0xb9bec2, 1, '硬', '強'], ['ガラスケトル', 0xbfe0ea], ['ミニ電気ケトル', 0xe8a0b8, 0.75]]],
  ['dripper', 'ドリッパー', '硬', '一', '一', [['陶器のドリッパー', 0xf4f4f0], ['青いドリッパー', 0x2f5fa8], ['プラドリッパー', 0xd8382c, 1, '柔', '消'], ['銅のドリッパー', 0xb87333, 1, '硬', '強'], ['ガラスドリッパー', 0xbfe0ea]]],
  ['container', '保存容器', '柔', '消', '消', [['保存容器', 0x3a9ad8], ['タッパー', 0xd8382c], ['ガラス保存容器', 0x58b85a, 1, '硬', '一'], ['大きな保存容器', 0xe8a020, 1.3, '柔', '強'], ['お弁当箱', 0xe880a8, 0.8]]],
  ['soy', '醤油差し', '液', '一', '一', [['醤油差し', 0xd8382c], ['ガラスの醤油差し', 0x2a2a2e], ['お酢の小瓶', 0xe8e0a0], ['ラー油の小瓶', 0xe8602a, 0.9], ['ドレッシング瓶', 0x58a83a, 1.3, '液', '消']]],
  ['peeler', 'ピーラー', '硬', '消', '消', [['ピーラー', 0x3a9ad8], ['T字ピーラー', 0xd8382c], ['千切りピーラー', 0x58b85a], ['ステンレスピーラー', 0xb9bec2, 1, '硬', '強'], ['ミニピーラー', 0xf0d040, 0.75]]],
  ['shaker', '調味料入れ', '硬', '一', '一', [['塩の瓶', 0xf4f4f0], ['コショウの瓶', 0x2a2a2e], ['七味の瓶', 0xd8382c, 0.8], ['ガラスの塩入れ', 0xbfe0ea], ['大きな調味料入れ', 0xc8a060, 1.4, '硬', '消']]],
  ['toothbrush', '歯ブラシ', '柔', '消', '消', [['歯ブラシ', 0x3a9ad8], ['ピンクの歯ブラシ', 0xe880a8], ['電動歯ブラシ', 0xf0f0ee, 1.2, '硬', '強'], ['子ども用歯ブラシ', 0xf0d040, 0.8], ['竹の歯ブラシ', 0xc8a060, 1, '硬']]],
  ['toothpaste', '歯磨き粉', '液', '一', '一', [['歯磨き粉', 0xf4f4f0], ['ミント歯磨き', 0x58c8a8], ['子ども用歯磨き', 0xf0a0c0, 0.8], ['ホワイトニング歯磨き', 0x3a68c8], ['大容量歯磨き粉', 0xd8382c, 1.35, '液', '消']]],
  ['shampoo', 'シャンプー', '液', '消', '消', [['シャンプー', 0xf4f4f0], ['リンス', 0xe8a0c0], ['ボディソープ', 0x58b8d8], ['ハンドソープ', 0x8ad85a, 0.7], ['詰め替え用シャンプー', 0xd8b030, 1.2, '液', '強']]],
  ['hairbrush', 'ヘアブラシ', '柔', '消', '消', [['ヘアブラシ', 0x2a2a30], ['木のヘアブラシ', 0xc8a060, 1, '硬'], ['ピンクのヘアブラシ', 0xe880a8], ['ロールブラシ', 0xd8382c, 1.1], ['折りたたみブラシ', 0x3a9ad8, 0.75]]],
  ['handmirror', '手鏡', '硬', '一', '一', [['手鏡', 0xe880a8], ['木の手鏡', 0xc8a060], ['金の手鏡', 0xd8a820, 1, '硬', '強'], ['コンパクトミラー', 0x2a2a30, 0.7], ['アンティーク手鏡', 0x6a4a8a, 1.2]]],
  ['washbowl', '風呂桶', '液', '強', '強', [['ケロリン桶', 0xf0d020], ['白い風呂桶', 0xf4f4f0], ['木の湯桶', 0xc8a060, 1, '硬'], ['ピンクの洗面器', 0xe8a0c0, 1, '液', '消'], ['大きなタライ', 0xb9bec2, 1.5, '硬', '強']]],
  ['rubberduck', 'アヒル', '柔', '消', '消', [['アヒルのおもちゃ', 0xf0d020], ['ピンクのアヒル', 0xf0a0c0], ['黒いアヒル', 0x2a2a2e], ['ビッグアヒル', 0xf0d020, 2.2, '柔', '強'], ['金のアヒル', 0xd8a820, 1, '硬', '一']]],
  ['laundrybasket', '洗濯カゴ', '柔', '強', '強', [['洗濯カゴ', 0x3a9ad8], ['白い洗濯カゴ', 0xf4f4f0], ['ピンクの洗濯カゴ', 0xe8a0c0], ['ラタンのカゴ', 0xc8a060, 1, '硬', '強'], ['小さな洗濯カゴ', 0x58b85a, 0.7, '柔', '消']]],
  ['pinchhanger', '物干しハンガー', '硬', '消', '消', [['ピンチハンガー', 0xf4f4f0], ['ステンレスハンガー', 0xb9bec2, 1, '硬', '強'], ['青いピンチハンガー', 0x3a9ad8], ['ピンクのピンチハンガー', 0xe8a0c0], ['大型ピンチハンガー', 0xf0f0ee, 1.35]]],
  ['lintroller', 'コロコロ', '柔', '消', '消', [['粘着クリーナー', 0x3a9ad8], ['ピンクのコロコロ', 0xe880a8], ['カーペットクリーナー', 0x58b85a, 1.3], ['ミニコロコロ', 0xf0d040, 0.7], ['黒いコロコロ', 0x2a2a30]]],
  ['vacuum', '掃除機', '硬', '強', '強', [['スティック掃除機', 0xd8382c], ['白い掃除機', 0xf0f0ee], ['コードレス掃除機', 0x5a3a8a], ['ハンディ掃除機', 0x3a9ad8, 0.6, '硬', '消'], ['業務用掃除機', 0x2a2a30, 1.15]]],
  ['swatter', 'ハエたたき', '柔', '消', '消', [['ハエたたき', 0x3a9ad8], ['赤いハエたたき', 0xd8382c], ['緑のハエたたき', 0x58b85a], ['電撃ラケット', 0xf0d040, 1.2, '硬', '強'], ['ミニハエたたき', 0xe880a8, 0.7]]],
  ['scratcher', '孫の手', '硬', '消', '消', [['竹の孫の手', 0xc8a060], ['伸縮孫の手', 0xb9bec2, 1.2, '硬', '強'], ['プラ孫の手', 0xe880a8], ['黒檀の孫の手', 0x2a1a14], ['ゴルフ孫の手', 0x58b85a, 1.1]]],
  ['shoehorn', '靴べら', '硬', '消', '消', [['靴べら', 0x2a2a30], ['木の靴べら', 0xc8a060], ['ロング靴べら', 0x7a4a2a, 1.5, '硬', '強'], ['携帯靴べら', 0xb9bec2, 0.5, '硬', '一'], ['赤い靴べら', 0xd8382c]]],
  ['uchiwa', 'うちわ', '柔', '消', '消', [['うちわ', 0x3a9ad8], ['金魚のうちわ', 0xd8382c], ['花火のうちわ', 0x2a2a5a], ['渋うちわ', 0x8a5a2a, 1, '硬'], ['応援うちわ', 0xe880a8, 1.25]]],
  ['stapler', 'ホッチキス', '硬', '消', '消', [['ホッチキス', 0x2a2a30], ['赤いホッチキス', 0xd8382c], ['青いホッチキス', 0x3a9ad8], ['大型ホッチキス', 0x5a5a60, 1.6, '硬', '強'], ['ミニホッチキス', 0xe880a8, 0.6, '硬', '一']]],
  ['tape', 'テープ', '柔', '消', '消', [['セロハンテープ', 0xdff0f4], ['ガムテープ', 0xc8a060, 1.4], ['養生テープ', 0x58b85a, 1.3], ['ビニールテープ', 0xd8382c, 0.8], ['マスキングテープ', 0xf0a0c0, 0.7, '柔', '一']]],
  ['calculator', '電卓', '硬', '一', '一', [['電卓', 0x2a2a30], ['白い電卓', 0xf0f0ee], ['ピンクの電卓', 0xe880a8], ['関数電卓', 0x3a3a50, 1.1, '硬', '消'], ['大きな電卓', 0x5a5a60, 1.4, '硬', '強']]],
  ['smartphone', 'スマホ', '硬', '一', '一', [['スマホ', 0x1c1c20], ['白いスマホ', 0xf0f0ee], ['金のスマホ', 0xd8b060], ['タブレット', 0x3a3a40, 1.8, '硬', '消'], ['ガラケー', 0xd8382c, 0.8]]],
  ['controller', 'コントローラー', '硬', '消', '消', [['黒いコントローラー', 0x2a2a30], ['白いコントローラー', 0xf0f0ee], ['赤いコントローラー', 0xd8382c], ['レトロなコントローラー', 0x9a9aa0], ['アーケードスティック', 0x1c1c20, 1.5, '硬', '強']]],
  ['headphones', 'ヘッドホン', '柔', '消', '消', [['ヘッドホン', 0x2a2a30], ['白いヘッドホン', 0xf0f0ee], ['ピンクのヘッドホン', 0xe880a8], ['ゲーミングヘッドセット', 0x58b85a, 1.1, '硬', '強'], ['子ども用ヘッドホン', 0xf0d040, 0.8]]],
  ['lantern', 'ランタン', '硬', '消', '消', [['LEDランタン', 0x2a5a3a], ['オイルランタン', 0x8a3a2a], ['キャンプランタン', 0xe8a020], ['提灯', 0xd8382c, 1.1, '柔', '一'], ['ミニランタン', 0x3a3a40, 0.7]]],
  ['cooler', 'クーラーボックス', '硬', '強', '強', [['クーラーボックス', 0x3a9ad8], ['赤いクーラーボックス', 0xd8382c], ['ソフトクーラー', 0x58b85a, 0.9, '柔', '消'], ['大型クーラーボックス', 0xf0f0ee, 1.35], ['ミニクーラー', 0xf0d040, 0.65, '硬', '消']]],
  ['piggybank', '貯金箱', '硬', '一', '一', [['ブタの貯金箱', 0xf0a8b8], ['陶器の貯金箱', 0xf4f4f0], ['金のブタ', 0xd8a820, 1, '硬', '強'], ['大きな貯金箱', 0xe880a8, 1.5, '硬', '消'], ['黒いブタ', 0x2a2a30]]],
  ['daruma', 'だるま', '硬', '強', '強', [['だるま', 0xd8201c], ['白だるま', 0xf4f4f0], ['金だるま', 0xd8a820, 1, '硬', '強'], ['ミニだるま', 0xd8201c, 0.55, '硬', '一'], ['巨大だるま', 0xd8201c, 2, '硬', '強']]],
  ['maneki', '招き猫', '硬', '一', '一', [['招き猫', 0xf4f4f0], ['黒い招き猫', 0x1c1c20], ['金の招き猫', 0xd8a820, 1, '硬', '強'], ['ピンクの招き猫', 0xf0a8c0], ['大きな招き猫', 0xf4f4f0, 1.6, '硬', '消']]],
  ['kendama', 'けん玉', '硬', '消', '消', [['けん玉', 0xd8201c], ['青いけん玉', 0x3a68c8], ['桜のけん玉', 0xf0a8c0], ['競技用けん玉', 0x2a2a30, 1, '硬', '強'], ['大きなけん玉', 0x58b85a, 1.6]]],
  ['cone', 'カラーコーン', '柔', '強', '強', [['カラーコーン', 0xe8601c], ['黄色いコーン', 0xf0c820], ['ミニコーン', 0xe8601c, 0.55, '柔', '消'], ['青いコーン', 0x3a68c8], ['大きなコーン', 0xe8601c, 1.35]]],
];

// ===== 遠距離型日用品（8種類 × 5バリエーション = 40個） =====
const RANGED_GROUPS: G[] = [
  ['rubberband', '輪ゴム鉄砲', '硬', '消', '消', [['割り箸鉄砲', 0xe0c48a], ['輪ゴムピストル', 0xd8382c], ['連発輪ゴム銃', 0x2a2a30, 1.1], ['木製ゴム銃', 0xc8a060, 1.25, '硬', '強'], ['ミニ輪ゴム鉄砲', 0x3a9ad8, 0.7]]],
  ['slingshot', 'ゴムパチンコ', '硬', '消', '消', [['木のパチンコ', 0xc8a060], ['Y字パチンコ', 0xe8603a], ['スリングショット', 0x1c1c20, 1.1, '硬', '強'], ['枝のパチンコ', 0x9a6a3c, 0.9], ['ミニパチンコ', 0x58b85a, 0.7]]],
  ['blaster', 'スポンジ弾ブラスター', '柔', '消', '消', [['オレンジブラスター', 0xe8903a], ['青いブラスター', 0x2a6ad8], ['連射ブラスター', 0x5a3a8a, 1.1], ['ミニブラスター', 0x58b85a, 0.7], ['大型ブラスター', 0xd8382c, 1.3, '柔', '強']]],
  ['beans', '節分の豆', '柔', '消', '消', [['枡入り豆', 0xd8b070], ['福豆パック', 0xd83a2a], ['大豆の袋', 0xe8d8a0], ['落花生', 0xb08a58], ['金の枡', 0xd8a820, 1, '硬', '強']]],
  ['frisbee', 'フリスビー', '硬', '消', '消', [['赤いフリスビー', 0xd8382c], ['光るフリスビー', 0x58e8a0], ['犬用フリスビー', 0xe8603a, 1, '柔'], ['紙皿', 0xf4f4f0, 1, '柔', '一'], ['大型ディスク', 0x3a68c8, 1.1, '硬', '強']]],
  ['boomerang', 'ブーメラン', '硬', '強', '強', [['木のブーメラン', 0xc8a060], ['カラフルブーメラン', 0xe8a020], ['十字ブーメラン', 0x3a68c8], ['紙ブーメラン', 0xf4f4f0, 1, '柔', '消'], ['大型ブーメラン', 0x7a4a2a, 1.1]]],
  ['paperball', '丸めた紙', '柔', '消', '消', [['丸めたティッシュ', 0xf8f8f6], ['丸めた新聞紙', 0xd8d4c8], ['丸めたチラシ', 0xf0c040], ['紙くずボール', 0xf8f8f6, 1.5, '柔', '強'], ['丸めたアルミホイル', 0xc8ccd0, 0.8, '硬']]],
  ['balloon', '水風船', '液', '消', '消', [['赤い水風船', 0xe8402a], ['青い水風船', 0x3a9ad8], ['黄色い水風船', 0xf0d020], ['ヨーヨー水風船', 0xf080b0], ['特大水風船', 0x58c8a8, 1.6, '液', '強']]],
];

/** 遠距離型の性能（モデル名ごと）。水鉄砲も遠距離型になる */
export const RANGED: Record<string, RangedDef> = {
  rubberband: { kind: 'shot', proj: 'band', speed: 44, range: 32, grav: 3, rate: 0.5, dmgK: 0.6, ammo: 1.6 },
  slingshot: { kind: 'shot', proj: 'pebble', speed: 36, range: 36, grav: 9, rate: 0.75, dmgK: 0.85, ammo: 1.3 },
  blaster: { kind: 'shot', proj: 'dart', speed: 30, range: 28, grav: 4, rate: 0.34, dmgK: 0.42, ammo: 2 },
  beans: { kind: 'spread', proj: 'bean', speed: 26, range: 15, grav: 6, rate: 0.7, dmgK: 0.3, ammo: 1.2, pellets: 6, spread: 0.09 },
  frisbee: { kind: 'throw', proj: 'disc', speed: 22, range: 30, grav: 0.6, rate: 0.85, dmgK: 0.9, ammo: 1, pierce: true },
  boomerang: { kind: 'boomerang', proj: 'boomerang', speed: 21, range: 17, grav: 0, rate: 1.0, dmgK: 1.0, ammo: 1, pierce: true },
  paperball: { kind: 'lob', proj: 'paper', speed: 21, range: 24, grav: 9, rate: 0.45, dmgK: 0.45, ammo: 1.5 },
  balloon: { kind: 'lob', proj: 'balloon', speed: 19, range: 24, grav: 10, rate: 0.8, dmgK: 0.7, ammo: 0.6, splash: 3, slow: 1.5 },
  watergun: { kind: 'stream', proj: 'water', speed: 28, range: 17, grav: 5, rate: 0.24, dmgK: 0.32, ammo: 2.5, slow: 0.5 },
};
const RANGED_SP = ['乱れ撃ち', '一斉発射', 'フルバースト', '五連弾', '嵐', '大盤振る舞い'];
/** 遠距離型の性能を反映（攻撃力と弾数を調整し、必殺技を扇状の一斉発射にする） */
function applyRanged(d: ItemDef, rng: RNG) {
  const r = RANGED[d.model];
  if (!r) return d;
  d.ranged = r;
  d.atk = Math.max(2, Math.round(d.atk * r.dmgK));
  d.maxDur = Math.max(1, Math.round(d.maxDur * r.ammo));
  d.special = { name: `${d.group ?? d.name}${rng.pick(RANGED_SP)}`, kind: 'barrage', power: +rng.range(1.3, 1.8).toFixed(2) };
  return d;
}

const ATTR_SUF: Record<Attr, { kind: SpecialKind; names: string[] }> = {
  硬: { kind: 'smash', names: ['大激突', 'メガスマッシュ', '破砕撃', '鉄槌落とし', '超衝撃波', 'ガチ叩き'] },
  柔: { kind: 'combo', names: ['ふわふわ乱舞', 'バウンスラッシュ', 'もふもふ連打', 'ぽよんアタック', 'ふにゃふにゃ旋風', 'ほんわか連撃'] },
  液: { kind: 'splash', names: ['大洪水', 'スプラッシュ', 'ぶちまけ', 'ウォーターバースト', 'じゃばじゃば', 'びしょ濡れ弾'] },
};

const T_MAP = { 消: '消耗型', 一: '一発型', 強: '強固型' } as const;

function buildDef(id: number, name: string, short: string, model: string, attr: Attr, t: '消' | '一' | '強', color: number, scale: number, weapon: boolean, rng: RNG): ItemDef {
  const type = T_MAP[t];
  let maxDur = 0,
    atk = 0;
  if (type === '消耗型') {
    maxDur = rng.int(16, 30);
    atk = rng.int(9, 15);
  } else if (type === '一発型') {
    maxDur = 1;
    atk = rng.int(30, 44);
  } else {
    maxDur = rng.int(48, 80);
    atk = rng.int(6, 10);
  }
  if (attr === '硬') atk = Math.round(atk * 1.12);
  if (attr === '柔') maxDur = Math.round(maxDur * 1.2);
  if (attr === '液') atk = Math.round(atk * 0.95);
  if (weapon) {
    atk = rng.int(40, 60);
    maxDur = rng.int(30, 60);
  }
  const s = ATTR_SUF[attr];
  return {
    group: short,
    id,
    name,
    model,
    attr,
    type,
    maxDur,
    atk,
    color,
    scale,
    weapon,
    special: { name: `${short}${rng.pick(s.names)}`, kind: s.kind, power: +(rng.range(1.8, 2.8)).toFixed(2) },
  };
}

function makeItems(): ItemDef[] {
  const rng = new RNG(20240601);
  const out: ItemDef[] = [];
  let id = 1;
  for (const [model, short, a, t, , vs] of GROUPS) {
    for (const v of vs.slice(0, 3)) {
      out.push(buildDef(id++, v[0], short, model, v[3] ?? a, v[4] ?? t, v[1], v[2] ?? 1, false, rng));
    }
  }
  // 新日用品は全バリエーションを使う（別シードで既存アイテムの性能は変えない）
  const rng2 = new RNG(20261229);
  for (const [model, short, a, t, , vs] of NEW_GROUPS) {
    for (const v of vs) out.push({ ...buildDef(id++, v[0], short, model, v[3] ?? a, v[4] ?? t, v[1], v[2] ?? 1, false, rng2), isNew: true });
  }
  // 遠距離型日用品（さらに別シード）
  const rng3 = new RNG(20261230);
  for (const [model, short, a, t, , vs] of RANGED_GROUPS) {
    for (const v of vs) out.push({ ...buildDef(id++, v[0], short, model, v[3] ?? a, v[4] ?? t, v[1], v[2] ?? 1, false, rng3), isNew: true });
  }
  // 遠距離型の性能を反映（既存の水鉄砲も含む）
  const rngR = new RNG(4649);
  for (const d of out) applyRanged(d, rngR);
  return out;
}

/** 浮き輪は縦、ドーナツ浮き輪は横にカーブを描いて飛ぶ投げ物 */
const RING_V: RangedDef = { kind: 'throw', proj: 'ring', speed: 17, range: 26, grav: 0, rate: 0.9, dmgK: 1.5, ammo: 0.4, curve: 'v' };
const RING_H: RangedDef = { ...RING_V, curve: 'h' };
/** 固有モーションを持つ日用品（乱数を使わないので他のアイテムの性能は変わらない） */
function applyMotions(list: ItemDef[]) {
  for (const d of list) {
    if (d.name === 'ミネラルウォーター') {
      d.motion = 'shake';
    } else if (d.name === '柔軟剤') {
      d.motion = 'shake';
      d.defDown = { k: 0.05, dur: 5 };
    } else if (d.name === '浮き輪' || d.name === 'ドーナツ浮き輪') {
      const r = d.name === '浮き輪' ? RING_V : RING_H;
      d.ranged = r;
      d.atk = Math.max(2, Math.round(d.atk * r.dmgK));
      d.maxDur = Math.max(1, Math.round(d.maxDur * r.ammo));
      d.special = { name: `${d.name}乱れ投げ`, kind: 'barrage', power: 1.5 };
    }
  }
  return list;
}

export const ITEMS: ItemDef[] = applyMotions(makeItems());
export const NEW_ITEM_COUNT = [...NEW_GROUPS, ...RANGED_GROUPS].reduce((n, g) => n + g[5].length, 0);
export const NEW_ITEM_MODELS = [...NEW_GROUPS, ...RANGED_GROUPS].map((g) => g[0]);
export const RANGED_ITEM_COUNT = RANGED_GROUPS.reduce((n, g) => n + g[5].length, 0);

// ===== 凶器（本編で握った瞬間に即アウト） =====
const WEAPON_SRC: [string, string, number, number][] = [
  ['包丁', 'knife', 0xc9ced2, 1],
  ['出刃包丁', 'knife', 0xb0b6ba, 1.15],
  ['三徳包丁', 'knife', 0xd6dade, 1.05],
  ['カッターナイフ', 'cutter', 0xf0c020, 1],
  ['大型カッター', 'cutter', 0xe05a20, 1.3],
  ['ハサミ', 'scissors', 0x2a5ab0, 1],
  ['金槌', 'hammer', 0x8a6a42, 1],
  ['大ハンマー', 'sledge', 0x6a4a2a, 1],
  ['ノコギリ', 'saw', 0xc9ced2, 1],
  ['金属バット', 'bat', 0xb9bec2, 1],
  ['ナタ', 'machete', 0xaab0b4, 1],
  ['斧', 'axe', 0x8a6a42, 1],
  ['バール', 'crowbar', 0x4a4e52, 1],
  ['パイプレンチ', 'wrench', 0xc03a2a, 1],
  ['ドライバー', 'screwdriver', 0xe8c020, 1],
  ['ピッケル', 'pick', 0x7a5a38, 1],
];
export const WEAPONS: ItemDef[] = (() => {
  const rng = new RNG(777);
  return WEAPON_SRC.map(([n, m, c, s], i) => {
    const d = buildDef(1000 + i, n, n, m, '硬', '強', c, s, true, rng);
    d.name = n;
    return d;
  });
})();

// ===== 回復アイテム（ショップで購入） =====
export const HEALS: ItemDef[] = (
  [
    ['絆創膏', 'bandaid', 0xf0c8a0, 8, 6, 'ちょっとだけ回復'],
    ['おにぎり', 'onigiri', 0xf6f6f2, 15, 10, 'コンビニの定番'],
    ['お茶', 'tea', 0x4a8a3a, 12, 8, 'ほっと一息'],
    ['栄養ドリンク', 'drink', 0x8a4a1a, 25, 14, '元気いっぱい'],
    ['お弁当', 'bento', 0xc86a2a, 38, 22, 'ボリューム満点'],
    ['救急箱', 'firstaid', 0xf0f0ee, 55, 32, 'しっかり治療'],
    ['点滴パック', 'iv', 0xd8f0f8, 75, 45, '大回復'],
    ['プロテインシェイク', 'protein', 0x3a3aa8, 100, 70, '完全回復'],
  ] as [string, string, number, number, number, string][]
).map(([name, model, color, heal, price, desc], i) => ({
  id: 2000 + i,
  name,
  model,
  attr: '柔' as Attr,
  type: '消耗型' as ItemType,
  maxDur: 1,
  atk: 0,
  color,
  scale: 1,
  weapon: false,
  heal,
  price,
  heal_desc: desc,
  special: { name: '', kind: 'smash' as SpecialKind, power: 0 },
}));

// ===== エリアで拾う限定のアイテム。ショップでは売っていない =====
const FIELD_BASE = { attr: '柔' as Attr, type: '一発型' as ItemType, maxDur: 1, atk: 0, scale: 1, weapon: false, fieldOnly: true, special: { name: '', kind: 'smash' as SpecialKind, power: 0 } };
const COOKIE = (id: number, name: string, color: number, k: number, desc: string): ItemDef => ({ ...FIELD_BASE, id, name, model: 'biwacookie', color, speedBuff: { k, dur: 15 }, group: 'クッキー', desc });
/** 食べると移動速度アップするクッキー。図鑑では回復のタブに並ぶ */
export const COOKIES: ItemDef[] = [
  COOKIE(3000, '琵琶湖クッキー', 0xd9a35a, 0.5, '実際の琵琶湖の形をしたクッキー。食べると15秒間 移動速度50%アップ。'),
  COOKIE(3001, 'ミルク琵琶湖クッキー', 0xf2e6cc, 1, 'ミルクたっぷりの琵琶湖クッキー。食べると15秒間 移動速度100%アップ。'),
  COOKIE(3002, 'バター琵琶湖クッキー', 0xf0c040, 2, '濃厚バターの琵琶湖クッキー。食べると15秒間 移動速度200%アップ。'),
];
/** 投げ物の箱。図鑑では日用品のタブに並ぶ */
export const COOKIE_BOX: ItemDef = {
    ...FIELD_BASE,
    id: 3003,
    name: '琵琶湖クッキーの箱',
    model: 'biwabox',
    group: '箱',
    isNew: true,
    attr: '硬',
    atk: 10,
    color: 0x2f6fc8,
    ranged: { kind: 'lob', proj: 'box', speed: 18, range: 22, grav: 10, rate: 0.9, dmgK: 1, ammo: 1, fixedDmg: 10, slowK: 0.3, slowDur: 5, drop: true },
    desc: '琵琶湖の形を真ん中に乗せた丸い箱。投げて当たると固定10ダメージ、相手の移動速度が5秒間70%ダウン。外れたら落ちた場所に転がる。',
};

export const ALL_DEFS: Record<number, ItemDef> = {};
[...ITEMS, ...WEAPONS, ...HEALS, ...COOKIES, COOKIE_BOX].forEach((d) => (ALL_DEFS[d.id] = d));

// ===== キャラクター =====
export interface CharDef {
  id: string;
  name: string;
  short: string;
  height: number;
  slots: number;
  skin: number;
  hair: number;
  shirt: number;
  pants: number;
  accent: number;
  passive: { name: string; desc: string };
  active: { name: string; desc: string; dur: number; cd: number };
}

export const CHARS: CharDef[] = [
  {
    id: 'takeshi', name: 'たけし', short: 'たけし', height: 1.72, slots: 12, skin: 0xe8b890, hair: 0x1c1410, shirt: 0xd8382c, pants: 0x2a3a5a, accent: 0xf0f0ee,
    passive: { name: 'たけしポケット', desc: 'ストレージボックス枠 +2' },
    active: { name: 'たけしパンチ', desc: '「硬」タイプのアイテムの攻撃力 5%アップ。ON/OFF切替', dur: 0, cd: 0 },
  },
  {
    id: 'kusa', name: '草', short: '草', height: 1.66, slots: 10, skin: 0xf0c8a0, hair: 0x3a8a2a, shirt: 0x58a83a, pants: 0x6a5a3a, accent: 0xf0e8c0,
    passive: { name: '大笑い', desc: '50%の確率で攻撃力 2%アップ' },
    active: { name: '雑草魂', desc: 'コイン10個獲得ごとに体力 5%回復', dur: 20, cd: 30 },
  },
  {
    id: 'chaos', name: 'カオス', short: 'カオス', height: 1.78, slots: 10, skin: 0xd8c0e0, hair: 0x6a1a9a, shirt: 0x2a1a3a, pants: 0x1a1a22, accent: 0xe82ad8,
    passive: { name: 'カオスパーク', desc: '相手にぶつかると20%の確率で相手の体力を少し削る' },
    active: { name: 'カオスが極まる', desc: '近くにいる敵に少しずつ継続ダメージを与える', dur: 10, cd: 30 },
  },
  {
    id: 'yagyu', name: '柳生', short: '柳生', height: 1.7, slots: 10, skin: 0xeac09a, hair: 0x2a2018, shirt: 0xf0f0ee, pants: 0x22262e, accent: 0x7a1a2a,
    passive: { name: 'いい香りの香水', desc: '「柔」属性の道具の能力を 5%上昇' },
    active: { name: 'コインスイトール', desc: '近くの敵からTコインを直接 10%吸い取る', dur: 0, cd: 30 },
  },
  {
    id: 'god', name: 'ハイパーウルトラスーパーゴッド超絶ミラクル超絶神たけし', short: '超絶神たけし', height: 1.9, slots: 14, skin: 0xf0c890, hair: 0xf0c020, shirt: 0xf0c020, pants: 0xf0f0ee, accent: 0xd8201c,
    passive: { name: 'ハイパーウルトラスーパーゴッド超絶ミラクル超絶神たけしポケット', desc: 'ストレージ枠 +4。ただしショップの商品の値段が1.5倍' },
    active: { name: 'ハイパーウルトラスーパーゴッド超絶ミラクル超絶神たけしパンチ', desc: '「硬」アイテムの攻撃力 10%アップ。ただし発動・攻撃時に5%の確率で自分に50ダメージ。ON/OFF切替', dur: 0, cd: 0 },
  },
  {
    id: 'minori', name: 'みのり', short: 'みのり', height: 1.6, slots: 10, skin: 0xf4d2b4, hair: 0x4a2418, shirt: 0xf2a2c2, pants: 0x34477a, accent: 0x7ad0f0,
    passive: { name: '会心の一撃', desc: '攻撃が当たったとき 2%の確率でダメージ 50%アップ' },
    active: { name: 'ディスフィールド', desc: '受けるダメージを 10%軽減するバリアを張る', dur: 15, cd: 15 },
  },
  {
    id: 'neko', name: 'ネコ田', short: 'ネコ田', height: 1.5, slots: 10, skin: 0xe89a4a, hair: 0xe89a4a, shirt: 0x3d7cc9, pants: 0xe89a4a, accent: 0xfff3e2,
    passive: { name: 'ネコの身のこなし', desc: '攻撃を受けたとき 10%の確率でひらりとかわす' },
    active: { name: 'ネコまっしぐら', desc: '移動速度 30%アップ', dur: 8, cd: 25 },
  },
];
/** ネコ田の数値 */
export const NEKO = { dodge: 0.1, speed: 1.3 };
/** みのりの数値 */
export const MINORI = { critRate: 0.02, critMult: 1.5, guard: 0.9 };

export const MATCH = { prep: 180, main: 600, maxHp: 100 };
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 50;
/** 100人バトルモードの人数 */
export const BR_PLAYERS = 100;
/** 100人怪獣討伐モードの参加人数と、怪獣の体力（1人あたり） */
export const KAIJU_PLAYERS = 100;
export const KAIJU_HP_PER_PLAYER = 300;
export const DEFAULT_PLAYERS = 8;
