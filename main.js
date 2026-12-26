// =====================================================
//  FLUR SMS SERVER — Cloudflare Worker
//  Сервер-посредник: шлёт SMS через sms.ru, ключ спрятан здесь,
//  а не в коде сайта.
// =====================================================

// ⚠️ ВСТАВЬ СЮДА СВОЙ КЛЮЧ sms.ru (api_id) между кавычками:
const SMSRU_API_KEY = "2EE99C12-CC12-AF27-9C3B-132ECA85F80E";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default {
  async fetch(request) {
    // Браузер сначала спрашивает разрешение (CORS preflight) — разрешаем
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    // ---- Проверка, что сервер жив ----
    if (url.pathname === "/ping") {
      return json({ ok: true, service: "flur-sms" });
    }

    // ---- Отправка кода ----
    if (url.pathname === "/send") {
      const phone = (url.searchParams.get("phone") || "").replace(/\D/g, "");
      const code = (url.searchParams.get("code") || "").replace(/\D/g, "");

      if (!/^7\d{10}$/.test(phone)) {
        return json({ ok: false, error: "Номер должен быть в формате 7XXXXXXXXXX" }, 400);
      }
      if (code.length < 4 || code.length > 6) {
        return json({ ok: false, error: "Некорректный код" }, 400);
      }
      if (SMSRU_API_KEY === "ВСТАВЬ_КЛЮЧ_СЮДА" || SMSRU_API_KEY.length < 5) {
        return json({ ok: false, error: "Ключ sms.ru не вставлен в код сервера" }, 500);
      }

      const msg = encodeURIComponent("Flur: ваш код " + code);
      const smsUrl = "https://sms.ru/sms/send?api_id=" + SMSRU_API_KEY +
        "&to=" + phone + "&msg=" + msg + "&json=1";

      try {
        const resp = await fetch(smsUrl);
        const data = await resp.json();
        // sms.ru отвечает: { status: "OK", sms: { "7...": { status: "OK", status_code: 200 } } }
        const smsStatus = data && data.sms && data.sms[phone] ? data.sms[phone].status_code : null;
        if (data && data.status === "OK" && smsStatus === 200) {
          return json({ ok: true });
        }
        // Разбираем частые ошибки sms.ru простым языком
        const reasons = {
          201: "На балансе нет денег — пополните счёт на sms.ru",
          202: "На балансе нет денег — пополните счёт на sms.ru",
          203: "Нет денег на балансе — пополните счёт на sms.ru",
          205: "Сообщение не отправлено: на этот номер нельзя слать SMS без пополнения баланса",
          206: "Неправильный номер телефона",
          210: "Использован неверный api_id",
          211: "Ключ api_id не найден",
          220: "Ключ api_id не подтверждён",
        };
        const human = reasons[smsStatus] || ("Ошибка sms.ru, код " + smsStatus);
        return json({ ok: false, error: human, raw: data }, 200);
      } catch (e) {
        return json({ ok: false, error: "Не удалось связаться с sms.ru" }, 200);
      }
    }

    return json({ ok: false, error: "Неизвестный запрос" }, 404);
  },
};

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
  });
}
