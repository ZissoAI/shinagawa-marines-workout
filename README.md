<div align="center">
  <img src="./icons/marines-logo.png" alt="SHINAGAWA MARINES WORKOUT 公式ロゴ" width="144" />
  <h1>SHINAGAWA MARINES — WORKOUT TIMER</h1>
  <p><strong>品川マリンズ（SHINAGAWA MARINES）公式トレーニング用・オフライン対応ワークアウトタイマー（PWA）</strong></p>
  <p>
    <a href="https://workout-timer.shinagawamarines.com/"><strong>▶ アプリを開く（workout-timer.shinagawamarines.com）</strong></a>
  </p>
  <p>
    <a href="https://github.com/ZissoAI/shinagawa-marines-workout/actions/workflows/ci.yml">
      <img src="https://github.com/ZissoAI/shinagawa-marines-workout/actions/workflows/ci.yml/badge.svg" alt="CI Status" />
    </a>
  </p>
</div>

---

## 概要

スマートフォンでの視認性・片手操作性を最優先に設計した、グラフィカルなワークアウトタイマー Web アプリケーションです。  
ビルド不要の純粋な HTML / CSS / JavaScript（依存ライブラリゼロ）で構成されており、Cloudflare Pages / Workers でそのまま公開でき、ホーム画面に追加すればオフラインでも動作します。

## 主な機能

- **4つのタイマーモード**
  - **インターバル（HIIT）**：準備・運動・休憩・ラウンド数・セット数・セット間休憩を自由に設定
  - **EMOM**：毎分（または指定間隔）ごとに自動で次ラウンドへ進行
  - **AMRAP**：制限時間内の達成ラウンド数をワンタップ（`+1 ラウンド達成！`）でカウント
  - **ストップウォッチ**：ラップ計測・区間スプリット履歴表示
- **品川マリンズ専用プリセット & 16種類の種目イラスト**
  - `マリンズ フットワーク`（チャイナステップ・6点フットワーク・前衛ランジ等）や `マリンズ ノック 3分`、タバタ式・HIIT・サーキット・ストレッチを収録
  - ラウンドごとに種目名とオリジナル SVG イラストを自由に編集可能
  - カスタムメニューを `localStorage` に保存
- **トレーニング中の音・通知・スリープ対策 & 自動復帰**
  - **時刻ベース計測（Web Worker 併用）**：実時間差分で進行を計算し、タブ切替やスリープ復帰時にも現在区間へ自動同期（復帰時の音声連続発火を防止）
  - **実行中セッションの自動保存・復帰**：計測中・一時停止中の状態を `localStorage` に自動保存し、意図しないリロードや OS のタブ再起動後も実時刻差分でそのまま復帰（6時間経過・終了済みセッションは自動破棄）
  - **画面スリープ防止（Wake Lock API）**：対応ブラウザでは計測中に自動で画面を常時点灯
  - **マルチキュー**：Web Audio 効果音・日本語音声ガイド・バイブレーション・OS バックグラウンド通知を個別 ON/OFF 可能
- **練習メニュー共有（QRコード / URL）& JSONバックアップ**
  - オフライン生成の **QRコード** と共有 URL（`?m=...`）をワンタップで発行。コーチのスマホを選手・保護者がスキャンするだけで同じメニューが即起動
  - カスタムプリセットの **JSON書き出し／読み込み** に対応（端末引継ぎ・ドメイン移行時も安心）
- **体育館・コート向け「大画面モード」**
  - ヘッダーの拡大ボタン（または `F` / `G` キー）で、コートの端からでも見える特大タイマー＆種目表示へ切替（iPhone Safari でもフル画面表示対応）
- **スマホ最適化 & オフライン対応 PWA**
  - スマホ画面では下部固定ナビ（`タイマー` / `種目` / `プリセット` / `設定`）でスクロールなし操作
  - ダーク（マリンズ・ネイビー）／ライトテーマ切替 & 全画面表示モード
  - Service Worker（`sw.js`）によるオフライン起動 & セキュリティヘッダー（CSP / Permissions-Policy）設定済み

## 対応環境と制約事項

