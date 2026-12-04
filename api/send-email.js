// Vercel serverless function: send website enquiries through Resend.
// Set RESEND_API_KEY in Vercel Project Settings > Environment Variables.
// The recipient and sender are fixed server-side to prevent client-side redirection.
const { createHash } = require("node:crypto");
const { BASE_CONSULTANCY_FEE, AAMIN_CONSULTANCY_FEE, getConsultancyFee, getAssignedEmployee, validatePromoCode } = require("../lib/promo");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, message: "Method not allowed." });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY is not configured.");
    return res.status(500).json({
      success: false,
      message: "Email service is not configured. Please contact us directly."
    });
  }

  try {
    let payload = req.body;
    if (typeof payload === "string") payload = JSON.parse(payload);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return res.status(400).json({ success: false, message: "Invalid email payload." });
    }

    const isQuickInquiry = payload["Form Type"] === "Quick Inquiry"
      || payload["Do You Have a Promo Code"] !== undefined;
    if (isQuickInquiry) {
      const mobile=String(payload["Mobile"]||"").replace(/\D/g,"");
      const email=String(payload["Email ID"]||"").trim();
      const pan=String(payload["PAN No."]||"").trim().toUpperCase();
      const pin=String(payload["PIN Code"]||"").trim();
      if(!/^[6-9]\d{9}$/.test(mobile)) return res.status(400).json({success:false,message:"Enter a valid 10-digit Indian mobile number."});
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({success:false,message:"Enter a valid email address."});
      if(!/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) return res.status(400).json({success:false,message:"Enter a valid 10-character PAN number."});
      if(!/^\d{6}$/.test(pin)) return res.status(400).json({success:false,message:"Enter a valid 6-digit PIN code."});
      payload["PAN No."]=pan;
      const employeeSelection=String(payload["Employee Selection"]||"");
      if(!["Yes","No","Other"].includes(employeeSelection)) return res.status(400).json({success:false,message:"Select YES, NO or OTHER for Employee Selection."});
      const employeeName=employeeSelection==="Other"?String(payload["Selected Employee"]||"Aamin Khan"):"";
      if(employeeSelection==="Other" && employeeName.toUpperCase()!=="AAMIN KHAN") return res.status(400).json({success:false,message:"The OTHER employee option must use Aamin Khan."});
      const baseFee=getConsultancyFee(employeeSelection,employeeName);
      const assigned=getAssignedEmployee(payload["State"]);
      payload["Assigned Employee"]=assigned;
      payload["Selected Employee"]=employeeSelection==="Other"?"AAMIN KHAN":assigned;
      payload["Original Consultancy Fee"]=`₹${baseFee}`;
      const promoChoice=String(payload["Do You Have a Promo Code"]||"No").trim().toLowerCase();
      if(!["yes","no","other"].includes(promoChoice)) return res.status(400).json({success:false,message:"Select YES, NO, or OTHER for the promo code question."});
      if(promoChoice==="yes"||promoChoice==="other"){
        const promo=validatePromoCode(payload["Promo Code"],new Date(),baseFee);
        if(!promo.valid) return res.status(400).json({success:false,message:"Invalid promo code."});
        const expectedStatus=promo.paymentWaived?"Waived by Promo Code":"Paid";
        if(payload["Payment Status"]!==expectedStatus) return res.status(400).json({success:false,message:"Payment status does not match the verified promo amount."});
        payload["Promo Code"]=promo.code;payload["Promo Code Employee"]=promo.employee;payload["Promo Code Status"]="VALID";
        payload["Consultancy Fee Discount"]=`${promo.discountPercent}%`;payload["Discount Amount"]=`₹${promo.discountAmount}`;
        payload["Final Consultancy Fee"]=`₹${promo.finalConsultancyFee}`;
        payload["Payment Verification Status"]=promo.paymentWaived?"Not required - 100% promo waiver":"Pending manual verification";
      }else{
        if(payload["Payment Status"]!=="Paid") return res.status(400).json({success:false,message:"Payment must be marked Paid when no promo code is applied."});
        payload["Promo Code"]="Not provided";payload["Promo Code Employee"]="Not applicable";payload["Promo Code Status"]="NOT APPLIED";
        payload["Consultancy Fee Discount"]="0%";payload["Discount Amount"]="₹0";payload["Final Consultancy Fee"]=`₹${baseFee}`;
        payload["Payment Verification Status"]="Pending manual verification";
      }
    }

    // Ignore client-supplied provider/system fields and keep delivery destination fixed.
    const subject = String(payload._subject || "New Fortune Loan Services Website Enquiry")
      .replace(/[\r\n]+/g, " ").slice(0, 180);
    const applicationId = String(payload["Application ID"] || "")
      .replace(/[^A-Za-z0-9_-]/g, "").slice(0, 100);

    const entries = Object.entries(payload)
      .filter(([key]) => !key.startsWith("_") && !["to", "from", "cc", "bcc", "reply_to"].includes(key.toLowerCase()))
      .map(([key, value]) => {
        // Normalize the long Quick Inquiry consent sentence from older/cached
        // frontend versions so Resend always displays the concise field label.
        const rawKey = String(key);
        const normalizedKey = /i agree to be contacted by fortune loan services/i.test(rawKey)
          ? "Consent"
          : rawKey;
        const safeValue = Array.isArray(value) ? value.join(", ")
          : (value === null || value === undefined ? "" : String(value));
        return [normalizedKey.slice(0, 180), safeValue.slice(0, 12000)];
      })
      .filter(([, value]) => value.trim() !== "");

    if (!entries.length) {
      return res.status(400).json({ success: false, message: "No enquiry details were received." });
    }

    const escapeHtml = (value) => value.replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);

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
    const resendHeaders = {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    };
    if (applicationId.startsWith("FLS-QI-")) {
      const requestHash = createHash("sha256").update(JSON.stringify(emailBody)).digest("hex").slice(0, 32);
      resendHeaders["Idempotency-Key"] = `quick-inquiry-${applicationId}-${requestHash}`;
    }

    const upstream = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: resendHeaders,
      body: JSON.stringify(emailBody)
    });

    const raw = await upstream.text();
    let result = {};
    try { result = raw ? JSON.parse(raw) : {}; } catch { result = { message: raw }; }

    if (!upstream.ok) {
      console.error("Resend API error:", upstream.status, result); 
      const detail = result.message || result.name || `Resend returned HTTP ${upstream.status}.`;
      return res.status(502).json({
        success: false,
        message: `Email could not be submitted: ${String(detail).slice(0, 300)}`
      });
    }

    return res.status(200).json({
      success: true,
      message: "Resend accepted the email request.",
      id: result.id || null
    });
  } catch (error) {
    console.error("Resend email function error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to submit the email right now. Please try again."
    });
  }
};
