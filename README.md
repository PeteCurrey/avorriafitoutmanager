# Avorria Workshop Fitout Manager

Internal workshop fitout, procurement, and equipment inventory manager for **Avorria Performance** (Mercedes-Benz Sprinter L3H2 mobile bicycle workshop).

## Stack
- **Frontend:** Vite + React + TypeScript + Tailwind CSS
- **Backend & Auth:** Supabase (`srwnksmwmnctpuntsdxf`, owner-pinned RLS for `pete@avorria.com`)
- **Hosting:** Cloudflare Workers / Pages (`wrangler.jsonc` SPA assets) — target domain `https://workshop.avorria.com`

## Local Development
```bash
npm install
cp .env.example .env.local
npm run dev
```

## Build & Cloudflare Deployment
```bash
npm run build
npx wrangler deploy
```
Or connect the GitHub repository (`PeteCurrey/avorriafitoutmanager`) to Cloudflare Pages/Workers with:
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Environment variables:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- **Custom domain:** `workshop.avorria.com`

## Sam, the AI stores manager

Sam answers questions about the workshop, finds suppliers and prices, drafts an order for each supplier, and reads invoices and receipts. Sam never places an order or pays: the owner does that, then marks the order as placed.

- `worker/` is the small server behind `/api/sam/*`. It keeps the OpenAI key out of the browser, only answers the signed-in owner, and stops at the spending limits set in Settings.
- `src/lib/sam/` holds the shared logic, tested by `npm test`.

To switch it on:

1. Run `supabase/migrations/20261231000005_orders_and_sam.sql` in the Supabase SQL editor. It only adds things, and is safe to run twice.
2. In Cloudflare, open the `avorria-fitout-manager` Worker, then Settings, then Variables and Secrets. Add a secret called `OPENAI_API_KEY`.
3. In the app, open Settings and press "Check the OpenAI key".

Until step 1 is done, the rest of the app works as before and Sam says what's missing.
