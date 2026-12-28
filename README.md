# BhuiyanLab

Next.js and TypeScript studio website. Run Node 24, npm ci, npm run dev.
Use npm run build and npm start for production. The browser smoke test uses Chromium at /usr/bin/chromium. Run URL=http://localhost:3000 npm test against a running default build.

- / shows services and builds a mail draft by default.
- /demo/portal and /demo/admin contain fictional data and browser-only tickets.
- /portal and /admin use Supabase email links. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY before building. Allow the exact /portal and /admin callback URLs in Supabase Auth. Set up SMTP before inviting clients. Only the verified studio email in the migration receives owner access. Assign projects to auth.users IDs via a trusted operator.
- /api/enquiries is an optional NestJS/Fastify POST handler. It is disabled by default.

## Netlify Free

Import bhuiyanlab/bhuiyanlab-website on main. The framework adapter is auto-detected. Use netlify.toml for build settings. Set the two public Supabase variables in Netlify before building. Do not put secrets in the repository or expose service role keys to the client.

Verify the generated site before attaching bhuiyanlab.com and www via external DNS. Preserve existing MX and TXT records. Verify HTTPS and configure Supabase Auth redirects for the canonical host and both portal paths. Test email delivery before onboarding clients.

For a fresh Supabase project use supabase/migrations instead of schema.sql. The public form uses email drafts by default. Only enable database submissions after adding rate limiting and a dedicated pooled TLS connection with insert-only privileges. Set DATABASE_URL and ENABLE_ENQUIRIES=true in the functions environment and NEXT_PUBLIC_INBOX=on at build time. Monitor the monthly credits including production deploys and traffic.
