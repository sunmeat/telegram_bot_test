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
async function generateExtras(c,d,day) {
  const fail = (code, detail={}) => { console.warn('Deploy weather extras', JSON.stringify({code,...detail})); throw new Error('AI_'+code); };
  const apiKey=process.env.APPKILO_KEY?.trim();
  if (!apiKey) return fail('MISSING_KEY');
  const started=Date.now();
  console.info('Deploy weather extras start', JSON.stringify({model:'deepseek-ai/deepseek-v4.1-flash'}));
  const styles=['затишний і ніжний','дотепний і грайливий','образний і поетичний','бадьорий і життєрадісний','теплий і дружній','лаконічний з легкою іронією'];
  const themes=['маленька приємна несподіванка','творче натхнення','затишна мить','добра розмова','маленька перемога','нове відкриття'];
  const pick=a=>a[crypto.randomInt(a.length)];
  const data={now:{temperature:c.temperature_2m,feelsLike:c.apparent_temperature,condition:condition(c.weather_code),windKmh:c.wind_speed_10m},tomorrow:{date:day,min:d.temperature_2m_min[1],max:d.temperature_2m_max[1],condition:condition(d.weather_code[1]),rainChance:d.precipitation_probability_max[1],maxWindKmh:d.wind_speed_10m_max[1]}};
  try {
    const response=await fetch('https://api.deploy.com/api/v1/chat/completions',{
      method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json; charset=utf-8'},
      body:JSON.stringify({model:'deepseek-ai/deepseek-v4.1-flash',temperature:0.95,max_tokens:4096,stream:false,messages:[
        {role:'system',content:'Ти креативний українськомовний автор погодного бота. Створи шість незалежних коротких блоків, кожного разу нові, без шаблонних повторів. Поверни лише JSON з шістьма рядковими полями description, poem, advice, wish, prediction, joke. description: 2–3 природні образні речення про поточну погоду та погоду завтра, чітко розрізняй час, спирайся лише на надані дані, передавай атмосферу без простого переліку цифр. poem: згадай справжній доречний вірш української або світової класики, назви автора й назву та коротко поясни зв’язок із погодою; цитуй лише достовірні рядки творів суспільного надбання (до 2 рядків), не вигадуй цитат чи авторства. Якщо не впевнений, напиши власне коротке двовіршя та явно познач його як авторський експромт ШІ. joke: короткий оригінальний доброзичливий жарт про фактичну погоду, з несподіваною кінцівкою, без політики, трагедій та образ. advice: 1–2 красиві речення з практичною доречною порадою щодо наданої погоди, випадково варіюй формулювання та ідеї, не вигадуй метеофактів. wish: 1–2 речення, побажання гарного дня з оригінальним доброзичливим компліментом без припущень про зовнішність чи особисті дані. prediction: одне грайливе позитивне передбачення на сьогодні, лише фантазія для настрою, без гарантій, здоров’я, грошей, небезпеки або важливих рішень. Використовуй природну українську, емодзі помірно, без HTML, Markdown, заголовків і повторення самого прогнозу. Не радь ігнорувати офіційні попередження.'},
        {role:'user',content:JSON.stringify({weather:data,style:pick(styles),predictionTheme:pick(themes),variation:crypto.randomUUID()})}
      ]}),signal:AbortSignal.timeout(120000)
    });
    if(!response.ok) return fail('HTTP_'+response.status,{elapsedMs:Date.now()-started});
    const payload=await response.json();
    const raw=payload.choices?.[0]?.message?.content;
    if(typeof raw!=='string' || !raw.trim()) return fail('EMPTY_CONTENT',{finishReason:payload.choices?.[0]?.finish_reason});
    let parsed; try { parsed=JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'')); } catch { return fail('INVALID_JSON',{length:raw.length,finishReason:payload.choices?.[0]?.finish_reason}); }
    const keys=['description','poem','advice','wish','prediction','joke'];
    if(!parsed || typeof parsed!=='object') return fail('INVALID_SCHEMA');
    const missing=keys.filter(k=>typeof parsed[k]!=='string' || !parsed[k].trim());
    if(missing.length) return fail('INVALID_SCHEMA',{missing});
    for(const k of keys) { parsed[k]=Array.from(parsed[k].trim()).slice(0,320).join(''); }
    console.info('Deploy weather extras success',JSON.stringify({elapsedMs:Date.now()-started,missing,model:payload.model,usage:payload.usage,finishReason:payload.choices?.[0]?.finish_reason}));
    return ['','──────────────','🌦 <b>Погода людською мовою</b>',esc(parsed.description.trim()),'','📖 <b>Поетична нотка</b>',esc(parsed.poem.trim()),'','🧣 <b>Порада від ШІ</b>',esc(parsed.advice.trim()),'','💛 <b>Побажання та комплімент</b>',esc(parsed.wish.trim()),'','🔮 <b>Передбачення дня (для настрою)</b>',esc(parsed.prediction.trim()),'','😄 <b>Погодний жарт</b>',esc(parsed.joke.trim())].join('\n');
  } catch(error) {if(error?.message?.startsWith('AI_')) throw error; return fail(error?.name==='TimeoutError'||error?.name==='AbortError'?'TIMEOUT':'REQUEST_ERROR',{elapsedMs:Date.now()-started});}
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
  const report = [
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
  const extras = await generateExtras(c,d,day);
  const full = report + extras;
  const visible = full.replace(/<[^>]*>/g,'').replace(/&(?:amp|lt|gt);/g,'x');
  if(visible.length<=4096) return full;
  console.warn('Deploy weather extras MESSAGE_TOO_LONG',visible.length);
  throw new Error('AI_MESSAGE_TOO_LONG');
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
    } catch(error) { const code=error?.message; reply=typeof code==='string' && /^AI_[A-Z0-9_]+$/.test(code)?'⚠️ Не вдалося підготувати повний прогноз із творчими доповненнями ('+code+'). Спробуй ще раз.':'⚠️ Погодний сервіс тимчасово недоступний. Спробуй ще раз трохи пізніше.';}
  }
  try {await send(m.chat.id,reply);return res.status(200).end();}
  catch {return res.status(502).end();}
};
