/** Email provider abstraction. Add providers here; callers only know `sendMail`. */
export const mailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

export async function sendMail(to: string, subject: string, body: string) {
  if (mailConfigured()) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject, text: body }),
    });
    if (!res.ok) console.error(`Mail delivery failed with status ${res.status}`);
  } else if (process.env.NODE_ENV !== "production") {
    console.log(`[dev mail] to=${to} subject=${subject}\n${body}`);
  } else {
    console.error("Mail is not configured: set RESEND_API_KEY and MAIL_FROM.");
  }
}
