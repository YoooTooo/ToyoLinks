# ワールドマップ Ver.5 完成背景画像方式 実装報告

計測日: 2026-12-06（JST）

## 実装結果

`/Users/toyo/Downloads/桜と川のピクセルアート都市地図.png` を正式なワールドマップ背景として採用した。

- 元画像の1448×1086座標を、そのまま論理ワールド座標として使用
- 画像の縦横比、色彩、構図を変更せず表示
- 旧タイル、建物、樹木、道路、海岸などの追加描画を停止
- 背景と施設、キャラクター、ペット、アイテム、当たり判定を同一座標系で管理
- 神社ホームは従来の共通レンダラー処理を維持

完成画像は `assets/world-map/raw/world-v5/world-map.png` に元のPNGを保存し、配信用画像は `assets/world-map/runtime/world-v5/world-map.webp` とした。

## 描画レイヤー

| レイヤー | 実装内容 |
|---|---|
| Layer 0 | 完成背景WebP |
| Layer 1 | 紫と金の風呂敷アイテム |
| Layer 2 | アマテラス、ペット |
| Layer 3 | 現時点では未使用。通行制限によって遮蔽を調整 |
| Layer 4 | 施設ラベル、透明クリック領域、取得演出 |
| UI | サイドメニュー、操作案内、モーダル |

背景画像と重複する建物・自然物・地形はDOMやCanvasへ追加していない。Canvasは通常非表示で、`?mapDebug=1` の開発用当たり判定表示にだけ使用する。

## 座標と施設

施設の建物位置に透明なクリック領域を定義し、建物本体とラベルの両方から操作できる。

- 神社: 神社ホームへ戻る
- 星ヶ峰学園: Coming Soon
- 修練の森: Coming Soon
- 海岸: Coming Soon
- 桜宮商店街: Coming Soon
- 公園: Coming Soon
- ゲームセンター: Coming Soon
- 桜宮駅: Coming Soon

Coming Soonはクリック時だけ表示し、常時背景を覆わない。

アマテラスの初期位置は `(730, 425)`。神社と赤い橋の間の土の参道上で、初期方向は南向き。スマートフォンの初期カメラもこの位置を基準にしている。

## 当たり判定

画像の色による自動判定は使用していない。`exploration-map-data.js` に以下を手動定義した。

- 矩形: 建物、住宅、商店、駅、線路など
- ポリゴン: 海面、山、密集した森林
- 円: 公園の噴水
- passage: 赤い橋の通行面
- bounds: マップ外への移動制限

移動経路は10px以下の間隔でサンプリングし、途中に障害物があれば直前で停止する。橋のpassageだけは河川の通行不可領域より優先される。

検証値:

- 橋通過後: `(730, 620)`
- 橋以外から川へ進んだ停止位置: `(450, 580)`
- 都市部への到達位置: `(1080, 880)`
- 上移動後の向き: `up`
- 右移動後の向き: `right`

## ペット

- 神社ホームの日次ペット保存データを復元
- アマテラスの位置履歴を追従
- PC・スマートフォンで背景との座標ずれなし
- 橋・道路を歩くアマテラスの後方に表示

## アイテム

紫と金の風呂敷を透過・縮小した `item-marker.webp` を使用した。

配置した語彙:

| 漢字 | かな | Romaji | 意味 |
|---|---|---|---|
| 桜 | さくら | sakura | cherry blossom |
| 川 | かわ | kawa | river |
| 駅 | えき | eki | station |

取得状態は `kami-nihongo-world-items-v1` としてローカル保存する。取得時に漢字、かな、ローマ字、意味を表示し、`world_item_collect` をAnalyticsへ送る。音声は追加していない。

自動検証では「桜」のモーダル表示と保存値 `["sakura"]` を確認した。

## 画像圧縮比較

すべて元画像と同じ1448×1086で比較した。

| 形式 | 容量 | PSNR |
|---|---:|---:|
| 元PNG | 3,418,246 B | 基準 |
| 可逆WebP | 2,649,358 B | lossless |
| WebP quality 95 | 810,168 B | 33.936 dB |
| WebP quality 90 | 653,632 B | 33.149 dB |
| WebP quality 85 | 542,980 B | 32.329 dB |
| WebP quality 80 | 462,178 B | 31.480 dB |

quality 80を採用した。ドット絵の輪郭、道路の白線、施設看板を目視比較し、実画面での著しい破損がなく、quality 85より80,802 B軽量だったため。

背景単体300KBの努力目標には届かなかった。これ以上の圧縮は細い道路線、文字、樹木の輪郭への影響が大きくなるため、景観品質を優先した。

## 初回転送量

Chromeのキャッシュを消去し、1440×1050で計測した。

| 項目 | 完成背景方式 |
|---|---:|
| 初回転送量 | 631,018 B |
| 画像転送量 | 483,940 B |
| リクエスト数 | 22 |
| 背景画像 | 462,178 B |
| 画像読込失敗 | 0件 |

500KB目標は超過したが、1MB以内を達成した。以前の個別配置方式で読み込んでいたワールド専用地形・建物・自然物のリクエストは0件。ワールドページ全体のリクエスト数は64件から22件へ減少した。

神社ホームでは `exploration-map-data.js` と完成背景画像を読み込まないため、神社ホームの初回転送量には影響しない。

## 動作確認

- 完成背景画像の縦横比維持: 成功
- 背景とキャラクター座標の一致: 成功
- PC全景表示: 成功
- スマートフォン初期表示で神社とアマテラスを確認: 成功
- スマートフォン追従カメラと端クランプ: 成功
- タップ座標からワールド座標への変換: 成功
- アマテラスの上下左右歩行: 成功
- 赤い橋の通過: 成功
- 河川、海面、建物、山の通行制限: 成功
- 施設建物・ラベルのクリック: 成功
- Coming Soon表示: 成功
- ペット復元・追従: 成功
- アイテム取得・保存・モーダル: 成功
- 神社ホーム、おみくじ、ゲーム、参拝の回帰テスト: 成功
- 画像読込失敗: 0件

## スクリーンショット

- [PC全景](screenshots/world-v4-pc-full.png)
- [スマートフォン初期表示](screenshots/world-v4-mobile-initial.png)
- [スマートフォン町・駅前](screenshots/world-v4-mobile-city.png)
- [当たり判定デバッグ](screenshots/world-v5-collision-debug.png)
- [学校・住宅街](screenshots/world-v4-district-school.png)
- [神社・森林](screenshots/world-v4-district-nature.png)
- [海岸](screenshots/world-v4-district-coast.png)
- [商店街・公園](screenshots/world-v4-district-shopping.png)
- [繁華街・駅前](screenshots/world-v4-district-city.png)

生の計測結果は [world-v4-browser-report.json](performance/world-v4-browser-report.json)、圧縮比較は `assets/world-map/runtime/world-v5/compression-report.csv` を参照。

## 変更ファイル

- `world.html`
- `exploration-map-data.js`
- `world-map.js`
- `amaterasu-movement.js`
- `world-items.js`
- `style.css`
- `tools/process_world_v5_background.py`
- `tools/capture_world_v4_report.mjs`
- `assets/world-map/raw/world-v5/`
- `assets/world-map/runtime/world-v5/`

## 残課題

- 背景が一枚画像のため、木の枝や橋の欄干による前景遮蔽は未実装。初期版は通行可能領域を制限して不自然な重なりを抑えている。
- 当たり判定は主要な建物・地形を手動定義している。公開後の操作ログや実機テストで、細い路地や森林道の矩形・ポリゴンを調整できる。
- iOS Safari、Android実機での長時間カメラ操作は未検証。
