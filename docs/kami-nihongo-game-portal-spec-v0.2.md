# Kami × Nihongo — ゲームポータル改善仕様書 v0.2

- 対象: `kamixnihongo.com` のゲームポータル（メイン: `/games.html`、連動: `/` の `#game-select-modal`）
- 作成日: 2026-12-30
- 改訂履歴: v0.1 を現行リポジトリ（Vanilla HTML / CSS / JS・15言語 i18n・GitHub Pages 構成）に合わせて具体化・補強
- ステータス: 実装仕様案

## 1. 背景・目的

現状のゲーム一覧（`games.html` および `index.html` の `#game-select-modal`）はタイトルとプレイリンクが中心で、初めて訪れたユーザーが各ゲームの違いを判断しにくい。

各ゲームについて、クリックする前に次の4点が直感的に分かるゲームポータルへ改善する。

1. **何をして遊ぶゲームか**
2. **何人で遊べるか**
3. **どの日本語能力を学べるか**
4. **どんな世界観・ゲーム画面なのか**

Kami × Nihongo の基本方針「遊び90％、学習10％」に沿い、教材一覧ではなく、遊びたいゲームを選ぶ画面として構成する。

## 2. 対象範囲・非対象

### 対象

- **メイン対象: `/games.html`（ゲームポータル本体）**
  - ゲームカードのUI・情報表示
  - 軽量なサムネイル表示・管理（WebP）
  - 人数・学習内容による絞り込み
  - レスポンシブ表示（320px〜デスクトップ）
  - 既存15言語システム（`i18n.js`）および RTL（アラビア語 `ar`）との整合
- **連動対象: `/`（`index.html`）の `#game-select-modal`**
  - `games.html` と同一のゲームデータ定義（単一データ源）を共有し、HTML直書きによる二重管理を解消する
  - モーダル自体は神社ホームからのクイック起動ビューとして軽量・コンパクトな一覧を維持する（サムネイルや絞り込みは必須としないが、タイトル・人数/ジャンル・1行紹介・リンク・計測を共通データから反映する）
  - 全6ゲームで `game_launch` 計測を統一する（現状は `amaterasu-runner` のみ計測されている）

### 非対象

- ゲーム本体（`yoootooo.github.io/kami-nihongo-games/` 側）のルール変更
- 対戦・マッチング機能そのものの変更
- 既存ゲームURL・ページルーティングの変更
- ビルドツール・フレームワーク・TypeScript・外部UIライブラリの導入
- ログイン・認証・課金・データベース・新規APIの導入
- リポジトリ内の `games/grammar-battle/` の再公開（コミット `448c170` で両メニューから除外済みのため、本一覧には含めない）
- ホームページ（`index.html`）のおみくじ・マップ・ペット等の改修

既存のスタイル変数（`style.css`）、翻訳機構（`i18n.js`）、計測基盤（`analytics.js`）、URL を確認し、破壊的変更を避けて差分を最小限にすること。

## 3. 画面構成

### 3.1 `/games.html` の表示順

1. 戻るリンク（`Back to Shrine Home`）と既存言語ピッカー（`.language-picker.is-standalone` と重ならない配置にする）
2. アイブロウ: `LEARN THROUGH PLAY`
3. 見出し（`h1`）: `Japanese Games`（各言語翻訳に従う）
4. 短い紹介文: `Find your next adventure.` 等（現行の `gamesLead` を活かすか、遊び重視の1文へ調整）
5. 人数・学習内容フィルター ＋ 現在の表示件数ステータス（例: `6 games` / `Showing 2 of 6 games`）
6. ゲームカード一覧（グリッド）
7. 検索結果が0件の場合の案内とフィルター解除ボタン
8. 既存の関連導線ナビ（`Explore the World` / `YouTube` / `Privacy Policy`）

ページ内の見出し階層（`h1` → 各カードの `h2`）を維持する。ゲームカード以外の新規バナーや過剰な装飾説明は追加しない。

### 概念レイアウト（モバイル）

```text
← Back to Shrine Home        [Language ▾]

LEARN THROUGH PLAY
Japanese Games
Find your next adventure.

Players: [All] [Solo] [Multiplayer]
Learn:   [All] [Kana] [Kanji] [Vocabulary] ...
Showing 6 games

┌───────────────────────────────┐
│      ゲームサムネイル (16:9)    │
│                               │
├───────────────────────────────┤
│ Amaterasu Learning Runner      │
│ 1 Player · Action / Runner     │
│ Listen, jump, and run through  │
│ the world of the gods.         │
│ [Hiragana] [Katakana]          │
│ [Listening]                    │
│                               │
│         ▶ Play Now             │
└───────────────────────────────┘
```

