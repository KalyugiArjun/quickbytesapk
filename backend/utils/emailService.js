import nodemailer from 'nodemailer';

let cachedTransporter = null;
let cachedKey = '';

const getTransporter = (host, port, user, pass) => {
  const key = `${host}:${port}:${user}`;
  if (cachedTransporter && cachedKey === key) return cachedTransporter;

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    pool: true,
    maxConnections: 3,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: { user, pass }
  });
  cachedKey = key;
  return cachedTransporter;
};

const sendViaResend = async ({ from, to, subject, text, html }) => {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from,
        to: Array.isArray(to) ? to : [to],
        subject,
        ...(html ? { html } : {}),
        ...(text ? { text } : {})
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.message || data?.error || `HTTP ${res.status}`;
      console.warn(`[TheQuickBites Resend Failed]: ${msg}`);
      return { success: false, error: msg, provider: 'resend' };
    }
    console.log('[TheQuickBites Email Sent via Resend]:', data?.id || to);
    return { success: true, mocked: false, messageId: data?.id || null, provider: 'resend' };
  } catch (err) {
    console.warn(`[TheQuickBites Resend Failed]: ${err.message}`);
    return { success: false, error: err.message, provider: 'resend' };
  }
};

const sendViaBrevo = async ({ fromName, fromEmail, to, subject, text, html }) => {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  if (!apiKey) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [{ email: to }],
        subject,
        ...(html ? { htmlContent: html } : {}),
        ...(text ? { textContent: text } : {})
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.message || `HTTP ${res.status}`;
      console.warn(`[TheQuickBites Brevo Failed]: ${msg}`);
      return { success: false, error: msg, provider: 'brevo' };
    }
    console.log('[TheQuickBites Email Sent via Brevo]:', data?.messageId || to);
    return { success: true, mocked: false, messageId: data?.messageId || null, provider: 'brevo' };
  } catch (err) {
    console.warn(`[TheQuickBites Brevo Failed]: ${err.message}`);
    return { success: false, error: err.message, provider: 'brevo' };
  }
};

/**
 * Multi-provider email sender designed for reliable delivery on Render & local:
 * 1. Brevo HTTP API (BREVO_API_KEY) — port 443, never blocked by Render
 * 2. Resend HTTP API (RESEND_API_KEY) — port 443, never blocked by Render
 * 3. Nodemailer SMTP (SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS) — pooled fallback
 * 4. Graceful Mock Mode if no credentials are configured
 */
export const sendEmail = async (options) => {
  if (!options?.to) {
    return { success: false, skipped: true, error: 'Missing recipient email' };
  }

  const fromName = (process.env.FROM_NAME || 'TheQuickBites').trim();
  const user = (process.env.SMTP_USER || process.env.EMAIL_USER || '').trim();
  const fromEmail = (process.env.FROM_EMAIL || user || 'onboarding@resend.dev').trim();
  const from = `${fromName} <${fromEmail}>`;

  // 1. Try Brevo HTTPS API (best free option for Render)
  const brevoResult = await sendViaBrevo({
    fromName,
    fromEmail: (process.env.FROM_EMAIL || user).trim(),
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html
  });
  if (brevoResult?.success) return brevoResult;

  // 2. Try Resend HTTPS API (never blocked on Render)
  const resendResult = await sendViaResend({
    from,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html
  });
  if (resendResult?.success) return resendResult;

  // 3. Fallback to pooled Nodemailer SMTP
  const host = (process.env.SMTP_HOST || (user.includes('@gmail.com') ? 'smtp.gmail.com' : '')).trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const pass = (process.env.SMTP_PASS || process.env.EMAIL_PASS || '').replace(/\s+/g, '');

  if (!host || !user || !pass || user === 'test') {
    if (brevoResult || resendResult) {
      return brevoResult || resendResult;
    }
    console.log('[TheQuickBites Email Service: Mock Mode]');
    console.log(`To: ${options.to}`);
    console.log(`Subject: ${options.subject}`);
    console.log(`Message Preview: ${options.text || options.html?.slice(0, 120)}...`);
    return { success: true, mocked: true };
  }

  try {
    const transporter = getTransporter(host, port, user, pass);
    const info = await transporter.sendMail({
      from,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html
    });
    console.log('[TheQuickBites Email Sent via SMTP]: %s', info.messageId);
    return { success: true, mocked: false, messageId: info.messageId, provider: 'smtp' };
  } catch (error) {
    console.warn(`[TheQuickBites Email Failed via SMTP]: ${error.message}`);
    return { success: false, error: error.message, provider: 'smtp' };
  }
};
