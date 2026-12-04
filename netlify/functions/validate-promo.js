const { validatePromoCode } = require("../../lib/promo");
const jsonResponse=(statusCode,body)=>({statusCode,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"},body:JSON.stringify(body)});
exports.handler=async event=>{
  if(event.httpMethod!=="POST") return jsonResponse(405,{success:false,message:"Method not allowed."});
  let payload; try{payload=JSON.parse(event.body||"{}")}catch{return jsonResponse(400,{success:false,valid:false,message:"Invalid request."})}
  if(!payload||typeof payload!=="object"||Array.isArray(payload)) return jsonResponse(400,{success:false,valid:false,message:"Invalid request."});
  const promo=validatePromoCode(payload.promoCode,new Date(),payload.baseFee);
  if(!promo.valid) return jsonResponse(400,{success:false,...promo,message:"Please enter a valid promo code for today."});
  return jsonResponse(200,{success:true,...promo});
};
