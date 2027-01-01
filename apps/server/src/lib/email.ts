// Sends mail through Resend's HTTP API. Without RESEND_API_KEY (development,
// tests) nothing is sent and the message is printed instead, so you can click
// the link from the server log.
const apiKey = process.env.RESEND_API_KEY;
const from = process.env.EMAIL_FROM || "Braggr <onboarding@resend.dev>";

/** True when mail can really be sent. Email verification is only required then. */
export const emailEnabled = Boolean(apiKey);

export async function sendEmail(to: string, subject: string, text: string) {
  if (!apiKey) {
    console.log(`[email, not sent] to ${to}: ${subject}\n${text}`);
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ from, to, subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error(`Resend ${res.status}: ${await res.text()}`);
  } catch (e) {
    // Mail is sent without waiting for it, so an error here must not crash the request.
    console.error("Sending email failed:", e);
  }
}
