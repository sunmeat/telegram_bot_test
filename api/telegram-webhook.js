const crypto = require('node:crypto');

const cities = {
  'Одеса': [46.48, 30.72], 'Дніпро': [48.46, 35.05],
  'Київ': [50.45, 30.52], 'Ужгород': [48.62, 22.30],
  'Харків': [49.99, 36.23]
};
const keyboard = { keyboard: [['Одеса','Дніпро'],['Київ','Ужгород'],['Харків','Моє місто']], resize_keyboard: true, is_persistent: true };
const aliases = { odesa:'Одеса', odessa:'Одеса', dnipro:'Дніпро', kyiv:'Київ', kiev:'Київ', uzhhorod:'Ужгород', uzhgorod:'Ужгород', kharkiv:'Харків', 'киїів':'Київ' };
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const num = (v, unit='') => typeof v === 'number' && Number.isFinite(v) ? Math.round(v)+unit : '—';
function condition(c) {
  if(c===0) return '☀️ Ясно';
  if(c===1 || c===2) return '🌤 Мінлива хмарність';
  if(c===3) return '☁️ Хмарно';
  if(c===45 || c===48) return '🌫 Туман';
  if([51,53,55,56,57].includes(c)) return '🌦 Мряка';
  if([61,63,65,66,67,80,81,82].includes(c)) return '🌧 Дощ';
  if([71,73,75,77,85,86].includes(c)) return '❄️ Сніг';
  if([95,96,99].includes(c)) return '⛈ Гроза';
  return '🌡 Стан невідомий';
}
async function json(base, params) {
  const response = await fetch(base+'?'+new URLSearchParams(params), {signal:AbortSignal.timeout(8000)});
  if(!response.ok) throw new Error('Weather API unavailable');
  return response.json();
}
async function locate(input) {
  const key = aliases[input.toLowerCase()] || Object.keys(cities).find(c=>c.toLowerCase()===input.toLowerCase());
  if(key) return {name:key,country:'Україна',latitude:cities[key][0],longitude:cities[key][1]};
  const [name,country] = input.split(',').map(s=>s.trim());
  const params = {name,count:10,language:'uk'};
  if(country && /^[a-z]{2}$/i.test(country)) params.countryCode=country.toUpperCase();
  const data = await json('https://geocoding-api.open-meteo.com/v1/search',params);
  const results = data.results || [];
  return results.find(x=>x.country_code==='UA') || results[0];
}
async function forecast(place) {
  const w=await json('https://api.open-meteo.com/v1/forecast',{
    latitude:place.latitude,longitude:place.longitude,timezone:'auto',forecast_days:2,
    current:'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m',
    daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,wind_speed_10m_max',
    hourly:'temperature_2m,weather_code,precipitation_probability'
  });
  const c=w.current,d=w.daily,h=w.hourly;
  if(!c || !d?.time?.[1] || !h?.time) throw new Error('Incomplete weather data');
  const day=d.time[1];
  const lines=h.time.map((t,i)=>({t,i})).filter(({t})=>t.startsWith(day)&&['00','03','06','09','12','15','18','21'].includes(t.slice(11,13))).map(({t,i})=>t.slice(11,16)+'  '+num(h.temperature_2m[i],'°C')+'  '+condition(h.weather_code[i])+' · 💧 '+num(h.precipitation_probability[i],'%'));
  return [
    '📍 <b>'+esc([place.name,place.admin1,place.country].filter(Boolean).join(', '))+'</b>',
    '', '🕒 <b>Зараз · '+esc(c.time.replace('T',' '))+'</b>', condition(c.weather_code),
    '🌡 Температура: <b>'+num(c.temperature_2m,'°C')+'</b>',
    '🧣 Відчувається: '+num(c.apparent_temperature,'°C'),
    '💧 Вологість: '+num(c.relative_humidity_2m,'%'),
    '💨 Вітер: '+num(c.wind_speed_10m,' км/год'),
    '', '📅 <b>Завтра · '+esc(day)+'</b>',condition(d.weather_code[1]),
    '🌡 Мін / макс: <b>'+num(d.temperature_2m_min[1],'°C')+' / '+num(d.temperature_2m_max[1],'°C')+'</b>',
    '☔ Імовірність опадів: до '+num(d.precipitation_probability_max[1],'%'),
    '💨 Вітер: до '+num(d.wind_speed_10m_max[1],' км/год'),
    '🌅 Схід: '+esc(d.sunrise[1]?.slice(11,16)||'—')+' · 🌇 Захід: '+esc(d.sunset[1]?.slice(11,16)||'—'),
    '', '<b>Прогноз кожні 3 години</b>',...lines,
    '', '🕰 Місцевий час: '+esc(w.timezone), 'Дані: <a href="https://open-meteo.com/">Open-Meteo</a>'
  ].join('\n');
}
async function send(chat,text) {
  const response=await fetch('https://api.telegram.org/bot'+process.env.TELEGRAM_BOT_TOKEN+'/sendMessage',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({chat_id:chat,text,parse_mode:'HTML',reply_markup:keyboard,link_preview_options:{is_disabled:true}}),
    signal:AbortSignal.timeout(8000)
  });
  if(!response.ok || !(await response.json()).ok) throw new Error('Telegram delivery failed');
}
module.exports=async function handler(req,res) {
  if(req.method!=='POST') return res.status(405).end();
  const expected=Buffer.from(process.env.TELEGRAM_WEBHOOK_SECRET||'');
  const provided=Buffer.from(String(req.headers['x-telegram-bot-api-secret-token']||''));
  if(!expected.length || expected.length!==provided.length || !crypto.timingSafeEqual(expected,provided)) return res.status(403).end();
  if(!process.env.TELEGRAM_BOT_TOKEN) return res.status(503).end();
  let update=req.body;
  try {if(typeof update==='string') update=JSON.parse(update);} catch {return res.status(400).end();}
  const m=update?.message;
  if(m?.chat?.type!=='private' || !Number.isSafeInteger(m.chat.id)) return res.status(200).end();
  const input=typeof m.text==='string'?m.text.trim():'';
  let reply;
  if(/^\/(start|help)(@\w+)?(?:\s|$)/i.test(input)) reply='👋 <b>Вітаю у погодному боті!</b>\n\nОбери місто нижче або напиши його українською чи англійською.';
  else if(input==='Моє місто') reply='✍️ Напиши назву міста. Наприклад: Львів, London або Paris, FR.';
  else if(!input || input.length>100 || !/^[\p{L}\p{M}\p{N} .,'’ʼ-]+$/u.test(input)) reply='Будь ласка, введи назву міста або скористайся кнопками.';
  else {
    try {
      const place=await locate(input);
      reply=place?await forecast(place):'🔎 Місто не знайдено. Перевір назву або додай код країни, наприклад Paris, FR.';
    } catch {reply='⚠️ Погодний сервіс тимчасово недоступний. Спробуй ще раз трохи пізніше.';}
  }
  try {await send(m.chat.id,reply);return res.status(200).end();}
  catch {return res.status(502).end();}
};
