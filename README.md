# BhuiyanLab

Next.js and TypeScript studio website. Run Node 24, npm ci, npm run dev.
Use npm run build and npm start for production. The browser smoke test uses Chromium at /usr/bin/chromium. Run URL=http://localhost:3000 npm test against a running default build.

- / shows services and builds a mail draft by default.
- /demo/portal and /demo/admin contain fictional data and browser-only tickets.
- /portal and /admin use Supabase email links. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY before building. Allow the exact /portal and /admin callback URLs in Supabase Auth. Set up SMTP before inviting clients. Only the verified studio email in the migration receives owner access. Assign projects to auth.users IDs via a trusted operator.
- /api/enquiries is an optional NestJS/Fastify POST handler. It is disabled by default.

## Vercel

Import the repository as Next.js, Node 24. Keep the default email workflow until database setup and abuse protection are ready. For PostgreSQL, run schema.sql in a dedicated database, use pooled TLS credentials with insert-only permissions for this table, and configure DATABASE_URL only on the server. Enable a rate limit for POST /api/enquiries, set ENABLE_ENQUIRIES=true and NEXT_PUBLIC_INBOX=on, then redeploy and verify in preview. The public site cannot read enquiries. No domain, credentials, billing or production accounts are included.

For a fresh Supabase project apply supabase/migrations instead of schema.sql. The migration restricts authenticated clients to their own records. No Supabase credentials belong in this repository.
