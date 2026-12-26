const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS },
  });
}

export default async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (req.method !== "POST") {
    return json({ error: "Только POST" }, 405);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Некорректный JSON" }, 400);
  }

  const phone = String(body.phone ?? "").replace(/\D/g, "");
  const code = String(body.code ?? "").replace(/\D/g, "");
  if (phone.length < 10 || !code) {
    return json({ error: "Нужны телефон и код" }, 400);
  }

  const params = new URLSearchParams({
    api_id: process.env.SMSRU_API_KEY || "",
    to: phone,
    msg: "Flur: ваш код " + code,
    json: "1",
  });

  try {
    const r = await fetch("https://sms.ru/sms/send?" + params.toString());
    const data = await r.json();
    return json({ ok: data.status_code === 200, raw: data });
  } catch {
    return json({ error: "Не удалось связаться с sms.ru" }, 502);
  }
};
