<<<<<<< HEAD
const BASE_CONSULTANCY_FEE = 3000;
const AAMIN_CONSULTANCY_FEE = 3000;
=======
const BASE_CONSULTANCY_FEE = 2500;
const AAMIN_CONSULTANCY_FEE = 2500;
>>>>>>> origin/main
const PROMO_EMPLOYEES = Object.freeze({
  AM: "AAMIN KHAN",
  KM: "KAUSHAL MARATHE",
  MH: "MUBARAK HUSSAIN"
});
const EMPLOYEE_PROMO_PREFIX = Object.freeze({
  "AAMIN KHAN": "AM",
  "KAUSHAL MARATHE": "KM",
  "MUBARAK HUSSAIN": "MH"
});
const STATE_EMPLOYEE_MAP = Object.freeze({
  "Andhra Pradesh":"AMOL KINIKAR", "Arunachal Pradesh":"MUBARAK HUSSAIN",
  "Assam":"KAUSHAL MARATHE", "Bihar":"KAUSHAL MARATHE", "Chhattisgarh":"KAUSHAL MARATHE",
  "Goa":"KAUSHAL MARATHE", "Gujarat":"AMOL KINIKAR", "Haryana":"AMOL KINIKAR",
  "Himachal Pradesh":"MUBARAK HUSSAIN", "Jharkhand":"KAUSHAL MARATHE",
  "Karnataka":"AMOL KINIKAR", "Kerala":"AMOL KINIKAR", "Madhya Pradesh":"KAUSHAL MARATHE",
  "Maharashtra":"AMOL KINIKAR", "Manipur":"MUBARAK HUSSAIN", "Meghalaya":"MUBARAK HUSSAIN",
  "Mizoram":"MUBARAK HUSSAIN", "Nagaland":"MUBARAK HUSSAIN", "Odisha":"KAUSHAL MARATHE",
  "Punjab":"KAUSHAL MARATHE", "Rajasthan":"KAUSHAL MARATHE", "Sikkim":"MUBARAK HUSSAIN",
  "Tamil Nadu":"AMOL KINIKAR", "Telangana":"AMOL KINIKAR", "Tripura":"MUBARAK HUSSAIN",
  "Uttar Pradesh":"AMOL KINIKAR", "Uttarakhand":"KAUSHAL MARATHE", "West Bengal":"AMOL KINIKAR",
  "Andaman and Nicobar Islands":"MUBARAK HUSSAIN", "Chandigarh":"AMOL KINIKAR",
  "Dadra and Nagar Haveli and Daman and Diu":"KAUSHAL MARATHE",
  "Delhi (National Capital Territory)":"AMOL KINIKAR", "Jammu and Kashmir":"MUBARAK HUSSAIN",
  "Ladakh":"MUBARAK HUSSAIN", "Lakshadweep":"MUBARAK HUSSAIN", "Puducherry":"KAUSHAL MARATHE"
});
function currentIndiaDateCode(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone:"Asia/Kolkata", day:"2-digit", month:"2-digit", year:"numeric" }).formatToParts(now);
  const date = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${date.day}${date.month}${date.year}`;
}
function currentIndiaDateCodes(now = new Date()) {
  return [currentIndiaDateCode(now)];
}
function roundRupees(value) { return Math.round((Number(value) || 0) + 1e-9); }
function getAssignedEmployee(state) {
  const normalized = String(state || "").trim();
  const aliases = {
    "Delhi": "Delhi (National Capital Territory)", "NCT of Delhi": "Delhi (National Capital Territory)",
    "National Capital Territory of Delhi": "Delhi (National Capital Territory)", "Orissa": "Odisha",
    "Pondicherry": "Puducherry", "Uttaranchal": "Uttarakhand",
    "Dadra and Nagar Haveli": "Dadra and Nagar Haveli and Daman and Diu", "Daman and Diu": "Dadra and Nagar Haveli and Daman and Diu"
  };
  return STATE_EMPLOYEE_MAP[normalized] || STATE_EMPLOYEE_MAP[aliases[normalized]] || "Not assigned";
}
function getConsultancyFee(mode = "No") {
  const normalizedMode = String(mode).trim().toLowerCase();
<<<<<<< HEAD
  if (normalizedMode === "yes") return 3000;
  if (normalizedMode === "no" || normalizedMode === "aamin khan") return AAMIN_CONSULTANCY_FEE;
  return AAMIN_CONSULTANCY_FEE;
}
function validatePromoCode(value, now = new Date(), baseFee = 3000, promoMode = "Yes") {
  const code = String(value || "").trim().toUpperCase();
  const expected = `FLS${currentIndiaDateCode(now)}30`;
  const valid = String(promoMode || "").trim().toLowerCase() === "yes" && code === expected;
  const fee = 3000;
  const discountPercent = valid ? 30 : 0;
  const discountAmount = valid ? 900 : 0;
  const finalConsultancyFee = valid ? 2100 : fee;
=======
  if (normalizedMode === "yes") return 2500;
  if (normalizedMode === "no" || normalizedMode === "aamin khan") return AAMIN_CONSULTANCY_FEE;
  return AAMIN_CONSULTANCY_FEE;
}
function validatePromoCode(value, now = new Date(), baseFee = 2500, promoMode = "Yes") {
  const code = String(value || "").trim().toUpperCase();
  const expected = `FLS${currentIndiaDateCode(now)}35`;
  const valid = String(promoMode || "").trim().toLowerCase() === "yes" && code === expected;
  const fee = 2500;
  const discountPercent = valid ? 35 : 0;
  const discountAmount = valid ? 875 : 0;
  const finalConsultancyFee = valid ? 1625 : fee;
>>>>>>> origin/main
  return { valid, code, employee: "", prefix: "FLS", discountPercent,
    baseConsultancyFee: fee, discountAmount, finalConsultancyFee, paymentWaived: false };
}
module.exports = {
  BASE_CONSULTANCY_FEE, AAMIN_CONSULTANCY_FEE, CONSULTANCY_FEE: BASE_CONSULTANCY_FEE,
  PROMO_EMPLOYEES, EMPLOYEE_PROMO_PREFIX, STATE_EMPLOYEE_MAP,
  currentIndiaDateCode, currentIndiaDateCodes, getConsultancyFee, getAssignedEmployee, validatePromoCode
};
