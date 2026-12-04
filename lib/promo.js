const BASE_CONSULTANCY_FEE = 685;
const AAMIN_CONSULTANCY_FEE = 1250;
const PROMO_EMPLOYEES = Object.freeze({
  AM: "AMOL KINIKAR",
  MH: "MUBARAK HUSSAIN",
  KM: "KAUSHAL MARATHE",
  AK: "AAMIN KHAN",
  DK: "DILIP KHANDAGALE",
  SB: "SAKSHI BHOKARE"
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
function roundRupees(value) { return Math.round((Number(value) || 0) + 1e-9); }
function getConsultancyFee(employeeSelection = "", employeeName = "") {
  return String(employeeSelection).trim().toLowerCase() === "other" || String(employeeName).trim().toUpperCase() === "AAMIN KHAN"
    ? AAMIN_CONSULTANCY_FEE : BASE_CONSULTANCY_FEE;
}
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
function validatePromoCode(value, now = new Date(), baseFee = BASE_CONSULTANCY_FEE) {
  const code = String(value || "").trim().toUpperCase();
  const match = code.match(/^([A-Z]{2})(30|50|70|100)(\d{8})$/);
  const prefix = match?.[1] || "";
  const discountPercent = match ? Number(match[2]) : 0;
  const valid = !!match && Object.hasOwn(PROMO_EMPLOYEES, prefix) && match[3] === currentIndiaDateCode(now);
  const fee = Math.max(0, Number(baseFee) || BASE_CONSULTANCY_FEE);
  const finalConsultancyFee = valid ? Math.max(0, roundRupees(fee * (1 - discountPercent / 100))) : fee;
  const discountAmount = valid ? Number((fee * discountPercent / 100).toFixed(2)) : 0;
  return {
    valid, code, employee: valid ? PROMO_EMPLOYEES[prefix] : "", prefix,
    discountPercent: valid ? discountPercent : 0,
    baseConsultancyFee: fee, discountAmount, finalConsultancyFee,
    paymentWaived: valid && finalConsultancyFee === 0
  };
}
module.exports = { BASE_CONSULTANCY_FEE, AAMIN_CONSULTANCY_FEE, CONSULTANCY_FEE: BASE_CONSULTANCY_FEE,
  PROMO_EMPLOYEES, STATE_EMPLOYEE_MAP, currentIndiaDateCode, getConsultancyFee, getAssignedEmployee, validatePromoCode };
