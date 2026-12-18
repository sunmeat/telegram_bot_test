const form=document.querySelector('#orderForm'), status=document.querySelector('#status'), button=form.querySelector('button');
form.addEventListener('submit',async e=>{
e.preventDefault();
const data=Object.fromEntries(new FormData(form));
for(const k in data)data[k]=data[k].trim();
const {name,phone,email,order}=data;
if(!name||!order||(!phone&&!email)||(phone&&(!/^\+?[\d ()-]+$/.test(phone)||!/^\d{7,15}$/.test(phone.replace(/\D/g,''))))||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))){status.textContent='Вкажіть ім’я, опис та коректний телефон або пошту.';return;}
button.disabled=true;status.textContent='Відправляємо…';
try{const r=await fetch('/api/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'Помилка');form.reset();status.textContent='Дякуємо! Замовлення надіслано.';}catch(e){status.textContent='Не вдалося підтвердити відправлення. '+e.message;}finally{button.disabled=false;}
});