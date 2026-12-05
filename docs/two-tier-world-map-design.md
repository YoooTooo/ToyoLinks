# Kami × Nihongo 2階層マップ設計書

Version 0.2 / 設計のみ / 2026-12-04

## 1. 決定事項

サイトを「すぐ使える神社ホーム」と「任意で探索するワールドマップ」の2階層に分ける。ルートページではSNS、おみくじ、ゲームを最短で選べるようにし、探索を必須にしない。現在の探索マップと画像素材は削除せず、探索専用ページへ移す前提で保持する。

| 階層 | 提案URL | 主目的 | 必須コンテンツ |
|---|---|---|---|
| 神社ホーム | `/` | SNS・おみくじ・ゲームへの即時アクセス | 神社、おみくじ、武道場、SNS鳥居、アマテラス、探索出口 |
| 探索エリア | `/world.html` | 世界観と学習コンテンツの探索 | 学園、ゲームセンター、森、図書館、民家、商店街、駅 |
| ゲーム一覧 | `/games.html` | 公開済みゲームを直接選ぶ | 実在する公開先のみ。未確定URLを作らない |
| Privacy Policy | `/privacy.html` | 既存ポリシー | 現状維持 |

静的HTML構成を尊重し、新規ルーターやフレームワークは導入しない。URL名は実装開始時に既存公開環境と確認し、変更が必要ならリダイレクト不要な新規ページとして追加する。

## 2. 優先ユーザーフロー

1. ルートを開くと、画面内にInstagram、YouTube、TikTok、おみくじ、ゲーム一覧を表示する。
2. SNS鳥居はアマテラスの到着を待たず、通常リンクとして即時に外部ページを開く。
3. おみくじアイコンは既存モーダルと保存状態をそのまま利用する。
4. 武道場または通常ナビゲーションからゲーム一覧へ進む。
5. 「里の外へ / Explore the World」からのみ探索エリアへ進む。
6. 探索エリアからは、固定ヘッダーまたはナビゲーションでいつでもホーム・SNS・おみくじ・ゲームへ戻れる。

マップ操作に失敗しても、通常のHTMLナビゲーションから主要機能へ到達できることを必須とする。

## 3. 現在の構成と再利用方針

### 技術構成

- ビルド工程のない静的HTML / CSS / JavaScript。
- 現在のルートは `/` と `/privacy.html`。
- `world-map.js` がCanvas地形とDOMオブジェクトを生成する。
- `world-map-data.js` が単一マップの施設、景観、装飾スロット、衝突矩形を保持する。
- `amaterasu-movement.js` が論理座標、クリック・短いタップ、矢印キー、衝突、Y座標順を処理する。
- `interactive-elements.js` と `omikuji_data.js` が既存おみくじを処理し、結果を `localStorage` に保存する。
- Google Analytics ID `G-7NSKGZ7J09`、SNS外部URL、Privacy Policyを維持する。

### 再利用する機能

| 現在の機能 | 再利用方法 | 注意点 |
|---|---|---|
| Canvas地形描画 | 共通`MapRenderer`へ抽出 | DOM IDへの直接依存を引数化する |
| 施設・景観生成 | マップデータから共通生成 | `facility`以外に`action`, `decoration`, `background`を追加 |
| 日替わりseed | 両マップで再利用 | `mapId + mapVersion + JST日付`をseedに含める |
| アマテラス移動 | マップごとのspawn・collisionを注入 | `WORLD_MAP_DATA`グローバル固定を解消 |
| Y座標描画順 | そのまま再利用 | 足元anchorを素材manifestから参照可能にする |
| おみくじ | ホームへ移設し既存処理を維持 | DOM ID、localStorageキー、正午リセット仕様を変えない |
| SNSリンク | 鳥居と通常ナビの両方で利用 | `target`, `rel`, 実URLを維持 |
| モバイルメニュー | 両ページで共通利用 | Escape、`aria-expanded`、44px操作領域を維持 |

## 4. 共通アーキテクチャ

```text
index.html                         # 神社ホーム
world.html                         # 探索エリア
games.html                         # ゲーム一覧（実装段階で公開先確認）
map-renderer.js                    # Canvas・DOMレイヤー共通描画
map-movement.js                    # 共通移動、座標変換、衝突
map-actions.js                     # destinationKey解決、GAイベント
assets/world-map/maps/
  shrine-home.js|json              # ホーム独立データ
  exploration.js|json              # 探索独立データ
```

