# BhuiyanLab release notes

Stage website changes on development in bhuiyanlab/bhuiyanlab-website. Verify @bhuiyanlab, Netlify project bhuiyanlab and build triggers before a push. Keep main and production unchanged until the owner explicitly requests one combined release.

## Before publishing

- In a disposable copy, apply both 20261230 migrations in timestamp order. The first checks the existing submit_order implementation and fails closed on drift. The second expects the existing owner_reports policy, owner_access and record_visit writer. Check Supabase API grants, authenticated MFA, anonymous denial and the private studio-installers bucket. Keep SUPABASE_SERVICE_ROLE_KEY server-only in Netlify functions. Never put it in a NEXT_PUBLIC variable.
- Configure rate limits for POST /api/software at the edge. Exercise expired URLs, stale downloads, other buyers and unpaid orders. Test signed, malware-scanned APK, EXE and MSI files with approved devices. Hide obsolete versions only if customers no longer need them. Review and remove abandoned private uploads after failed saves.
- Use Orders to create priced offers and attach paid installers. For free apps choose the free option. Confirm cleared funds with the provider before marking a sale paid. Release the matching paid installer to the verified client. Only new orders carry an exact offer ID. Browser confirmation is self-reported, not proof of installation. Prior sales and external deliveries cannot be counted reliably.
- Payment preferences are enquiries. Use a bank-approved remittance route for foreign invoices. Do not enable live checkout or show personal wallet numbers as merchant accounts. The existing invoice integration handles BDT. International card acceptance and settlement require separate provider approval.
- Review privacy notice, consent and retention before launch. Visits use 30-day reporting with cleanup on writes. A reset changes the reporting cutoff without deleting sales. Owner IP filters may omit visitors on a shared network. Verify a separate browser with a different public IP. Download contact records are separate from analytics and require an owner retention policy.
- Run the full repository build, existing security tests and software.test.mjs against a local production build with test settings. Set CHROME and URL if needed. Never point browser tests at production.
