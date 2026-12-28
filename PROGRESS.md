# BhuiyanLab delivery checkpoint

Migration 20261229000100_client_services follows the operations migration. Clients use Invoices for billing profiles, payment receipts, notifications and renewal requests. Admins can activate a subscription for a verified matching project from a paid order. The order remains the payment record, with no second invoice or automatic charge. Updating the plan date records renewal history. Enquiries includes search and a directory of submitted billing profiles. Paid order reports filter and paginate loaded records and export CSV. For datasets beyond the PostgREST row limit, add server pagination before relying on totals.

## Email reminders

Customer email delivery stays disabled. No live send or provider subscription was authorized for this release. The scheduled function uses server-only Netlify function variables SUPABASE_SERVICE_ROLE_KEY, REMINDER_FROM, RESEND_API_KEY, optional REMINDER_DAYS (default 3) and the existing NEXT_PUBLIC_SUPABASE_URL. Only enable REMINDERS_ENABLED after setting up a verified sender and authorizing live delivery. Supabase Auth SMTP remains separate. Only opted-in subscriptions are eligible. Delivery is claimed in batches of ten with a two-hour retry window and a stable provider idempotency key.

## Verification

Run node reminders.test.mjs with mocked transport, then build and run security.test.mjs, orders.test.mjs and test.mjs with URL pointing to the target. Supabase rollback checks covered renewal history, duplicate reminder suppression and isolation between accounts. No live customer payments, actual emails or project activation on customer data were tested.
