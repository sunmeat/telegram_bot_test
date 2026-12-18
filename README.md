# Чебуречна
React + Vite (npm latest tags), Vercel Functions, Upstash Redis, Cloudflare Turnstile.

## Deploy
Import to Vercel, preset Vite, Node 24. Set all variables from .env.example in Production and redeploy. Create Redis database and Turnstile widget (allow your hostname). Only VITE_TURNSTILE_SITE_KEY is public. Start your Telegram bot. Configure a scheduler to GET /api/dispatch with Authorization: Bearer CRON_SECRET every minute (e.g. Vercel Cron on a plan supporting minute intervals or an external scheduler). Without scheduler orders remain queued. No automatic paid service provisioning. Each invocation processes one order; increase frequency or implement batch processing for higher traffic.

Server: 5 attempts/IP/10 min, CAPTCHA, honeypot, atomic duplicate suppression for 24h and durable sorted-set queue. Worker leases jobs for 120s, retries 429 using retry_after and transient errors, moves permanent failures or 10 attempts to orders:dead (manual review). Telegram has no idempotency key: timeout after successful delivery can cause duplicate messages. Redis contains personal data; restrict access and establish retention/deletion policy for dead letters. No browser/build/integration tests performed yet.

Design references (original CSS/SVG, no copied components): https://github.com/DavidHDev/react-bits (marquee/motion), https://github.com/Nutlope/hallmark (anti-slop), https://github.com/nextlevelbuilder/ui-ux-pro-max-skill (responsive UX).
