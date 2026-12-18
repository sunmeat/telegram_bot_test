# Чебуречна
React + Vite (npm latest tags), Vercel Functions, Upstash Redis, Cloudflare Turnstile.

## Deploy
Import to Vercel, preset Vite, Node 24. Set all variables from .env.example in Production and redeploy. Create Redis database and Turnstile widget (allow your hostname). Only VITE_TURNSTILE_SITE_KEY is public. Start your Telegram bot. Configure a scheduler to GET /api/dispatch with Authorization: Bearer CRON_SECRET every minute (e.g. Vercel Cron on a plan supporting minute intervals or an external scheduler). Without scheduler orders remain queued. No automatic paid service provisioning. Each invocation processes one order; increase frequency or implement batch processing for higher traffic.

Server: 5 attempts/IP/10 min, CAPTCHA, honeypot, atomic duplicate suppression for 24h and durable sorted-set queue. Worker leases jobs for 120s, retries 429 using retry_after and transient errors, moves permanent failures or 10 attempts to orders:dead (manual review). Telegram has no idempotency key: timeout after successful delivery can cause duplicate messages. Redis contains personal data; restrict access and establish retention/deletion policy for dead letters. No browser/build/integration tests performed yet.

Design references (original CSS/SVG, no copied components): https://github.com/DavidHDev/react-bits (marquee/motion), https://github.com/Nutlope/hallmark (anti-slop), https://github.com/nextlevelbuilder/ui-ux-pro-max-skill (responsive UX).


## Погодний Telegram-бот
Незалежний від форми замовлень. Endpoint: POST /api/telegram-webhook.
Працює у приватних чатах. /start або /help показує шість кнопок.
Open-Meteo Geocoding + Forecast API: без ключа для некомерційного використання (https://open-meteo.com/en/terms). Прогноз зараз і завтра з кроком 3 години, місцевий час міста. Для неоднозначної назви можна вказати код країни (Paris, FR).

1. У Vercel → Settings → Environment Variables додати TELEGRAM_WEBHOOK_SECRET (випадковий секрет з A-Z, a-z, 0-9, _ або -; 1–256 символів). TELEGRAM_BOT_TOKEN вже використовується проектом. Redeploy.
2. У PowerShell виконати (вставити production URL, секрет має збігатися зі значенням Vercel):

```powershell
$token = Read-Host "Bot token"
$secret = Read-Host "Webhook secret"
$base = Read-Host "Production URL (https://...)"
Invoke-RestMethod -Method Post -Uri "https://api.telegram.org/bot$token/setWebhook" -ContentType "application/json" -Body (@{url="$($base.TrimEnd('/'))/api/telegram-webhook";secret_token=$secret;allowed_updates=@("message");max_connections=5} | ConvertTo-Json)
Invoke-RestMethod -Uri "https://api.telegram.org/bot$token/getWebhookInfo"
```

3. Написати /start боту. Перевірити Одесу, Київ, London, невідоме місто.
Webhook замінює getUpdates та попередній webhook цього бота. Production URL має бути доступний Telegram без Vercel Authentication. CHAT_ID для погодних відповідей береться з вхідного повідомлення, а не з конфігурації замовлень. Повторна доставка Telegram може призвести до дублювання прогнозу; стійке дедуплікування не реалізоване. Живий тест потребує активного webhook.

### ШІ-побажання
Додайте APPKILO_KEY до Production environment у Vercel та зробіть redeploy. Після прогнозу сервер викликає Kilo AI Gateway (https://ai-gateway.kilo.ai/api/v1/chat/completions), модель kilo-auto/free. Передаються лише погодні показники, випадковий стиль, тема та UUID, без Telegram ID чи імені. Три блоки генеруються одним запитом, JSON перевіряється та HTML екранується. При помилці, таймауті 10 секунд або відсутньому ключі надсилається звичайний прогноз. Повтори можливі; історія генерацій не зберігається. Без платного fallback. Webhook повторно реєструвати не потрібно. Живий тест з ключем не виконано.