### 3.2 `index.html` の `#game-select-modal` との役割分担

| 画面 | 役割 | 表示要素 |
|---|---|---|
| `/games.html` | フル機能のゲームポータル | サムネイル、タイトル、人数、ジャンル、紹介文、学習タグ、Play Now、絞り込み |
| `index.html` `#game-select-modal` | 神社ホーム道場からのクイック選択 | タイトル、人数・ジャンル要約、1行紹介（または Play Now）、`/games.html` への「View all games」導線 |

両画面とも共通のカタログデータ（`games-data.js`）から描画し、ゲーム追加・文言修正時の不整合を防ぐ。

## 4. ゲームカード仕様（`/games.html`）

### 4.1 表示項目

| 項目 | 必須 | 内容 |
|---|---|---|
| サムネイル | 必須 | ゲームの世界観・キャラクター・実際のゲーム画面を伝える16:9画像 |
| ゲーム名 | 必須 | 現行タイトルを維持し、翻訳設定に従う（`h2`） |
| プレイ人数 | 必須 | `1 Player` / `2 Players` / `1–2 Players` 等、実際に対応する人数（アイコンのみに依存せず文字表記する） |
| ジャンル | 必須 | `Action / Runner` / `Quick-fire Battle` / `Puzzle` / `Battle RPG` 等 |
| ゲーム紹介 | 必須 | ゲーム中に何をするのかを伝える1〜2文 |
| 学習内容 | 必須 | `Hiragana` / `Katakana` / `Kanji` / `Vocabulary` / `Grammar` / `Listening` / `Reading` 等を控えめなタグで表示 |
| 推奨レベル | 任意 | `Beginner`、`N5–N4` 等。実際の出題データで裏付けられる場合のみ表示 |
| プレイ操作 | 必須 | `Play Now`。既存の外部ゲームURLへ `target="_blank" rel="noopener noreferrer"` で遷移 |

### 4.2 視覚的優先順位とデザイン調和

- 情報の優先順位: **サムネイル → タイトル → 人数・ジャンル → 遊び方 → 学習内容 → Play Now**。
- 既存の和風デザイン（`style.css` の `--ink: #18271d`, `--paper: #fffaf0`, `--red: #a92f28`, `--gold: #d7a83d`、深緑背景 `#17281d`、見出し `'Hina Mincho', serif`、本文 `'Noto Sans JP', sans-serif`）と調和させる。
- 現行 `.game-card.is-live` の太い金枠（`border: 3px solid #d9ae3f`）の繰り返しをやめ、サムネイル・余白・1pxの落ち着いた枠線と控えめな陰影で区切る。
- 学習内容は「遊び90％・学習10％」に沿って控えめなチップ／タグとして配置し、教材感を出しすぎない。
- 全ゲームに同一レイアウトを適用し、一覧比較しやすくする。
- 長いゲーム名・多言語翻訳（ドイツ語・ロシア語・タイ語など）でも文字切れ、重なり、横スクロールを起こさない。
- `Play Now` は明確なコントラスト（WCAG AA 相当）と **44 CSS px 以上** のタップ領域を確保する。

### 4.3 リンク構造とアクセシビリティ

- カード全体をクリッカブルにする場合、カード要素自体を `<a>` で丸ごと囲むのではなく、**ストレッチリンク方式**を採用する：
  - カード外枠は `<article class="game-card">` とし、実際のリンク `<a class="game-card-cta">` は `Play Now`（またはタイトル）1か所のみ配置する。
  - CSS の `::after`（`position: absolute; inset: 0;`）でクリック領域をカード全体へ広げる。
  - これにより、ネストされたリンク・二重フォーカス・スクリーンリーダーによるカード全文の一括読み上げを防ぐ。
- `Play Now` リンクには `aria-label` 等でどのゲームを開くか判別できるようにする（例: `Play Amaterasu Learning Runner`、または `aria-labelledby` でカードタイトルと紐付ける）。
- 外部リンク（`target="_blank"`）には `rel="noopener noreferrer"` を必ず付与する。
- キーボードフォーカス時の視認性の高い `:focus-visible` アウトライン（カード外枠またはCTA）を設ける。

