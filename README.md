# Bukken Admin Vercel

AppSheet の `物件リスト` をもとにした中古戸建ビューです。  
静的フロントは `public/`、AppSheet の `確認` 更新は `api/update-confirm.js` で処理します。

## 構成

- `public/index.html`
- `public/app.js`
- `public/styles.css`
- `public/app_data.js`
- `api/update-confirm.js`
- `vercel.json`

## Vercel で必要な環境変数

- `APPSHEET_APP_ID`
- `APPSHEET_API_KEY`

## デプロイ手順

1. この `bukken_admin_vercel/` を GitHub リポジトリに push
2. Vercel でそのリポジトリを Import
3. Project Settings > Environment Variables で以下を設定
   - `APPSHEET_APP_ID`
   - `APPSHEET_API_KEY`
4. Deploy

## 補足

- `public/app_data.js` はビルド済みデータです
- ローカルの分析データ更新後は、ルートで以下を実行して `public/app_data.js` を更新してください

```bash
python3 /home/miyah/build_bukken_app.py
cp /home/miyah/bukken_admin_app/app_data.js /home/miyah/bukken_admin_vercel/public/app_data.js
```