共通レンダラーは次の入力だけを受け取る。

```js
createMap({
  container,
  canvas,
  objectLayer,
  character,
  mapData,
  assetManifest,
  destinationRegistry,
  analytics
});
```

ページ固有のDOM ID、`window.WORLD_MAP_DATA`、特定施設名への依存を共通描画処理から除く。

### マップデータ契約

```json
{
  "id": "shrine-home",
  "version": 1,
  "size": {"width": 960, "height": 720, "cellSize": 48},
  "spawn": {"x": 480, "y": 590},
  "terrain": {},
  "entities": [
    {
      "id": "instagram-gate",
      "kind": "action",
      "assetId": "torii_instagram",
      "destinationKey": "instagram",
      "label": {"ja": "Instagram", "en": "Follow on Instagram"},
      "position": {"x": 180, "y": 520},
      "status": "published"
    }
  ],
  "collision": [],
  "decorationSlots": []
}
```

`kind`は`facility`, `action`, `background`, `decoration`, `npc`, `exit`を許可する。背景施設はラベル・クリック領域を持たず、Coming Soonを表示しない。公開施設だけが`destinationKey`を持つ。

### 描画レイヤー

1. 基本地形Canvas
2. 道路・川・境界Canvas
3. 地面装飾
4. 建物・樹木・NPC・キャラクター（足元Y順）
5. 前景・環境演出
6. HTML操作UI・施設ラベル

## 5. 神社ホーム設計

### 固定配置

- 中央上部: 神社。装飾施設として見せつつ、おみくじアイコンへの視線を誘導する。
- 中央: 既存おみくじ箱。大きめの「おみくじ / Draw Omikuji」ラベルを付ける。
- 左右: Instagram、YouTube、TikTok鳥居。既存SVGを使用し、通常リンクとして即時遷移する。
- 下部: 武道場。「ゲームで学ぶ / Play Japanese Games」ラベルからゲーム一覧へ進む。
- 端部: 「里の外へ / Explore the World」の出口。橋または方向看板を再利用する。
- 安全な歩行領域: アマテラスのspawnとクリック移動範囲。
- 神社周辺: 鈴、お守り、絵馬、動物・NPCを装飾・補助導線として配置する。

PCでは上記5導線を初期画面内に収める。スマートフォンでは主要導線を中央帯に縦配置し、横スクロールを要求しない。

### 通常ナビゲーション

マップと同じ優先順で、Instagram、YouTube、TikTok、おみくじ、ゲーム、探索、Privacy Policyを表示する。画像・Canvas・JavaScriptが失敗しても利用できる通常リンク／ボタンとする。

## 6. 探索エリア設計

現在のマップを`exploration`データへ移し、競技場を削除する。施設構成は次の通り。

| 施設 | 種別 | 初期状態 | 関連コンテンツ契約 |
|---|---|---|---|
| 星ヶ峰学園 | facility | 背景または将来公開 | vocabulary, grammar, video |
| ゲームセンター | facility | 第4話URL確定まで無効 | game, grammar-story-episode-4 |
| 修練の森 | facility | 公開先確認後に有効化 | runner-game, vocabulary |
| 図書館 | facility | 背景施設可 | vocabulary, kanji, video |
| 民家 | background | 通常は非操作 | culture, daily-conversation |
| 商店街 | facility/background | 混在可能 | culture, vocabulary, video |
| 駅 | facility | SNS・外部導線候補 | external, social, video |

関連コンテンツは施設内にURLを直書きせず、次の参照形式にする。

```json
{"contentRefs":[{"type":"grammar","id":"particle-de"},{"type":"youtube","id":"video-key"}]}
```

URLや公開状態は`destinationRegistry`または`contentRegistry`で一元管理する。文法ストーリー第4話の公開URLは現時点で確認できないため、確定するまで無効な`destinationKey`として扱う。

## 7. 既存機能への影響