## 5. ゲーム一覧・確定データと要照合項目

### 5.1 現行コードで確定している6ゲーム（公開順・ID・URLは変更禁止）

以下は `index.html` / `games.html` の現行実装に基づく確定値。公開順・URLは維持すること。

| 順序 | `id` (`data-game-id`) | 現行タイトル | 確定URL |
|---:|---|---|---|
| 1 | `amaterasu-runner` | Amaterasu Learning Runner | `https://yoootooo.github.io/kami-nihongo-games/` |
| 2 | `one-question-one-kill` | One Question, One Kill | `https://yoootooo.github.io/kami-nihongo-games/apps/one-question-one-kill/dist/` |
| 3 | `cursed-home-run` | Cursed Home Run | `https://yoootooo.github.io/kami-nihongo-games/apps/cursed-home-run/dist/` |
| 4 | `kana-drop` | Kana Drop | `https://yoootooo.github.io/kami-nihongo-games/apps/kana-drop/dist/` |
| 5 | `kotodama-adventure` | Kotodama Adventure | `https://yoootooo.github.io/kami-nihongo-games/apps/kotodama-adventure/` |
| 6 | `nihongo-maou` | 日本語魔王 | `https://yoootooo.github.io/kami-nihongo-games/apps/nihongo-maou/dist/` |

> 備考: 現行の `games.html` では 1件目の `amaterasu-runner` のみ `data-game-id` 属性が欠落しているため、データ駆動化にあわせて全6件に `data-game-id` を統一付与する。

### 5.2 ゲーム本体との照合結果（2026-12-30 公開ビルド確認済み）

公開中の各ゲームのビルド（HTML / JS / `questions.json`）を照合して確定した実仕様は以下のとおり。未実装のモード・未収録の学習内容は掲載しない。

| `id` | 確定ジャンル | 確定人数 | 確定学習内容 | 推奨レベル（データ裏付け） | 照合メモ |
|---|---|---:|---|---|---|
| `amaterasu-runner` | Action / Runner | 1–2 | Hiragana, Katakana, Listening | Beginner | `1 PLAYER` / `2 PLAYERS`（Online Co-op）、ひらがな・カタカナ音声対応 |
| `one-question-one-kill` | Quick-fire Battle | 1–2 | Grammar, Kanji | N5–N3 | 1P CPU戦 / 2P Online 対戦、N5助詞・漢字、N4日常文法、N3文脈文法 |
| `cursed-home-run` | Arcade / Launch | 1 | Kanji | N5–N3 | 1人用。N5/N4/N3 漢字の読み問題でパワーを貯めて大砲発射 |
| `kana-drop` | Action Puzzle | 1 | Hiragana, Katakana, Vocabulary, Kanji | Beginner–N5 | 1人用。4モード（46 Hiragana / 46 Katakana / 40 Words / 40 Kanji） |
| `kotodama-adventure` | Adventure / Action | 1 | Kanji, Vocabulary, Grammar, Reading | N5 | 1人用。`questions.json` に漢字・語彙・文法・読解パズル4種を収録 |
| `nihongo-maou` | Battle RPG | 1 | Reading | N5–N4 | 1人用4人パーティRPG。N5〜N4読解40問。英語タイトルは未定義のため `日本語魔王` を維持 |

### 5.3 英語の紹介文（実動作照合済み）

| `id` | 紹介文（英語） |
|---|---|
| `amaterasu-runner` | Listen, jump, and run through the shrine course solo or in 2-player online co-op! |
| `one-question-one-kill` | Answer faster than your rival to strike first in 1P CPU or 2P online duels! |
| `cursed-home-run` | Pick kanji readings fast to charge the cannon, launch far, and purify the curse! |
| `kana-drop` | Catch falling hiragana, katakana, words, and kanji to keep your combo going! |
| `kotodama-adventure` | Explore the shrine, solve Japanese puzzles to awaken your powers, and collect treasures! |
| `nihongo-maou` | Charge skills with Japanese reading challenges and defeat the Demon King with your 4-hero party! |

- `nihongo-maou`（日本語魔王）の他言語表記は公式英題が存在しないため、勝手に創作せず `日本語魔王` を維持する。

## 6. サムネイル仕様

