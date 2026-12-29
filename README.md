# Avorria Workshop Fitout Manager

Internal workshop fitout, procurement, and equipment inventory manager for **Avorria Performance Engineering** (Mercedes-Benz Sprinter L3H2 mobile bicycle workshop).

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
