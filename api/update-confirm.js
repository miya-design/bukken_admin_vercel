export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const appId = process.env.APPSHEET_APP_ID;
  const apiKey = process.env.APPSHEET_API_KEY;
  if (!appId || !apiKey) {
    return res.status(500).json({ error: "Missing AppSheet env vars" });
  }

  const { record_id, confirm } = req.body || {};
  if (!record_id) {
    return res.status(400).json({ error: "record_id required" });
  }

  const response = await fetch(
    `https://api.appsheet.com/api/v2/apps/${appId}/tables/${encodeURIComponent("物件リスト")}/Action`,
    {
      method: "POST",
      headers: {
        "ApplicationAccessKey": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        Action: "Edit",
        Properties: { Locale: "ja-JP" },
        Rows: [{ "＃": String(record_id), "確認": String(confirm || "") }],
      }),
    }
  );

  const text = await response.text();
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(response.status).send(text);
}