### 6.1 絵の方向性

- 各ゲームの固有のキャラクター・ステージ・主要アクションを描く。
- ゲーム内容が伝わる実際のゲーム画面スクリーンショット、または既存素材から制作した代表画像を優先する。
- ゲームごとに異なる構図・色調にし、一覧で並べてもひと目で区別できるようにする。
- 画像内に小さな文字や翻訳が必要なテキストは極力入れない（15言語対応のため）。
- アニメーション画像（GIF / Animated WebP）や動画は初期版では使用しない。

| `id` | サムネイル構図の候補 |
|---|---|
| `amaterasu-runner` | アマテラスが神社のコースを走る場面 |
| `one-question-one-kill` | 2人のキャラクターが対峙する瞬間 |
| `cursed-home-run` | 呪いの力で相手が遠くに飛ばされる場面 |
| `kana-drop` | かな文字が落下するパズル盤面 |
| `kotodama-adventure` | キャラクターが和風ステージを探索する場面 |
| `nihongo-maou` | パーティと魔王の対峙場面 |

### 6.2 画像ファイル・配信・パフォーマンス基準

| 項目 | 方針 |
|---|---|
| 保存パス | `assets/games/<id>.webp`（例: `assets/games/amaterasu-runner.webp`） |
| 形式 | WebP |
| 基準比率 | 16:9 |
| 基準サイズ | 640 × 360 px（初期版は軽量性優先。Retina等で明確な劣化がある場合のみ最大 960 × 540 px を検討） |
| 目標容量 | 30〜60 KB / 枚 |
| 上限目安 | 100 KB / 枚（やむを得ず超える場合は理由を報告） |
| 6枚合計 | 目標 360 KB 以下、最大目安 600 KB |
| 表示 | `object-fit: cover`。重要なキャラクターや要素が切れないよう `object-position` で調整 |
| 読み込み | 初期表示内（先頭2〜3枚）は通常読み込み（`loading="eager"`）、4枚目以降は `loading="lazy"`。全画像に `decoding="async"` |
| CLS 対策 | `<img>` に `width="640" height="360"`、親コンテナに `aspect-ratio: 16 / 9` を指定 |
| 配信 | 既存の静的配信（GitHub Pages）から相対パスで配信。外部URLへの画像ホットリンク禁止 |
| 最適化ツール | 既存の `tools/optimize_home_assets.py` 等にならい、再現可能な変換スクリプトまたは手順を残す |

### 6.3 仮画像・読み込み失敗時のフォールバック

- サムネイル実素材が未用意のゲームがある場合、既存素材から生成した仮画像（WebP）を一時配置し、実装報告で不足分を明示する。
- 画像読み込み失敗時（`error` イベント）は壊れた画像アイコンを表示せず、和風グラデーション背景＋ゲームタイトル／ジャンル表示のフォールバックへ自動切替し、カードの情報とプレイリンクは完全に利用可能な状態を保つ。

## 7. 絞り込み機能

### 7.1 人数フィルター（`players`）

- `all`: All（初期値）
- `solo`: Solo（1人で遊べるゲーム：`playerCounts.includes(1)`）
- `multiplayer`: Multiplayer（2人以上で遊べるゲーム：`playerCounts.some(n => n >= 2)`）

1〜2人対応ゲーム（`[1, 2]`）は `Solo` と `Multiplayer` の両方に該当する。対戦（PvP）と協力（Co-op）を混同する表現は避ける。

### 7.2 学習内容フィルター（`skill`）

- `all`: All（初期値）
- `kana`: Kana（`learningSkills` に `'hiragana'` または `'katakana'` を含む）
- `kanji`: Kanji
- `vocabulary`: Vocabulary
- `grammar`: Grammar
- `listening`: Listening
- `reading`: Reading

公開中ゲームの `learningSkills` に1件も該当しない学習カテゴリは、フィルターボタン自体を自動非表示とする。

### 7.3 動作仕様・アクセシビリティ

