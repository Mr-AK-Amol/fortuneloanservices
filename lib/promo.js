const BASE_CONSULTANCY_FEE = 2999;
const AAMIN_CONSULTANCY_FEE = 2999;
const APPLICATION_PRICING = require("./application-pricing.json");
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
function getApplicationPlan(value) {
  const normalizedPlan = String(value || "").trim().toLowerCase();
  return APPLICATION_PRICING.plans.find(plan =>
    plan.id === normalizedPlan || plan.name.toLowerCase() === normalizedPlan
  ) || null;
}
function getSelectedAddOnServices(applicationPlan, selectedAddOnIds = []) {
  const plan = getApplicationPlan(applicationPlan);
  if (!plan || !Array.isArray(selectedAddOnIds) || selectedAddOnIds.some(id => typeof id !== "string")) return null;
  if (new Set(selectedAddOnIds).size !== selectedAddOnIds.length) return null;
  const services = selectedAddOnIds.map(id => APPLICATION_PRICING.addOns.find(service => service.id === id));
  if (services.some(service => !service || !service.eligiblePlans.includes(plan.id))) return null;
  return services.map(service => ({
    ...service,
    label: plan.id === "free" && service.freeName ? service.freeName : service.name
  }));
}
function getConsultancyFee(_mode = "No", applicationPlan = "professional", selectedAddOnIds = []) {
  const plan = getApplicationPlan(applicationPlan);
  const addOns = getSelectedAddOnServices(plan?.id, selectedAddOnIds);
  if (!plan || !addOns) return null;
  return plan.fee + addOns.reduce((total, service) => total + service.fee, 0);
}
function validatePromoCode(value, now = new Date(), baseFee = 2999, promoMode = "Yes") {
  const code = String(value || "").trim().toUpperCase();
  const expected = `FLS${currentIndiaDateCode(now)}30`;
  const valid = String(promoMode || "").trim().toLowerCase() === "yes" && code === expected;
  const fee = Math.max(0, roundRupees(baseFee));
  const discountPercent = valid ? 30 : 0;
  const discountAmount = valid ? Math.round(fee * 0.30) : 0;
  const finalConsultancyFee = valid ? fee - discountAmount : fee;
  return { valid, code, employee: "", prefix: "FLS", discountPercent,
    baseConsultancyFee: fee, discountAmount, finalConsultancyFee, paymentWaived: false };
}
module.exports = {
  BASE_CONSULTANCY_FEE, AAMIN_CONSULTANCY_FEE, CONSULTANCY_FEE: BASE_CONSULTANCY_FEE,
  PROMO_EMPLOYEES, EMPLOYEE_PROMO_PREFIX, STATE_EMPLOYEE_MAP,
  currentIndiaDateCode, currentIndiaDateCodes, getApplicationPlan, getSelectedAddOnServices,
  getConsultancyFee, getAssignedEmployee, validatePromoCode
};
