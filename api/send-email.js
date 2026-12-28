// Vercel serverless function: send website enquiries through Resend.
// Set RESEND_API_KEY in Vercel Project Settings > Environment Variables.
// The recipient and sender are fixed server-side to prevent client-side redirection.
const { createHash } = require("node:crypto");
const { getConsultancyFee, getApplicationPlan, getSelectedAddOnServices, getAssignedEmployee, validatePromoCode } = require("../lib/promo");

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
    let internalAssignment = null;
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
      const promoChoice=String(payload["Do You Have a Promo Code"]||"No").trim().toLowerCase();
      if(!["yes","no"].includes(promoChoice)) return res.status(400).json({success:false,message:"Select YES or NO for the promo option."});
      const applicationPlan=getApplicationPlan(payload._applicationPlanId||payload["Application Plan"]);
      const selectedAddOnIds=payload._selectedAddOnIds===undefined?[]:payload._selectedAddOnIds;
      const selectedAddOns=applicationPlan&&getSelectedAddOnServices(applicationPlan.id,selectedAddOnIds);
      const baseFee=applicationPlan&&selectedAddOns?getConsultancyFee(promoChoice,applicationPlan.id,selectedAddOnIds):null;
      if(!applicationPlan||!selectedAddOns||baseFee===null) return res.status(400).json({success:false,message:"Invalid application plan or add-on selection."});
      const isFreePlan=baseFee===0;
      const stateEmployee=getAssignedEmployee(payload["State"]);
      if(!stateEmployee||stateEmployee==="Not assigned") return res.status(400).json({success:false,message:"No employee is mapped to the submitted state. Verify the PIN code and state."});
      const rawCode=String(payload["Promo Code"]||"").trim().toUpperCase();
      const code=/^(NOT PROVIDED|N\/A|NONE)$/.test(rawCode)?"":rawCode;
      if(promoChoice==="no"&&code) return res.status(400).json({success:false,message:"Remove the promo code or select YES to apply a promo code."});
      const promoApplied=!isFreePlan&&promoChoice==="yes";
      if(isFreePlan&&code) return res.status(400).json({success:false,message:"Promo codes are not available for Free Application."});
      let promo=null;
      if(promoApplied){
        promo=validatePromoCode(code,new Date(),baseFee,promoChoice);
        if(!promo.valid) return res.status(400).json({success:false,message:"The promo code is invalid, expired, or does not match the selected promo option and state."});
      }
      const finalFee=promo?promo.finalConsultancyFee:baseFee;
      const expectedStatus="Paid";
      if(!isFreePlan&&payload["Payment Status"]!==expectedStatus) return res.status(400).json({success:false,message:"Payment must be marked Paid after completing the QR payment."});
      if(isFreePlan) payload["Payment Status"]="Not Required - Free Application";
      // Always overwrite any client-supplied assignment with the backend State mapping.
      // This field is included in the internal email export only; the browser WhatsApp message never receives it.
      delete payload["Selected Employee"]; delete payload["State-wise Assigned Employee"];
      delete payload["Assigned Loan Expert (State-wise)"]; delete payload["Promo Code Employee"];
      payload["Assigned Employee"] = stateEmployee;
      payload["Application Plan"] = applicationPlan.name;
      payload["Selected Add-on Services"] = selectedAddOns.map(service=>`${service.label} — ₹${service.fee.toLocaleString("en-IN")}`).join("; ")||"None";
      payload["Plan Fee incl. GST"]=`₹${applicationPlan.fee.toLocaleString("en-IN")}`;
      payload["Add-on Services Fee incl. GST"]=`₹${(baseFee-applicationPlan.fee).toLocaleString("en-IN")}`;
      payload["Original Consultancy Fee incl. GST"]=`₹${baseFee.toLocaleString("en-IN")}`;
      payload["Original Consultancy Fee"]=`₹${baseFee}`;
      payload["Promo Code Status"]=promo?"VALID":"NOT APPLIED";
      payload["Consultancy Fee Discount"]=promo?`${promo.discountPercent}%`:"0%";
      payload["Discount Amount"]=promo?`₹${promo.discountAmount}`:"₹0";
      payload["Final Consultancy Fee"]=`₹${finalFee}`;
      payload["Payment Verification Status"]=isFreePlan?"Not required - Free Application":"Pending manual verification";
      payload["Promo Code"]=promo?promo.code:"Not provided";
      // Internal routing record for backend diagnostics; Assigned Employee is also included in the staff email export.
      internalAssignment = {
        applicationId: String(payload["Application ID"] || ""),
        state: String(payload["State"] || ""),
        assignedEmployee: stateEmployee,
        applicationPlan: applicationPlan.name,
        selectedAddOnIds: selectedAddOns.map(service=>service.id),
        promoChoice: promoChoice,
        promoCode: promo ? promo.code : "Not provided",
        baseConsultancyFee: baseFee,
        discountPercent: promo ? promo.discountPercent : 0,
        finalConsultancyFee: finalFee
      };
    }    // Ignore client-supplied provider/system fields and keep delivery destination fixed.
    const subject = String(payload._subject || "New Fortune Loan Services Website Enquiry")
      .replace(/[\r\n]+/g, " ").slice(0, 180);
    const applicationId = String(payload["Application ID"] || "")
      .replace(/[^A-Za-z0-9_-]/g, "").slice(0, 100);
    if (internalAssignment) {
      internalAssignment.applicationId = applicationId;
      console.info("[FLS_INTERNAL_ASSIGNMENT]", JSON.stringify(internalAssignment));
    }

    const entries = Object.entries(payload)
      .filter(([key]) => !key.startsWith("_") && !["to", "from", "cc", "bcc", "reply_to", "selected employee", "state-wise assigned employee", "assigned loan expert (state-wise)", "promo code employee"].includes(key.toLowerCase()))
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
