const { createHash } = require("node:crypto");
const { BASE_CONSULTANCY_FEE, AAMIN_CONSULTANCY_FEE, getConsultancyFee, getAssignedEmployee, validatePromoCode } = require("../../lib/promo");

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
      const mobile=String(payload["Mobile"]||"").replace(/\D/g,"");
      const email=String(payload["Email ID"]||"").trim();
      const pan=String(payload["PAN No."]||"").trim().toUpperCase();
      const pin=String(payload["PIN Code"]||"").trim();
      if(!/^[6-9]\d{9}$/.test(mobile)) return jsonResponse(400,{success:false,message:"Enter a valid 10-digit Indian mobile number."});
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonResponse(400,{success:false,message:"Enter a valid email address."});
      if(!/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) return jsonResponse(400,{success:false,message:"Enter a valid 10-character PAN number."});
      if(!/^\d{6}$/.test(pin)) return jsonResponse(400,{success:false,message:"Enter a valid 6-digit PIN code."});
      payload["PAN No."]=pan;
      const employeeSelection=String(payload["Employee Selection"]||"");
      if(!["Yes","No","Other"].includes(employeeSelection)) return jsonResponse(400,{success:false,message:"Select YES, NO or OTHER for Employee Selection."});
      const employeeName=employeeSelection==="Other"?String(payload["Selected Employee"]||"Aamin Khan"):"";
      if(employeeSelection==="Other" && employeeName.toUpperCase()!=="AAMIN KHAN") return jsonResponse(400,{success:false,message:"The OTHER employee option must use Aamin Khan."});
      const baseFee=getConsultancyFee(employeeSelection,employeeName);
      const assigned=getAssignedEmployee(payload["State"]);
      payload["Assigned Employee"]=assigned;
      payload["Selected Employee"]=employeeSelection==="Other"?"AAMIN KHAN":assigned;
      payload["Original Consultancy Fee"]=`₹${baseFee}`;
      const promoChoice=String(payload["Do You Have a Promo Code"]||"No").trim().toLowerCase();
      if(!["yes","no","other"].includes(promoChoice)) return jsonResponse(400,{success:false,message:"Select YES, NO, or OTHER for the promo code question."});
      if(promoChoice==="yes"||promoChoice==="other"){
        const promo=validatePromoCode(payload["Promo Code"],new Date(),baseFee);
        if(!promo.valid) return jsonResponse(400,{success:false,message:"Invalid promo code."});
        const expectedStatus=promo.paymentWaived?"Waived by Promo Code":"Paid";
        if(payload["Payment Status"]!==expectedStatus) return jsonResponse(400,{success:false,message:"Payment status does not match the verified promo amount."});
        payload["Promo Code"]=promo.code;payload["Promo Code Employee"]=promo.employee;payload["Promo Code Status"]="VALID";
        payload["Consultancy Fee Discount"]=`${promo.discountPercent}%`;payload["Discount Amount"]=`₹${promo.discountAmount}`;
        payload["Final Consultancy Fee"]=`₹${promo.finalConsultancyFee}`;
        payload["Payment Verification Status"]=promo.paymentWaived?"Not required - 100% promo waiver":"Pending manual verification";
      }else{
        if(payload["Payment Status"]!=="Paid") return jsonResponse(400,{success:false,message:"Payment must be marked Paid when no promo code is applied."});
        payload["Promo Code"]="Not provided";payload["Promo Code Employee"]="Not applicable";payload["Promo Code Status"]="NOT APPLIED";
        payload["Consultancy Fee Discount"]="0%";payload["Discount Amount"]="₹0";payload["Final Consultancy Fee"]=`₹${baseFee}`;
        payload["Payment Verification Status"]="Pending manual verification";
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
  if (isQuickInquiry) {
    const employeeEmails = {
      "AMOL KINIKAR": process.env.AMOL_EMAIL,
      "KAUSHAL MARATHE": process.env.KAUSHAL_EMAIL,
      "MUBARAK HUSSAIN": process.env.MUBARAK_EMAIL,
      "AAMIN KHAN": process.env.AAMIN_EMAIL
    };
    const notifyNames = [payload["Assigned Employee"], payload["Selected Employee"]]
      .map(value => String(value || "").trim().toUpperCase())
      .filter(name => employeeEmails[name]);
    const cc = [...new Set(notifyNames.map(name => employeeEmails[name].trim()).filter(Boolean))]
      .filter(address => address.toLowerCase() !== "loanservicesfortune@gmail.com");
    if (cc.length) emailBody.cc = cc;
  }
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
