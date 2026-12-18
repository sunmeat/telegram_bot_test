module.exports=async function(req,res){
if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Лише POST'});}
if(!String(req.headers['content-type']||'').startsWith('application/json'))return res.status(415).json({error:'Очікується JSON'});
const b=req.body||{}, read=k=>typeof b[k]==='string'?b[k].trim():'';
const name=read('name'),phone=read('phone'),email=read('email'),order=read('order');
if(!name||name.length>100||!order||order.length>1500||phone.length>40||email.length>254||(!phone&&!email)||(phone&&(!/^\+?[\d ()-]+$/.test(phone)||!/^\d{7,15}$/.test(phone.replace(/\D/g,''))))||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))return res.status(400).json({error:'Перевірте ім’я, контакти та опис.'});
const token=process.env.TELEGRAM_BOT_TOKEN,chat_id=process.env.TELEGRAM_CHAT_ID;
if(!token||!chat_id)return res.status(503).json({error:'Сервіс ще не налаштовано.'});
const text=['🥟 Нове замовлення!', 'Ім’я: '+name,'Телефон: '+(phone||'—'),'Пошта: '+(email||'—'),'Замовлення: '+order].join('\n');
try{const r=await fetch('https://api.telegram.org/bot'+token+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id,text,link_preview_options:{is_disabled:true}}),signal:AbortSignal.timeout(8000)});const j=await r.json();if(!r.ok||!j.ok)throw Error();return res.status(200).json({ok:true});}catch{return res.status(502).json({error:'Telegram не підтвердив доставку.'});}
};