# 参拝・ペット追従機能 実装レポート

## 実装内容

- 本殿の参拝は何度でも可能とし、Asia/Tokyo基準で1日1回だけペットを抽選する。
- 状態は`kami-nihongo-daily-pet`へ`version`、`date`、`petId`だけを保存する。
- 当日のペットは神社ホームと探索マップで復元され、アマテラスの座標履歴を少し遅れて追従する。
- ペットのタップで日本語名、読み、英語名、擬音を再表示する。
- 通常・レア・スーパーレアはCSSの光色だけで演出を変え、画像エフェクトや外部ライブラリは使用しない。
- `shrine_pray`、`pet_received`、`pet_interact`、`pet_world_enter`を既存Analytics方式で送信する。

## 採用素材

| ID | 名前 | 公開素材 | 容量 |
| --- | --- | --- | ---: |
| fox | 狐（きつね） / Fox | `runtime/pets/fox.webp` | 7,258 bytes |
| cat | 三毛猫（みけねこ） / Calico Cat | `runtime/pets/cat.webp` | 7,532 bytes |
| tanuki | 狸（たぬき） / Tanuki | `runtime/pets/tanuki.webp` | 6,714 bytes |
| slime | ぷに妖怪（ぷにようかい） / Jelly Yokai | `runtime/pets/slime.webp` | 5,550 bytes |
| onibi | 鬼火（おにび） / Spirit Flame | `runtime/pets/onibi.webp` | 4,120 bytes |
| komaneko | 狛猫（こまねこ） / Guardian Cat | `runtime/pets/komaneko.webp` | 8,106 bytes |

原画像は`assets/world-map/raw/pets/`に保持した。各画像を2×2から横4コマへ再配置し、シアン背景を透過、足元を統一して72pxセルのWebPにした。Nearest Neighborで縮小している。

## 検証結果

- 未参拝時のペット画像リクエスト: 0
- 初回参拝: 1匹生成、当日の日付とIDを保存
- 同日の再参拝: ペット数1、保存ID不変、`pet_received`送信は1回のみ
- 追従: アマテラス移動後にペット座標が変化
- 再読み込み: 同じIDを復元
- 探索マップ: 同じIDを復元
- 過去日付データ: ペットを復元せず再抽選可能
- ペット1種類の追加転送: 4.1〜8.1KB
- 未獲得時の神社ホーム: 408,234 bytes（398.7KiB）、31 first-party requests
- 最大サイズのペット獲得後でも概算416.9KiBで、500KB目標内

## スクリーンショット

- `docs/screenshots/shrine-home-pet-pc.png`
- `docs/screenshots/shrine-home-pet-mobile.png`

## 残課題

- localStorageを利用できない環境では当日状態を永続化できないが、SNS・おみくじ・ゲームなどの主要機能は継続する。
- ペット専用の経路探索は追加せず、アマテラスが実際に通った座標を追う方式としている。
