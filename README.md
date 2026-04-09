# OrderSync — 発注統合・納品照合システム

飲食店向けの発注統合・納品照合Webアプリ（初期版）

## 画面構成

### 発注・納品

| 画面 | URL | 説明 |
|------|-----|------|
| ログイン | `/login` | メール/パスワード認証 |
| ダッシュボード | `/dashboard` | 今日の納品状況サマリー |
| 統合発注一覧 | `/orders` | 全発注先の発注一覧・CSV取込 |
| 納品確認 | `/delivery` | 発注別の納品数量入力・写真登録 |
| 発注先管理 | `/suppliers` | 発注先CRUD |
| 商品マッピング | `/products` | 発注先商品名→内部商品名マッピング |
| 履歴 | `/history` | 過去の納品確認履歴 |

### 原価管理

| 画面 | URL | 説明 |
|------|-----|------|
| 原価ダッシュボード | `/cost` | 平均原価率・高原価メニュー・価格変動 |
| 価格管理 | `/cost/prices` | 食材仕入価格の履歴管理 |
| メニュー管理 | `/cost/menus` | メニューCRUD・食材構成・原価プレビュー |
| 居酒屋サンプル原価 | `/cost/sample-izakaya` | 和食居酒屋5品のフィリピン価格ベース原価シミュレーション |

### 在庫管理

| 画面 | URL | 説明 |
|------|-----|------|
| 在庫一覧 | `/inventory` | 保管場所別在庫残量・安全在庫アラート |
| スナップショット | `/inventory/snapshots` | AI写真解析→食材量推定→確定ワークフロー |
| 発注提案 | `/order-suggestions` | 2日消費予測+安全在庫に基づく発注推奨量 |

## ステータス仕様

| ステータス | 色 | 条件 |
|-----------|-----|------|
| 未確認 (pending) | 黄 | 納品数未入力 |
| 一致 (matched) | 緑 | 発注数 = 納品数 |
| 不足 (shortage) | 赤 | 発注数 > 納品数 |
| 超過 (excess) | オレンジ | 発注数 < 納品数 |
| 問題あり (issue) | 紫 | 手動でissueに変更 |

## 居酒屋サンプル原価について

`/cost/sample-izakaya` は **フィリピン（マニラ）市場価格** を前提とした和食居酒屋5品のコストシミュレーションページです。

### サンプルメニューと原価率

| メニュー | 販売価格 | 原価 | 原価率 | ステータス |
|---------|---------|------|-------|----------|
| 焼き鳥 | ₱180 | ₱46.68 | 25.9% | 健全 |
| 唐揚げ | ₱220 | ₱68.81 | 31.3% | 注意 |
| 揚げ出し豆腐 | ₱150 | ₱34.33 | 22.9% | 健全 |
| ポテトサラダ | ₱160 | ₱43.91 | 27.4% | 健全 |
| だし巻き卵 | ₱170 | ₱49.01 | 28.8% | 注意 |

### ステータスしきい値（居酒屋基準）

| ステータス | 条件 |
|---------|------|
| 健全 | 原価率 < 28% |
| 注意 | 28% ≤ 原価率 < 35% |
| 危険 | 原価率 ≥ 35% |

### データ更新手順

1. `supabase/izakaya-sample-seed.sql` を再実行してデータをリセット
2. `menu_item_ingredients` を更新して実店舗レシピに差し替え
3. `ingredient_prices` に最新市場価格を追加（自動的に最新価格を使用）

## セットアップ

### 1. Supabaseプロジェクト作成

1. https://supabase.com でプロジェクト作成
2. Authentication > Users からデモユーザーを追加
   - Email: demo@ordersync.app
   - Password: password123

### 2. DBスキーマ適用

Supabase SQL Editor で supabase/schema.sql の内容を全てコピーして実行

### 3. Storageバケット作成

Supabase Storage で delivery-photos バケットを作成
- Public: OFF
- Allowed MIME types: image/*

### 4. ダミーデータ投入

以下の順番でSQLを実行してください:

1. `supabase/seed.sql` — 基本マスタデータ
2. `supabase/cost-migration.sql` — 原価管理テーブル
3. `supabase/cost-seed.sql` — 原価サンプルデータ
4. `supabase/inventory-migration.sql` — 在庫管理テーブル
5. `supabase/inventory-seed.sql` — 在庫サンプルデータ
6. `supabase/inventory-improvement.sql` — 在庫精度改善
7. `supabase/izakaya-sample-seed.sql` — 居酒屋サンプル原価データ

その後、プロフィールにstore_idを紐付け:

  UPDATE profiles
  SET store_id = '00000000-0000-0000-0000-000000000001', role = 'owner'
  WHERE email = 'demo@ordersync.app';

### 5. 環境変数設定

.env.local を編集:

  NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
  NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

Supabase > Settings > API から取得

### 6. 起動

  npm install
  npm run dev

http://localhost:3000 を開く

## CSVインポート形式

  product_name,quantity,unit
  トマト,10,kg
  キャベツ,5,個

product_name は商品マッピング（supplier_products.supplier_product_name）と一致している必要があります

## ディレクトリ構成

  app/
  ├── (auth)/login/          # ログイン画面
  └── (dashboard)/
      ├── dashboard/         # ダッシュボード
      ├── orders/            # 統合発注一覧
      ├── delivery/          # 納品確認
      ├── suppliers/         # 発注先管理
      ├── products/          # 商品マッピング
      └── history/           # 履歴

  components/
  ├── layout/                # Sidebar, Header
  ├── shared/                # StatusBadge, EmptyState, PageHeader
  └── ui/                    # shadcn/ui (Radix UIベース)

  integrations/suppliers/
  ├── base.ts                # SupplierProvider 抽象クラス
  ├── csv.ts                 # CSV取込
  ├── manual.ts              # 手動登録
  └── dummy-api.ts           # APIモック（将来拡張用）

  lib/
  ├── supabase/              # client / server / middleware
  ├── types/                 # 型定義
  └── utils/
      ├── delivery.ts        # ステータス計算ロジック
      └── format.ts          # 日付フォーマット

  supabase/
  ├── schema.sql             # DBスキーマ（RLS含む）
  └── seed.sql               # ダミーデータ

## 技術スタック

- Frontend: Next.js 14 (App Router) + TypeScript
- Styling: Tailwind CSS + shadcn/ui (Radix UI)
- Backend: Supabase (Auth / PostgreSQL / Storage)
- デプロイ: Vercel推奨

## 将来の拡張ポイント

- integrations/suppliers/ に新しいプロバイダーを追加してAPI連携
- store_id ベースで多店舗展開に対応済み
- RLSポリシーはstore単位で設計済み
