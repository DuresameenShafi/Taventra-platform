// Sends through Resend. With no RESEND_API_KEY it prints the email to the backend console (fine for local testing).
export async function sendMail({ to, subject, html }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.log(`[mail not configured]\nTo: ${to}\n${subject}\n${html}\n`); return; }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'Taventra <onboarding@resend.dev>', to, subject, html }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}