| 対象 | 影響 | 対応 |
|---|---|---|
| `/` | 探索マップから神社ホームへ変更 | SEO title/description/OGPをホーム目的へ更新 |
| 現在の探索データ | 施設変更と別ページ化 | 削除せず`exploration`定義へ移植 |
| おみくじDOM | ホーム内へ移動 | 既存IDとスクリプト読み込み順を維持 |
| localStorage | 影響なし | キーを変更しない |
| アマテラス | 両ページで生成 | ページごとに独立インスタンス。状態共有は今回不要 |
| SNS | ホームで優先表示 | 既存URLと鳥居SVGを再利用 |
| Analytics | 追加可能 | 既存page_viewを維持し、共通イベント関数を追加 |
| Privacy Policy | 影響なし | 戻り先は `/` のまま |
| ブックマーク | `/` の意味が変わる | 探索ページへの明示リンクをホームに配置 |

## 8. Analytics契約案

個人情報やポインター移動は送信しない。

| イベント | パラメータ |
|---|---|
| `social_click` | `platform`, `source=map/nav` |
| `omikuji_open` | `source=map/nav` |
| `omikuji_draw` | `result_grade`（必要性を確認後） |
| `game_list_open` | `source=dojo/nav` |
| `game_launch` | `game_id`, `source` |
| `world_enter` | `source=exit/nav` |
| `facility_click` | `map_id`, `facility_id`, `status` |
| `content_open` | `facility_id`, `content_type`, `content_id` |

## 9. 素材一覧

### 既存素材で対応可能

- 神社: `assets/world-map/buildings/shrine.png`
- 武道場: 新規提供された紫色ののれんと交差した剣の紋章を持つ`runtime/home/dojo.webp`を使用。
- 鈴、お守り、絵馬掛け、出口鳥居: 新規提供素材を`runtime/home/`へ軽量化して使用。
- おみくじ: `assets/omikuji-box.svg`
- SNS鳥居: `assets/torii-instagram.svg`, `torii-youtube.svg`, `torii-tiktok.svg`
- アマテラス: `assets/world-map/characters/amaterasu-strip.png`
- 探索出口: `objects/bridge.png`, `objects/direction-sign.png`
- 看板、灯籠、柵、ベンチ、花壇、岩、竹、樹木、桜: asset manifest登録済み。
- 学園、競技場転用候補、図書館、駅、商店・民家: buildings登録済み。

### 神社ホームの地面データ契約

地面の意味と描画をレンダラーに直書きせず、`shrine-home-data.js`で次の4層に分離する。PCとモバイルは同じ契約を使い、座標だけを独立定義できる。

| データ | 責務 |
|---|---|
| `visualGround` | `grass`、`shrine_precinct`、`main_path`、`branch_path`、`world_exit_path`の見た目と形状 |
| `walkableMap` | 移動可能範囲と建物などの通行不可矩形 |
| `zoneMap` | 境内、参道、分岐道、出口など、ゲームロジックから参照できる意味領域 |
| `placementSlots` | 自然物、小物、NPCなどを置ける領域と許可カテゴリ |

共通レンダラーは`visualGround`だけを描画し、アマテラスの移動処理は`walkableMap`だけを参照する。装飾の追加は`placementSlots`、将来のエリアイベントは`zoneMap`を参照し、互いの責務を混在させない。

### 不足または要確認

| 素材 | 状態 | 仮素材方針 |
|---|---|---|
| ホーム用動物 | 現リポジトリに不足 | 外部ゲーム素材を無断コピーせず、新規提供待ち |
| ホーム用NPC | 不足 | 透明な予約スロットだけ定義可能 |
| ゲームセンター専用建物 | 不足 | 商店または駅素材を仮利用し、asset manifestに`placeholderFor`を記録 |
| 商店街用複数店舗 | 一部あり | shop、house、farmhouseで仮構成可能 |
| 文法ストーリー第4話URL | 未確認 | リンクを有効化しない |
| SNS共有UI | 未実装 | Web Share API＋クリップボードfallbackを後続設計 |

## 10. 受入条件（実装段階）

- `/` の初期画面からSNS、おみくじ、ゲーム一覧を探索なしで利用できる。
- `/world.html` はホームの主要導線を妨げず、任意で開ける。
- 両マップが同じレンダラー、移動、asset manifestを使い、独立したデータ定義を持つ。
- 競技場が探索マップから除かれ、ゲームセンターが追加される。
- 背景施設は不要なComing Soonラベルを表示しない。
- 既存おみくじ結果、正午リセット、SNS URL、Privacy Policy、Analyticsが壊れない。
- PCとスマートフォンで主要導線に横スクロールが不要。
- 不足素材は仮素材として識別でき、正式素材との差し替えがデータ変更だけで完了する。
