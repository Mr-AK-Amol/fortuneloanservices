const { validatePromoCode } = require("../../lib/promo");

const jsonResponse = (statusCode, body, extraHeaders = {}) => ({
  statusCode,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders
  },
  body: JSON.stringify(body)
});

exports.handler = async event => {
  if (event.httpMethod !== "POST") {
    return jsonResponse(405, { success: false, message: "Method not allowed." }, { Allow: "POST" });
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return jsonResponse(400, { success: false, valid: false, message: "Invalid request." });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonResponse(400, { success: false, valid: false, message: "Invalid request." });
  }

  const promo = validatePromoCode(payload.promoCode);
  if (!promo.valid) {
    return jsonResponse(400, { success: false, ...promo, message: "Please enter valid promo code" });
  }
  return jsonResponse(200, { success: true, ...promo });
};
