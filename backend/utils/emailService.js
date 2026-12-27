import nodemailer from 'nodemailer';

// Create reusable transporter with graceful mock fallback
export const sendEmail = async (options) => {
  const host = process.env.SMTP_HOST || (process.env.EMAIL_USER ? 'smtp.gmail.com' : '');
  const port = Number(process.env.SMTP_PORT || 587);
  const user = (process.env.SMTP_USER || process.env.EMAIL_USER || '').trim();
  const pass = (process.env.SMTP_PASS || process.env.EMAIL_PASS || '').replace(/\s+/g, '');

  if (!host || !user || !pass || user === 'test') {
    console.log('[TheQuickBites Email Service: Mock Mode]');
    console.log(`To: ${options.to}`);
    console.log(`Subject: ${options.subject}`);
    console.log(`Message Preview: ${options.text || options.html?.slice(0, 120)}...`);
    return { success: true, mocked: true };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass }
    });

    const message = {
      from: `${process.env.FROM_NAME || 'TheQuickBites'} <${process.env.FROM_EMAIL || user}>`,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html
    };

    const info = await transporter.sendMail(message);
    console.log('[TheQuickBites Email Sent]: %s', info.messageId);
    return { success: true, mocked: false, messageId: info.messageId };
  } catch (error) {
    console.warn(`[TheQuickBites Email Failed]: ${error.message}`);
    return { success: false, error: error.message };
  }
};
