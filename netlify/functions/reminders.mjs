export const config = { schedule: "15 1,5,9 * * *" };
export default async function reminders() {
  const {
    REMINDERS_ENABLED,
    REMINDER_FROM,
    RESEND_API_KEY,
    SUPABASE_SERVICE_ROLE_KEY: key,
    NEXT_PUBLIC_SUPABASE_URL: url,
    REMINDER_DAYS,
  } = process.env;
  if (REMINDERS_ENABLED !== "true") return;
  if (
    !REMINDER_FROM ||
    !RESEND_API_KEY ||
    !key ||
    url !== "https://yfmjvhlhmkjouavblmcm.supabase.co"
  )
    throw Error("Reminder configuration incomplete");
  const rpc = async (name, data) => {
    const r = await fetch(url + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) throw Error("Reminder database request failed");
    return r;
  };
  const jobs = await (
    await rpc("claim_reminders", { days_ahead: Number(REMINDER_DAYS || 3) })
  ).json();
  for (const { job, recipient, renew_on } of jobs) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": "renewal-" + job,
      },
      body: JSON.stringify({
        from: REMINDER_FROM,
        to: [recipient],
        subject: "BhuiyanLab subscription renewal",
        text:
          "Your subscription is due on " +
          renew_on +
          ". Review your plan or turn off reminders under Invoices at https://bhuiyanlab.com/portal. No automatic charge will be made.",
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (r.ok) await rpc("finish_reminder", { target: job });
    else throw Error("Reminder delivery failed");
  }
}
