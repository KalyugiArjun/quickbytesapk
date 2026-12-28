// Zero-dependency WhatsApp notification service (Meta WhatsApp Cloud API + graceful mock fallback)

/**
 * Normalizes an Indian/international phone number to digits-only E.164 (no '+').
 * e.g. "+91 98765-43210" -> "919876543210", "9876543210" -> "919876543210"
 */
export const normalizeWhatsAppNumber = (rawPhone) => {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
};

/**
 * Generates a direct wa.me deep link for manual 1-tap messaging fallback.
 */
export const buildWhatsAppLink = (rawPhone, message = '') => {
  const to = normalizeWhatsAppNumber(rawPhone);
  if (!to) return '';
  const text = encodeURIComponent(String(message || ''));
  return `https://wa.me/${to}${text ? `?text=${text}` : ''}`;
};

/**
 * Sends a WhatsApp text message via Meta WhatsApp Business Cloud API.
 * Env vars required for live sending:
 *   WHATSAPP_PHONE_NUMBER_ID
 *   WHATSAPP_ACCESS_TOKEN
 * Optional:
 *   WHATSAPP_API_VERSION (default: v21.0)
 */
export const sendWhatsAppMessage = async ({ to, message }) => {
  const cleanTo = normalizeWhatsAppNumber(to);
  const bodyText = String(message || '').trim();

  if (!cleanTo || !bodyText) {
    return { success: false, skipped: true, reason: 'Missing recipient phone or message text' };
  }

  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const apiVersion = (process.env.WHATSAPP_API_VERSION || 'v21.0').trim();

  if (!phoneNumberId || !accessToken) {
    console.log('[TheQuickBites WhatsApp: Mock Mode]');
    console.log(`To: +${cleanTo}`);
    console.log(`Message: ${bodyText.slice(0, 160)}${bodyText.length > 160 ? '...' : ''}`);
    return {
      success: true,
      mocked: true,
      link: buildWhatsAppLink(cleanTo, bodyText)
    };
  }

  try {
    const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: cleanTo,
        type: 'text',
        text: {
          preview_url: false,
          body: bodyText.slice(0, 4000)
        }
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errMsg = data?.error?.message || `HTTP ${res.status}`;
      console.warn(`[TheQuickBites WhatsApp Failed]: ${errMsg}`);
      return { success: false, error: errMsg, link: buildWhatsAppLink(cleanTo, bodyText) };
    }

    console.log('[TheQuickBites WhatsApp Sent]:', data?.messages?.[0]?.id || cleanTo);
    return {
      success: true,
      mocked: false,
      messageId: data?.messages?.[0]?.id || null
    };
  } catch (error) {
    console.warn(`[TheQuickBites WhatsApp Failed]: ${error.message}`);
    return {
      success: false,
      error: error.message,
      link: buildWhatsAppLink(cleanTo, bodyText)
    };
  }
};
