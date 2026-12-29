# BhuiyanLab delivery checkpoint

Migration 20261229000100_client_services follows the operations migration. Clients use Invoices for billing profiles, payment receipts, notifications and renewal requests. Admins can activate a subscription for a verified matching project from a paid order. The order remains the payment record, with no second invoice or automatic charge. Updating the plan date records renewal history. Enquiries includes search and a directory of submitted billing profiles. Paid order reports filter and paginate loaded records and export CSV. Reports use ordered 500-row database requests and aggregate in browser memory.

## Email reminders

Customer email delivery stays disabled. No live send or provider subscription was authorized for this release. The scheduled function uses server-only Netlify function variables SUPABASE_SERVICE_ROLE_KEY, REMINDER_FROM, RESEND_API_KEY, optional REMINDER_DAYS (default 3) and the existing NEXT_PUBLIC_SUPABASE_URL. Only enable REMINDERS_ENABLED after setting up a verified sender and authorizing live delivery. Supabase Auth SMTP remains separate. Only opted-in subscriptions are eligible. Delivery is claimed in batches of ten with a two-hour retry window and a stable provider idempotency key.

## Verification

Run node reminders.test.mjs with mocked transport, then build and run security.test.mjs, orders.test.mjs and test.mjs with URL pointing to the target. Supabase rollback checks covered renewal history, duplicate reminder suppression and isolation between accounts. No live customer payments, actual emails or project activation on customer data were tested.

## Production verification

Commit 571061d, Netlify 6b32dbeaab6a22bb7be094a4. Homepage, admin and portal returned HTTP 200. Mocked security, billing, orders and responsive browser checks passed on the deployed site. Reminder transport dry run passed. No customer mail sent.

## Recurring billing and gateway readiness

In Projects, open a subscription and choose Recurring invoices. Set a BDT fee and interval. At 00:10 Asia/Dhaka the database produces one invoice per eligible plan within seven days of renewal. A verified payment extends its term. This does not debit cards or wallets. Old plans have no automatic fee by default.

The optional SSLCommerz invoice checkout is disabled. Production requires verified merchant access, confirmed callbacks, provider testing, and private Netlify function variables SSLCOMMERZ_STORE_ID, SSLCOMMERZ_STORE_PASSWORD, SUPABASE_SERVICE_ROLE_KEY and existing STUDIO_WRITE_KEY. Keep SSLCOMMERZ_MODE unset until provider acceptance, then use live. Notification endpoint is https://bhuiyanlab.com/api/payment?notify=1. Only validated notifications may settle invoices. Browser redirects cannot confirm payment. No actual payment was made. Use manual payments until verified.

Run node billing.test.mjs on Node 24 for mock checkout and synthetic 50,235-row paging. Rollback tests checked quoting, payment confirmation, delivery, activation, invoice visibility, duplicate suppression, client denial and renewal. No real customer records used. npm audit --omit=dev reported zero known issues. Supabase warns on externally callable privileged functions and leaked password checking. Review those guards with each deployment. These checks do not constitute independent certification.
