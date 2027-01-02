import crypto from 'crypto';

const ALLOWED_FOLDERS = new Map([
  ['dishes', 'thequickbites/dishes'],
  ['dish', 'thequickbites/dishes'],
  ['menu', 'thequickbites/dishes'],
  ['restaurants', 'thequickbites/restaurants'],
  ['restaurant', 'thequickbites/restaurants'],
  ['stall', 'thequickbites/restaurants'],
  ['banner', 'thequickbites/restaurants'],
  ['logo', 'thequickbites/restaurants'],
  ['categories', 'thequickbites/categories'],
  ['category', 'thequickbites/categories'],
  ['avatars', 'thequickbites/avatars'],
  ['avatar', 'thequickbites/avatars'],
  ['general', 'thequickbites/general']
]);

/**
 * Parses process.env.CLOUDINARY_URL (`cloudinary://api_key:api_secret@cloud_name`)
 * without ever logging or exposing credentials in error messages.
 */
export const parseCloudinaryConfig = () => {
  const raw = String(process.env.CLOUDINARY_URL || '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'cloudinary:') return null;
    const cloudName = parsed.hostname;
    const apiKey = decodeURIComponent(parsed.username || '');
    const apiSecret = decodeURIComponent(parsed.password || '');
    if (!cloudName || !apiKey || !apiSecret) return null;
    return { cloudName, apiKey, apiSecret };
  } catch {
    return null;
  }
};

export const isCloudinaryConfigured = () => Boolean(parseCloudinaryConfig());

export const resolveUploadFolder = (requested) => {
  const key = String(requested || 'general').trim().toLowerCase();
  return ALLOWED_FOLDERS.get(key) || 'thequickbites/general';
};

/**
 * Returns true if the supplied string is a base64 / data URI image payload.
 */
export const isBase64ImageUri = (value) => {
  if (typeof value !== 'string') return false;
  return /^\s*data:/i.test(value);
};

/**
 * Validates an incoming image URL field on create/update APIs.
 * - Empty / null / undefined: allowed (optional field)
 * - data: (base64): REJECTED with HTTP 400
 * - https://: allowed
 * - /uploads/...: allowed for backward compatibility with existing local URLs
 * - Any other scheme (http:, javascript:, etc.): REJECTED with HTTP 400
 */
export const validateImageUrlField = (value, fieldName = 'image') => {
  if (value === undefined || value === null || value === '') {
    return { ok: true };
  }
  if (typeof value !== 'string') {
    return { ok: false, message: `${fieldName} must be an HTTPS image URL string.` };
  }
  const trimmed = value.trim();
  if (!trimmed) return { ok: true };
  if (isBase64ImageUri(trimmed)) {
    return {
      ok: false,
      message: `Base64 images are no longer accepted for ${fieldName}. Please upload the image file first and pass its HTTPS URL.`
    };
  }
  if (trimmed.startsWith('https://')) {
    return { ok: true, value: trimmed };
  }
  if (trimmed.startsWith('/uploads/')) {
    return { ok: true, value: trimmed };
  }
  return {
    ok: false,
    message: `${fieldName} must be a valid HTTPS image URL.`
  };
};

/**
 * Uploads an image Buffer to Cloudinary using the signed REST API (zero extra npm deps).
 * Never logs or exposes CLOUDINARY_URL or API secrets.
 */
export const uploadBufferToCloudinary = async (
  buffer,
  { mimeType = 'image/jpeg', folder = 'thequickbites/general', publicId = null, filename = 'image.jpg' } = {}
) => {
  const cfg = parseCloudinaryConfig();
  if (!cfg) {
    const err = new Error('Image storage service is not configured on the server.');
    err.statusCode = 503;
    throw err;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signParams = { folder, timestamp };
  if (publicId) {
    signParams.public_id = publicId;
    signParams.overwrite = 'true';
  }
  const toSign = Object.keys(signParams)
    .sort()
    .map((k) => `${k}=${signParams[k]}`)
    .join('&');

  const signature = crypto
    .createHash('sha1')
    .update(`${toSign}${cfg.apiSecret}`)
    .digest('hex');

  const form = new FormData();
  const blob = new Blob([buffer], { type: mimeType || 'image/jpeg' });
  form.append('file', blob, filename);
  form.append('api_key', cfg.apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  if (publicId) {
    form.append('public_id', publicId);
    form.append('overwrite', 'true');
  }
  form.append('signature', signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`;
  const res = await fetch(endpoint, { method: 'POST', body: form });
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok || !payload?.secure_url || !String(payload.secure_url).startsWith('https://')) {
    const safeMsg = payload?.error?.message || `Cloudinary upload failed (HTTP ${res.status}).`;
    const err = new Error(safeMsg);
    err.statusCode = res.status >= 400 && res.status < 500 ? 400 : 502;
    throw err;
  }

  return {
    url: payload.secure_url,
    publicId: payload.public_id,
    width: payload.width,
    height: payload.height,
    format: payload.format,
    bytes: payload.bytes
  };
};

/**
 * Decodes a legacy `data:image/<type>;base64,<data>` string into a Buffer + mimeType.
 */
export const parseBase64ImageUri = (dataUri) => {
  if (typeof dataUri !== 'string') return null;
  const match = dataUri.trim().match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (!buffer.length) return null;
  const extMap = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif'
  };
  return { mimeType, buffer, ext: extMap[mimeType] || 'jpg' };
};

/**
 * Inserts Cloudinary delivery transformations (`f_auto,q_auto,w_<width>`) for a thumbnail URL.
 */
export const toCloudinaryThumbUrl = (url, width = 400) => {
  if (typeof url !== 'string') return url;
  const trimmed = url.trim();
  if (!trimmed.includes('res.cloudinary.com/') || !trimmed.includes('/image/upload/')) {
    return trimmed;
  }
  const marker = '/image/upload/';
  const idx = trimmed.indexOf(marker);
  const after = trimmed.slice(idx + marker.length);
  if (/^(f_auto|q_auto|w_\d+|c_limit)/.test(after)) {
    return trimmed;
  }
  return `${trimmed.slice(0, idx + marker.length)}f_auto,q_auto,c_limit,w_${width}/${after}`;
};
