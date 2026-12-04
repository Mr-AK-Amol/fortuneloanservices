const CONSULTANCY_FEE = 650;
const PROMO_EMPLOYEES = Object.freeze({
  MH: "MUBARAK HUSSAIN",
  KM: "KAUSHAL MARATHE"
});

function currentIndiaDateCode(now = new Date()) {
  const dateParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).formatToParts(now);
  const date = Object.fromEntries(dateParts.map(part => [part.type, part.value]));
  return `${date.day}${date.month}${date.year}`;
}

function validatePromoCode(value, now = new Date()) {
  const code = String(value || "").trim().toUpperCase();
  const prefix = code.slice(0, 2);
  const valid = Object.hasOwn(PROMO_EMPLOYEES, prefix)
    && code === `${prefix}${currentIndiaDateCode(now)}`;

  return {
    valid,
    code,
    employee: valid ? PROMO_EMPLOYEES[prefix] : "",
    discountPercent: valid ? 100 : 0,
    discountAmount: valid ? CONSULTANCY_FEE : 0,
    finalConsultancyFee: valid ? 0 : CONSULTANCY_FEE
  };
}

module.exports = { CONSULTANCY_FEE, currentIndiaDateCode, validatePromoCode };
