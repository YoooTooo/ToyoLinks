# おみくじ共有・画像保存機能 実装レポート

## 変更内容

- おみくじ結果内にShareとDownloadを横並びで追加した。
- 結果データから780×1080pxのPNGをクライアント側Canvasで生成する。
- 画像には既存結果の運勢、読み、英語、漢字、日本語・英語メッセージ、サイト名、現在の正式originを反映する。
- 操作ボタン、閉じるボタン、マップUIは出力画像に含めない。
- 同じ結果のBlobをShareとDownloadで再利用し、結果が変わった場合のみ破棄する。
- Web Share APIと画像ファイル共有に対応する端末ではOS共有画面を使用する。
- 非対応または失敗時はDownloadとCopy URLを案内する。
- Object URLはDownload操作の30秒後に解放する。
- おみくじのデータ、確率、日付判定、保存形式、再抽選制限は変更していない。

## Analytics

次のイベントを実装した。

- `omikuji_result_view`
- `omikuji_share_click`
- `omikuji_share_completed`
- `omikuji_share_cancel`
- `omikuji_share_error`
- `omikuji_share_unsupported`
- `omikuji_download_click`
- `omikuji_download_error`
- `omikuji_copy_url`

取得可能な場合は`fortune_id`、`share_supported`、`share_method`、`page_path`を付与する。Share APIの完了は投稿完了ではなく、OS共有処理が正常終了した指標として扱う。

## 検証結果

- 実際のおみくじ結果からPNGを生成: 成功
- 日本語・英語・漢字の描画: 成功
- Share/Download/閉じるUIがPNGに含まれない: 確認済み
- Download操作と`omikuji_download_click`: 確認済み
- Web Share失敗時の代替案内: 確認済み
- 共有・保存操作前後のlocalStorage結果: 完全一致、再抽選なし
- ボタン連打: 処理中は両ボタンをdisabledにして重複処理を防止
- 初回ロードではCanvas生成なし。結果表示後のアイドル時間または初回操作時に生成する。

## 転送量

- 直前の記録: 408,234 bytes（398.7KiB）
- 現在: 395,490 bytes（386.2KiB）、29 first-party requests
- `omikuji-share.js`: 6,554 bytes（ローカル非圧縮値）

直前計測後に未使用オブジェクトの初回読み込みも削減されたため総量は減少している。共有機能は新規画像や外部SDKを初回ロードしない。

## 成果物

- UI: `docs/screenshots/omikuji-share-mobile.png`
- 生成PNG: `docs/screenshots/omikuji-share-output.png`
- 生計測: `docs/performance/shrine-home-browser-report.json`

## 未検証・残課題

- ヘッドレスChromeではOS共有画面が`NotAllowedError`となるため、`omikuji_share_completed`は実機未検証。
- iOS Safari、Android Chromeでの共有先表示、ファイル添付、端末保存は実機確認が必要。
- Clipboard APIはブラウザ権限に依存する。失敗してもおみくじ結果とDownloadは利用できる。
