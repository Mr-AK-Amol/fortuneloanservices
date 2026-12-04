const { validatePromoCode } = require("../lib/promo");

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, message: "Method not allowed." });
  }

  let payload = req.body;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      return res.status(400).json({ success: false, valid: false, message: "Invalid request." });
    }
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return res.status(400).json({ success: false, valid: false, message: "Invalid request." });
  }

  const promo = validatePromoCode(payload.promoCode);
  if (!promo.valid) {
    return res.status(400).json({ success: false, ...promo, message: "Please enter valid promo code" });
  }
  return res.status(200).json({ success: true, ...promo });
};
