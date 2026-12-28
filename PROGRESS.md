# BhuiyanLab delivery checkpoint

The public site, editable content, manual orders and payments, owner MFA checks, visitor analytics and portal were already deployed. Migration 009 adds enquiry stages, tasks and plan dates, manual invoices, support replies and activity history. The owner updates dates manually. Existing customers see their own project data. Site settings also accept Facebook and LinkedIn page URLs.

## Remaining work

- Extend the client directory and enquiry search, integrate business reports with orders, include filtering, pagination and exports.
- Connect manual verified order fulfilment with subscriptions and invoice history without duplicating existing payments. Add renewal requests, renewal records, receipts and billing profile management. No automatic charges.
- Add a notification inbox and configurable reminders with duplicate prevention. Supabase Auth SMTP only covers authentication. Separate transactional email delivery needs server-only provider configuration. Do not use private Gmail credentials from chat or send real customer mail during tests.
- Test both portal and admin with isolated data, review accessibility, performance and RLS. Verify the latest deploy before changing it. Keep paid upgrades disabled.
