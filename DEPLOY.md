# Cloudflare Pages 公開手順（品川マリンズ ワークアウトタイマー）

このアプリはビルド不要の純粋な静的サイト（HTML / CSS / JS + PWA）のため、**Cloudflare Pages** の無料プランで自動 HTTPS・グローバル CDN 付きでそのまま公開できます。

## 事前準備済みのファイル
- `_headers` — PWA 用キャッシュ制御（`sw.js` / `index.html` の即時反映、`manifest.webmanifest` の MIME タイプ、セキュリティヘッダー）
- `manifest.webmanifest` & `sw.js` — ホーム画面インストール & オフライン動作対応
- `icons/marines-logo.png` / `icons/icon-192.png` / `icons/icon-512.png` — 品川マリンズ公式ロゴ & ホーム画面用 PWA アイコン
- `.gitignore` — GitHub 連携時の不要ファイル除外設定

---

## 方法 A：ドラッグ＆ドロップで最速公開（Direct Upload・約1分）

GitHub を使わずにすぐ公開したい場合におすすめです。

1. [Cloudflare ダッシュボード](https://dash.cloudflare.com/) にログイン。
2. 左メニューの **Workers & Pages** → **作成（Create）** → **Pages** タブを開く。
3. **アセットをアップロード（Direct Upload）** を選択。
4. プロジェクト名（例：`shinagawa-marines-timer`）を入力して作成。
5. この `workout-timer` フォルダをそのままドラッグ＆ドロップして **デプロイ**。
6. 数秒で `https://shinagawa-marines-timer.pages.dev` のような HTTPS URL が発行されます。

---

## 方法 B：GitHub 連携で自動デプロイ（今後の更新におすすめ）

コードを修正して `git push` するだけで自動更新されます。

1. このフォルダを GitHub リポジトリに push：
   ```bash
   cd /Users/naoki/.gemini/antigravity/scratch/workout-timer
   git init
   git add .
   git commit -m "Initial commit: Shinagawa Marines Workout Timer PWA"
   git branch -M main
   git remote add origin https://github.com/<ユーザー名>/<リポジトリ名>.git
   git push -u origin main
   ```
2. Cloudflare ダッシュボード → **Workers & Pages** → **作成** → **Pages** → **Git に接続**。
3. 作成した GitHub リポジトリを選択し、ビルド設定を以下のように指定：
   - **フレームワーク プリセット**: なし（None）
   - **ビルド コマンド**: （空欄）
   - **ビルド出力ディレクトリ**: `/`（または `.`）
4. **保存してデプロイ** をクリック。

---

## 独自ドメイン & PWA チェック

- **独自ドメイン**: デプロイ後、Pages プロジェクトの **カスタムドメイン** から `timer.shinagawa-marines.com` などを追加できます（HTTPS 証明書は自動発行）。
- **スマホ PWA 確認**: 発行された `https://...` URL をスマホで開くと、Wake Lock（画面スリープ防止）・通知・ホーム画面追加（オフライン動作）がすべて有効になります。
