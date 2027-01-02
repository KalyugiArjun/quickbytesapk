import crypto from 'crypto';

const OTP_MAX_ATTEMPTS = 5;
const OTP_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours

function deriveKey() {
  const secret = process.env.JWT_SECRET || 'quickbite-fallback-dev-only-key';
  return crypto.createHash('sha256').update(`otp-enc:${secret}`).digest();
}

export function generateDeliveryOtp() {
  const code = String(crypto.randomInt(1000, 10000));
  return {
    code,
    hash: hashDeliveryOtp(code),
    encrypted: encryptOtpForCustomer(code),
    expiry: new Date(Date.now() + OTP_TTL_MS),
    maxAttempts: OTP_MAX_ATTEMPTS
  };
}

export function hashDeliveryOtp(otp) {
  return crypto
    .createHash('sha256')
    .update(`${String(otp).trim()}:${process.env.JWT_SECRET || 'qb-otp'}`)
    .digest('hex');
}

export function verifyDeliveryOtpHash(inputOtp, storedHash) {
  if (!inputOtp || !storedHash) return false;
  const candidate = hashDeliveryOtp(inputOtp);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(String(storedHash), 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function encryptOtpForCustomer(otp) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(otp), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptOtpForCustomer(payload) {
  if (!payload || typeof payload !== 'string') return null;
  const parts = payload.split(':');
  if (parts.length !== 3) return null;
  try {
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const enc = Buffer.from(parts[2], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', deriveKey(), iv);
    decipher.setAuthTag(tag);
    const out = Buffer.concat([decipher.update(enc), decipher.final()]);
    return out.toString('utf8');
  } catch {
    return null;
  }
}

export const DELIVERY_OTP_MAX_ATTEMPTS = OTP_MAX_ATTEMPTS;

// Lightweight in-memory sliding-window rate limiter for OTP verify & GPS location updates
const _rateBuckets = new Map();
export function checkRateLimit(key, maxHits, windowMs) {
  const now = Date.now();
  const list = (_rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxHits) {
    _rateBuckets.set(key, list);
    return false;
  }
  list.push(now);
  _rateBuckets.set(key, list);
  return true;
}
