const { createHash } = require("node:crypto");
const { CONSULTANCY_FEE, validatePromoCode } = require("../../lib/promo");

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

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY is not configured in Netlify.");
    return jsonResponse(500, {
      success: false,
      message: "Email service is not configured. Please contact us directly."
    });
  }

  let payload;
  try {
    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64").toString("utf8")
      : event.body;
    payload = JSON.parse(rawBody || "{}");
  } catch {
    return jsonResponse(400, { success: false, message: "Invalid email payload." });
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonResponse(400, { success: false, message: "Invalid email payload." });
  }

  const isQuickInquiry = payload["Form Type"] === "Quick Inquiry"
    || payload["Do You Have a Promo Code"] !== undefined;
  if (isQuickInquiry) {
    const promoChoice = String(payload["Do You Have a Promo Code"] || "No").trim().toLowerCase();
    if (!["yes", "no"].includes(promoChoice)) {
      return jsonResponse(400, { success: false, message: "Select YES or NO for the promo code question." });
    }
    if (promoChoice === "yes") {
      const promo = validatePromoCode(payload["Promo Code"]);
      if (!promo.valid) {
        return jsonResponse(400, { success: false, message: "Please enter valid promo code" });
      }
      if (payload["Payment Status"] !== "Waived by Promo Code") {
        return jsonResponse(400, { success: false, message: "The valid promo code must waive the consultancy fee before submission." });
      }
      payload["Promo Code"] = promo.code;
      payload["Promo Code Employee"] = promo.employee;
      payload["Promo Code Status"] = "VALID";
      payload["Consultancy Fee Discount"] = `${promo.discountPercent}%`;
      payload["Discount Amount"] = `₹${promo.discountAmount}`;
      payload["Final Consultancy Fee"] = `₹${promo.finalConsultancyFee}`;
      payload["Payment Verification Status"] = "Not required - consultancy fee waived by promo code";
    } else {
      if (payload["Payment Status"] !== "Paid") {
        return jsonResponse(400, { success: false, message: "Payment must be marked Paid when no promo code is applied." });
      }
      payload["Promo Code"] = "Not provided";
      payload["Promo Code Employee"] = "Not applicable";
      payload["Promo Code Status"] = "NOT APPLIED";
      payload["Consultancy Fee Discount"] = "0%";
      payload["Discount Amount"] = "₹0";
      payload["Final Consultancy Fee"] = `₹${CONSULTANCY_FEE}`;
      payload["Payment Verification Status"] = "Pending manual verification";
    }
  }

  const subject = String(payload._subject || "New Fortune Loan Services Website Enquiry")
    .replace(/[\r\n]+/g, " ").slice(0, 180);
  const applicationId = String(payload["Application ID"] || "")
    .replace(/[^A-Za-z0-9_-]/g, "").slice(0, 100);
  const entries = Object.entries(payload)
    .filter(([key]) => !key.startsWith("_") && !["to", "from", "cc", "bcc", "reply_to"].includes(key.toLowerCase()))
    .map(([key, value]) => {
      const field = /i agree to be contacted by fortune loan services/i.test(String(key))
        ? "Consent"
        : String(key);
      const text = Array.isArray(value) ? value.join(", ")
        : value === null || value === undefined ? "" : String(value);
      return [field.slice(0, 180), text.slice(0, 12000)];
    })
    .filter(([, value]) => value.trim() !== "");

  if (!entries.length) {
    return jsonResponse(400, { success: false, message: "No enquiry details were received." });
  }

  const escapeHtml = value => value.replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
  const htmlRows = entries.map(([key, value]) =>
    `<tr><th align="left" style="padding:10px;border:1px solid #e5e7eb;background:#f8fafc">${escapeHtml(key)}</th><td style="padding:10px;border:1px solid #e5e7eb;white-space:pre-wrap">${escapeHtml(value)}</td></tr>`
  ).join("");
  const textBody = entries.map(([key, value]) => `${key}: ${value}`).join("\n\n");
  const emailBody = {
    from: "Fortune Loan Services <notifications@fortuneloan.services>",
    to: ["loanservicesfortune@gmail.com"],
    subject,
    html: `<div style="font-family:Arial,sans-serif;color:#172033"><h2>Fortune Loan Services — Website Enquiry</h2><table style="border-collapse:collapse;width:100%;max-width:760px">${htmlRows}</table></div>`,
    text: textBody
  };
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json"
  };
  if (applicationId.startsWith("FLS-QI-")) {
    const requestHash = createHash("sha256").update(JSON.stringify(emailBody)).digest("hex").slice(0, 32);
    headers["Idempotency-Key"] = `quick-inquiry-${applicationId}-${requestHash}`;
  }

  try {
    const upstream = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers,
      body: JSON.stringify(emailBody)
    });
    const raw = await upstream.text();
    let result = {};
    try { result = raw ? JSON.parse(raw) : {}; } catch { result = { message: raw }; }

    if (!upstream.ok) {
      console.error("Resend API error:", upstream.status, result);
      return jsonResponse(502, {
        success: false,
        message: `Email could not be submitted: ${String(result.message || result.name || `Resend returned HTTP ${upstream.status}.`).slice(0, 300)}`
      });
    }

    return jsonResponse(200, {
      success: true,
      message: "Resend accepted the email request.",
      id: result.id || null
    });
  } catch (error) {
    console.error("Netlify email function error:", error);
    return jsonResponse(502, {
      success: false,
      message: "Unable to submit the email right now. Please try again."
    });
  }
};
