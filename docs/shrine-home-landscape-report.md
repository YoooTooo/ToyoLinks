# 神社ホーム景観・素材採用レポート

## 地形構成

- 外周のみを`grass`とし、境内の主要面を`shrine_precinct`の砂利へ変更した。
- 中央広場と南北の直線参道を`main_path`の石畳で構成した。
- SNS、道場、祭具を個別道路で接続せず、共通の砂利境内と石畳広場から直接利用できる配置にした。
- 出口直前だけを`world_exit_path`として定義した。
- 地面は`visualGround`の矩形・ポリゴンで描画し、`walkableMap`の通行判定とは独立している。
- 地面テクスチャはミラー接続した512px WebPとして生成し、枠線や草付き道路タイルを使わず反復描画している。

## 新規素材の採用状況

| 用途 | raw保存先 | 公開用素材 |
|---|---|---|
| 枠線なし草地 | `raw/shrine-grass-texture.png` | `runtime/home/ground-grass.webp` |
| 枠線なし砂利 | `raw/shrine-gravel-texture.png` | `runtime/home/ground-gravel.webp` |
| 枠線なし石畳 | `raw/shrine-stone-texture.png` | `runtime/home/ground-stone.webp` |
| 正式な武道場 | `raw/shrine-dojo.png` | `runtime/home/dojo.webp` |
| 鳥居 | `raw/shrine-torii.png` | `runtime/home/torii.webp` |
| 鈴 | `raw/shrine-bell.png` | `runtime/home/bell.webp` |
| お守り | `raw/shrine-omamori.png` | `runtime/home/omamori.webp` |
| 絵馬掛け | `raw/shrine-ema-rack.png` | `runtime/home/ema-rack.webp` |
| おみくじ処 | `raw/shrine-omikuji-booth.png` | `runtime/home/omikuji-booth.webp` (20 KB) |
| 弓道場・的 | `raw/shrine-kyudo-sheet.png` | `runtime/home/kyudo-range.webp` (22 KB), `kyudo-target.webp` (7.3 KB) |

追加された2画像は内容を確認し、おみくじ処、弓道場、的を独立素材として切り出して採用した。原画は変更せずrawに保存している。絵馬掛けは素材とコードを保持したままホーム配置から非表示にした。SNS鳥居はサービス認識性を維持するため、既存のロゴ入り鳥居を継続使用している。

## v2配置と機能

- 最奥中央の既存本殿は参拝ポイントとして維持した。今回の補足指示に従い、賽銭箱と鈴緒は配置していない。
- 左側のおみくじ処を押すと専用モーダルが開き、既存のおみくじ抽選へ接続する。
- 右側は旧武道場を撤去し、新規の弓道場・的へゲーム導線を集約した。弓道場クリックでは即時遷移せずゲーム選択モーダルを開き、公開済みRunnerまたはゲーム一覧を選べる。
- 鈴、お守り、弓道の的は素材と処理を保持したまま、現在の神社ホーム配置から一旦外している。
- 本殿参拝は`shrine_pray`、おみくじモーダル表示は`omikuji_open`、抽選開始は`omikuji_draw`として計測可能にした。

## 表示確認

- PC: 神社、道場、祭具、SNS鳥居、出口が初期画面内に収まる。
- スマートフォン: 同じ施設IDと素材を使い、縦長専用座標で表示する。
- 地面: 太い道路外周、道路内の草帯、施設間ネットワーク状の細道は使用していない。
- 初回転送量: PC・モバイルとも395,834 bytes (386.6 KiB)、29 first-partyリクエスト。500KB目標内。
- 動作確認: 本殿の参拝表示、おみくじモーダル、鈴の発見表示、`/`・`games.html`・`world.html`のHTTP 200を実ブラウザで確認した。
- アマテラス: 既存の左右歩行素材を維持し、新しい4列×2段素材の上段を下向き、下段を上向きの待機・歩行に使用する。上下キーで向き、素材切替、歩行状態を確認した。
