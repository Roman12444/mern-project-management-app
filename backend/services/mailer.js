/**
 * Mail service — sends transactional emails via SMTP (nodemailer).
 *
 * Required env vars:
 *   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
 *
 * If any are missing the service logs a warning at startup and silently
 * skips all sends — the app continues to work without email.
 */
const nodemailer = require('nodemailer');

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;

const isConfigured = SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS && SMTP_FROM;

if (!isConfigured) {
  console.warn('[MAIL] SMTP env vars not fully set — email features disabled.');
}

let transporter = null;

if (isConfigured) {
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  // Verify connection at startup (non-blocking)
  transporter.verify()
    .then(() => console.log('[MAIL] SMTP connection verified.'))
    .catch(err => console.error('[MAIL] SMTP verification failed:', err.message));
}

/**
 * Send an email. Silently returns false if mail is not configured or send fails.
 * Never throws — callers don't need try/catch.
 */
async function sendMail({ to, subject, html }) {
  if (!transporter) return false;

  try {
    await transporter.sendMail({
      from: SMTP_FROM,
      to,
      subject,
      html,
    });
    return true;
  } catch (err) {
    console.error(`[MAIL] Failed to send to ${to}:`, err.message);
    return false;
  }
}

module.exports = { sendMail, isConfigured };
