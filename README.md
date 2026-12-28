# BhuiyanLab

Next.js and TypeScript studio website. Run Node 24, npm ci, npm run dev.
Use npm run build and npm start for production. The browser smoke test uses Chromium at /usr/bin/chromium. Run URL=http://localhost:3000 npm test against a running default build.

- / shows services and builds a mail draft by default.
- /portal and /admin are public demonstrations with fictional data. Support tickets use browser local storage only. Never enter personal information. Replace demo routes with authenticated, tenant-scoped views before real client use.
- /api/enquiries is an optional NestJS/Fastify POST handler. It is disabled by default.

## Vercel

Import the repository as Next.js, Node 24. Keep the default email workflow until database setup and abuse protection are ready. For PostgreSQL, run schema.sql in a dedicated database, use pooled TLS credentials with insert-only permissions for this table, and configure DATABASE_URL only on the server. Enable a rate limit for POST /api/enquiries, set ENABLE_ENQUIRIES=true and NEXT_PUBLIC_INBOX=on, then redeploy and verify in preview. The public site cannot read enquiries. No domain, credentials, billing or production accounts are included.

For a fresh Supabase project apply supabase/migrations instead of schema.sql. The migration restricts authenticated clients to their own records. The UI remains a simulation pending authentication and API integration. No Supabase credentials belong in this repository.