- **推奨環境**：iOS Safari 16.4+ / Android Chrome 最新版 / デスクトップ Chrome・Edge・Safari
- **バックグラウンド動作の制約**：Web アプリの仕様上、iOS / Android の省電力制御によりアプリを完全に背面化・画面ロックした状態では Web Worker や音声再生・Wake Lock が OS 側で一時停止される場合があります。確実な音声・画面維持のため、トレーニング中は**画面を前面に表示したまま利用する**ことを推奨します（復帰時は自動で現在時刻に再同期されます）。
- **データ保存**：カスタムメニューや設定は端末の `localStorage` に保存されます（サーバー送信・アカウント登録は不要）。別ドメインへ移行した場合、旧ドメインのデータは自動引き継ぎされません。

## スマホへのインストール方法（PWA）

公開 URL：**https://workout-timer.shinagawamarines.com/**

- **iPhone / iPad（Safari）**
  1. [https://workout-timer.shinagawamarines.com/](https://workout-timer.shinagawamarines.com/) を **Safari** で開く
  2. 画面下部の **共有ボタン（□に↑）** → **「ホーム画面に追加」** → **「追加」**
- **Android（Chrome）**
  1. [https://workout-timer.shinagawamarines.com/](https://workout-timer.shinagawamarines.com/) を **Chrome** で開く
  2. ヘッダー下に表示される **「アプリ追加」** バナー（または Chrome メニュー `⋮` → **「アプリをインストール」**）をタップ

## ファイル構成

将来の React / TypeScript / Vite 移行も見据え、機能単位でモジュールを分離しています。

```text
.
├── index.html                # 画面構造・PWA/OGP メタ情報
├── styles.css                # マリンズカラー・ダーク/ライト・レスポンシブUI
├── timer-engine.js           # 純粋なタイマー計算・タイムライン生成・共有コーデック
├── qr.js                     # 依存ゼロ・オフライン対応 QR コード生成エンジン
├── app.js                    # UI制御・4モード管理・プリセット・共有・大画面モード
├── exercises.js              # 16種類の種目データ & SVG イラストライブラリ
├── audio.js                  # 効果音・日本語音声ガイド・バイブ・通知・Wake Lock
├── timer-worker.js           # バックグラウンド計測用 Web Worker
├── sw.js                     # オフライン対応 Service Worker（リダイレクト安全設計）
├── manifest.webmanifest      # PWA マニフェスト
├── _headers                  # Cloudflare Pages / Workers 用 HTTP ヘッダー（CSP等）
├── tests/                    # 単体テスト・静的整合性チェック・Playwright E2E テスト
├── .github/workflows/ci.yml  # GitHub Actions 自動テスト CI
├── DEPLOY.md                 # Cloudflare 公開手順
├── LICENSE                   # MIT ライセンス（ロゴ権利分離明記）
└── icons/                    # 公式ロゴ・ファビコン・PWA アイコン（192px / 512px）
```

## テスト（GitHub Actions CI）

`main` への push および Pull Request 作成時に、GitHub Actions（`.github/workflows/ci.yml`）で以下が自動実行されます：

- **単体テスト（`tests/timer-engine.test.js`）**：4モードのタイムライン生成、3-2-1 カウントダウン、一時停止/再開、バックグラウンド復帰時の連続発火防止、URL共有コーデック・JSONバックアップ・オフラインQR生成
- **静的整合性テスト（`tests/static-integrity.test.js`）**：`manifest.webmanifest` / `sw.js` のアセット存在確認、CSPヘッダー確認、ローカルパス混入チェック
- **ブラウザ E2E テスト（`tests/e2e.spec.mjs`）**：Playwright（PC 1280×900 & コンパクト Android 360×780）でコンソールエラー・横はみ出し・全モード切替・イラスト選択・QR共有・大画面モードを自動検証

## ローカルでの起動方法

```bash
python3 -m http.server 8765
```

ブラウザで `http://localhost:8765` を開いて確認できます。

## デプロイ（Cloudflare Pages）

本番環境は **Cloudflare Pages**（`main` ブランチ連携による自動デプロイ）＋ カスタムドメイン（`https://workout-timer.shinagawamarines.com/`）で運用しています。ビルドコマンド不要・出力ディレクトリ `/` のまま公開できます。詳しい手順は [DEPLOY.md](./DEPLOY.md) を参照してください。

## ライセンス

ソースコードは [MIT License](./LICENSE) のもとで公開しています。  
※ `icons/` 内の品川マリンズ公式ロゴ・ブランド素材の権利帰属については [NOTICE](./NOTICE) を参照してください。フォーク・再配布時は独自のアイコン素材へ差し替えてご利用ください。
