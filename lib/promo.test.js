const test = require("node:test");
const assert = require("node:assert/strict");
const {
  currentIndiaDateCode,
  getConsultancyFee,
  validatePromoCode
} = require("./promo");

test("application plan fees include all four final tiers", () => {
  assert.equal(getConsultancyFee("No", "free"), 0);
  assert.equal(getConsultancyFee("No", "professional"), 2999);
  assert.equal(getConsultancyFee("No", "premium"), 5999);
  assert.equal(getConsultancyFee("No", "elite"), 14999);
});

test("unknown plans and services are rejected", () => {
  assert.equal(getConsultancyFee("No", "free", ["not-a-service"]), null);
  assert.equal(getConsultancyFee("No", "unknown"), null);
});

test("promo discounts apply to the selected plan and add-on total", () => {
  const now = new Date("2026-12-28T12:00:00+05:30");
  const promoCode = `FLS${currentIndiaDateCode(now)}30`;
  const promo = validatePromoCode(promoCode, now, 2498, "Yes");

  assert.equal(promo.valid, true);
  assert.equal(promo.baseConsultancyFee, 2498);
  assert.equal(promo.discountAmount, 749);
  assert.equal(promo.finalConsultancyFee, 1749);
});