- 各グループ内は単一選択、グループ間は **AND 条件** とする。
- フィルタリングはすべて言語非依存IDで行い、表示言語に依存しない。
- フィルター変更時はページ再読み込みせずカード表示を更新し、元の公開順を維持する。
- 初期版ではゲーム数が6件のため、検索バー・並べ替え・ページネーションは追加しない。
- 各フィルターグループは `<fieldset>` + `<legend>`（または `role="group" aria-labelledby="..."`）で構造化し、各チップは `<button type="button" aria-pressed="true|false">` とする。
- 表示件数および0件メッセージは `aria-live="polite"` 領域で通知する。
- 該当0件時は「`No games match these filters.`（各言語訳）」と「`Reset filters`（フィルター解除）」ボタンを表示し、解除後は両フィルターを `all` に戻して一覧を復元する。

## 8. レスポンシブ仕様

既存 `style.css` のモバイルブレークポイント（`max-width: 768px`）に整合させる。

| 画面幅 | カラム数 | 備考 |
|---|---:|---|
| `<= 768px` | 1 | モバイルファースト。320px幅から利用可能 |
| `769px 〜 1023px` | 2 | タブレット幅 |
| `>= 1024px` | 3 | デスクトップ幅。`.games-shell` 最大幅は現行 `980px` から `min(1120px, calc(100% - 32px))` 目安へ拡張 |

- `.language-picker.is-standalone`（`i18n.js` が `games.html` に自動挿入する言語切替UI）と戻るリンク・見出しがモバイル／PCのいずれでも重ならないこと。
- フィルターチップは折り返し（`flex-wrap: wrap`）とし、320px幅でも画面の横スクロールを発生させない。
- タブレット・PCでは同一行のカード高さを揃え（Grid + Flex column）、`Play Now` ボタンを下端に揃える。
- モバイルではカード内の余白と文字サイズを最適化し、縦長になりすぎず一覧性を保つ。
- CSS は `margin-inline` / `padding-inline` / `inset-inline` 等の論理プロパティを優先し、`dir="rtl"`（アラビア語）でもレイアウトが自然に反転すること。

## 9. 実装設計・データ管理・i18n・計測

本サイトは **ビルド不要の静的サイト（Vanilla HTML / CSS / ES2020+ JavaScript）** のため、フレームワークやトランスパイルに依存しない設計とする。

### 9.1 ファイル構成案

| ファイル | 役割 |
|---|---|
| `games-data.js` | **新規**。全ゲームの単一データ源（`window.GAMES_CATALOG`）とフィルター定義・判定ヘルパー |
| `games-portal.js` | **新規**。`games.html` のフィルター・カード描画・状態管理・0件表示・`languagechange` 再描画、`index.html` の `#game-select-modal` 描画 |
| `games.html` | ポータルページの骨組み（セマンティックHTML、フィルター領域、カードグリッド、0件領域、noscript フォールバック） |
| `index.html` | `#game-select-modal` のリスト描画を `games-data.js` / `games-portal.js` と同期 |
| `i18n.js` | 15言語辞書の拡張、および既存の `.game-card` / `.game-modal-option` ハードコード上書き処理の整理 |
| `map-actions.js` | `#game-select-modal` 内の全6ゲームクリックに対して `game_launch` イベント計測を委譲 |
| `style.css` | ゲームポータル用スタイル（`.games-page`, `.games-filters`, `.game-card` 等）の更新 |
| `assets/games/*.webp` | 各ゲームのサムネイル画像（6枚） |

### 9.2 データ構造（`games-data.js`）

表示情報とフィルター判定を同一データ源で管理する。ゲーム追加時は原則として `GAMES_CATALOG` に1件＋翻訳＋サムネイルを追加するだけで一覧・モーダルの両方に反映できるようにする。

```js
/**
 * @typedef {'hiragana' | 'katakana' | 'kanji' | 'vocabulary' | 'grammar' | 'listening' | 'reading'} LearningSkill
 * @typedef {{
 *   id: string,
 *   title: string,
 *   titleKey?: string,
 *   descriptionKey: string,
 *   genreKey: string,
 *   playerCounts: number[],
 *   learningSkills: LearningSkill[],
 *   levelKey?: string,
 *   thumbnail: string,
 *   thumbnailAltKey?: string,
 *   thumbnailPosition?: string,
 *   href: string
 * }} GameListing
 */
```

- `titleKey` が未指定（または翻訳未設定）の場合は `title` をそのまま表示し、固有名詞の不自然な翻訳を防ぐ。
- `playerCounts` は `[1]` / `[2]` / `[1, 2]` のように実対応人数を配列で持つ。表示ラベル（`1 Player`, `2 Players`, `1–2 Players` 等）は `playerCounts` と `I18N.t(...)` から自動生成し、フィルター判定と表示の食い違いを防ぐ。

