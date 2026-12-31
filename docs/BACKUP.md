# Backup & Recovery Procedure — Avorria Workshop Fitout Manager

## 1. Application-Level Export (Recommended Weekly)
1. Sign in to `https://workshop.avorria.com` as `pete@avorria.com`.
2. Navigate to **Settings**.
3. Click **Download Full JSON Backup** to save every `fitout_*` table in full (listed in `src/lib/backup.ts`). The file includes `rowCounts` so you can check it. If any table can't be read, no file is saved.
   - Asset photos are stored in the asset rows, so they are included. Documents are links, so the files behind them are not.
4. Optionally export CSVs from **Inventory**, **Shopping List**, **Fitout Checklist**, and **Settings → Export Purchase History CSV**.

## 2. Database-Level Backup (Supabase Postgres)
All workshop fitout tables live in `public.fitout_*` on Supabase project `srwnksmwmnctpuntsdxf`.

To dump only the `fitout_*` tables using `pg_dump`:
```bash
pg_dump "$SUPABASE_DB_URL" \
  --schema=public \
  --table='public.fitout_*' \
  --no-owner \
  --no-privileges \
  -f "avorria-fitout-backup-$(date +%Y-%m-%d).sql"
```

## 3. Restore Verification
- Schema migrations are version-controlled in `supabase/migrations/20261229000001_fitout_schema.sql` and `20261229000002_fitout_seed.sql`.
- Never run destructive `DROP` or `TRUNCATE` commands on `srwnksmwmnctpuntsdxf` without first confirming only `fitout_*` tables are targeted, as the project is shared with `avorria.com`.
