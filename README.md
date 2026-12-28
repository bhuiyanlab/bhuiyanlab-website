# BhuiyanLab

Next.js and TypeScript studio website. Run Node 24, npm ci, npm run dev.
Use npm run build and npm start for production. The browser smoke test uses Chromium at /usr/bin/chromium. Run URL=http://localhost:3000 npm test against a running default build.

- / shows services and builds a mail draft by default.
- /demo/portal and /demo/admin contain fictional data and browser-only tickets.
- /portal and /admin use Supabase email and password. For initial setup, copy an unused Reset Password link into the recovery form. Enable authenticator verification from the admin security bar. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY before building. Allow the exact /portal and /admin callback URLs in Supabase Auth. Set up SMTP before inviting clients. Only the verified studio email in the migration receives owner access. Assign projects to auth.users IDs via a trusted operator.
- /api/enquiries is an optional NestJS/Fastify POST handler. It is disabled by default.

## Netlify Free

Import bhuiyanlab/bhuiyanlab-website on main. The framework adapter is auto-detected. Use netlify.toml for build settings. Set the two public Supabase variables in Netlify before building. Do not put secrets in the repository or expose service role keys to the client.

Verify the generated site before attaching bhuiyanlab.com and www via external DNS. Preserve existing MX and TXT records. Verify HTTPS and configure Supabase Auth redirects for the canonical host and both portal paths. Test email delivery before onboarding clients.

For a fresh Supabase project use supabase/migrations instead of schema.sql. The public form uses email drafts by default. Only enable database submissions after adding rate limiting and a dedicated pooled TLS connection with insert-only privileges. Set DATABASE_URL and ENABLE_ENQUIRIES=true in the functions environment and NEXT_PUBLIC_INBOX=on at build time. Monitor the monthly credits including production deploys and traffic.

## Event collection

Netlify routes /api/visit to the visit function. Generate a server-only STUDIO_WRITE_KEY and supply its SHA-256 digest in the visit migration for a new installation. Never publish the key. The public function only accepts a fixed event vocabulary. It stores a session UUID, source category, device class and approximate geography. Old events expire on the next write after 30 days. Admin reports show the most recent 1,000 events. Anonymous visitors have no direct table privileges. Run node security.test.mjs against a local production server on port 3251 for request validation and stubbed login tests.

## Publishing content

Sign in at the bookmarked studio address and select Site settings. The form edits public copy only. Review each change before publishing. A published revision archives its predecessor in owner-only history. Review restore loads a previous revision for review. A conflicting edit requires a reload. Page loads and window focus refresh public content. No build is required for these edits.

Projects can be assigned to existing verified clients by email. The project owner can edit title and progress. Supabase row policies restrict client access. A verified authenticator requires an AAL2 session for studio permissions. Enroll from Two-step verification and keep a secure authenticator backup. No dashboard route should be treated as a secret. Never add admin links to public or client navigation.

## Orders

Manage services & packages from Orders. Prices are whole Bangladeshi taka. Blank prices request a quote. Only publish reusable merchant checkout links for fixed-price items. For custom work, quote a request with its dedicated payment link. A customer-submitted transaction ID does not change the paid status. Reconcile merchant, order, amount and transaction ID independently before confirming. Assign each verified transaction only once. Cancellation does not refund or invalidate external checkout links. Review existing payment links before cancellation.

Guest orders appear in the portal of the verified email owner. Verify the buyer before delivery. Release instructions or a recipient-restricted URL to their client portal. Do not paste credentials into delivery fields. Guest contact details are unverified. Customer email actions open a draft, not automatic notifications. There is no recurring charge or gateway webhook. Run orders.test.mjs with URL set to the deployment for mocked checkout tests.