### 9.3 既存 `i18n.js` との統合（重要）

現行の `i18n.js` は **15ロケール** をサポートしている：
`ja-hira`, `ja`, `en`, `es`, `zh-Hans`, `zh-Hant`, `ko`, `id`, `ar`（RTL）, `pt-BR`, `vi`, `th`, `fr`, `de`, `ru`

実装時は以下の点に必ず対応すること：

1. **既存ハードコード上書きの解消**
   - 現行 `i18n.js` の `bindPage()` には以下の処理があり、そのままではカード個別の説明文・CTAが上書きされて壊れる：
     - `text('.game-card.is-live p', 'runnerDesc')`
     - `.game-card.is-live span, .game-modal-option.is-live small` への `playNow` 一律上書き
   - これらは撤去またはデータ属性ベース（`data-i18n`）へ整理し、カードとフィルターの描画は `games-portal.js` が `window.I18N.t()` を参照して担当する。
2. **言語切替イベントとの連動**
   - `i18n.js` は言語変更時に `window.dispatchEvent(new CustomEvent('languagechange', { detail: { locale } }))` を発火する。
   - `games-portal.js` は `DOMContentLoaded` と `languagechange` の両方で再描画し、**選択中のフィルター状態を保持したまま**文言だけを切り替える。
3. **15言語カバレッジ方針**
   - UI固定文言（`Play Now`、フィルター見出し・チップ、人数表記、学習スキル名、件数表示、0件メッセージ、解除ボタン）は **全15ロケール** で翻訳を用意する。特に `ja-hira`（ひらがなモード）は初級学習者が読める平仮名・カタカナ表記にする。
   - 各ゲームの紹介文も原則全15ロケール対応とする（`i18n.js` のフォールバック機構 `dictionaries[locale]?.[key] ?? en[key]` により欠落時も英語へ安全にフォールバックする）。
   - 英語のみの固定表示や、1つの要素内での不要な2言語併記（例: `PLAY NOW · プレイする`）は避ける。
4. **スクリプト読み込み順**
   - `games.html` では `i18n.js` → `games-data.js` → `games-portal.js` の順（すべて `defer` または末尾配置）で読み込み、`window.I18N` 初期化完了後に描画されることを保証する。

### 9.4 アナリティクス計測（`analytics.js`）

- 既存の `analytics.js`（GA4 `G-7NSKGZ7J09`）に合わせ、ゲーム起動時に `game_launch` イベントを送出できる構造にする（パラメータ例: `game_id`, `source: 'games_portal' | 'dojo_modal'`, `active_players_filter`, `active_skill_filter`）。
- 現行の `games.html` には `<script src="analytics.js" data-no-tracking></script>` が付いている。`data-no-tracking` を維持するか解除するかは、公開ポリシーを確認した上で判断し、無断変更しないこと。

## 10. 実装手順

1. 現行の `games.html`、`index.html`（`#game-select-modal`）、`i18n.js`、`style.css`、`map-actions.js` を確認。
2. 公開中6ゲームの実際の対応人数・学習内容・英語表記（特に `日本語魔王`）をゲーム本体／ソースコードと照合し確定。
3. サムネイル画像を準備し、`assets/games/<id>.webp`（640×360、WebP、容量基準内）として生成・確認。
4. `games-data.js` を作成し、確定済み6ゲームとフィルター定義を登録。
5. `i18n.js` に必要キー（15ロケール）を追加し、`bindPage()` 内の旧 `.game-card` 一律上書き処理を整理。
6. `games-portal.js` を実装し、`games.html`（フィルター＋カードグリッド＋0件表示）と `index.html`（`#game-select-modal`）を共通データから描画。あわせて `map-actions.js` の `game_launch` 計測を全6ゲームに統一。
7. `style.css` を更新し、モバイル（320px/390px）・タブレット（768px）・デスクトップ（1024px/1440px）および RTL（`ar`）のレイアウトを調整。
8. 自動検証スクリプト（`tools/test_games_portal.mjs`）と既存の `tools/test_i18n.mjs` / `tools/test_home_interactions.mjs` を実行し、実ブラウザ表示・遷移・画像容量・CLS・キーボード操作を検証。
9. 変更ファイル、各ゲームの照合結果、画像サイズ一覧、テスト結果、未確認項目・仮素材の有無を報告。

