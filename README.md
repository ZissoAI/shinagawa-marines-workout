<div align="center">
  <img src="./icons/marines-logo.png" alt="SHINAGAWA MARINES 公式ロゴ" width="128" />
  <h1>SHINAGAWA MARINES — WORKOUT TIMER</h1>
  <p><strong>品川マリンズ（SHINAGAWA MARINES）公式トレーニング用・オフライン対応ワークアウトタイマー（PWA）</strong></p>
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
- **トレーニング中に途切れない音・通知・スリープ対策**
  - **バックグラウンド計測（Web Worker）**：別タブ切替時も絶対時刻ベースでズレずに動作
  - **画面スリープ防止（Wake Lock API）**：計測中は自動で画面を常時点灯
  - **マルチキュー**：Web Audio 効果音・日本語音声ガイド・バイブレーション・OS バックグラウンド通知を個別 ON/OFF 可能
- **スマホ最適化 & オフライン対応 PWA**
  - スマホ画面では下部固定ナビ（`タイマー` / `種目` / `プリセット` / `設定`）でスクロールなし操作
  - ダーク（マリンズ・ネイビー）／ライトテーマ切替 & 全画面表示モード
  - Service Worker（`sw.js`）によりオフライン環境でも起動可能

## スマホへのインストール方法（PWA）

- **iPhone / iPad（Safari）**
  1. 公開 URL を Safari で開く
  2. 画面下部の **共有ボタン（□に↑）** → **「ホーム画面に追加」** → **「追加」**
- **Android（Chrome）**
  1. 公開 URL を Chrome で開く
  2. アプリ右上の **「アプリ追加」** ボタン（または Chrome メニュー `⋮` → **「アプリをインストール」**）をタップ

## ファイル構成

将来の React / TypeScript / Vite 移行も見据え、機能単位でモジュールを分離しています。

```text
.
├── index.html             # 画面構造・PWA/OGP メタ情報
├── styles.css             # マリンズカラー・ダーク/ライト・レスポンシブUI
├── app.js                 # タイマー制御・4モード管理・プリセット・UI更新
├── exercises.js           # 16種類の種目データ & SVG イラストライブラリ
├── audio.js               # 効果音・日本語音声ガイド・バイブ・通知・Wake Lock
├── timer-worker.js        # バックグラウンド計測用 Web Worker
├── sw.js                  # オフライン対応 Service Worker（リダイレクト安全設計）
├── manifest.webmanifest   # PWA マニフェスト
├── _headers               # Cloudflare Pages / Workers 用 HTTP ヘッダー設定
├── DEPLOY.md              # Cloudflare 公開手順
└── icons/                 # 公式ロゴ・ファビコン・PWA アイコン（192px / 512px）
```

## ローカルでの起動方法

```bash
python3 -m http.server 8765
```

ブラウザで `http://localhost:8765` を開いて確認できます。

## デプロイ（Cloudflare Pages / Workers）

ビルドコマンド不要・出力ディレクトリ `/` のまま公開できます。詳しい手順は [DEPLOY.md](./DEPLOY.md) を参照してください。
