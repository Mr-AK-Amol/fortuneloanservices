const { getConsultancyFee, validatePromoCode } = require("../../lib/promo");
const jsonResponse=(statusCode,body)=>({statusCode,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"},body:JSON.stringify(body)});
exports.handler=async event=>{
  if(event.httpMethod!=="POST") return jsonResponse(405,{success:false,message:"Method not allowed."});
  let payload; try{payload=JSON.parse(event.body||"{}")}catch{return jsonResponse(400,{success:false,valid:false,message:"Invalid request."})}
  if(!payload||typeof payload!=="object"||Array.isArray(payload)) return jsonResponse(400,{success:false,valid:false,message:"Invalid request."});
  const mode=String(payload.promoChoice||"Yes").trim().toLowerCase();
  if(mode!=="yes") return jsonResponse(400,{success:false,valid:false,message:"Select YES to apply the promotional offer."});
  const baseFee=getConsultancyFee(mode, payload.applicationPlan, payload.selectedAddOnIds);
  if(baseFee===null) return jsonResponse(400,{success:false,valid:false,message:"Invalid application plan or add-on selection."});
  const promo=validatePromoCode(payload.promoCode,new Date(),baseFee,mode);
  if(!promo.valid) return jsonResponse(400,{success:false,...promo,message:"This promo code is invalid or expired."});
  // Return only customer-facing discount values. Employee identity and prefix stay server-side.
  const { valid, code, discountPercent, baseConsultancyFee, discountAmount, finalConsultancyFee, paymentWaived } = promo;
  return jsonResponse(200,{success:true,valid,code,discountPercent,baseConsultancyFee,discountAmount,finalConsultancyFee,paymentWaived});
};
