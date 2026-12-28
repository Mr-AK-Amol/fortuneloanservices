const { getConsultancyFee, validatePromoCode } = require("../lib/promo");
module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ success:false, message:"Method not allowed." }); }
  let payload=req.body;
  if(typeof payload==="string"){try{payload=JSON.parse(payload)}catch{return res.status(400).json({success:false,valid:false,message:"Invalid request."})}}
  if(!payload||typeof payload!=="object"||Array.isArray(payload)) return res.status(400).json({success:false,valid:false,message:"Invalid request."});
  const mode=String(payload.promoChoice||"Yes").trim().toLowerCase();
  if(mode!=="yes") return res.status(400).json({success:false,valid:false,message:"Select YES to apply the promotional offer."});
  const baseFee=getConsultancyFee(mode, payload.applicationPlan, payload.selectedAddOnIds);
  if(baseFee===null) return res.status(400).json({success:false,valid:false,message:"Invalid application plan or add-on selection."});
  const promo=validatePromoCode(payload.promoCode,new Date(),baseFee,mode);
  if(!promo.valid) return res.status(400).json({success:false,...promo,message:"This promo code is invalid or expired."});
  // Return only customer-facing discount values. Employee identity and prefix stay server-side.
  const { valid, code, discountPercent, baseConsultancyFee, discountAmount, finalConsultancyFee, paymentWaived } = promo;
  return res.status(200).json({success:true, valid, code, discountPercent, baseConsultancyFee, discountAmount, finalConsultancyFee, paymentWaived});
};