## 11. 検証計画・受け入れ基準

### 11.1 自動検証（既存 `tools/*.mjs` に準拠）

ローカル静的サーバーを起動し、Node.js + Chrome DevTools Protocol（CDP）で以下を検証する。

- 既存回帰テスト: `tools/test_i18n.mjs`、`tools/test_home_interactions.mjs` が引き続き通過すること。
- 新規ポータルテスト（`tools/test_games_portal.mjs`）:
  - 6ゲームすべての表示、`data-game-id`、`href`、`target="_blank"`、`rel="noopener noreferrer"` の一致
  - フィルター全主要パターン（`All` / `Solo` / `Multiplayer` × 各スキル、AND条件、1–2人ゲームの重複該当、0件表示＋リセット、言語切替時のフィルター状態維持）
  - 15ロケール切替（特に `ja`, `ja-hira`, `en`, `ar`（`dir="rtl"`）, `th`, `de`, `ru`）で文言欠落・意図しない上書きがないこと
  - 4ビューポート（320px / 390px / 768px / 1440px）で `document.documentElement.scrollWidth <= window.innerWidth`（横スクロールなし）、言語ピッカーとの重なりなし、主要操作のタップ領域が 44px 以上
  - 全サムネイルの読み込み成功（`naturalWidth > 0`）、ファイルサイズ確認、画面外画像の `loading="lazy"` 設定、および画像読み込み失敗時のフォールバック動作
  - コンソールエラー・未処理例外が0件であること

### 11.2 受け入れチェックリスト

- [ ] 現在公開中の6ゲームが既存と完全一致するURL・公開順で遊べる。
- [ ] 各カードにサムネイル、タイトル、人数、ジャンル、遊び方、学習内容タグ、`Play Now` 操作がある。
- [ ] 実装済みの対応人数・収録学習内容のみを掲載している（未確認・未実装の誇張がない）。
- [ ] 15サポート言語でUI・カード文言が適切に切り替わり、アラビア語（`ar`）の RTL 表示でも崩れない。
- [ ] 言語切替時に選択中のフィルター状態が維持され、旧 `i18n.js` による説明文上書きが起きない。
- [ ] `Solo`、`Multiplayer`、学習内容、AND組み合わせ、`All`、0件時の解除が正常に動作する。
- [ ] 1〜2人対応ゲームは `Solo` と `Multiplayer` の両方に表示される。
- [ ] `index.html` の `#game-select-modal` も共通データと整合し、全6ゲームが正しく起動できる。
- [ ] 320px、390px、768px、1440px 相当で要素の重なり・意図しない横スクロール・操作不能箇所がない。
- [ ] モバイルでも「何をして・何人で・何を学べるゲームか」をクリック前に把握できる。
- [ ] すべてのリンクとフィルターをキーボード操作でき、フォーカス表示と選択状態（`aria-pressed`）が明確。
- [ ] ネットワーク低速化時でも画像待ちによる大きなレイアウトシフトがなく、画像読み込み失敗時もプレイリンクが使える。
- [ ] 先頭以外のサムネイルに `loading="lazy"` を設定し、各画像サイズと合計サイズを確認した。
- [ ] 既存の神社ホーム・おみくじ・探索マップ・プライバシーポリシーを破壊していない。

## 12. 将来拡張（今回の対象外）

- ゲームの新着・おすすめバッジ
- 対戦中のユーザー数・ルーム数などのリアルタイムステータス
- プレイ時間・難易度・進捗による絞り込みや URL クエリパラメータ同期
- お気に入り、最近プレイしたゲームの保存
- 各ゲームの詳細ページ、動画／アニメーションプレビュー

まずは「どのゲームで、何をして、誰と遊び、何が学べるか」を直感的に選べる一覧を完成させる。

---

**実装担当への指示:** 本仕様書と現行リポジトリの実装（`games.html`, `index.html`, `i18n.js`, `style.css`, `map-actions.js`, `analytics.js`）を確認したうえで実装すること。ゲーム本体や既存URLは変更せず、ゲームの実際の仕様と異なる仮文言は公開しないこと。ビルドツールや外部ライブラリは追加せず、15言語（RTL含む）・モバイル表示・各ゲームへの遷移・既存機能の非破壊をブラウザ実測で検証してから完了報告すること。
