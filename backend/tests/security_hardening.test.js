import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import User from '../models/User.js';
import { sendLoginOtp, verifyLoginOtp } from '../controllers/authController.js';

const makeRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(c) { res.statusCode = c; return res; },
    json(b) { res.body = b; return res; }
  };
  return res;
};

let mongo;
let origEnv;

describe('Security Hardening: OTP leak, brute-force lockout & CORS', () => {
  before(async () => {
    origEnv = { ...process.env };
    process.env.JWT_SECRET = 'test-jwt-secret-hardening';
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  });

  after(async () => {
    process.env = origEnv;
    await mongoose.disconnect();
    await mongo.stop();
  });

  beforeEach(async () => {
    await User.deleteMany({});
    delete process.env.BREVO_API_KEY;
    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.WHATSAPP_ACCESS_TOKEN;
  });

  it('never leaks OTP in message when NODE_ENV=production and providers are unconfigured', async () => {
    process.env.NODE_ENV = 'production';
    const res = makeRes();
    await sendLoginOtp({ body: { email: 'victim@test.com' } }, res, (e) => { throw e; });
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.devOtp, undefined);
    assert.doesNotMatch(String(res.body.message || ''), /\b\d{6}\b/);
    const user = await User.findOne({ email: 'victim@test.com' }).select('+loginOtpHash').lean();
    assert.equal(user.loginOtpHash, undefined);
  });

  it('invalidates OTP after 5 wrong attempts (429) even if real OTP is tried next', async () => {
    const realOtp = '123456';
    await User.create({
      name: 'Victim',
      email: 'lock@test.com',
      password: 'password123',
      role: 'customer',
      loginOtpHash: crypto.createHash('sha256').update(realOtp).digest('hex'),
      loginOtpExpire: new Date(Date.now() + 5 * 60 * 1000),
      loginOtpAttempts: 0
    });

    for (let i = 1; i <= 4; i += 1) {
      const r = makeRes();
      await verifyLoginOtp({ body: { email: 'lock@test.com', otp: '000000' } }, r, (e) => { throw e; });
      assert.equal(r.statusCode, 401);
      assert.match(r.body.message, new RegExp(`${5 - i} attempt`));
    }

    // 5th wrong attempt -> 429 & invalidates OTP
    const fifth = makeRes();
    await verifyLoginOtp({ body: { email: 'lock@test.com', otp: '000000' } }, fifth, (e) => { throw e; });
    assert.equal(fifth.statusCode, 429);

    // Real OTP must NOW be rejected because it was invalidated!
    const sixth = makeRes();
    await verifyLoginOtp({ body: { email: 'lock@test.com', otp: realOtp } }, sixth, (e) => { throw e; });
    assert.equal(sixth.statusCode, 401);
  });

  it('allows valid OTP before lockout and clears attempts', async () => {
    const realOtp = '654321';
    await User.create({
      name: 'Good User',
      email: 'good@test.com',
      password: 'password123',
      role: 'customer',
      loginOtpHash: crypto.createHash('sha256').update(realOtp).digest('hex'),
      loginOtpExpire: new Date(Date.now() + 5 * 60 * 1000),
      loginOtpAttempts: 2
    });

    const ok = makeRes();
    await verifyLoginOtp({ body: { email: 'good@test.com', otp: realOtp } }, ok, (e) => { throw e; });
    assert.equal(ok.statusCode, 200);
    assert.ok(ok.body.token);

    const saved = await User.findOne({ email: 'good@test.com' }).select('+loginOtpHash +loginOtpAttempts').lean();
    assert.equal(saved.loginOtpHash, undefined);
    assert.equal(saved.loginOtpAttempts, 0);
  });

  it('blocks attacker *.vercel.app origins in CORS allowlist', async () => {
    const { isAllowedOrigin } = await import('../server.js');
    assert.equal(isAllowedOrigin('https://quickbytesapk.vercel.app'), true);
    assert.equal(isAllowedOrigin('https://thequickbites.vercel.app'), true);
    assert.equal(isAllowedOrigin('https://evil-phish.vercel.app'), false);
    assert.equal(isAllowedOrigin('https://attacker.example.com'), false);
  });
});
