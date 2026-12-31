# BhuiyanLab search and referral rollout

## Before the single approved deployment

Apply the search migration after the software and analytics migrations. Confirm both catalogue tables exist, visitor and customer accounts cannot change search settings, and admin MFA succeeds. The public search_settings row stores only metadata, public verification codes and social profiles. No client names, API keys or passwords belong in it.

Use a disposable local copy for the test fixture. Run node search-fixture.mjs on port 3811. Set NEXT_PUBLIC_SUPABASE_URL to http://127.0.0.1:3811 and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to test. In that copy only, point the Next.js connect-src Supabase origin to the local fixture for browser tests. Build with npm run build and start Next on port 3399. Set URL to http://127.0.0.1:3399. Run node search.test.mjs, node software.test.mjs and node security.test.mjs. The fixture is for isolated testing only. Do not ship its origin or tokens.

## Search intent and landing pages

| Audience question | Landing page | Useful information to add when available |
|---|---|---|
| How much does a business website cost in Bangladesh? | /explore/website-development | Scope examples, BDT ranges and exclusions |
| Can my field team use an app offline? | /explore/mobile-app-development | A tested offline workflow and supported devices |
| How can I track inventory and reports? | /explore/custom-business-software | An anonymized before-and-after workflow |
| Who can manage my online store? | /explore/managed-ecommerce | Subscription terms, handover and support coverage |

## After the owner approves launch

1. Use the admin SEO panel to enter the Google Search Console and Bing Webmaster Tools verification meta values. Wait for cache refresh, verify ownership, and submit https://bhuiyanlab.com/sitemap.xml to each. Inspect one active app and one service page. Confirm a hidden release no longer appears after revalidation.
2. Check the canonical host, mobile layout and structured data on the published pages. Confirm the site title and logo match the official brand. Search providers control indexing and displayed snippets.
3. Add only profiles controlled by BhuiyanLab to the official profiles field. On those profiles, use the homepage as the website. Use the campaign builder for relevant posts and the plain canonical page URL for permanent project credits.
4. With client permission, pair actual project examples with a relevant service page. Ask for a factual credit on existing project pages. Avoid paid link schemes, mass directory submissions and invented reviews.
5. Compare organic clicks, impressions, queries and landing pages in Search Console and Bing over successive 28-day periods. Compare enquiries and orders by referral session. Historical analytics include the owner's own visits and referrers may be missing.

## Drafts for review

**Partner credit request**

Would you be comfortable adding a short BhuiyanLab credit to the project page? If it accurately reflects the work we delivered, the credit could read “Website development by BhuiyanLab” with a link to https://bhuiyanlab.com/explore/website-development. Please use wording that fits your page.

**LinkedIn post**

What happens if a customer cancels an order after payment? Before opening a store, test a successful purchase, a cancellation and a refund with the team responsible for each step. Our planning checklist covers the catalogue, delivery and checkout decisions that come first.

https://bhuiyanlab.com/explore/managed-ecommerce?utm_source=linkedin&utm_medium=referral&utm_campaign=studio

**Facebook post**

অনলাইন স্টোর চালুর আগে একটি পণ্য দিয়ে তিনটি ধাপ পরীক্ষা করুন। অর্ডার সফল হলে স্টক কমছে কি? বাতিল করলে স্টক ফিরছে কি? টাকা ফেরতের হিসাব কে রাখছেন? পণ্য, ডেলিভারি ও পেমেন্ট নিয়ে পরিকল্পনা করতে আমাদের গাইডটি দেখুন।

https://bhuiyanlab.com/explore/managed-ecommerce?utm_source=facebook&utm_medium=referral&utm_campaign=studio
