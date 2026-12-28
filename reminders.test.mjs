import assert from "node:assert/strict";
import send from "./netlify/functions/reminders.mjs";
const calls = [];
global.fetch = async (url, o) => {
  calls.push([url, o.headers["Idempotency-Key"]]);
  return Response.json(
    url.endsWith("claim_reminders")
      ? [
          {
            job: "sample",
            recipient: "test@example.invalid",
            renew_on: "2027-01-01",
          },
        ]
      : {},
  );
};
process.env.REMINDERS_ENABLED = "false";
await send();
assert.equal(calls.length, 0);
Object.assign(process.env, {
  REMINDERS_ENABLED: "true",
  RESEND_API_KEY: "test",
  REMINDER_FROM: "demo@example.invalid",
  SUPABASE_SERVICE_ROLE_KEY: "fixture",
  NEXT_PUBLIC_SUPABASE_URL: "https://yfmjvhlhmkjouavblmcm.supabase.co",
});
await send();
assert.equal(calls[1][1], "renewal-sample");
assert(calls[2][0].endsWith("finish_reminder"));
console.log("Reminder dry run passed");
