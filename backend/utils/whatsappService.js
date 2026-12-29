// Zero-dependency WhatsApp notification service (Meta WhatsApp Cloud API + template fallback + mock mode)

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

const getWhatsAppConfig = () => ({
  phoneNumberId: (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim(),
  accessToken: (process.env.WHATSAPP_ACCESS_TOKEN || '').trim(),
  apiVersion: (process.env.WHATSAPP_API_VERSION || 'v25.0').trim(),
  templateName: (process.env.WHATSAPP_TEMPLATE_NAME || '').trim(),
  templateLang: (process.env.WHATSAPP_TEMPLATE_LANG || 'en_US').trim()
});

const postToMetaWhatsApp = async (payload, config) => {
  const endpoint = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
};

const formatMetaError = (data, status) => {
  const err = data?.error || {};
  const code = err.code ? ` (code ${err.code})` : '';
  const details = err.error_data?.details ? ` - ${err.error_data.details}` : '';
  return `${err.message || `HTTP ${status}`}${code}${details}`;
};

/**
 * Sends a Meta WhatsApp approved template message (works even outside the 24-hour customer window).
 */
export const sendWhatsAppTemplate = async ({
  to,
  templateName,
  languageCode = 'en_US',
  components = []
}) => {
  const cleanTo = normalizeWhatsAppNumber(to);
  const config = getWhatsAppConfig();
  const name = (templateName || config.templateName || 'hello_world').trim();

  if (!cleanTo) {
    return { success: false, skipped: true, reason: 'Missing recipient phone' };
  }

  if (!config.phoneNumberId || !config.accessToken) {
    console.log(`[TheQuickBites WhatsApp Template: Mock Mode] To: +${cleanTo}, Template: ${name}`);
    return { success: true, mocked: true, link: buildWhatsAppLink(cleanTo, '') };
  }

  try {
    const payload = {
      messaging_product: 'whatsapp',
      to: cleanTo,
      type: 'template',
      template: {
        name,
        language: { code: (languageCode || config.templateLang || 'en_US').trim() },
        ...(Array.isArray(components) && components.length > 0 ? { components } : {})
      }
    };

    const { ok, status, data } = await postToMetaWhatsApp(payload, config);
    if (!ok) {
      const errMsg = formatMetaError(data, status);
      console.warn(`[TheQuickBites WhatsApp Template Failed]: ${errMsg}`);
      return { success: false, error: errMsg, errorCode: data?.error?.code || status };
    }

    const messageId = data?.messages?.[0]?.id || null;
    console.log('[TheQuickBites WhatsApp Template Sent]:', messageId || cleanTo);
    return { success: true, mocked: false, messageId, type: 'template', templateName: name };
  } catch (error) {
    console.warn(`[TheQuickBites WhatsApp Template Failed]: ${error.message}`);
    return { success: false, error: error.message };
  }
};

/**
 * Sends a WhatsApp text message via Meta WhatsApp Business Cloud API.
 * If Meta rejects due to closed 24-hour window (code 131047) and a template is configured
 * (WHATSAPP_TEMPLATE_NAME), automatically retries with that template.
 *
 * Env vars required for live sending:
 *   WHATSAPP_PHONE_NUMBER_ID
 *   WHATSAPP_ACCESS_TOKEN
 * Optional:
 *   WHATSAPP_API_VERSION (default: v25.0)
 *   WHATSAPP_TEMPLATE_NAME (optional approved template for business-initiated fallback)
 *   WHATSAPP_TEMPLATE_LANG (default: en_US)
 */
export const sendWhatsAppMessage = async ({ to, message }) => {
  const cleanTo = normalizeWhatsAppNumber(to);
  const bodyText = String(message || '').trim();

  if (!cleanTo || !bodyText) {
    return { success: false, skipped: true, reason: 'Missing recipient phone or message text' };
  }

  const config = getWhatsAppConfig();

  if (!config.phoneNumberId || !config.accessToken) {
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
    const { ok, status, data } = await postToMetaWhatsApp(
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: cleanTo,
        type: 'text',
        text: {
          preview_url: false,
          body: bodyText.slice(0, 4000)
        }
      },
      config
    );

    if (!ok) {
      const errorCode = data?.error?.code;
      const errMsg = formatMetaError(data, status);
      console.warn(`[TheQuickBites WhatsApp Failed]: ${errMsg}`);

      // Outside 24h customer window: retry with configured template if available
      if (errorCode === 131047 && config.templateName) {
        console.log(`[TheQuickBites WhatsApp] Retrying with template "${config.templateName}"...`);
        return sendWhatsAppTemplate({
          to: cleanTo,
          templateName: config.templateName,
          languageCode: config.templateLang
        });
      }

      return {
        success: false,
        error: errMsg,
        errorCode: errorCode || status,
        link: buildWhatsAppLink(cleanTo, bodyText)
      };
    }

    const messageId = data?.messages?.[0]?.id || null;
    console.log('[TheQuickBites WhatsApp Sent]:', messageId || cleanTo);
    return {
      success: true,
      mocked: false,
      messageId,
      type: 'text'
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
